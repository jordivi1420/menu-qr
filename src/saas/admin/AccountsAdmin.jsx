import { useState } from 'react'
import { ArrowLeft, ExternalLink, Plus } from 'lucide-react'
import CurrencyInput from '../../admin/CurrencyInput.jsx'
import { TableActions } from '../../admin/DataTable.jsx'
import { formatPrice } from '../../menu-data.js'
import { MODULES } from '../permissions.js'
import { ActionDialog, Button, ErrorNotice, Field, Loading, PageTable, Panel, Status } from './AdminControls.jsx'
import { dateField, dateMillis, formatAdminDate, loadAdminDoc, matchesSearch, methods, platformAction, subscriptionStatus, throughDate, useAdminData, useAdminPage } from './admin-data.js'
import { ModuleExceptions, PlanField, readOverrides, readWindow, WindowFields } from './AccessAdmin.jsx'

const accountStates = { active: 'Activas', expiring: 'Próximas a vencer', scheduled: 'Programadas', expired: 'Vencidas', suspended: 'Suspendidas', archived: 'Archivadas' }
const stateMatches = (restaurant, status) => !status || subscriptionStatus(restaurant) === status || status === 'active' && subscriptionStatus(restaurant) === 'expiring'
const throughField = (timestamp) => {
  const millis = dateMillis(timestamp)
  return Number.isFinite(millis) ? dateField(new Date(millis - 1)) : ''
}

function PlanFilter({ plans, value, onChange }) {
  return <Field label="Plan"><select value={value} onChange={(event) => onChange(event.target.value)}><option value="">Todos</option>
    {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
  </select></Field>
}

export function RestaurantsAdmin({ revision, initial, plans, openRestaurant, renewals = false }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(initial.status || '')
  const [planId, setPlanId] = useState('')
  const [through, setThrough] = useState('')
  const page = useAdminPage('restaurants', [search, status, planId, through], revision, {
    filters: planId ? [['planId', '==', planId]] : [],
    match: search || status || through ? (item) => stateMatches(item, status) && matchesSearch(search, item.name, item.responsibleName, item.email)
      && (!through || (throughField(item.endsAt) && throughField(item.endsAt) <= through)) : undefined,
  })
  return <Panel>
    <div className="pa-filters"><Field label="Buscar restaurante"><input type="search" placeholder="Nombre, responsable o correo" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
      <PlanFilter plans={plans} value={planId} onChange={setPlanId} />
      <Field label="Estado"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option>
        {Object.entries(accountStates).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
      </select></Field>
      {renewals && <Field label="Vence hasta"><input type="date" value={through} onChange={(event) => setThrough(event.target.value)} /></Field>}</div>
    <PageTable result={page} label={renewals ? 'Suscripciones' : 'Restaurantes'} columns={[
      { id: 'name', header: 'Restaurante', mobile: 'primary', cell: (item) => <button type="button" className="pa-table-link" onClick={() => openRestaurant(item.id)}>{item.name}</button> },
      { id: 'responsibleName', header: 'Responsable', cell: (item) => <>{item.responsibleName}<small className="pa-table-secondary">{item.email}</small></> },
      { id: 'planId', header: 'Plan', cell: (item) => plans.find((plan) => plan.id === item.planId)?.name || 'Sin plan' },
      { id: 'endsAt', header: 'Vigente hasta', cell: (item) => throughDate(item.endsAt) },
      { id: 'status', header: 'Estado', cell: (item) => <Status status={subscriptionStatus(item)} /> },
    ]} actions={(item) => <Button onClick={() => openRestaurant(item.id)}>Gestionar</Button>} />
  </Panel>
}

const operations = {
  updateRestaurant: ['Editar datos', 'Guardar datos', 'El nombre y el responsable se actualizarán. La dirección pública conserva su identificador.'],
  setPlan: ['Cambiar plan', 'Aplicar plan', 'El nuevo plan entra en vigor de inmediato con la fecha del servidor. La fecha de vencimiento se conserva.'],
  setOverrides: ['Ajustar módulos', 'Guardar excepciones', 'La vigencia de la cuenta se aplica antes de calcular los módulos habilitados.'],
  activate: ['Activar suscripción', 'Activar', 'Define la nueva vigencia de la cuenta.'],
  renew: ['Renovar suscripción', 'Renovar', 'Si la cuenta está vigente, el nuevo período se suma al vencimiento actual. Si venció, se usa la fecha de inicio indicada.'],
  suspend: ['Suspender acceso', 'Suspender', 'El restaurante podrá consultar su cuenta y sus pagos. La última carta publicada sigue en línea.'],
  reactivate: ['Reactivar acceso', 'Reactivar', 'El restaurante recuperará sus módulos si la suscripción conserva vigencia.'],
  archiveRestaurant: ['Archivar cuenta', 'Archivar', 'Se limita el acceso de la cuenta. La última carta publicada sigue en línea.'],
  restoreRestaurant: ['Restaurar cuenta', 'Restaurar', 'La cuenta vuelve al directorio. El acceso a los módulos depende de la vigencia y su estado de suscripción.'],
  withdrawMenu: ['Retirar carta pública', 'Retirar carta pública', 'Los clientes dejarán de ver la carta al abrir el enlace o escanear el QR. Los datos del restaurante se conservan.'],
}

function RestaurantAction({ action, restaurant, plans, active, close, changed }) {
  const [title, label, description] = operations[action]
  const plan = plans.find(({ id }) => id === restaurant.planId)
  const requiresReason = ['suspend', 'archiveRestaurant', 'restoreRestaurant', 'withdrawMenu'].includes(action)
  const dangerous = ['suspend', 'archiveRestaurant', 'withdrawMenu'].includes(action)
  return <ActionDialog title={title} description={description} label={label} close={close} complete={changed} dangerous={dangerous}
    run={(form, requestId) => {
      const fields = { restaurantId: restaurant.id }
      if (action === 'updateRestaurant') Object.assign(fields, { name: form.get('name').trim(), responsibleName: form.get('responsibleName').trim(), email: form.get('email').trim() })
      if (action === 'setPlan') fields.planId = form.get('planId')
      if (action === 'setOverrides') fields.overrides = readOverrides(form)
      if (action === 'activate' || action === 'renew') Object.assign(fields, readWindow(form))
      if (requiresReason) fields.reason = form.get('reason').trim()
      if (action === 'archiveRestaurant' || action === 'restoreRestaurant') fields.archived = action === 'archiveRestaurant'
      return platformAction(action === 'restoreRestaurant' ? 'archiveRestaurant' : action, fields, requestId)
    }}>
    {action === 'updateRestaurant' && <>
      <Field label="Nombre del restaurante"><input required name="name" maxLength={120} defaultValue={restaurant.name} /></Field>
      <Field label="Responsable"><input required name="responsibleName" maxLength={120} defaultValue={restaurant.responsibleName} /></Field>
      <Field label="Correo de contacto" hint="El correo con el que inicia sesión el responsable se gestiona en su cuenta." wide>
        <input type="email" required name="email" maxLength={254} defaultValue={restaurant.email} />
      </Field>
    </>}
    {action === 'setPlan' && <PlanField plans={plans} value={restaurant.planId} />}
    {action === 'setOverrides' && <ModuleExceptions value={restaurant.overrides} plan={plan} accessible={active} />}
    {action === 'activate' && <WindowFields />}
    {action === 'renew' && <WindowFields periods renewal />}
    {requiresReason && <Field label="Motivo" wide><textarea name="reason" rows={3} minLength={3} maxLength={500} required autoFocus /></Field>}
  </ActionDialog>
}

function PaymentEditor({ restaurant, close, changed }) {
  const [amount, setAmount] = useState('')
  const [renew, setRenew] = useState(false)
  return <ActionDialog title="Registrar pago" description={`Pago recibido de ${restaurant.name}.`} label={renew ? 'Registrar pago y renovar' : 'Registrar pago'}
    close={close} complete={changed} disabled={Number(amount) <= 0} run={(form, requestId) => platformAction('recordPayment', {
      restaurantId: restaurant.id, amount: Number(amount), paidOn: form.get('paidOn'), method: form.get('method'),
      reference: form.get('reference').trim(), notes: form.get('notes').trim(), ...(renew && { renew: readWindow(form) }),
    }, requestId)}>
    <Field label="Monto recibido en COP"><CurrencyInput value={amount} onValueChange={setAmount} required autoFocus /></Field>
    <Field label="Fecha del pago"><input name="paidOn" type="date" defaultValue={dateField()} max={dateField()} required /></Field>
    <Field label="Método"><select name="method">{Object.entries(methods).map(([key, text]) => <option value={key} key={key}>{text}</option>)}</select></Field>
    <Field label="Referencia" hint="Opcional"><input name="reference" maxLength={160} /></Field>
    <Field label="Observación" hint="Opcional" wide><textarea name="notes" maxLength={500} rows={3} /></Field>
    <label className="pa-field--wide pa-check pa-callout"><input type="checkbox" checked={renew} onChange={(event) => setRenew(event.target.checked)} />Renovar suscripción con este pago</label>
    {renew && <WindowFields periods renewal />}
  </ActionDialog>
}

function PaymentVoid({ payment, restaurant, close, changed }) {
  const renewal = payment.renewal
  const live = useAdminData(() => restaurant || (renewal ? loadAdminDoc('restaurants', payment.restaurantId) : null), [restaurant, payment.restaurantId, renewal])
  const canRestore = live.data?.lastRenewalId === payment.id
  return <ActionDialog title="Anular pago" description={`Se anulará el registro de ${formatPrice(payment.amount)} del ${formatAdminDate(payment.paidAt)}. La anulación quedará en el historial.`}
    label="Confirmar anulación" close={close} complete={changed} dangerous run={(form, requestId) => platformAction('voidPayment', {
      paymentId: payment.id, reason: form.get('reason').trim(), ...(renewal && { restoreVigency: form.get('vigency') === 'restore' }),
    }, requestId)}>
    <Field label="Motivo" wide><textarea name="reason" rows={3} minLength={3} maxLength={500} required autoFocus /></Field>
    {renewal && <><p className="pa-callout pa-field--wide">El vencimiento cambió del {throughDate(renewal.previousEndsAt)} al {throughDate(renewal.endsAt)}. {live.loading ? 'Comprobando la vigencia actual.' : canRestore ? '' : 'La vigencia actual se conservará.'}</p>
      <Field label="Efecto sobre la vigencia" wide><select name="vigency" defaultValue="" required>
        <option value="" disabled>Elegir el efecto de la anulación</option><option value="keep">Conservar la vigencia actual</option>
        <option value="restore" disabled={!canRestore}>Restaurar el vencimiento previo</option>
      </select></Field>
    </>}
  </ActionDialog>
}

function ChoosePaymentRestaurant({ revision, close, choose }) {
  const [search, setSearch] = useState('')
  const result = useAdminPage('restaurants', [search], revision, { match: (item) => item.status !== 'archived' && matchesSearch(search, item.name, item.email, item.responsibleName) })
  return <ActionDialog title="Seleccionar restaurante" close={close} wide readOnly>
    <Field label="Buscar restaurante" wide><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
    <div className="pa-field--wide"><PageTable label="Restaurantes para registrar un pago" result={result} columns={[
      { id: 'name', header: 'Restaurante', mobile: 'primary', cell: (item) => <><strong>{item.name}</strong><small className="pa-table-secondary">{item.email}</small></> },
      { id: 'status', header: 'Estado', cell: (item) => <Status status={subscriptionStatus(item)} /> },
    ]} actions={(item) => <Button onClick={() => choose(item)}>Elegir</Button>} /></div>
  </ActionDialog>
}

export function PaymentsAdmin({ revision, initial = {}, plans, changed, restaurant, openRestaurant }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(initial.status || '')
  const [planId, setPlanId] = useState('')
  const [from, setFrom] = useState(initial.from || '')
  const [to, setTo] = useState(initial.to || '')
  const [payment, setPayment] = useState(null)
  const [create, setCreate] = useState(null)
  const [choose, setChoose] = useState(false)
  const filter = restaurant ? [['restaurantId', '==', restaurant.id]] : planId ? [['planId', '==', planId]] : []
  const result = useAdminPage('payments', [restaurant?.id, search, status, planId, from, to], revision, {
    filters: filter,
    match: search || status || from || to ? (item) => {
      const millis = dateMillis(item.paidAt)
      const day = Number.isFinite(millis) ? dateField(new Date(millis)) : ''
      return matchesSearch(search, item.restaurantName, item.restaurantId, item.reference) && (!status || item.status === status)
        && (!from || day >= from) && (!to || day <= to)
    } : undefined,
  })
  const columns = [
    ...(!restaurant ? [{ id: 'restaurantId', header: 'Restaurante', mobile: 'primary', cell: (item) => <button type="button" className="pa-table-link" onClick={() => openRestaurant(item.restaurantId)}>{item.restaurantName || item.restaurantId}</button> }] : []),
    { id: 'amount', header: 'Monto', cell: (item) => <strong>{formatPrice(item.amount)}</strong> },
    { id: 'paidAt', header: 'Fecha', cell: (item) => formatAdminDate(item.paidAt) },
    { id: 'method', header: 'Método', cell: (item) => <>{methods[item.method] || item.method}{item.reference && <small className="pa-table-secondary">{item.reference}</small>}</> },
    { id: 'status', header: 'Estado', cell: (item) => <><Status status={item.status} />{item.renewal && <small className="pa-table-secondary">Con renovación</small>}</> },
  ]
  return <Panel title={restaurant ? 'Pagos' : 'Registro de pagos'} action={<Button kind="primary" onClick={() => restaurant ? setCreate(restaurant) : setChoose(true)}><Plus size={16} />Registrar pago</Button>}>
    {!restaurant && <div className="pa-filters"><Field label="Restaurante o referencia"><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
      <PlanFilter plans={plans} value={planId} onChange={setPlanId} />
      <Field label="Estado"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option><option value="confirmed">Confirmados</option><option value="void">Anulados</option></select></Field>
      <Field label="Pagos desde"><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
      <Field label="Pagos hasta"><input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></Field></div>}
    <PageTable label="Pagos" result={result} columns={columns} actions={(item) => <TableActions label={`Acciones del pago de ${formatPrice(item.amount)}`} items={[
      ...(item.status !== 'void' ? [{ label: 'Anular pago', danger: true, onSelect: () => setPayment(item) }] : []),
      { label: 'Ver registro', onSelect: () => setPayment({ ...item, inspect: true }) },
    ]} />} />
    {choose && <ChoosePaymentRestaurant revision={revision} close={() => setChoose(false)} choose={(item) => { setChoose(false); setCreate(item) }} />}
    {create && <PaymentEditor restaurant={create} close={() => setCreate(null)} changed={changed} />}
    {payment?.inspect ? <ActionDialog title="Registro del pago" readOnly close={() => setPayment(null)}>
      <dl className="pa-facts pa-field--wide"><div><dt>Monto</dt><dd>{formatPrice(payment.amount)}</dd></div><div><dt>Medio y referencia</dt><dd>{methods[payment.method]} {payment.reference || ''}</dd></div>
        <div><dt>Observación</dt><dd>{payment.notes || 'Sin observación'}</dd></div><div><dt>Estado</dt><dd><Status status={payment.status} /></dd></div>
        {payment.renewal && <div><dt>Último día de la renovación</dt><dd>{throughDate(payment.renewal.endsAt)}</dd></div>}
      </dl>
    </ActionDialog> : payment && <PaymentVoid payment={payment} restaurant={restaurant} close={() => setPayment(null)} changed={changed} />}
  </Panel>
}

const activityLabels = {
  registerAccount: 'Registro de usuario', approveApplication: 'Aprobación de solicitud', rejectApplication: 'Rechazo de solicitud', savePlan: 'Actualización de plan',
  archivePlan: 'Cambio de disponibilidad del plan', updateRestaurant: 'Edición del restaurante', setPlan: 'Cambio de plan', setOverrides: 'Cambio de módulos',
  activate: 'Activación', renew: 'Renovación', suspend: 'Suspensión', reactivate: 'Reactivación', archiveRestaurant: 'Cambio de archivo',
  recordPayment: 'Registro de pago', voidPayment: 'Anulación de pago', saveTemplate: 'Guardado de plantilla', publishTemplate: 'Publicación de plantilla',
  archiveTemplate: 'Archivo de plantilla', updateBuiltinTemplate: 'Edición de plantilla incluida', publishMenu: 'Publicación de carta', withdrawMenu: 'Retirada de carta', migrateLocal: 'Migración de carta',
}

const changeLabels = { reason: 'Motivo', amount: 'Monto', price: 'Precio', name: 'Nombre', restaurantName: 'Restaurante', planId: 'Plan',
  modules: 'Módulos', status: 'Estado', archived: 'Archivado', startsAt: 'Inicio', endsAt: 'Vencimiento', overrides: 'Excepciones de módulos',
  previousPlanId: 'Plan anterior', method: 'Método', restoreVigency: 'Restauró la vigencia', templateId: 'Plantilla', versionId: 'Versión' }

function displayChange(key, value) {
  if (key === 'amount' || key === 'price') return formatPrice(value)
  if (key.endsWith('At') && Number.isFinite(dateMillis(value))) return formatAdminDate(value, true)
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (Array.isArray(value)) return value.map((entry) => MODULES[entry] || String(entry)).join(', ') || 'Sin valores'
  if (key === 'overrides' && typeof value === 'object' && value) return Object.entries(value).map(([id, enabled]) => `${MODULES[id] || id}: ${enabled ? 'habilitado' : 'deshabilitado'}`).join(' · ') || 'Sin excepciones'
  if (typeof value === 'object' && value !== null) return JSON.stringify(value).slice(0, 600)
  return value ?? '—'
}

export function ActivityAdmin({ revision, restaurant, openRestaurant }) {
  const [search, setSearch] = useState('')
  const result = useAdminPage('audit', [restaurant?.id, search], revision, {
    filters: restaurant ? [['restaurantId', '==', restaurant.id]] : [], order: ['createdAt', 'desc'],
    match: search ? (item) => matchesSearch(search, item.actorEmail, item.restaurantId, item.restaurantName, activityLabels[item.action] || item.action) : undefined,
  })
  return <Panel title={restaurant ? 'Historial administrativo' : undefined}>
    {!restaurant && <div className="pa-filters"><Field label="Buscar actividad"><input type="search" placeholder="Acción, restaurante o administrador" value={search} onChange={(event) => setSearch(event.target.value)} /></Field></div>}
    <PageTable label="Actividad" result={result} columns={[
      { id: 'action', header: 'Acción', mobile: 'primary', cell: (item) => <strong>{activityLabels[item.action] || item.action}</strong> },
      { id: 'createdAt', header: 'Fecha', cell: (item) => formatAdminDate(item.createdAt, true) },
      { id: 'actorEmail', header: 'Responsable', cell: (item) => item.actorEmail || item.actorUid },
      ...(!restaurant ? [{ id: 'restaurantId', header: 'Restaurante', cell: (item) => item.restaurantId ? <button type="button" className="pa-table-link" onClick={() => openRestaurant(item.restaurantId)}>{item.restaurantName || item.restaurantId}</button> : 'Plataforma' }] : []),
      { id: 'details', header: 'Cambios', cell: (item) => item.details && Object.keys(item.details).length ? <details>
        <summary>Ver cambios</summary><dl className="pa-audit-detail">{Object.entries(item.details).map(([key, value]) =>
          <div key={key}><dt>{changeLabels[key] || key}</dt><dd>{displayChange(key, value)}</dd></div>)}</dl>
      </details> : '—' },
    ]} />
  </Panel>
}

export function RestaurantAdminDetail({ id, revision, plans, changed, back }) {
  const [action, setAction] = useState(null)
  const { data: restaurant, error, loading, retry } = useAdminData(() => loadAdminDoc('restaurants', id), [id, revision])
  if (loading) return <Loading>Cargando ficha del restaurante…</Loading>
  if (error) return <ErrorNotice error={error} retry={retry} />
  if (!restaurant) return <Panel title="Restaurante no disponible"><Button onClick={back}>Volver al directorio</Button></Panel>
  const plan = plans.find((item) => item.id === restaurant.planId)
  const status = subscriptionStatus(restaurant)
  const active = status === 'active' || status === 'expiring'
  const archival = status === 'archived'
  const availableActions = archival ? ['restoreRestaurant'] : [
    'setPlan', 'setOverrides', ...(status === 'expired' ? ['activate', 'renew'] : ['renew']),
    status === 'suspended' ? 'reactivate' : 'suspend', 'archiveRestaurant',
  ]
  return <>
    <Button onClick={back}><ArrowLeft size={16} />Volver al directorio</Button>
    <div className="pa-restaurant-grid">
      <Panel title={restaurant.name} description={restaurant.email} action={<Status status={status} />}>
        <dl className="pa-facts">
          <div><dt>Responsable</dt><dd>{restaurant.responsibleName}</dd></div>
          <div><dt>Identificador</dt><dd>{restaurant.id}</dd></div>
          <div><dt>Plan</dt><dd>{plan?.name || 'Sin plan'}</dd></div>
          <div><dt>Vigente desde</dt><dd>{formatAdminDate(restaurant.startsAt)}</dd></div>
          <div><dt>Vigente hasta</dt><dd>{throughDate(restaurant.endsAt)}</dd></div>
        </dl>
        <div className="pa-actions"><Button onClick={() => setAction('updateRestaurant')}>Editar datos</Button></div>
      </Panel>
      <Panel title="Gestionar suscripción" description="La vigencia se muestra en la zona horaria de Colombia.">
        <div className="pa-actions">{availableActions.map((item) => <Button key={item}
          onClick={() => setAction(item)}>{operations[item][0]}</Button>)}</div>
        <div className="pa-publication"><h3>Carta pública</h3>
          <div className="pa-actions"><a className="pa-button" href={`/menu/${encodeURIComponent(restaurant.slug)}`} target="_blank" rel="noreferrer">Abrir carta <ExternalLink size={15} /></a>
            <Button onClick={() => setAction('withdrawMenu')}>Retirar carta pública</Button></div>
        </div>
      </Panel>
    </div>
    <Panel title="Módulos efectivos">
      <div className="pa-module-list">{Object.entries(MODULES).map(([module, label]) => {
        const override = restaurant.overrides?.[module]
        const inherited = plan?.modules?.includes(module)
        return <div className="pa-module" key={module}><strong>{label}</strong><small>
          {active && (override ?? inherited) ? 'Habilitado' : 'Sin acceso'} · {active ? (override !== undefined ? 'Excepción del restaurante' : inherited ? 'Incluido en el plan' : 'Fuera del plan') : 'Limitado por la vigencia'}
        </small></div>
      })}</div>
    </Panel>
    <PaymentsAdmin revision={revision} plans={plans} changed={changed} restaurant={restaurant} />
    <ActivityAdmin revision={revision} restaurant={restaurant} />
    {action && <RestaurantAction action={action} restaurant={restaurant} plans={plans} active={active} close={() => setAction(null)} changed={changed} />}
  </>
}
