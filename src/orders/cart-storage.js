import { isOrderTable } from '../../functions/contract/orders.js'

export const normalizeTable = value => String(value ?? '').trim().normalize('NFC').replace(/ +/g, ' ')
export const validTable = value => isOrderTable(normalizeTable(value))

function key(slug) {
  return `cartaviva:pedido:${slug}`
}

export function readCart(slug) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key(slug)))
    if (value && Array.isArray(value.lines)) return value
  } catch { /* An unavailable session still allows ordering on this page. */ }
  return { lines: [], table: '', notes: '', submission: null, receipt: null }
}

export function saveCart(slug, value) {
  try { sessionStorage.setItem(key(slug), JSON.stringify(value)) }
  catch { /* Keep the current order in memory if storage is unavailable. */ }
}

export function orderLine(item) {
  return {
    productId: item.productId,
    ...(item.variantId && { variantId: item.variantId }),
    quantity: item.quantity,
    modifiers: (item.modifiers ?? []).filter(group => group.optionIds.length)
      .map(group => ({ groupId: group.groupId, optionIds: [...group.optionIds].sort() }))
      .sort((left, right) => left.groupId.localeCompare(right.groupId)),
    comboChoices: [...(item.comboChoices ?? [])].sort((left, right) => left.itemId.localeCompare(right.itemId)),
  }
}

export function lineKey(item) {
  const { quantity, ...selection } = orderLine(item)
  return JSON.stringify(selection)
}

export function cartTotals(lines) {
  return lines.reduce(({ quantity, total }, item) => ({
    quantity: quantity + item.quantity,
    total: total + item.unitPrice * item.quantity,
  }), { quantity: 0, total: 0 })
}

export function menuTable(search = window.location.search) {
  const table = normalizeTable(new URLSearchParams(search).get('mesa'))
  return validTable(table) ? table : ''
}
