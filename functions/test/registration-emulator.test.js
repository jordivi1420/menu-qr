import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { keyOf, REGION } from '../domain.js'

const projectId = process.env.GCLOUD_PROJECT
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST
const functionsHost = process.env.CARTAVIVA_FUNCTIONS_EMULATOR_HOST || '127.0.0.1:5001'
const local = host => /^(?:127\.0\.0\.1|localhost):\d+$/.test(host || '')
const ready = projectId?.startsWith('demo-') && [authHost, firestoreHost, functionsHost].every(local)

test('platform registration provisions one unverified account and protects existing accounts and retries', { skip: !ready, timeout: 60_000 }, async t => {
  const app = initializeApp({ projectId }, 'registration-emulator-test')
  const auth = getAuth(app)
  const db = getFirestore(app)
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12)
  const platformUid = `registration-admin-${suffix}`
  const guestUid = `registration-guest-${suffix}`
  const email = `registration-new-${suffix}@test.invalid`
  const guestEmail = `registration-guest-${suffix}@test.invalid`
  const approvals = new Set()
  const accounts = new Set([platformUid, guestUid])
  const documents = new Set()

  t.after(async () => {
    await Promise.allSettled([
      ...Array.from(accounts, uid => auth.deleteUser(uid)),
      ...Array.from(documents, path => db.doc(path).delete()),
      ...Array.from(approvals, uid => db.recursiveDelete(db.doc(`restaurants/${uid}`))),
    ])
    await deleteApp(app)
  })

  async function fixture(uid, email, platform = false) {
    const password = 'Prueba-CartaViva-Emulator!'
    await auth.createUser({ uid, email, password, emailVerified: true })
    if (platform) await auth.setCustomUserClaims(uid, { platformAdmin: true })
    const signIn = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
    }).then(response => response.json())
    assert.ok(signIn.idToken, JSON.stringify(signIn.error))
    return { uid, token: signIn.idToken }
  }

  async function request(account, input) {
    const { action, requestId } = input
    const operationId = keyOf(account.uid, action, requestId)
    for (const collection of ['operations', 'audit', 'accountRegistrations']) documents.add(`${collection}/${operationId}`)
    return fetch(`http://${functionsHost}/${projectId}/${REGION}/platformAction`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${account.token}` },
      body: JSON.stringify({ data: input }),
    }).then(result => result.json())
  }

  async function call(account, input, expectedError) {
    const response = await request(account, input)
    if (expectedError) assert.equal(response.error?.status, expectedError, JSON.stringify(response))
    else assert.equal(response.error, undefined, JSON.stringify(response))
    return response.result
  }

  const [platform, guest] = await Promise.all([
    fixture(platformUid, `registration-admin-${suffix}@test.invalid`, true), fixture(guestUid, guestEmail),
  ])
  const input = { action: 'registerAccount', requestId: 'create-account', email: email.toUpperCase(),
    responsibleName: 'Ana de Prueba', restaurantName: 'Restaurante de prueba' }
  const expectedUid = `account-${keyOf(platform.uid, input.action, input.requestId)}`
  accounts.add(expectedUid)
  documents.add(`applications/${expectedUid}`)
  documents.add(`users/${expectedUid}`)
  await call(guest, input, 'PERMISSION_DENIED')
  await call(platform, { ...input, email: 'correo sin arroba' }, 'INVALID_ARGUMENT')
  await call(platform, { ...input, email: guestEmail, requestId: 'duplicate-account' }, 'ALREADY_EXISTS')
  assert.equal((await auth.getUserByEmail(guestEmail)).uid, guestUid)
  assert.equal((await db.doc(`applications/${guestUid}`).get()).exists, false)

  const outcomes = await Promise.all([call(platform, input), call(platform, input)])
  assert.deepEqual(outcomes, [{ uid: expectedUid, email, status: 'pending' }, { uid: expectedUid, email, status: 'pending' }])
  assert.equal((await auth.getUser(expectedUid)).emailVerified, false)
  const applicant = await db.doc(`applications/${expectedUid}`).get()
  assert.equal(applicant.data().source, 'admin')
  assert.equal(applicant.data().registeredBy, platformUid)
  assert.equal(applicant.data().restaurantName, input.restaurantName)
  assert.equal((await db.doc(`audit/${keyOf(platformUid, input.action, input.requestId)}`).get()).data().action, 'registerAccount')
  const anotherEmail = `registration-other-${suffix}@test.invalid`
  await call(platform, { ...input, email: anotherEmail }, 'ALREADY_EXISTS')
  await assert.rejects(auth.getUserByEmail(anotherEmail), { code: 'auth/user-not-found' })
  await call(platform, { ...input, requestId: 'try-again' }, 'ALREADY_EXISTS')

  const competing = { ...input, requestId: 'competing-registration' }
  const competingUid = `account-${keyOf(platformUid, competing.action, competing.requestId)}`
  accounts.add(competingUid)
  documents.add(`applications/${competingUid}`)
  const competingEmails = [anotherEmail, `registration-competing-${suffix}@test.invalid`]
  const competingOutcomes = await Promise.all(competingEmails.map(email => request(platform, { ...competing, email })))
  const winners = competingOutcomes.filter(({ result }) => result)
  assert.equal(winners.length, 1)
  assert.equal(competingOutcomes.find(({ error }) => error).error.status, 'ALREADY_EXISTS')
  const winnerEmail = winners[0].result.email
  assert.equal((await auth.getUser(competingUid)).email, winnerEmail)
  await assert.rejects(auth.getUserByEmail(competingEmails.find(email => email !== winnerEmail)), { code: 'auth/user-not-found' })

  const planId = `registration-plan-${suffix}`
  const slug = `registration-${suffix}`
  documents.add(`plans/${planId}`)
  documents.add(`menuSlugs/${slug}`)
  approvals.add(expectedUid)
  await db.doc(`plans/${planId}`).set({ name: 'Mensual', price: 20000, periodMonths: 1, modules: ['products'], archived: false })
  const approved = await call(platform, { action: 'approveApplication', requestId: 'approve-account', uid: expectedUid, planId, slug })
  assert.equal(approved.restaurantId, expectedUid)
  assert.equal((await db.doc(`applications/${expectedUid}`).get()).data().source, 'admin')
  assert.equal((await auth.getUser(expectedUid)).emailVerified, false)
})
