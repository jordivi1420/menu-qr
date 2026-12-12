import { useEffect, useId, useRef, useState } from 'react'
import { Banknote, Check, ChevronRight, ClipboardList, Clock3, MapPin, RefreshCw, X } from 'lucide-react'
import { ORDER_STATUSES, ORDER_TRANSITIONS } from '../../functions/contract/orders.js'
import DataTable, { TableStatus } from '../admin/DataTable.jsx'
import { formatPrice, newId } from '../menu-data.js'
import { invoke } from '../saas/firebase.js'
import { toMillis } from '../saas/permissions.js'
import { useTenant } from '../saas/TenantContext.js'
import './restaurant-orders.css'

const batchSize = 50
const maximum = 100
const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' })
const nextActions = {
  accepted: 'Aceptar pedido', preparing: 'Iniciar preparación', ready: 'Marcar listo', delivered: 'Marcar entregado',
}
const statusTones = { pending: 'warning', accepted: 'info', preparing: 'info', ready: 'success', delivered: 'success', cancelled: 'danger' }

function OrderStatus({ status }) {
  return <TableStatus tone={statusTones[status]} dot>{ORDER_STATUSES[status] || 'Estado desconocido'}</TableStatus>
}

function PaymentStatus({ order }) {
  if (order.status === 'cancelled') return <TableStatus>Cancelado</TableStatus>
  return order.paymentStatus === 'paid' ? <TableStatus tone="success">Efectivo recibido</TableStatus>
    : <TableStatus tone="warning">Pendiente de cobro</TableStatus>
}

function OrderTime({ value }) {
  const time = toMillis(value)
  return Number.isFinite(time) ? <time dateTime={new Date(time).toISOString()}>{dateFormat.format(time)}</time> : '—'
}

function useOrderRead(restaurantId, revision, { orderId = '', history = false, size = batchSize, attempt = 0 }) {
  const [state, setState] = useState(null)
  const key = JSON.stringify([restaurantId, orderId, history, size])
  useEffect(() => {
    let current = true
    const input = orderId ? { restaurantId, orderId } : { restaurantId, history, limit: size }
    invoke('readTableOrders', input, { timeout: 15_000 }).then(value => {
      if (current) setState({ ...value, key, revision, attempt })
    }, error => {
      if (current) setState({ key, revision, attempt, error })
    })
    return () => { current = false }
  }, [restaurantId, orderId, history, size, revision, attempt, key])
  if (state?.key !== key) return { loading: true }
  if (state.revision !== revision || state.attempt !== attempt) return state.error ? { loading: true } : { ...state, refreshing: true }
  return state
}

function OrderLines({ lines }) {
  return <ul className="restaurant-order-lines">
    {lines.map((line, index) => <li key={index}>
      <div className="restaurant-order-line-heading">
        <span className="restaurant-order-quantity">{line.quantity} ×</span>
        <div><strong>{line.name}</strong>{line.variantName && <small>{line.variantName}</small>}</div>
        <strong>{formatPrice(line.total)}</strong>
      </div>
      {(line.modifiers.length > 0 || line.comboChoices.length > 0 || line.promotion) && <ul className="restaurant-order-options">
        {line.modifiers.map(group => <li key={group.groupId}>
          <span>{group.name}</span>
          <ul>{group.options.map(option => <li key={option.id}>{option.name}{option.price > 0 && <span> + {formatPrice(option.price)}</span>}</li>)}</ul>
        </li>)}
        {line.comboChoices.map(choice => <li key={choice.itemId}>Incluye {choice.quantity} × {choice.name}</li>)}
        {line.promotion && <li><span>{line.promotion.label || 'Promoción'}</span><ul>{line.promotion.items.map((item, position) =>
          <li key={position}>Incluye {item.quantity} × {item.name}</li>)}</ul></li>}
      </ul>}
    </li>)}
  </ul>
}

function OrderDetails({ restaurantId, orderId, revision, initial, close }) {
  const titleId = useId()
  const dialog = useRef(null)
  const request = useRef(null)
  const inFlight = useRef(false)
  const [attempt, setAttempt] = useState(0)
  const result = useOrderRead(restaurantId, revision, { orderId, attempt })
  const [working, setWorking] = useState(false)
  const [confirmation, setConfirmation] = useState(null)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const order = result.loading ? initial : result.order

  useEffect(() => { if (!dialog.current.open) dialog.current.showModal() }, [])

  async function update(change) {
    if (inFlight.current) return
    const key = JSON.stringify([order.status, order.paymentStatus, change])
    if (request.current?.key !== key) request.current = { key, id: newId() }
    inFlight.current = true
    setWorking(true)
    setError('')
    setFeedback('')
    try {
      await invoke('updateTableOrder', { restaurantId, orderId, requestId: request.current.id, ...change })
      setConfirmation(null)
      setFeedback(change.markPaid ? 'Efectivo registrado.' : `Pedido ${ORDER_STATUSES[change.status].toLowerCase()}.`)
    } catch (failure) {
      setError(failure.message || 'No se pudo actualizar el pedido. Intenta de nuevo.')
    } finally {
      inFlight.current = false
      setWorking(false)
    }
  }

  const transitions = ORDER_TRANSITIONS[order?.status] || []
  const next = transitions.find(status => status !== 'cancelled')
  const canCancel = transitions.includes('cancelled') && order.paymentStatus !== 'paid'
  const canMarkPaid = order?.paymentStatus === 'pending' && !['pending', 'cancelled'].includes(order.status)
  const confirmCancel = confirmation === 'cancelled' && canCancel
  const confirmCash = confirmation === 'paid' && canMarkPaid
  const actionsReady = Boolean(order && !result.loading && !result.error)
  const updating = working || result.refreshing

  return <dialog className="restaurant-order-dialog" ref={dialog} aria-labelledby={titleId} onClose={close}
    onCancel={event => { if (working) event.preventDefault() }}>
    <header className="restaurant-order-dialog-header">
      <div>
        <p>{order ? `Pedido ${order.code}` : 'Detalle del pedido'}</p>
        <h2 id={titleId}>{order ? `Mesa ${order.table}` : 'Pedido no disponible'}</h2>
      </div>
      <button type="button" className="rp-icon-button" aria-label="Cerrar detalle del pedido" onClick={() => dialog.current.close()} disabled={working} autoFocus><X size={21} aria-hidden="true" /></button>
    </header>
    {order && <div className="restaurant-order-dialog-body">
      <dl className="restaurant-order-facts">
        <div><dt>Estado del pedido</dt><dd><OrderStatus status={order.status} /></dd></div>
        <div><dt>Medio de pago</dt><dd><Banknote size={17} aria-hidden="true" /> Efectivo en la mesa</dd></div>
        <div><dt>Estado del pago</dt><dd><PaymentStatus order={order} /></dd></div>
        <div><dt>Recibido</dt><dd><OrderTime value={order.createdAt} /></dd></div>
      </dl>
      {Array.isArray(order.lines) ? <>
        <h3>Productos</h3>
        <OrderLines lines={order.lines} />
        {order.notes && <div className="restaurant-order-note"><h3>Indicaciones de la mesa</h3><p>{order.notes}</p></div>}
      </> : result.loading && <p className="rp-field-hint" role="status">Cargando los productos del pedido…</p>}
      <div className="restaurant-order-total"><span>Total del pedido</span><strong>{formatPrice(order.total)}</strong></div>
      {order.history?.length > 1 && <details className="restaurant-order-history"><summary>Historial del pedido</summary>
        <ol>{order.history.map((event, index) => <li key={index}>
          <span>{event.paymentStatus === 'paid' ? 'Efectivo recibido' : ORDER_STATUSES[event.status]}</span><OrderTime value={event.at} />
        </li>)}</ol>
      </details>}
    </div>}
    <p className="rp-sr-only" role="status">{feedback}</p>
    {(result.error || !result.loading && !order) && <div className="restaurant-order-error">
      <p className="rp-field-error" role="alert">No se pudo consultar este pedido.</p>
      <button type="button" className="rp-button rp-secondary" onClick={() => setAttempt(value => value + 1)}><RefreshCw size={17} aria-hidden="true" /> Reintentar</button>
    </div>}
    {error && <p className="rp-field-error restaurant-order-error" role="alert">{error}</p>}
    {actionsReady && (canCancel || canMarkPaid || next) && <footer className="restaurant-order-dialog-footer">
      {confirmCancel || confirmCash ? <div className="restaurant-order-confirmation">
        <p>{confirmCancel ? 'El pedido quedará cancelado.' : `Confirma que recibiste ${formatPrice(order.total)} en efectivo.`}</p>
        <div className="restaurant-order-actions">
          <button type="button" className="rp-button rp-secondary" onClick={() => { setConfirmation(null); setError('') }} disabled={working} autoFocus>Volver</button>
          <button type="button" className={`rp-button ${confirmCancel ? 'rp-danger' : 'rp-primary'}`} disabled={updating}
            onClick={() => update(confirmCancel ? { status: 'cancelled' } : { markPaid: true })}>
            {working ? 'Guardando…' : confirmCancel ? 'Confirmar cancelación' : 'Confirmar efectivo recibido'}
          </button>
        </div>
      </div> : <div className="restaurant-order-actions">
        {canCancel && <button type="button" className="rp-button rp-text-button restaurant-order-cancel" onClick={() => setConfirmation('cancelled')} disabled={updating}>Cancelar pedido</button>}
        {canMarkPaid && <button type="button" className="rp-button rp-secondary" onClick={() => setConfirmation('paid')} disabled={updating}><Banknote size={17} aria-hidden="true" /> Registrar efectivo</button>}
        {next && <button type="button" className="rp-button rp-primary" onClick={() => update({ status: next })} disabled={updating}><Check size={17} aria-hidden="true" /> {working ? 'Guardando…' : nextActions[next]}</button>}
      </div>}
    </footer>}
  </dialog>
}

export default function RestaurantOrders({ restaurantId }) {
  const revision = useTenant()?.restaurant?.ordersRevision ?? 0
  const [history, setHistory] = useState(false)
  const [size, setSize] = useState(batchSize)
  const [attempt, setAttempt] = useState(0)
  const [selection, setSelection] = useState(null)
  const result = useOrderRead(restaurantId, revision, { history, size, attempt })
  const rows = result.orders || []

  function showQueue(next) {
    setHistory(next)
    setSize(batchSize)
  }

  const columns = [
    { id: 'table', header: 'Mesa', mobile: 'primary', cell: order => <button className="restaurant-order-link" type="button" onClick={() => setSelection(order)}>
      <MapPin size={18} aria-hidden="true" /><span><strong>Mesa {order.table}</strong><small>Pedido {order.code}</small></span><ChevronRight size={16} aria-hidden="true" />
    </button> },
    { id: 'createdAt', header: 'Recibido', cell: order => <OrderTime value={order.createdAt} /> },
    { id: 'status', header: 'Estado', cell: order => <OrderStatus status={order.status} /> },
    { id: 'paymentStatus', header: 'Pago en efectivo', cell: order => <PaymentStatus order={order} /> },
    { id: 'total', header: 'Total', align: 'right', cell: order => <strong className="restaurant-order-price">{formatPrice(order.total)}</strong> },
  ]

  return <section className="restaurant-orders" aria-label="Bandeja de pedidos">
    <div className="restaurant-orders-bar">
      <div className="restaurant-orders-tabs" role="group" aria-label="Lista de pedidos">
        <button type="button" className="rp-button" aria-pressed={!history} onClick={() => showQueue(false)}>En curso</button>
        <button type="button" className="rp-button" aria-pressed={history} onClick={() => showQueue(true)}>Historial</button>
      </div>
      {!result.loading && !result.error && <span className="restaurant-orders-connection" role="status">
        {result.refreshing ? 'Actualizando pedidos…' : 'Actualización en tiempo real'}
      </span>}
    </div>
    {result.error ? <div className="rp-empty" role="alert"><ClipboardList size={28} aria-hidden="true" />
      <h2>No pudimos cargar los pedidos</h2>
      <p>{result.error.code === 'functions/permission-denied' ? 'Tu cuenta no tiene acceso a los pedidos de este restaurante.' : 'Revisa la conexión y vuelve a intentarlo.'}</p>
      <button type="button" className="rp-button rp-secondary" onClick={() => setAttempt(value => value + 1)}><RefreshCw size={17} aria-hidden="true" /> Reintentar</button>
    </div> : <DataTable key={history ? 'history' : 'open'} label={history ? 'Historial de pedidos' : 'Pedidos en curso'} columns={columns}
      rows={rows} loading={result.loading} recordLabel={['pedido', 'pedidos']} emptyState={<div className="restaurant-orders-empty">
        <Clock3 size={24} aria-hidden="true" />
        <strong>{history ? 'Todavía no hay pedidos cerrados' : 'No hay pedidos en curso'}</strong>
        {!history && <p>Los pedidos enviados desde la carta aparecerán aquí.</p>}
      </div>} />}
    {rows.length === size && size < maximum && <button type="button" className="rp-button rp-secondary restaurant-orders-more" onClick={() => setSize(maximum)}>Cargar más pedidos</button>}
    {rows.length === maximum && <p className="rp-field-hint">{history ? 'Se muestran los últimos 100 pedidos cerrados.' : 'Se muestran los 100 pedidos en curso más antiguos.'}</p>}
    {selection && <OrderDetails restaurantId={restaurantId} orderId={selection.id} revision={revision} initial={selection} close={() => setSelection(null)} />}
  </section>
}
