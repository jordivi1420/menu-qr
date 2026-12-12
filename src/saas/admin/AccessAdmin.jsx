import { useId, useState } from 'react'
import { sendPasswordResetEmail } from 'firebase/auth'
import { Building2, Check, Circle, Layers, Mail, Pencil, Plus, UserRoundPlus, X } from 'lucide-react'
import CurrencyInput from '../../admin/CurrencyInput.jsx'
import { TableActions } from '../../admin/DataTable.jsx'
import { formatPrice } from '../../menu-data.js'
import { auth } from '../firebase.js'
import { MODULES } from '../permissions.js'
import { ActionDialog, Button, ErrorNotice, Field, Loading, PageTable, Panel, Status } from './AdminControls.jsx'
import { dateField, formatAdminDate, matchesSearch, platformAction, useAdminData, useAdminPage } from './admin-data.js'

export function PlanField({ plans, value, name = 'planId' }) {
  return <Field label="Plan"><select name={name} defaultValue={value || ''} required>
    <option value="" disabled>Seleccionar plan</option>
    {plans.filter((plan) => !plan.archived || plan.id === value).map((plan) => <option key={plan.id} value={plan.id} disabled={plan.archived}>
      {plan.name}{plan.archived ? ' (archivado)' : ''}
    </option>)}
  </select></Field>
}

export function readOverrides(form) {
  return Object.fromEntries(Object.keys(MODULES).map((key) => [key, form.get(`module-${key}`)])
    .filter(([, value]) => value === 'on' || value === 'off').map(([key, value]) => [key, value === 'on']))
}

export function ModuleExceptions({ value = {}, plan, accessible = true }) {
  const [overrides, setOverrides] = useState(value)
  const id = useId()
  return <div className="pa-module-list pa-field--wide">
    {Object.entries(MODULES).map(([key, label]) => {
      const selected = overrides[key] === true ? 'on' : overrides[key] === false ? 'off' : ''
      const inherited = plan?.modules?.includes(key)
      const enabled = accessible && (overrides[key] ?? inherited)
      const explanation = !accessible ? 'Limitado por la vigencia' : selected ? 'Excepción del restaurante' : inherited ? 'Incluido en el plan' : 'Fuera del plan'
      return <div className="pa-module" key={key}>
        <label htmlFor={`${id}-${key}`}><strong>{label}</strong></label><select id={`${id}-${key}`} name={`module-${key}`} value={selected} onChange={(event) => {
          const choice = event.target.value
          setOverrides((previous) => ({ ...previous, [key]: choice ? choice === 'on' : undefined }))
        }}><option value="">Heredar del plan</option><option value="on">Habilitar</option><option value="off">Deshabilitar</option></select>
        <small>{enabled ? <Check size={13} aria-hidden="true" /> : <Circle size={10} aria-hidden="true" />}{enabled ? 'Habilitado' : 'Sin acceso'} · {explanation}</small>
      </div>
    })}
  </div>
}

export function WindowFields({ startsOn = dateField(), periods = false, renewal = false }) {
  return <>
    <Field label={renewal ? 'Inicio si la suscripción está vencida' : 'Inicio de vigencia'} hint="Hora de Colombia"><input type="date" name="startsOn" defaultValue={startsOn} /></Field>
    <Field label="Último día de vigencia" hint="Si se omite, se usa el período del plan."><input name="endsOn" type="date" /></Field>
    {periods && <Field label="Períodos" hint="Se usa cuando dejas la fecha final vacía."><input name="periods" type="number" min="1" max="24" defaultValue="1" /></Field>}
  </>
}

export function readWindow(form) {
  const startsOn = form.get('startsOn')
  const endsOn = form.get('endsOn')
  const periods = form.get('periods')
  return { ...(startsOn && { startsOn }), ...(endsOn && { endsOn }), ...(!endsOn && periods && { periods: Number(periods) }) }
}

function ApplicationReview({ action, application, plans, close, changed }) {
  const [planId, setPlanId] = useState('')
  const approve = action === 'approveApplication'
  const availablePlans = plans.filter(({ archived }) => !archived)
  return <ActionDialog title={approve ? 'Aprobar solicitud' : 'Rechazar solicitud'} label={approve ? 'Aprobar y activar' : 'Rechazar solicitud'}
    description={`${application.restaurantName} · ${application.responsibleName} · ${application.email}`}
    close={close} complete={changed} dangerous={!approve} disabled={approve && !planId}
    run={(form, id) => platformAction(action, approve ? {
      uid: application.uid || application.id, planId, ...readWindow(form), overrides: readOverrides(form),
      ...(form.get('slug')?.trim() && { slug: form.get('slug').trim() }),
      ...(form.get('restaurantId')?.trim() && { restaurantId: form.get('restaurantId').trim() }),
      ...(form.get('reason')?.trim() && { reason: form.get('reason').trim() }),
    } : { uid: application.uid || application.id, reason: form.get('reason').trim() }, id)}>
    {approve ? <>
      <Field label="Plan de acceso" hint={!availablePlans.length && 'Crea un plan en Planes y módulos para aprobar esta solicitud.'}><select name="planId" value={planId} onChange={(event) => setPlanId(event.target.value)} required>
        <option value="">Seleccionar plan</option>
        {availablePlans.map(({ name, id }) => <option key={id} value={id}>{name}</option>)}
      </select></Field>
      <WindowFields />
      <Field label="Dirección pública personalizada" hint="Opcional. Si se omite, se genera desde el nombre."><input name="slug" maxLength={70} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="mi-restaurante" /></Field>
      <Field label="Vincular restaurante existente" hint="Opcional. Indica el identificador del restaurante si la cuenta ya existe."><input name="restaurantId" maxLength={120} /></Field>
      <h3 className="pa-field--wide">Excepciones de módulos</h3>
      <ModuleExceptions plan={plans.find(({ id }) => id === planId)} />
      <Field label="Motivo de aprobación" hint="Opcional" wide><textarea name="reason" maxLength={500} rows={3} /></Field>
    </> : <Field label="Motivo del rechazo" wide><textarea name="reason" rows={3} minLength={3} maxLength={500} required autoFocus /></Field>}
  </ActionDialog>
}

function RegisterAccount({ close, complete }) {
  return <ActionDialog title="Registrar usuario" label="Registrar usuario" close={close} complete={complete} successMessage="Usuario registrado."
    description="Crea la cuenta del responsable y su solicitud de acceso. Podrás asignar el plan al aprobarla."
    run={(form, requestId) => platformAction('registerAccount', {
      email: form.get('email').trim().toLowerCase(),
      responsibleName: form.get('responsibleName').trim(),
      restaurantName: form.get('restaurantName').trim(),
    }, requestId)}>
    <Field label="Nombre del responsable"><input name="responsibleName" autoComplete="name" minLength={2} maxLength={100} required autoFocus /></Field>
    <Field label="Restaurante"><input name="restaurantName" autoComplete="organization" minLength={2} maxLength={100} required /></Field>
    <Field label="Correo electrónico" wide><input name="email" type="email" autoComplete="email" maxLength={254} required /></Field>
  </ActionDialog>
}

function AccountInvitation({ email, close }) {
  return <ActionDialog title="Primer acceso" label="Enviar enlace" close={close} successMessage="Enlace de primer acceso enviado."
    description={`La cuenta de ${email} ya está registrada. Envía el enlace para que la persona cree su contraseña.`}
    run={async () => {
      try { await sendPasswordResetEmail(auth, email) }
      catch (error) {
        const reason = {
          'auth/too-many-requests': 'Firebase limitó los envíos. Espera unos minutos y vuelve a intentarlo.',
          'auth/operation-not-allowed': 'Habilita el acceso por correo y contraseña en Firebase Authentication y vuelve a intentarlo.',
        }
        throw new Error(reason[error.code] || 'No pudimos enviar el enlace. Puedes volver a intentarlo desde la solicitud.')
      }
    }}>
    <p className="pa-callout pa-field--wide">Tras crear su contraseña, la persona podrá iniciar sesión en CartaViva y verificar su correo.</p>
  </ActionDialog>
}

export function ApplicationsAdmin({ revision, initial, plans, changed, openRestaurant }) {
  const [status, setStatus] = useState(initial.status || '')
  const [search, setSearch] = useState('')
  const [review, setReview] = useState(null)
  const [registering, setRegistering] = useState(false)
  const [invitation, setInvitation] = useState(null)
  const page = useAdminPage('applications', [status, search], revision, {
    filters: status ? [['status', '==', status]] : [],
    match: search ? (item) => matchesSearch(search, item.restaurantName, item.responsibleName, item.email) : undefined,
  })
  const columns = [
    { id: 'restaurantName', header: 'Restaurante', mobile: 'primary', cell: (item) => <><strong>{item.restaurantName}</strong><small className="pa-table-secondary">{item.responsibleName}</small></> },
    { id: 'email', header: 'Correo' },
    { id: 'createdAt', header: 'Solicitud', cell: (item) => formatAdminDate(item.createdAt) },
    { id: 'status', header: 'Estado', cell: (item) => <Status status={item.status} /> },
    { id: 'reason', header: 'Motivo', cell: (item) => item.reason || '—' },
  ]
  function registered(result) {
    setStatus('')
    setSearch(result.email)
    setInvitation(result.email)
    changed()
  }

  function actions(item) {
    const canInvite = item.source === 'admin' && item.email && item.status !== 'rejected'
    if (item.status !== 'pending' && !canInvite) {
      return item.restaurantId && <Button onClick={() => openRestaurant(item.restaurantId)}>Ver ficha</Button>
    }
    const options = []
    if (item.status === 'pending') options.push(
      { label: 'Aprobar solicitud', icon: Check, onSelect: () => setReview({ application: item, action: 'approveApplication' }) },
      { label: 'Rechazar solicitud', icon: X, danger: true, onSelect: () => setReview({ application: item, action: 'rejectApplication' }) },
    )
    if (item.restaurantId) options.push({ label: 'Ver ficha', icon: Building2, onSelect: () => openRestaurant(item.restaurantId) })
    if (canInvite) options.push({ label: 'Enviar enlace de primer acceso', icon: Mail, onSelect: () => setInvitation(item.email) })
    return <TableActions label={`Revisar ${item.restaurantName}`} items={options} />
  }

  return <Panel title="Acceso de restaurantes" action={<Button kind="primary" onClick={() => setRegistering(true)}><UserRoundPlus size={16} aria-hidden="true" />Registrar usuario</Button>}>
    <div className="pa-filters"><Field label="Buscar solicitudes"><input type="search" placeholder="Restaurante, responsable o correo" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
      <Field label="Estado"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option>
        <option value="pending">Pendientes</option><option value="approved">Aprobadas</option><option value="rejected">Rechazadas</option></select></Field></div>
    <PageTable label="Solicitudes de acceso" result={page} columns={columns} actions={actions} />
    {registering && <RegisterAccount close={() => setRegistering(false)} complete={registered} />}
    {invitation && <AccountInvitation email={invitation} close={() => setInvitation(null)} />}
    {review && <ApplicationReview {...review} plans={plans} close={() => setReview(null)} changed={changed} />}
  </Panel>
}

function PlanEditor({ plan, close, changed }) {
  const [price, setPrice] = useState(String(plan?.price ?? ''))
  const [modules, setModules] = useState(plan?.modules || [])
  const key = JSON.stringify(modules)
  const modifyingModules = Boolean(plan && key !== JSON.stringify(plan.modules || []))
  const impact = useAdminData(async () => modifyingModules ? { key, ...await platformAction('planImpact', { planId: plan.id, modules }) } : null, [plan?.id, key, modifyingModules])
  const checking = modifyingModules && impact.data?.key !== key
  return <ActionDialog title={plan ? 'Editar plan' : 'Crear plan'} label="Guardar plan" close={close} complete={changed} disabled={checking}
    run={(form, requestId) => platformAction('savePlan', {
      ...(plan && { planId: plan.id }), name: form.get('name').trim(), description: form.get('description').trim(),
      price: Number(price), periodMonths: Number(form.get('periodMonths')), modules,
    }, requestId)}>
    <Field label="Nombre"><input name="name" defaultValue={plan?.name} maxLength={80} required autoFocus /></Field>
    <Field label="Precio del período en COP"><CurrencyInput value={price} onValueChange={setPrice} name="price" required /></Field>
    <Field label="Periodicidad"><select name="periodMonths" defaultValue={plan?.periodMonths || 1}>
      {[...new Set([1, 2, 3, 4, 6, 12, ...(plan?.periodMonths ? [plan.periodMonths] : [])])].sort((a, b) => a - b).map((value) =>
        <option key={value} value={value}>{value === 1 ? 'Mensual' : `Cada ${value} meses`}</option>)}
    </select></Field>
    <Field label="Descripción" wide><textarea name="description" maxLength={500} rows={3} defaultValue={plan?.description} /></Field>
    <div className="pa-field--wide pa-check-group"><h3>Módulos incluidos</h3>{Object.entries(MODULES).map(([id, label]) => <label key={id}>
      <input type="checkbox" checked={modules.includes(id)} onChange={(event) => setModules((previous) => event.target.checked ? [...previous, id] : previous.filter((value) => value !== id))} />{label}</label>)}</div>
    {modifyingModules && <div className="pa-callout pa-field--wide" role="status">
      {impact.error ? <ErrorNotice error={impact.error} retry={impact.retry} /> : checking ? 'Calculando cuántos restaurantes heredan el cambio…'
        : <>Restaurantes que heredarán este cambio <strong>{impact.data.count}</strong></>}
    </div>}
  </ActionDialog>
}

export function PlansAdmin({ revision, changed }) {
  const [edit, setEdit] = useState(null)
  const [archive, setArchive] = useState(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const page = useAdminPage('plans', [search, status], revision, {
    match: search || status ? (item) => matchesSearch(search, item.name, item.description) && (!status || (status === 'archived') === Boolean(item.archived)) : undefined,
  })
  return <Panel title="Planes comerciales" action={<Button kind="primary" onClick={() => setEdit({})}><Plus size={16} />Crear plan</Button>}>
    <div className="pa-filters"><Field label="Buscar planes"><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
      <Field label="Estado"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option><option value="active">Vigentes</option><option value="archived">Archivados</option></select></Field></div>
    <PageTable label="Planes" result={page} columns={[
      { id: 'name', header: 'Plan', mobile: 'primary', cell: (item) => <><strong>{item.name}</strong>{item.description && <small className="pa-table-secondary">{item.description}</small>}</> },
      { id: 'price', header: 'Precio', cell: (item) => formatPrice(item.price) },
      { id: 'periodMonths', header: 'Periodicidad', cell: (item) => item.periodMonths === 1 ? 'Mensual' : `Cada ${item.periodMonths} meses` },
      { id: 'modules', header: 'Módulos', cell: (item) => <span className="pa-inline"><Layers size={15} />{item.modules?.length || 0}</span> },
      { id: 'archived', header: 'Estado', cell: (item) => <Status status={item.archived ? 'archived' : 'active'} /> },
    ]} actions={(item) => <TableActions label={`Acciones de ${item.name}`} items={[
      { label: 'Editar plan', icon: Pencil, onSelect: () => setEdit({ plan: item }) },
      { label: item.archived ? 'Restaurar plan' : 'Archivar plan', danger: !item.archived, onSelect: () => setArchive(item) },
    ]} />} />
    {edit && <PlanEditor plan={edit.plan} close={() => setEdit(null)} changed={changed} />}
    {archive && <ActionDialog title={archive.archived ? 'Restaurar plan' : 'Archivar plan'} label={archive.archived ? 'Restaurar' : 'Archivar'}
      description={archive.archived ? `El plan ${archive.name} volverá a estar disponible para nuevas asignaciones.` : `Las suscripciones de ${archive.name} conservarán su plan. El plan dejará de estar disponible para nuevas asignaciones.`}
      dangerous={!archive.archived} close={() => setArchive(null)} complete={changed}
      run={(_form, requestId) => platformAction('archivePlan', { planId: archive.id, archived: !archive.archived }, requestId)} />}
  </Panel>
}

const metrics = [
  { key: 'pending', label: 'Solicitudes pendientes', section: 'applications', status: 'pending' },
  { key: 'active', label: 'Restaurantes activos', section: 'restaurants', status: 'active' },
  { key: 'expiring', label: 'Próximas a vencer', section: 'subscriptions', status: 'expiring' },
  { key: 'expired', label: 'Suscripciones vencidas', section: 'subscriptions', status: 'expired' },
  { key: 'suspended', label: 'Suscripciones suspendidas', section: 'subscriptions', status: 'suspended' },
  { key: 'paymentCount', label: 'Pagos registrados', section: 'payments' },
  { key: 'revenue', label: 'Ingresos confirmados', section: 'payments', status: 'confirmed', money: true },
]

export function OverviewAdmin({ revision, navigate }) {
  const today = dateField()
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`)
  const [to, setTo] = useState(today)
  const validRange = Boolean(from && to && from <= to)
  const result = useAdminData(() => validRange ? platformAction('dashboard', { from, to }) : null, [validRange, from, to, revision])
  return <>
    <Panel title="Resumen operativo" description="El período se aplica a pagos e ingresos. Los estados reflejan la vigencia actual.">
      <div className="pa-filters"><Field label="Desde"><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
        <Field label="Hasta"><input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></Field></div>
      {!validRange ? <p role="status" className="pa-callout">Selecciona un período válido.</p> : result.loading ? <Loading />
        : result.error ? <ErrorNotice error={result.error} retry={result.retry} /> : <div className="pa-metrics">
          {metrics.map(({ key, label, section, status, money }) => <button key={key} type="button" className="pa-metric"
            onClick={() => navigate(section, { status, ...(section === 'payments' && { from, to }) })}>
            <span>{label}</span><strong>{money ? formatPrice(result.data?.[key] || 0) : (result.data?.[key] || 0).toLocaleString('es-CO')}</strong>
          </button>)}
        </div>}
    </Panel>
  </>
}
