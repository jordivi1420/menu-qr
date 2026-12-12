import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Banknote, Check, CheckCircle2, Minus, Plus, ShoppingBag, Smartphone, Trash2 } from 'lucide-react'
import { ORDER_LIMITS } from '../../functions/contract/orders.js'
import { formatPrice } from '../menu-data.js'
import { useOrderCart } from './cart-context.js'
import { normalizeTable, validTable } from './cart-storage.js'

function CartItems({ cart }) {
  return <section className="order-block" aria-labelledby="order-items-title">
    <div className="order-block-heading"><h2 id="order-items-title">Productos</h2><span>{cart.quantity} {cart.quantity === 1 ? 'producto' : 'productos'}</span></div>
    <ul className="order-lines">
      {cart.lines.map(line => <li key={line.id} className="order-line">
        <div><h3>{line.name}</h3>{line.details.length > 0 && <p>{line.details.join(' · ')}</p>}
          {line.quantity > 1 && <p>{formatPrice(line.unitPrice)} por unidad</p>}</div>
        <strong>{formatPrice(line.unitPrice * line.quantity)}</strong>
        <div className="order-quantity" aria-label={`Cantidad de ${line.name}`}>
          <button type="button" aria-label={`Reducir cantidad de ${line.name}`} disabled={cart.sending || line.quantity === 1}
            onClick={() => cart.setQuantity(line.id, line.quantity - 1)}><Minus size={16} aria-hidden="true" /></button>
          <span aria-live="polite">{line.quantity}</span>
          <button type="button" aria-label={`Aumentar cantidad de ${line.name}`} disabled={cart.sending || !cart.canIncrease || line.quantity === ORDER_LIMITS.lineQuantity}
            onClick={() => cart.setQuantity(line.id, line.quantity + 1)}><Plus size={16} aria-hidden="true" /></button>
        </div>
        <button className="order-remove" type="button" aria-label={`Quitar ${line.name}`} disabled={cart.sending}
          onClick={() => cart.setQuantity(line.id, 0)}><Trash2 size={17} aria-hidden="true" /></button>
      </li>)}
    </ul>
  </section>
}

function Payment() {
  return <section className="order-block" aria-labelledby="order-payment-title">
    <div className="order-block-heading"><h2 id="order-payment-title">Forma de pago</h2></div>
    <div className="order-methods">
      <div className="order-method order-method--selected">
        <Banknote size={22} aria-hidden="true" /><div><strong>Efectivo</strong><span>Pagas en la mesa</span></div><Check size={19} aria-hidden="true" />
      </div>
      <button className="order-method" type="button" disabled><Smartphone size={19} aria-hidden="true" /><span>Nequi</span><small>Próximamente</small></button>
      <button className="order-method" type="button" disabled><Smartphone size={19} aria-hidden="true" /><span>Bre-B</span><small>Próximamente</small></button>
    </div>
  </section>
}

function OrderReceipt({ receipt }) {
  return <div className="order-empty order-receipt">
    <div className="order-receipt-icon"><CheckCircle2 size={31} aria-hidden="true" /></div>
    <h1 tabIndex={-1}>Pedido enviado</h1>
    <p>El restaurante recibió tu solicitud para la mesa <strong>{receipt.table}</strong>.</p>
    <dl><div><dt>Referencia</dt><dd>{receipt.code}</dd></div><div><dt>Total en efectivo</dt><dd>{formatPrice(receipt.total)}</dd></div></dl>
  </div>
}

export default function OrderCheckout() {
  const cart = useOrderCart()
  const [error, setError] = useState('')
  const [tableError, setTableError] = useState('')
  const table = useRef(null)
  const summary = useRef(null)

  useEffect(() => { summary.current?.querySelector('h1')?.focus({ preventScroll: true }) }, [cart.receipt])

  async function submit(event) {
    event.preventDefault()
    if (cart.sending || !cart.lines.length) return
    setError('')
    if (!validTable(cart.table)) {
      setTableError('Escribe el número o el nombre de tu mesa. Por ejemplo, 4 o Terraza 2.')
      table.current?.focus()
      return
    }
    try { await cart.submit() }
    catch (failure) {
      if (failure?.details?.reason === 'price-changed' && cart.updatePrices(failure.details.unitPrices)) {
        setError('El restaurante actualizó los precios. Revisa el nuevo total antes de solicitar el pedido.')
        return
      }
      const knownError = ['functions/invalid-argument', 'functions/failed-precondition', 'functions/resource-exhausted', 'functions/not-found'].includes(failure?.code)
      setError(knownError ? failure.message : 'No pudimos confirmar el pedido. Conserva el carrito y vuelve a intentarlo.')
    }
  }

  return <div ref={summary}>
    {cart.receipt ? <OrderReceipt receipt={cart.receipt} /> : <>
      <div className="order-page-title"><h1 tabIndex={-1}>Tu pedido</h1><p>Revisa el carrito y confirma a qué mesa debe llegar.</p></div>
      {!cart.lines.length ? <div className="order-empty"><ShoppingBag size={29} aria-hidden="true" /><h2>Tu carrito está vacío</h2><p>Agrega los platos que quieres pedir desde la carta.</p></div>
        : <form className="order-layout" onSubmit={submit} noValidate>
          <div className="order-main">
            <CartItems cart={cart} />
            <section className="order-block" aria-labelledby="order-table-title">
              <div className="order-block-heading"><h2 id="order-table-title">Tu mesa</h2></div>
              <label htmlFor="order-table">Número o nombre de mesa</label>
              <input id="order-table" ref={table} placeholder="Ej. 4 o Terraza 2" value={cart.table} disabled={cart.sending}
                required maxLength={ORDER_LIMITS.table} autoComplete="off" aria-invalid={Boolean(tableError)} aria-describedby={tableError ? 'order-table-error' : undefined}
                onBlur={() => cart.setTable(normalizeTable(cart.table))} onChange={event => { cart.setTable(event.target.value); setTableError('') }} />
              {tableError && <p className="order-field-error" id="order-table-error" role="alert">{tableError}</p>}
              <label htmlFor="order-notes">Nota para el restaurante <small>Opcional</small></label>
              <textarea id="order-notes" rows={2} maxLength={ORDER_LIMITS.notes} disabled={cart.sending} value={cart.notes}
                onChange={event => cart.setNotes(event.target.value)} placeholder="Ej. Traer cubiertos adicionales" />
            </section>
          </div>
          <aside className="order-summary">
            <Payment />
            <section className="order-block order-total" aria-label="Resumen del pedido">
              <div><h2>Total</h2><strong>{formatPrice(cart.total)}</strong></div>
              {error && <p className="order-field-error" role="alert">{error}</p>}
              <button className="order-primary" type="submit" disabled={cart.sending}>{cart.sending ? 'Enviando pedido…' : 'Solicitar pedido'}<ArrowRight size={17} aria-hidden="true" /></button>
            </section>
          </aside>
        </form>}
    </>}
  </div>
}
