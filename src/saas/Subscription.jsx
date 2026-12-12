import { useEffect, useState } from 'react'
import { collection, getDocs, limit, orderBy, query, startAfter, where } from 'firebase/firestore'
import { ArrowRight, Upload } from 'lucide-react'
import { formatPrice, STORAGE_KEY } from '../menu-data.js'
import DataTable from '../admin/DataTable.jsx'
import { db } from './firebase.js'
import { formatDate, MODULES, statusLabels } from './permissions.js'
import { useTenant } from './TenantContext.js'
import './subscription.css'

const paymentMethods = { transfer: 'Transferencia', cash: 'Efectivo', other: 'Otro medio' }
const pageSize = 15

function Payments({ id }) {
  const [page, setPage] = useState(0)
  const [cursor, setCursor] = useState([])
  const [result, setResult] = useState({ loading: true })
  useEffect(() => {
    let current = true
    const constraints = [where('restaurantId', '==', id), orderBy('paidAt', 'desc'), limit(pageSize + 1)]
    if (page) constraints.push(startAfter(cursor[page - 1]))
    getDocs(query(collection(db, 'payments'), ...constraints)).then(snapshot => {
      const docs = snapshot.docs.slice(0, pageSize)
      if (current) setResult({ rows: docs.map(doc => ({ ...doc.data(), id: doc.id })), more: snapshot.size > pageSize, last: docs.at(-1) })
    }, () => { if (current) setResult({ error: true }) })
    return () => { current = false }
  }, [id, page, cursor])
  function next() {
    setCursor(previous => [...previous.slice(0, page), result.last])
    setPage(page + 1)
    setResult({ loading: true })
  }
  const columns = [
    { id: 'paidAt', label: 'Fecha', cell: row => formatDate(row.paidAt) },
    { id: 'amount', label: 'Importe', cell: row => formatPrice(row.amount) },
    { id: 'method', label: 'Método', cell: row => paymentMethods[row.method] || 'Otro medio' },
    { id: 'status', label: 'Estado', cell: row => row.status === 'void' ? 'Anulado' : 'Confirmado' },
  ]
  if (result.loading) return <p role="status">Cargando pagos…</p>
  if (result.error) return <p role="alert">No se pudo consultar el historial de pagos.</p>
  return <>
    <DataTable label="Historial de pagos" columns={columns} rows={result.rows} pagination={false} emptyState="Todavía no se han registrado pagos." />
    {(page > 0 || result.more) && <nav className="tenant-page-actions" aria-label="Páginas de pagos">
      <button className="rp-button rp-secondary" type="button" disabled={!page} onClick={() => { setPage(page - 1); setResult({ loading: true }) }}>Anterior</button>
      <button className="rp-button rp-secondary" type="button" disabled={!result.more} onClick={next}>Siguiente</button>
    </nav>}
  </>
}

function readLegacy() {
  try {
    const menu = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return menu?.restaurant && Array.isArray(menu.dishes) && Array.isArray(menu.categories) ? menu : null
  } catch { return null }
}

function Migration({ tenant }) {
  const [legacy] = useState(readLegacy)
  const [open, setOpen] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  if (!legacy || tenant.restaurant.slug !== 'sabor-guajiro' || tenant.entitlements.status !== 'active') return null
  async function migrate(event) {
    event.preventDefault()
    if (confirmation !== tenant.restaurant.slug || busy) return
    setBusy(true)
    try { await tenant.migrate(legacy); setSuccess(true); setError(false); setOpen(false) }
    catch (error) { setError(error.message || 'No pudimos importar la carta.') }
    finally { setBusy(false) }
  }
  return <section className="tenant-subscription__surface">
    <h2>Importar la carta de este navegador</h2>
    {success ? <p role="status">La carta local se importó a {tenant.restaurant.name}.</p> : <>
      <p>Encontramos la carta local de <strong>{legacy.restaurant.name}</strong> con {legacy.dishes.length} productos. La importación la vincula al enlace de {tenant.restaurant.name} y mantiene una copia en este navegador.</p>
      {!open ? <button type="button" className="rp-button rp-secondary" onClick={() => setOpen(true)}><Upload size={17} /> Preparar importación</button> :
        <form className="tenant-migration" onSubmit={migrate}>
          <label>Escribe <strong>{tenant.restaurant.slug}</strong> para confirmar <input value={confirmation} onChange={event => setConfirmation(event.target.value)} required /></label>
          {error && <p role="alert">{error}</p>}
          <div className="tenant-page-actions">
            <button type="button" className="rp-button rp-secondary" onClick={() => setOpen(false)}>Cancelar</button>
            <button className="rp-button rp-primary" disabled={busy || confirmation !== tenant.restaurant.slug}>{busy ? 'Importando…' : 'Importar carta'}</button>
          </div>
        </form>}
    </>}
  </section>
}

export default function Subscription() {
  const tenant = useTenant()
  const { restaurant, plan, entitlements } = tenant
  return <div className="tenant-subscription">
    <section className="tenant-subscription__surface">
      <h2>Plan y vigencia</h2>
      <dl className="tenant-subscription__facts">
        <div><dt>Plan</dt><dd>{plan?.name || 'Pendiente de asignar'}</dd></div>
        <div><dt>Estado</dt><dd>{statusLabels[entitlements.status] || entitlements.status}</dd></div>
        <div><dt>Inicio</dt><dd>{formatDate(restaurant.startsAt)}</dd></div>
        <div><dt>Vencimiento</dt><dd>{formatDate(restaurant.endsAt)}</dd></div>
      </dl>
      {entitlements.status !== 'active' && <p>Tu cuenta está en modo consulta. Aquí puedes revisar la vigencia de tu plan y los pagos registrados.</p>}
      <a className="tenant-inline-link" href={tenant.menuPath}>Abrir carta pública <ArrowRight size={16} /></a>
    </section>
    <section className="tenant-subscription__surface">
      <h2>Módulos de tu cuenta</h2>
      <dl className="tenant-subscription__modules">{Object.entries(MODULES).map(([id, label]) => {
        const permission = entitlements.information[id]
        return <div key={id}><dt>{label}</dt><dd>{permission.enabled ? 'Disponible' : 'Sin acceso'} <small>{permission.source}</small></dd></div>
      })}</dl>
    </section>
    <section className="tenant-subscription__surface"><h2>Historial de pagos</h2><Payments key={restaurant.id} id={restaurant.id} /></section>
    <Migration tenant={tenant} />
  </div>
}
