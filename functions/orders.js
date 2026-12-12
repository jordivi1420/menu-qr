import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { DomainError, allowedModule, id, integer, keyOf, record, requireThat, slug, text } from './domain.js'
import { ORDER_LIMITS, ORDER_TRANSITIONS, isOrderTable } from './contract/orders.js'
import { getProductPricing, getProductReference, getValidVariants, getVariantPricing, variantLabel } from './contract/products.js'
import { assertPayloadSize } from './menu-payload.js'

function entries(value, label, max) {
  requireThat(Array.isArray(value) && value.length <= max, `${label} exceden el límite permitido.`)
  return value
}

function unique(values, key, label) {
  requireThat(new Set(values.map(key)).size === values.length, `${label} no pueden repetirse.`)
  return values
}

function orderLine(value) {
  const input = record(value, 'El producto del pedido')
  const modifiers = entries(input.modifiers ?? [], 'Los grupos de complementos', 30).map(value => {
    const group = record(value, 'El grupo de complementos')
    const optionIds = entries(group.optionIds, 'Los complementos', 50).map(value => id(value, 'La opción'))
    return { groupId: id(group.groupId, 'El grupo de complementos'), optionIds: unique(optionIds, value => value, 'Los complementos').sort() }
  })
  const comboChoices = entries(input.comboChoices ?? [], 'Los componentes del combo', 50).map(value => {
    const choice = record(value, 'La opción del combo')
    return { itemId: id(choice.itemId, 'El componente'), optionId: id(choice.optionId, 'La opción') }
  })
  return {
    productId: id(input.productId, 'El producto'),
    variantId: input.variantId ? id(input.variantId, 'La presentación') : null,
    quantity: integer(input.quantity, 'La cantidad', 1, ORDER_LIMITS.lineQuantity),
    modifiers: unique(modifiers, item => item.groupId, 'Los grupos').sort((left, right) => left.groupId.localeCompare(right.groupId)),
    comboChoices: unique(comboChoices, item => item.itemId, 'Los componentes').sort((left, right) => left.itemId.localeCompare(right.itemId)),
  }
}

function tableInput(value) {
  const normalized = text(value, 'La mesa', ORDER_LIMITS.table).normalize('NFC').replace(/ +/g, ' ')
  requireThat(isOrderTable(normalized), 'Escribe un identificador de mesa válido, por ejemplo 4, A-3 o Terraza 4.')
  return normalized
}

function orderInput(input) {
  const requestId = id(input.requestId, 'La clave del pedido')
  requireThat(requestId.length >= 16, 'La clave del pedido no es válida.')
  requireThat(input.paymentMethod === 'cash', 'Por ahora, el pedido se paga en efectivo en la mesa.')
  const lines = entries(input.lines, 'Los productos del pedido', ORDER_LIMITS.lines).map(orderLine)
  requireThat(lines.length && lines.reduce((sum, line) => sum + line.quantity, 0) <= ORDER_LIMITS.totalQuantity,
    `Agrega entre 1 y ${ORDER_LIMITS.totalQuantity} unidades para solicitar un pedido.`)
  return {
    slug: slug(input.slug), requestId, lines,
    table: tableInput(input.table), notes: text(input.notes, 'La nota', ORDER_LIMITS.notes, { required: false }),
    expectedTotal: integer(input.expectedTotal, 'El total mostrado', 0, Number.MAX_SAFE_INTEGER),
  }
}

function selectedModifiers(product, input) {
  const groups = product.modifierGroups || []
  requireThat(input.every(selection => groups.some(group => group.id === selection.groupId)),
    `Cambió la configuración de complementos de «${product.name}». Revisa tu carrito.`, 'failed-precondition')
  return groups.flatMap(group => {
    const ids = input.find(item => item.groupId === group.id)?.optionIds || []
    requireThat(ids.length >= group.min && ids.length <= group.max,
      `Completa los complementos requeridos en «${group.name}» de «${product.name}».`, 'failed-precondition')
    if (!ids.length) return []
    const options = ids.map(id => {
      const option = group.options.find(option => option.id === id)
      requireThat(option && option.available !== false, `Un complemento de «${product.name}» está agotado o ya no existe.`, 'failed-precondition')
      return { id, name: option.name, price: option.price }
    })
    return [{ groupId: group.id, name: group.name, options }]
  })
}

function selectedComboChoices(product, products, input) {
  const items = product.type === 'combo' ? product.comboItems : []
  requireThat(input.length === items.length, `Confirma qué incluye «${product.name}».`, 'failed-precondition')
  return items.map(item => {
    const selected = input.find(choice => choice.itemId === item.id)
    const option = item.options.find(option => option.id === selected?.optionId)
    const reference = option && getProductReference(products, option.productId, option.variantId)
    requireThat(reference?.available, `Una opción del combo «${product.name}» está agotada o ya no existe.`, 'failed-precondition')
    return { itemId: item.id, optionId: option.id, productId: option.productId, name: reference.name, quantity: item.quantity,
      ...(option.variantId && { variantId: option.variantId }) }
  })
}

function promotionSnapshot(product, pricing) {
  const kind = product.promotion.kind
  const sources = [[pricing.reference, kind === '2x1' ? 2 : kind === '3x2' ? 3 : 1]]
  if (pricing.gift) sources.push([pricing.gift, 1])
  return { label: pricing.label, items: sources.map(([reference, quantity]) => ({
    productId: reference.product.id, name: reference.name, quantity,
    ...(reference.variant && { variantId: reference.variant.id }),
  })) }
}

export function priceOrderLines(products, lines, now = Date.now()) {
  const date = new Date(now)
  return lines.map(line => {
    const product = products.find(({ id }) => id === line.productId)
    requireThat(product, 'Un producto del carrito ya no está en la carta. Revisa tu pedido.', 'failed-precondition')
    const pricing = getProductPricing(product, products, date)
    requireThat(pricing.available && pricing.priceAvailable, `«${product.name}» está agotado o ya no está disponible.`, 'failed-precondition')
    const variant = line.variantId && product.type === 'variant' ? getValidVariants(product).find(({ id }) => id === line.variantId) : null
    requireThat(product.type === 'variant' ? variant && getVariantPricing(variant).available : !line.variantId,
      `Selecciona una presentación disponible para «${product.name}».`, 'failed-precondition')
    const modifiers = selectedModifiers(product, line.modifiers)
    const comboChoices = selectedComboChoices(product, products, line.comboChoices)
    const basePrice = variant ? getVariantPricing(variant).price : pricing.price
    const extrasPrice = modifiers.flatMap(group => group.options).reduce((sum, option) => sum + option.price, 0)
    const unitPrice = basePrice + extrasPrice
    return { productId: product.id, name: product.name, quantity: line.quantity, basePrice, extrasPrice,
      unitPrice, total: unitPrice * line.quantity, modifiers, comboChoices,
      ...(variant && { variantId: variant.id, variantName: variantLabel(product, variant) }),
      ...(product.type === 'promotion' && { promotion: promotionSnapshot(product, pricing) }),
    }
  })
}

async function publishedRestaurant(db, reader, menuSlug, { optionsOnly = false } = {}) {
  const menuRef = db.collection('publicMenus').doc(menuSlug)
  const reservationRef = db.collection('menuSlugs').doc(menuSlug)
  const [menu, reservation] = optionsOnly
    ? await reader.getAll(menuRef, reservationRef, { fieldMask: ['publishedAt', 'restaurantId'] })
    : await reader.getAll(menuRef, reservationRef)
  const restaurantId = reservation.get('restaurantId')
  if (!restaurantId) return null
  const ref = db.collection('restaurants').doc(restaurantId)
  const [account] = await reader.getAll(ref)
  const restaurant = account.data()
  if (!restaurant || restaurant.slug !== menuSlug) return null
  let acceptsOrders = false
  if (menu.exists && restaurant.planId) {
    const [plan] = await reader.getAll(db.collection('plans').doc(restaurant.planId))
    acceptsOrders = Boolean(allowedModule(restaurant, plan.data(), 'products', Date.now()))
  }
  return { ref, menu, acceptsOrders }
}

export async function getTableOrderOptions(db, input) {
  const { acceptsOrders = false } = await publishedRestaurant(db, db, slug(input.slug), { optionsOnly: true }) || {}
  return { acceptsOrders }
}

function receipt(orderId, order) {
  const { code, table, total, status, paymentMethod } = order
  return { orderId, code, table, total, status, paymentMethod }
}

const ORDER_WINDOW = 60_000

function limitOrders(snapshot, now, limit, message) {
  const window = Math.floor(now / ORDER_WINDOW)
  const count = snapshot.get('window') === window ? snapshot.get('count') : 0
  requireThat(count < limit, message, 'resource-exhausted')
  return { window, count: count + 1 }
}

export async function submitTableOrder(db, input) {
  const request = orderInput(input)
  assertPayloadSize(request)
  const fingerprint = keyOf(request)
  return db.runTransaction(async tx => {
    const published = await publishedRestaurant(db, tx, request.slug)
    requireThat(published, 'La carta no está disponible.', 'not-found')
    const { ref, menu } = published
    const orderRef = ref.collection('orders').doc(keyOf(request.slug, request.requestId))
    const existing = await tx.get(orderRef)
    if (existing.exists) {
      requireThat(existing.get('fingerprint') === fingerprint, 'Esta clave ya se usó para otro pedido.', 'already-exists')
      return receipt(orderRef.id, existing.data())
    }
    requireThat(published.acceptsOrders, 'El restaurante no recibe pedidos desde esta carta en este momento.', 'failed-precondition')

    const now = Date.now()
    const lines = priceOrderLines(menu.get('data.dishes') || [], request.lines, now)
    const total = lines.reduce((sum, line) => sum + line.total, 0)
    if (total !== request.expectedTotal) throw new DomainError('failed-precondition', 'El precio cambió. Revisa el total actualizado antes de solicitar el pedido.', {
      reason: 'price-changed', total, unitPrices: lines.map(line => line.unitPrice),
    })

    const limits = ref.collection('orderLimits')
    const tableLimit = limits.doc(keyOf(request.table.toLocaleLowerCase('es')))
    const restaurantLimit = limits.doc('all-tables')
    const [tableWindow, restaurantWindow] = await tx.getAll(tableLimit, restaurantLimit)
    const tableCount = limitOrders(tableWindow, now, 4, 'Ya se enviaron varios pedidos desde esta mesa. Espera un minuto antes de solicitar otro.')
    const restaurantCount = limitOrders(restaurantWindow, now, 60, 'El restaurante está recibiendo muchos pedidos. Intenta de nuevo en un minuto.')
    const at = Timestamp.fromMillis(now)
    const order = { fingerprint, code: orderRef.id.slice(0, 8).toUpperCase(), table: request.table, notes: request.notes,
      lines, total, currency: 'COP', status: 'pending', paymentMethod: 'cash', paymentStatus: 'pending',
      createdAt: at, updatedAt: at, history: [{ status: 'pending', at }],
    }
    assertPayloadSize(order)
    tx.set(tableLimit, tableCount)
    tx.set(restaurantLimit, restaurantCount)
    tx.create(orderRef, order)
    tx.update(ref, { ordersRevision: FieldValue.increment(1) })
    return receipt(orderRef.id, order)
  })
}

async function managedOrders(db, tx, actor, restaurantId, now) {
  const ref = db.collection('restaurants').doc(restaurantId)
  const [restaurant, member] = await tx.getAll(ref, ref.collection('members').doc(actor.uid))
  requireThat(restaurant.exists && member.get('active') === true && member.get('role') === 'owner',
    'No tienes permiso para gestionar los pedidos de este restaurante.', 'permission-denied')
  const account = restaurant.data()
  const plan = await tx.get(db.collection('plans').doc(id(account.planId, 'El plan')))
  requireThat(allowedModule(account, plan.data(), 'products', now), 'Los pedidos están deshabilitados para este restaurante.', 'permission-denied')
  return ref
}

function serializeOrder(snapshot) {
  const { fingerprint, createdAt, updatedAt, paidAt, history, ...order } = snapshot.data()
  return { ...order, id: snapshot.id, createdAt: createdAt.toMillis(), updatedAt: updatedAt.toMillis(),
    ...(paidAt && { paidAt: paidAt.toMillis() }), history: history.map(({ at, ...change }) => ({ ...change, at: at.toMillis() })),
  }
}

function summarizeOrder(snapshot) {
  const { code, table, total, status, paymentStatus, createdAt } = snapshot.data()
  return { id: snapshot.id, code, table, total, status, paymentStatus, createdAt: createdAt.toMillis() }
}

const openStatuses = ['pending', 'accepted', 'preparing', 'ready']
const pastStatuses = ['delivered', 'cancelled']

export async function readTableOrders(db, actor, input) {
  const restaurantId = id(input.restaurantId, 'El restaurante')
  const orderId = input.orderId === undefined ? null : id(input.orderId, 'El pedido')
  const history = input.history ?? false
  requireThat(typeof history === 'boolean', 'Selecciona una vista de pedidos válida.')
  const limit = integer(input.limit ?? 50, 'La cantidad de pedidos', 1, 100)
  return db.runTransaction(async tx => {
    const ref = await managedOrders(db, tx, actor, restaurantId, Date.now())
    const orders = ref.collection('orders')
    if (orderId) {
      const order = await tx.get(orders.doc(orderId))
      requireThat(order.exists, 'El pedido ya no está disponible.', 'not-found')
      return { order: serializeOrder(order) }
    }
    const result = await tx.get(orders.where('status', 'in', history ? pastStatuses : openStatuses)
      .orderBy('createdAt', history ? 'desc' : 'asc').limit(limit)
      .select('code', 'table', 'total', 'status', 'paymentStatus', 'createdAt'))
    return { orders: result.docs.map(summarizeOrder) }
  }, { readOnly: true })
}

export async function updateTableOrder({ db, tx, actor, now }, input) {
  const restaurantId = id(input.restaurantId, 'El restaurante')
  const orderId = id(input.orderId, 'El pedido')
  const status = input.status ?? null
  const markPaid = input.markPaid ?? false
  requireThat((status && Object.hasOwn(ORDER_TRANSITIONS, status) || markPaid === true) && typeof markPaid === 'boolean', 'Selecciona una acción válida para el pedido.')
  requireThat(!status || Object.hasOwn(ORDER_TRANSITIONS, status), 'Selecciona un estado válido.')
  const ref = await managedOrders(db, tx, actor, restaurantId, now)
  const order = await tx.get(ref.collection('orders').doc(orderId))
  requireThat(order.exists, 'El pedido ya no está disponible.', 'not-found')
  const current = order.data()
  const nextStatus = status || current.status
  const statusChanged = current.status !== nextStatus
  const paymentChanged = markPaid && current.paymentStatus !== 'paid'
  requireThat(!statusChanged || ORDER_TRANSITIONS[current.status]?.includes(nextStatus),
    'El pedido cambió de estado. Revisa su estado actual.', 'failed-precondition')
  requireThat(nextStatus !== 'cancelled' || current.paymentStatus !== 'paid',
    'El pedido ya fue cobrado. Resuelve el cobro con el cliente antes de cancelar.', 'failed-precondition')
  requireThat(!paymentChanged || !['pending', 'cancelled'].includes(nextStatus),
    'Acepta el pedido antes de registrar el efectivo.', 'failed-precondition')

  const nextPayment = paymentChanged ? 'paid' : current.paymentStatus
  if (!statusChanged && !paymentChanged) return { orderId, status: nextStatus, paymentStatus: nextPayment, skipAudit: true }
  const at = Timestamp.fromMillis(now)
  const history = [...current.history]
  if (statusChanged) history.push({ status: nextStatus, at, actorUid: actor.uid })
  if (paymentChanged) history.push({ paymentStatus: nextPayment, at, actorUid: actor.uid })
  tx.update(order.ref, { status: nextStatus, paymentStatus: nextPayment, updatedAt: at, history,
    ...(paymentChanged && { paidAt: at }) })
  tx.update(ref, { ordersRevision: FieldValue.increment(1) })
  return { restaurantId, orderId, status: nextStatus, paymentStatus: nextPayment,
    details: { orderId, previousStatus: current.status, status: nextStatus, paymentStatus: nextPayment } }
}
