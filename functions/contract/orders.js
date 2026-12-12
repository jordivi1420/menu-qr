export const ORDER_STATUSES = Object.freeze({
  pending: 'Pendiente',
  accepted: 'Aceptado',
  preparing: 'En preparación',
  ready: 'Listo',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
})

export const ORDER_TRANSITIONS = Object.freeze({
  pending: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['delivered'],
  delivered: [],
  cancelled: [],
})

export const ORDER_LIMITS = Object.freeze({ lines: 20, lineQuantity: 20, totalQuantity: 50, table: 20, notes: 300 })

export function isOrderTable(value) {
  return typeof value === 'string' && value.length <= ORDER_LIMITS.table && /^[\p{L}\p{N}][\p{L}\p{N} -]*$/u.test(value)
}
