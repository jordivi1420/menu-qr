import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { DAY, REGION, keyOf } from '../domain.js'
import { isOrderTable } from '../contract/orders.js'
import { priceOrderLines } from '../orders.js'

const dishes = [
  { id: 'burger', type: 'simple', name: 'Hamburguesa', price: 20000, promoPrice: 18000, available: true,
    modifierGroups: [{ id: 'sauce', name: 'Salsa', min: 1, max: 1, options: [{ id: 'garlic', name: 'Ajo', price: 0 }] },
      { id: 'extras', name: 'Extras', min: 0, max: 1, options: [{ id: 'cheese', name: 'Queso', price: 2500 }] }] },
  { id: 'pizza', type: 'variant', name: 'Pizza hawaiana', available: true,
    attributeGroups: [{ id: 'size', name: 'Tamaño', values: [{ id: 'small', name: 'Personal' }, { id: 'large', name: 'Familiar' }] }],
    variants: [{ id: 'personal', values: { size: 'small' }, price: 28000 }, { id: 'family', values: { size: 'large' }, price: 48000 }] },
  { id: 'combo', type: 'combo', name: 'Combo familiar', price: 42000, available: true,
    comboItems: [{ id: 'included', quantity: 2, options: [{ id: 'pizza-personal', productId: 'pizza', variantId: 'personal' }] }] },
  { id: 'offer', type: 'promotion', name: '2×1 en hamburguesas', available: true,
    promotion: { kind: '2x1', productId: 'burger', active: true } },
]
const line = (productId, extra = {}) => ({ productId, quantity: 1, modifiers: [], comboChoices: [], ...extra })

test('shared product rules produce authoritative order prices and kitchen selections', () => {
  const [burger, pizza, combo, promotion] = priceOrderLines(dishes, [
    line('burger', { quantity: 2, modifiers: [{ groupId: 'sauce', optionIds: ['garlic'] }, { groupId: 'extras', optionIds: ['cheese'] }] }),
    line('pizza', { variantId: 'family' }),
    line('combo', { comboChoices: [{ itemId: 'included', optionId: 'pizza-personal' }] }),
    line('offer'),
  ])
  assert.equal(burger.unitPrice, 20500)
  assert.equal(burger.total, 41000)
  assert.equal(pizza.variantName, 'Familiar')
  assert.equal(pizza.total, 48000)
  assert.equal(combo.comboChoices[0].quantity, 2)
  assert.equal(combo.comboChoices[0].variantId, 'personal')
  assert.equal(combo.total, 42000)
  assert.equal(promotion.total, 18000)
  assert.equal(promotion.promotion.items[0].quantity, 2)
})

test('pricing rejects missing configuration, expired promotions and unavailable products', () => {
  const fails = { code: 'failed-precondition' }
  assert.throws(() => priceOrderLines(dishes, [line('pizza')]), fails)
  assert.throws(() => priceOrderLines(dishes, [line('burger')]), fails)
  assert.throws(() => priceOrderLines(dishes, [line('combo')]), fails)
  const inactive = dishes.map(item => item.id === 'offer' ? { ...item, promotion: { ...item.promotion, endDate: '2020-01-01' } } : item)
  assert.throws(() => priceOrderLines(inactive, [line('offer')]), fails)
  const soldOut = dishes.map(item => item.id === 'burger' ? { ...item, available: false } : item)
  assert.throws(() => priceOrderLines(soldOut, [line('offer')]), fails)
  assert.ok(['1', 'A-3', 'Terraza 4', 'Salón 2'].every(isOrderTable))
  assert.ok(['', '-1', '../mesa', 'Terraza 4\n', 'Punto / otro'].every(value => !isOrderTable(value)))
})

const projectId = process.env.GCLOUD_PROJECT
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST
const functionsHost = process.env.CARTAVIVA_FUNCTIONS_EMULATOR_HOST || '127.0.0.1:5001'
const local = host => /^(?:127\.0\.0\.1|localhost):\d+$/.test(host || '')
const ready = projectId?.startsWith('demo-') && [authHost, firestoreHost, functionsHost].every(local)

test('Firebase handles guest checkout, receipt idempotency and owner-only order lifecycle', { skip: !ready, timeout: 90_000 }, async t => {
  const app = initializeApp({ projectId }, 'orders-emulator-test')
  const db = getFirestore(app)
  const auth = getAuth(app)
  const suffix = randomUUID().slice(0, 8)
  const slug = `checkout-${suffix}`
  const ownerId = `order-owner-${suffix}`
  const strangerId = `order-stranger-${suffix}`
  const plan = db.doc(`plans/${slug}`)
  const restaurant = db.doc(`restaurants/${ownerId}`)
  const reservation = db.doc(`menuSlugs/${slug}`)
  const menu = db.doc(`publicMenus/${slug}`)
  const at = Date.now()
  const operationKeys = []

  async function token(uid) {
    const email = `${uid}@test.invalid`
    const password = 'CartaViva-test-Only!'
    await auth.createUser({ uid, email, password, emailVerified: true })
    const result = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
    }).then(res => res.json())
    assert.ok(result.idToken)
    return result.idToken
  }

  async function call(name, data, { token, error } = {}) {
    const response = await fetch(`http://${functionsHost}/${projectId}/${REGION}/${name}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify({ data }),
    }).then(res => res.json())
    if (error) {
      assert.equal(response.error?.status, error, JSON.stringify(response))
      return response.error
    }
    assert.equal(response.error, undefined, JSON.stringify(response))
    return response.result
  }

  t.after(async () => {
    await Promise.allSettled([db.recursiveDelete(restaurant), plan.delete(), reservation.delete(), menu.delete(),
      auth.deleteUser(ownerId), auth.deleteUser(strangerId), ...operationKeys.flatMap(key => [db.doc(`operations/${key}`).delete(), db.doc(`audit/${key}`).delete()])])
    await deleteApp(app)
  })
  const [owner, stranger] = await Promise.all([token(ownerId), token(strangerId)])
  await Promise.all([plan.set({ modules: ['products'] }), reservation.set({ restaurantId: ownerId }),
    restaurant.set({ slug, status: 'active', planId: plan.id, startsAt: Timestamp.fromMillis(at - DAY), endsAt: Timestamp.fromMillis(at + DAY) }),
    restaurant.collection('members').doc(ownerId).set({ active: true, role: 'owner' })])
  assert.equal((await call('getTableOrderOptions', { slug })).acceptsOrders, false)
  await menu.set({ publishedAt: Timestamp.fromMillis(at), data: { dishes } })
  assert.equal((await call('getTableOrderOptions', { slug })).acceptsOrders, true)

  const create = { slug, table: 'Terraza 4', paymentMethod: 'cash', requestId: randomUUID(), expectedTotal: 89000,
    lines: [line('burger', { quantity: 2, modifiers: [{ groupId: 'sauce', optionIds: ['garlic'] }, { groupId: 'extras', optionIds: ['cheese'] }] }), line('pizza', { variantId: 'family' })] }
  await call('submitTableOrder', { ...create, paymentMethod: 'nequi' }, { error: 'INVALID_ARGUMENT' })
  const mismatch = await call('submitTableOrder', { ...create, expectedTotal: 1 }, { error: 'FAILED_PRECONDITION' })
  assert.deepEqual(mismatch.details, { reason: 'price-changed', total: 89000, unitPrices: [20500, 48000] })
  const [receipt, retry] = await Promise.all([call('submitTableOrder', create), call('submitTableOrder', create)])
  assert.deepEqual(retry, receipt)
  assert.equal(receipt.status, 'pending')
  assert.equal((await restaurant.collection('orders').get()).size, 1)
  await call('submitTableOrder', { ...create, notes: 'Cambió la solicitud' }, { error: 'ALREADY_EXISTS' })

  const order = restaurant.collection('orders').doc(receipt.orderId)
  const orderUrl = `http://${firestoreHost}/v1/projects/${projectId}/databases/(default)/documents/${order.path}`
  const read = token => fetch(orderUrl, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  assert.equal((await read(owner)).status, 403)
  assert.equal((await read(stranger)).status, 403)
  assert.equal((await read()).status, 403)
  const directList = await fetch(`http://${firestoreHost}/v1/projects/${projectId}/databases/(default)/documents/${restaurant.path}:runQuery`, {
    method: 'POST', headers: { Authorization: `Bearer ${owner}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'orders' }], limit: 50 } }),
  })
  assert.equal(directList.status, 403)
  assert.equal((await fetch(orderUrl, { method: 'PATCH', headers: { Authorization: `Bearer ${owner}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { status: { stringValue: 'delivered' } } }) })).status, 403)

  const params = { restaurantId: ownerId, history: false, limit: 50 }
  await call('readTableOrders', params, { error: 'UNAUTHENTICATED' })
  await call('readTableOrders', params, { token: stranger, error: 'PERMISSION_DENIED' })
  await call('readTableOrders', { ...params, limit: 101 }, { token: owner, error: 'INVALID_ARGUMENT' })
  const queue = (await call('readTableOrders', params, { token: owner })).orders
  assert.equal(queue.length, 1)
  assert.equal(queue[0].id, receipt.orderId)
  assert.equal(queue[0].fingerprint, undefined)
  assert.equal(queue[0].lines, undefined)
  assert.ok(Number.isSafeInteger(queue[0].createdAt))
  const detail = (await call('readTableOrders', { restaurantId: ownerId, orderId: receipt.orderId }, { token: owner })).order
  assert.ok(Number.isSafeInteger(detail.history[0].at))
  assert.equal(detail.fingerprint, undefined)
  assert.deepEqual(queue[0], Object.fromEntries(Object.keys(queue[0]).map(key => [key, detail[key]])))

  async function change(patch, token = owner, error) {
    const requestId = randomUUID()
    if (!error) operationKeys.push(keyOf(ownerId, 'updateTableOrder', requestId))
    return call('updateTableOrder', { restaurantId: ownerId, orderId: order.id, requestId, ...patch }, { token, error })
  }
  await change({ status: 'accepted' }, stranger, 'PERMISSION_DENIED')
  await change({ status: 'delivered' }, owner, 'FAILED_PRECONDITION')
  await change({ markPaid: true }, owner, 'FAILED_PRECONDITION')
  for (const status of ['accepted', 'preparing', 'ready', 'delivered']) assert.equal((await change({ status })).status, status)
  assert.equal((await change({ markPaid: true })).paymentStatus, 'paid')
  assert.equal((await order.get()).get('history').length, 6)
  assert.equal((await restaurant.get()).get('ordersRevision'), 6)
  assert.equal((await call('readTableOrders', params, { token: owner })).orders.length, 0)
  assert.equal((await call('readTableOrders', { ...params, history: true }, { token: owner })).orders[0].status, 'delivered')
  await restaurant.update({ status: 'suspended' })
  assert.equal((await call('getTableOrderOptions', { slug })).acceptsOrders, false)
  await call('submitTableOrder', { ...create, requestId: randomUUID() }, { error: 'FAILED_PRECONDITION' })
  await call('readTableOrders', params, { token: owner, error: 'PERMISSION_DENIED' })
})
