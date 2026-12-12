import { useRef, useState } from 'react'
import { ORDER_LIMITS } from '../../functions/contract/orders.js'
import { newId } from '../menu-data.js'
import { invoke } from '../saas/firebase.js'
import { OrderCartContext } from './cart-context.js'
import { cartTotals, lineKey, menuTable, normalizeTable, orderLine, readCart, saveCart } from './cart-storage.js'

export default function OrderCartProvider({ slug, navigate, enabled, children }) {
  const fromLink = menuTable()
  const [cart, setCart] = useState(() => {
    const saved = readCart(slug)
    return fromLink && saved.tableFromLink !== fromLink
      ? { ...saved, table: fromLink, tableFromLink: fromLink, submission: null, receipt: null } : saved
  })
  const current = useRef(cart)
  const submitting = useRef(false)
  const [sending, setSending] = useState(false)
  const { quantity, total } = cartTotals(cart.lines)
  const menuPath = `/menu/${slug}`
  const suffix = fromLink ? `?${new URLSearchParams({ mesa: fromLink })}` : ''
  const checkoutHref = `${menuPath}/checkout${suffix}`

  function update(transform) {
    const next = transform(current.current)
    if (next === current.current) return false
    current.current = next
    saveCart(slug, next)
    setCart(next)
    return true
  }

  function add(item) {
    if (submitting.current || !Number.isSafeInteger(item.unitPrice) || item.unitPrice < 0 || !Number.isInteger(item.quantity) || item.quantity < 1) return false
    return update(previous => {
      const id = lineKey(item)
      const existing = previous.lines.find(line => line.id === id)
      const nextQuantity = (existing?.quantity ?? 0) + item.quantity
      if (nextQuantity > ORDER_LIMITS.lineQuantity || cartTotals(previous.lines).quantity + item.quantity > ORDER_LIMITS.totalQuantity
          || (!existing && previous.lines.length >= ORDER_LIMITS.lines)) return previous
      const line = { ...orderLine(item), id, name: item.name, unitPrice: item.unitPrice, details: item.details || [], quantity: nextQuantity }
      const lines = existing ? previous.lines.map(row => row.id === id ? line : row) : [...previous.lines, line]
      return { ...previous, lines, receipt: null }
    })
  }

  function setQuantity(id, amount) {
    if (submitting.current || !Number.isInteger(amount) || amount < 0 || amount > ORDER_LIMITS.lineQuantity) return
    update(previous => {
      const existing = previous.lines.find(line => line.id === id)
      if (!existing || cartTotals(previous.lines).quantity - existing.quantity + amount > ORDER_LIMITS.totalQuantity) return previous
      const lines = amount ? previous.lines.map(row => row.id === id ? { ...row, quantity: amount } : row)
        : previous.lines.filter(row => row.id !== id)
      return { ...previous, lines }
    })
  }

  function orderRequest() {
    const active = current.current
    const data = { slug, table: normalizeTable(active.table), notes: active.notes.trim(), paymentMethod: 'cash',
      expectedTotal: cartTotals(active.lines).total, lines: active.lines.map(orderLine) }
    const snapshot = JSON.stringify(data)
    const requestId = active.submission?.snapshot === snapshot ? active.submission.requestId : newId()
    if (active.submission?.requestId !== requestId) update(value => ({ ...value, submission: { snapshot, requestId } }))
    return { ...data, requestId }
  }

  function updatePrices(prices) {
    const valid = Array.isArray(prices) && prices.length === current.current.lines.length
      && prices.every(price => Number.isSafeInteger(price) && price >= 0)
    if (!valid) return false
    return update(previous => ({ ...previous, lines: previous.lines.map((line, index) => ({ ...line, unitPrice: prices[index] })) }))
  }

  async function submit() {
    if (submitting.current) return
    submitting.current = true
    setSending(true)
    try {
      const receipt = await invoke('submitTableOrder', orderRequest(), { timeout: 30_000 })
      update(previous => ({ ...previous, lines: [], notes: '', submission: null, receipt }))
    } finally {
      submitting.current = false
      setSending(false)
    }
  }

  const value = {
    ...cart, quantity, total, add, setQuantity, submit, updatePrices, sending,
    canIncrease: quantity < ORDER_LIMITS.totalQuantity,
    setTable: table => update(previous => ({ ...previous, table })),
    setNotes: notes => update(previous => ({ ...previous, notes })),
    openCheckout: () => navigate(checkoutHref),
  }

  return <OrderCartContext.Provider value={enabled ? value : null}>{children}</OrderCartContext.Provider>
}
