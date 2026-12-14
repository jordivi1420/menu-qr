import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocFromServer, getDocs, limit, query, serverTimestamp, setDoc, Timestamp, updateDoc, where } from 'firebase/firestore'
import { getBytes, ref, uploadBytes } from 'firebase/storage'
import { recordRestaurantProductGuideVisit } from '../src/saas/product-guide.js'

const run = process.env.CARTAVIVA_RUN_EMULATORS === '1' || Boolean(process.env.FIRESTORE_EMULATOR_HOST)
const projectId = process.env.GCLOUD_PROJECT || 'demo-cartaviva'
if (run && !projectId.startsWith('demo-')) throw new Error('Usa un proyecto demo para las pruebas de reglas.')
const bucket = `gs://${projectId}.appspot.com`
const restaurant = 'rules-restaurant-a'
const other = 'rules-restaurant-b'
const plan = 'rules-plan'
const template = 'rules-template'
const slug = 'rules-menu'
const member = 'rules-owner-a'
const unrelated = 'rules-owner-b'
const verified = { email_verified: true }
const sampleImage = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFAAAAABJRU5ErkJggg==', 'base64')

let env

function endpoint(value, port) {
  const url = new URL(`http://${value || `127.0.0.1:${port}`}`)
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('Las pruebas necesitan emuladores locales')
  return { host: url.hostname, port: Number(url.port) }
}

const fromNow = (delta) => Timestamp.fromMillis(Date.now() + delta)

async function setFixture(path, data) {
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), path), data))
}

function account(restaurantId, ownerUid, extras = {}) {
  return { name: restaurantId, ownerUid, planId: plan, status: 'active', startsAt: fromNow(-100_000), endsAt: fromNow(900_000), overrides: {}, ...extras }
}

before(async () => {
  if (!run) return
  env = await initializeTestEnvironment({
    projectId,
    firestore: { ...endpoint(process.env.FIRESTORE_EMULATOR_HOST, 8080), rules: readFileSync('firestore.rules', 'utf8') },
    storage: { ...endpoint(process.env.FIREBASE_STORAGE_EMULATOR_HOST || process.env.STORAGE_EMULATOR_HOST?.replace(/^https?:\/\//, ''), 9199), rules: readFileSync('storage.rules', 'utf8') },
  })
  await Promise.all(Object.entries({
    [`users/${member}`]: { restaurantId: restaurant },
    [`users/${unrelated}`]: { restaurantId: other },
    [`applications/${member}`]: { status: 'approved' },
    [`plans/${plan}`]: { modules: ['products', 'categories', 'designs'], archived: false },
    [`restaurants/${restaurant}`]: account(restaurant, member),
    [`restaurants/${other}`]: account(other, unrelated),
    [`restaurants/${restaurant}/members/${member}`]: { role: 'owner', active: true },
    [`restaurants/${other}/members/${unrelated}`]: { role: 'owner', active: true },
    [`restaurants/${restaurant}/draft/products`]: { dishes: [] },
    [`restaurants/${restaurant}/draft/promotions`]: { dishes: [] },
    [`restaurants/${other}/draft/products`]: { dishes: [{ name: 'Solo otro restaurante' }] },
    [`publicMenus/${slug}`]: { data: { restaurant: { name: 'Carta pública' }, categories: [], dishes: [] }, assetFiles: ['hero.png'] },
    [`payments/${restaurant}`]: { restaurantId: restaurant, amount: 10000, status: 'confirmed' },
    [`payments/${other}`]: { restaurantId: other, amount: 12000, status: 'confirmed' },
    [`audit/${restaurant}`]: { restaurantId: restaurant, action: 'payment.record' },
    [`templates/${template}`]: { status: 'archived', versionId: 'v1' },
    [`templates/${template}/versions/v1`]: { status: 'published' },
    [`templateDrafts/${template}`]: { status: 'draft' },
  }).map(([path, data]) => setFixture(path, data)))

  await env.withSecurityRulesDisabled(async (context) => {
    const files = context.storage(bucket)
    await Promise.all([
      uploadBytes(ref(files, `menuPublic/${slug}/hero.png`), sampleImage, { contentType: 'image/png' }),
      uploadBytes(ref(files, `menuPublic/${slug}/unlisted.png`), sampleImage, { contentType: 'image/png' }),
      uploadBytes(ref(files, `templatePublic/${template}/v1/sample.png`), sampleImage, { contentType: 'image/png' }),
      uploadBytes(ref(files, `templateDrafts/${template}/private.png`), sampleImage, { contentType: 'image/png' }),
    ])
  })
})

after(async () => {
  await env?.cleanup()
})

test('La carta es pública por slug y los borradores son privados por restaurante y módulo', { skip: !run }, async () => {
  const own = env.authenticatedContext(member, verified).firestore()
  const stranger = env.authenticatedContext(unrelated, verified).firestore()
  const visitor = env.unauthenticatedContext().firestore()
  const admin = env.authenticatedContext('rules-admin', { ...verified, platformAdmin: true }).firestore()
  const unverifiedAdmin = env.authenticatedContext('rules-unverified', { email_verified: false, platformAdmin: true }).firestore()
  const ownDraft = `restaurants/${restaurant}/draft/products`

  const menu = await assertSucceeds(getDoc(doc(visitor, 'publicMenus', slug)))
  assert.equal(menu.data().data.restaurant.name, 'Carta pública')
  await assertFails(getDocs(query(collection(visitor, 'publicMenus'), limit(20))))
  await assertFails(getDoc(doc(visitor, ownDraft)))
  await assertFails(getDoc(doc(stranger, ownDraft)))
  await assertSucceeds(getDoc(doc(own, ownDraft)))
  await assertSucceeds(setDoc(doc(own, ownDraft), { dishes: [{ id: 'rules-soup', price: 12000 }] }))
  await assertFails(setDoc(doc(own, ownDraft), { dishes: [], status: 'active' }))
  await assertFails(setDoc(doc(stranger, ownDraft), { dishes: [] }))
  await assertFails(setDoc(doc(own, `restaurants/${restaurant}/draft/promotions`), { dishes: [] }))

  await assertSucceeds(getDoc(doc(own, 'applications', member)))
  await assertFails(getDoc(doc(stranger, 'applications', member)))
  await assertFails(getDoc(doc(unverifiedAdmin, 'applications', member)))
  await assertSucceeds(getDocs(query(collection(admin, 'restaurants'), limit(50))))
  await assertFails(getDocs(collection(admin, 'restaurants')))
  await assertFails(getDocs(query(collection(own, 'restaurants'), limit(50))))

  await assertSucceeds(getDoc(doc(own, 'plans', plan)))
  await assertFails(updateDoc(doc(own, 'plans', plan), { modules: ['brand'] }))
  await assertFails(updateDoc(doc(own, 'restaurants', restaurant), { overrides: { promotions: true } }))
  await assertFails(setDoc(doc(own, `restaurants/${other}/members/${member}`), { role: 'owner', active: true }))
  await assertFails(setDoc(doc(admin, 'audit', 'rules-forged'), { action: 'payment.record' }))
  await assertFails(setDoc(doc(admin, 'templates', 'rules-forged'), { status: 'published' }))
  await assertFails(setDoc(doc(admin, 'publicMenus', 'rules-forged'), { data: {} }))
  await assertFails(setDoc(doc(admin, 'payments', 'rules-forged'), { amount: 100000 }))
  await assertFails(setDoc(doc(admin, 'operations', 'rules-forged'), { completed: true }))
})

test('La guía de productos se registra una sola vez por restaurante en cualquier navegador', { skip: !run }, async () => {
  const firstDevice = env.authenticatedContext(member, verified).firestore()
  const secondDevice = env.authenticatedContext(member, verified).firestore()
  const stranger = env.authenticatedContext(unrelated, verified).firestore()
  const visitor = env.unauthenticatedContext().firestore()
  const unverified = env.authenticatedContext(member, { email_verified: false }).firestore()
  const path = `restaurants/${restaurant}/onboarding/productGuide`

  await assertFails(getDoc(doc(stranger, path)))
  await assertFails(getDoc(doc(visitor, path)))
  await assertFails(setDoc(doc(stranger, path), { seenAt: serverTimestamp() }))
  await assertFails(setDoc(doc(unverified, path), { seenAt: serverTimestamp() }))
  await assertFails(setDoc(doc(firstDevice, path), { seenAt: fromNow(-100000) }))
  await assertFails(setDoc(doc(firstDevice, path), { seenAt: serverTimestamp(), name: 'Unexpected' }))

  const automaticOpens = await Promise.all([
    recordRestaurantProductGuideVisit(firstDevice, restaurant),
    recordRestaurantProductGuideVisit(secondDevice, restaurant),
  ])
  assert.deepEqual(automaticOpens.sort(), [false, true])

  const thirdDevice = env.authenticatedContext(member, verified).firestore()
  assert.equal(await recordRestaurantProductGuideVisit(thirdDevice, restaurant), false)
  assert.ok((await getDocFromServer(doc(thirdDevice, path))).data().seenAt instanceof Timestamp)
  await assertFails(updateDoc(doc(thirdDevice, path), { seenAt: serverTimestamp() }))
  await assertFails(deleteDoc(doc(thirdDevice, path)))
  await assertFails(getDocs(collection(thirdDevice, `restaurants/${restaurant}/onboarding`)))

  const legacyKey = `cartaviva:product-guide:seen:restaurant:${other}`
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => key === legacyKey ? '1' : null,
  } })
  try {
    assert.equal(await recordRestaurantProductGuideVisit(stranger, other), false)
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
  const newBrowser = env.authenticatedContext(unrelated, verified).firestore()
  assert.equal(await recordRestaurantProductGuideVisit(newBrowser, other), false)
  assert.ok((await getDocFromServer(doc(newBrowser, `restaurants/${other}/onboarding/productGuide`))).exists())
})

test('La suspensión y la vigencia se aplican en solicitudes nuevas de la misma sesión', { skip: !run }, async () => {
  const own = env.authenticatedContext(member, verified).firestore()
  const current = doc(own, 'restaurants', restaurant)
  const draft = doc(own, `restaurants/${restaurant}/draft/products`)
  const paymentQuery = query(collection(own, 'payments'), where('restaurantId', '==', restaurant), limit(50))

  await assertSucceeds(getDocs(paymentQuery))
  await assertFails(getDocs(query(collection(own, 'payments'), limit(50))))
  await assertFails(getDoc(doc(own, 'payments', other)))

  for (const [label, changes] of [
    ['suspensión', { status: 'suspended', overrides: { products: true } }],
    ['inicio futuro', { startsAt: fromNow(500_000) }],
    ['vencimiento', { startsAt: fromNow(-500_000), endsAt: fromNow(-60_000) }],
    ['revocación', { overrides: { products: false } }],
  ]) {
    await setFixture(`restaurants/${restaurant}`, account(restaurant, member, changes))
    await assertSucceeds(getDoc(current))
    await assertSucceeds(getDocs(paymentQuery))
    await assertFails(setDoc(draft, { dishes: [] }))
    if ('status' in changes || 'startsAt' in changes) {
      await assert.rejects(getDocFromServer(draft), { code: 'permission-denied' }, `Lectura durante ${label}`)
    }
  }

  await setFixture(`restaurants/${restaurant}`, account(restaurant, member, { overrides: { promotions: true } }))
  await assertSucceeds(setDoc(doc(own, `restaurants/${restaurant}/draft/promotions`), { dishes: [] }))
  await setFixture(`plans/${plan}`, { modules: ['categories', 'designs'], archived: false })
  await assertFails(setDoc(draft, { dishes: [] }))
  await setFixture(`plans/${plan}`, { modules: ['products', 'categories', 'designs'], archived: true })
  await assertSucceeds(setDoc(draft, { dishes: [] }))
})

test('La galería filtrada conserva versiones publicadas y protege borradores', { skip: !run }, async () => {
  await setFixture(`restaurants/${restaurant}`, account(restaurant, member))
  const own = env.authenticatedContext(member, verified).firestore()
  const admin = env.authenticatedContext('rules-admin', { ...verified, platformAdmin: true }).firestore()
  const visitor = env.unauthenticatedContext().firestore()
  const catalogue = (db) => query(collection(db, 'templates'), where('status', 'in', ['published', 'archived']), limit(100))

  await assertSucceeds(getDocs(catalogue(own)))
  await assertFails(getDocs(catalogue(visitor)))
  await assertFails(getDocs(query(collection(own, 'templates'), limit(100))))
  await assertSucceeds(getDoc(doc(own, `templates/${template}/versions/v1`)))
  await assertFails(getDocs(query(collection(own, `templates/${template}/versions`), limit(50))))
  await assertFails(getDoc(doc(own, 'templateDrafts', template)))
  await assertSucceeds(getDoc(doc(admin, 'templateDrafts', template)))
})

test('Storage rechaza archivos ajenos, activos y ocultos, y refleja retirada de carta', { skip: !run }, async () => {
  await setFixture(`restaurants/${restaurant}`, account(restaurant, member))
  const own = env.authenticatedContext(member, verified).storage(bucket)
  const stranger = env.authenticatedContext(unrelated, verified).storage(bucket)
  const visitor = env.unauthenticatedContext().storage(bucket)
  const admin = env.authenticatedContext('rules-admin', { ...verified, platformAdmin: true }).storage(bucket)
  const photo = `restaurants/${restaurant}/products/cover-${Date.now()}.png`

  await assertSucceeds(uploadBytes(ref(own, photo), sampleImage, { contentType: 'image/png' }))
  await assertSucceeds(getBytes(ref(own, photo)))
  await assertFails(getBytes(ref(stranger, photo)))
  await assertFails(getBytes(ref(visitor, photo)))
  await assertFails(uploadBytes(ref(stranger, `restaurants/${restaurant}/products/stranger.png`), sampleImage, { contentType: 'image/png' }))
  await assertFails(uploadBytes(ref(own, `restaurants/${restaurant}/products/not-safe.svg`), sampleImage, { contentType: 'image/svg+xml' }))
  await assertFails(uploadBytes(ref(own, `restaurants/${restaurant}/products/not-safe.js`), sampleImage, { contentType: 'image/png' }))
  await assertFails(uploadBytes(ref(own, `restaurants/${restaurant}/editor/forged.png`), sampleImage, { contentType: 'image/png' }))

  await assertFails(getBytes(ref(own, `templateDrafts/${template}/private.png`)))
  await assertSucceeds(getBytes(ref(admin, `templateDrafts/${template}/private.png`)))
  await assertSucceeds(getBytes(ref(visitor, `templatePublic/${template}/v1/sample.png`)))
  await assertSucceeds(getBytes(ref(visitor, `menuPublic/${slug}/hero.png`)))
  await assertFails(getBytes(ref(visitor, `menuPublic/${slug}/unlisted.png`)))
  await assertFails(uploadBytes(ref(admin, `menuPublic/${slug}/forged.png`), sampleImage, { contentType: 'image/png' }))

  await setFixture(`restaurants/${restaurant}`, account(restaurant, member, { status: 'suspended', overrides: { products: true } }))
  await assertFails(getBytes(ref(own, photo)))
  await assertFails(uploadBytes(ref(own, `restaurants/${restaurant}/products/blocked.png`), sampleImage, { contentType: 'image/png' }))
  await assertSucceeds(getBytes(ref(visitor, `menuPublic/${slug}/hero.png`)))
  await env.withSecurityRulesDisabled((context) => deleteDoc(doc(context.firestore(), 'publicMenus', slug)))
  await assertFails(getBytes(ref(visitor, `menuPublic/${slug}/hero.png`)))
})
