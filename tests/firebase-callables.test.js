import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, setDoc } from 'firebase/firestore'
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'

const projectId = 'demo-cartaviva'
const run = process.env.CARTAVIVA_RUN_EMULATORS === '1' || Boolean(process.env.FUNCTIONS_EMULATOR_HOST)
const region = 'southamerica-east1'
const local = '127.0.0.1'

function localEndpoint(value, port) {
  const endpoint = value || `${local}:${port}`
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(endpoint)) throw new Error('Esta prueba solo opera contra los emuladores locales.')
  return endpoint
}

const startMonthAfter = (instant) => {
  const offset = 5 * 60 * 60 * 1000
  const localDate = new Date(instant - offset)
  const day = localDate.getUTCDate()
  localDate.setUTCDate(1)
  localDate.setUTCMonth(localDate.getUTCMonth() + 1)
  const lastDay = new Date(Date.UTC(localDate.getUTCFullYear(), localDate.getUTCMonth() + 1, 0)).getUTCDate()
  localDate.setUTCDate(Math.min(day, lastDay))
  return localDate.getTime() + offset
}

test('Aprobar, pagar y renovar son idempotentes y una suspensión bloquea la sesión existente', { skip: !run, timeout: 90000 }, async () => {
  if (process.env.GCLOUD_PROJECT && process.env.GCLOUD_PROJECT !== projectId) throw new Error('Las pruebas requieren demo-cartaviva.')
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST = localEndpoint(process.env.FIREBASE_AUTH_EMULATOR_HOST, 9099)
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST = localEndpoint(process.env.FIRESTORE_EMULATOR_HOST, 8080)
  const functionsHost = localEndpoint(process.env.FUNCTIONS_EMULATOR_HOST, 5001)
  const authUrl = `http://${authHost}`
  const firestoreUrl = new URL(`http://${firestoreHost}`)
  const functionsUrl = new URL(`http://${functionsHost}`)

  const require = createRequire(new URL('../functions/package.json', import.meta.url))
  const adminFactory = require('firebase-admin/app')
  const suffix = randomUUID().slice(0, 12)
  const service = adminFactory.initializeApp({ projectId }, `rules-suite-${suffix}`)
  const adminAuth = require('firebase-admin/auth').getAuth(service)
  const adminDb = require('firebase-admin/firestore').getFirestore(service)
  const firebaseConfig = { apiKey: 'demo-cartaviva-local', appId: '1:000000000000:web:cartaviva', projectId }
  const firebaseApps = []
  const testPassword = `CV-demo-${suffix}`
  const testPlan = `qa-plan-${suffix}`
  const platformUid = `qa-platform-${suffix}`
  const ownerUid = `qa-owner-${suffix}`
  const otherUid = `qa-other-${suffix}`
  const testUids = [platformUid, ownerUid, otherUid]

  async function client(uid, platform = false) {
    const email = `${uid}@cartaviva.test`
    if (uid) {
      await adminAuth.createUser({ uid, email, password: testPassword, emailVerified: true })
      if (platform) await adminAuth.setCustomUserClaims(uid, { platformAdmin: true })
    }
    const app = initializeApp(firebaseConfig, uid || `qa-comensal-${suffix}`)
    firebaseApps.push(app)
    const auth = getAuth(app)
    connectAuthEmulator(auth, authUrl, { disableWarnings: true })
    if (uid) await signInWithEmailAndPassword(auth, email, testPassword)
    const firestore = getFirestore(app)
    connectFirestoreEmulator(firestore, firestoreUrl.hostname, Number(firestoreUrl.port))
    const functions = getFunctions(app, region)
    connectFunctionsEmulator(functions, functionsUrl.hostname, Number(functionsUrl.port))
    return {
      firestore,
      async call(name, input) { return (await httpsCallable(functions, name)(input)).data },
    }
  }

  try {
    const [admin, owner, other, visitor] = await Promise.all([client(platformUid, true), client(ownerUid), client(otherUid), client()])
    const command = (action, options) => admin.call('platformAction', { action, requestId: randomUUID(), ...options })
    const application = (user, name) => user.call('requestAccess', { restaurantName: name, responsibleName: 'Responsable QA' })
    const ownerDraft = (area) => doc(owner.firestore, 'restaurants', ownerUid, 'draft', area)
    const restaurant = doc(owner.firestore, 'restaurants', ownerUid)

    await command('savePlan', { planId: testPlan, name: 'Plan de prueba', price: 50000, periodMonths: 1, modules: ['products', 'categories', 'designs', 'editor', 'qr'] })
    assert.equal((await application(owner, ownerUid)).status, 'pending')
    assert.equal((await application(other, otherUid)).status, 'pending')
    await assert.rejects(owner.call('platformAction', { action: 'approveApplication', requestId: randomUUID(), uid: ownerUid, planId: testPlan }), { code: 'functions/permission-denied' })

    const approval = { uid: ownerUid, planId: testPlan, slug: ownerUid, requestId: randomUUID(), overrides: { editor: false } }
    const approved = await Promise.all([command('approveApplication', approval), command('approveApplication', approval)])
    assert.deepEqual(approved[0], approved[1])
    assert.equal(approved[0].restaurantId, ownerUid)
    assert.equal((await command('approveApplication', { ...approval, requestId: randomUUID() })).restaurantId, ownerUid)
    await command('approveApplication', { uid: otherUid, planId: testPlan, slug: otherUid })
    assert.equal((await getDocFromServer(doc(owner.firestore, 'applications', ownerUid))).get('status'), 'approved')
    assert.equal((await getDocFromServer(doc(owner.firestore, 'users', ownerUid))).get('restaurantId'), ownerUid)
    assert.equal((await getDocFromServer(doc(owner.firestore, 'restaurants', ownerUid, 'members', ownerUid))).get('role'), 'owner')
    const initialEnd = (await getDocFromServer(restaurant)).get('endsAt').toMillis()
    const approvalAudit = await adminDb.collection('audit').where('restaurantId', '==', ownerUid).get()
    assert.equal(approvalAudit.docs.filter(snapshot => snapshot.get('action') === 'approveApplication').length, 1)

    await setDoc(ownerDraft('categories'), { categories: [{ id: 'entradas', name: 'Entradas' }] })
    await setDoc(ownerDraft('products'), { dishes: [{ id: 'ensalada', categoryId: 'entradas', name: 'Ensalada inicial', price: 17000 }] })
    await assert.rejects(setDoc(ownerDraft('editor'), { designEditor: {} }), { code: 'permission-denied' })
    await assert.rejects(getDocFromServer(doc(other.firestore, 'restaurants', ownerUid, 'draft', 'products')), { code: 'permission-denied' })
    await assert.rejects(other.call('publishMenu', { restaurantId: ownerUid, requestId: randomUUID() }), { code: 'functions/permission-denied' })

    const publicMenu = doc(visitor.firestore, 'publicMenus', ownerUid)
    await owner.call('publishMenu', { restaurantId: ownerUid, requestId: randomUUID() })
    await setDoc(ownerDraft('products'), { dishes: [{ id: 'ensalada', categoryId: 'entradas', name: 'Cambio sin publicar', price: 19000 }] })
    assert.equal((await getDocFromServer(publicMenu)).get('data.dishes')[0].name, 'Ensalada inicial')

    const paidOn = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', dateStyle: 'short' }).format(new Date())
    const payment = { restaurantId: ownerUid, amount: 50000, paidOn, method: 'transfer', renew: { periods: 1 }, requestId: randomUUID() }
    const receipts = await Promise.all([command('recordPayment', payment), command('recordPayment', payment)])
    assert.deepEqual(receipts[0], receipts[1])
    const payments = await adminDb.collection('payments').where('restaurantId', '==', ownerUid).get()
    assert.equal(payments.size, 1)
    assert.equal(payments.docs[0].get('amount'), 50000)
    assert.equal((await getDocFromServer(restaurant)).get('endsAt').toMillis(), startMonthAfter(initialEnd))
    await assert.rejects(command('recordPayment', { ...payment, amount: 51000 }), { code: 'functions/already-exists' })
    await assert.rejects(command('voidPayment', { paymentId: receipts[0].paymentId, reason: 'Corrección de prueba' }), { code: 'functions/invalid-argument' })
    await command('voidPayment', { paymentId: receipts[0].paymentId, reason: 'Corrección de prueba', restoreVigency: true })
    assert.equal((await getDocFromServer(restaurant)).get('endsAt').toMillis(), initialEnd)

    await command('setOverrides', { restaurantId: ownerUid, overrides: { products: false, editor: false } })
    await assert.rejects(setDoc(ownerDraft('products'), { dishes: [] }), { code: 'permission-denied' })
    await command('setOverrides', { restaurantId: ownerUid, overrides: { products: true, editor: false } })
    await setDoc(ownerDraft('products'), { dishes: [] })
    await command('suspend', { restaurantId: ownerUid, reason: 'Prueba de sesión en curso' })
    await assert.rejects(setDoc(ownerDraft('products'), { dishes: [] }), { code: 'permission-denied' })
    await assert.rejects(owner.call('publishMenu', { restaurantId: ownerUid, requestId: randomUUID() }), { code: 'functions/permission-denied' })
    assert.equal((await getDocFromServer(restaurant)).get('status'), 'suspended')
    assert.equal((await getDocFromServer(publicMenu)).get('data.dishes')[0].name, 'Ensalada inicial')

    await command('withdrawMenu', { restaurantId: ownerUid, reason: 'Retirada de prueba' })
    assert.equal((await getDocFromServer(publicMenu)).exists(), false)
    await command('reactivate', { restaurantId: ownerUid })
    await setDoc(ownerDraft('products'), { dishes: [] })
    const overview = await admin.call('platformAction', { action: 'dashboard' })
    assert.equal(typeof overview.active, 'number')
    assert.equal(typeof overview.revenue, 'number')
  } finally {
    try {
      const records = await Promise.all(['audit', 'operations', 'payments'].map(collection => adminDb.collection(collection).where('actorUid', 'in', testUids).get()))
      const batch = adminDb.batch()
      records.forEach(result => result.docs.forEach(snapshot => batch.delete(snapshot.ref)))
      for (const uid of [ownerUid, otherUid]) {
        for (const prefix of ['applications', 'publicMenus', 'menuSlugs', 'users']) batch.delete(adminDb.doc(`${prefix}/${uid}`))
      }
      batch.delete(adminDb.doc(`plans/${testPlan}`))
      await batch.commit()
      await Promise.all([ownerUid, otherUid].map(uid => adminDb.recursiveDelete(adminDb.doc(`restaurants/${uid}`))))
      await adminAuth.deleteUsers(testUids)
    } finally {
      await Promise.all(firebaseApps.map(deleteApp))
      await adminFactory.deleteApp(service)
    }
  }
})
