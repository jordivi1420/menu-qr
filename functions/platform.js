import { AggregateField, Timestamp } from 'firebase-admin/firestore'
import {
  DAY, activationWindow, flag, hasVigency, id, integer, localDay, modules, overrides, record, renewalWindow,
  requireThat, slug, slugOf, text, timeOf,
} from './domain.js'

const stamp = (instant) => Timestamp.fromMillis(instant)
const withStamps = ({ startsAt, endsAt }) => ({ startsAt: stamp(startsAt), endsAt: stamp(endsAt) })

async function get(context, collection, documentId, label) {
  const ref = context.db.collection(collection).doc(id(documentId, label))
  const snapshot = await context.tx.get(ref)
  requireThat(snapshot.exists, `${label} no existe.`, 'not-found')
  return { ref, data: snapshot.data() }
}

async function getPlan(context, planId, assigning = false) {
  const plan = await get(context, 'plans', planId, 'El plan')
  requireThat(!assigning || !plan.data.archived, 'El plan está archivado.', 'failed-precondition')
  return plan.data
}

export async function requestAccess(db, actor, input) {
  const restaurantName = text(input.restaurantName, 'El nombre del restaurante', 120)
  const responsibleName = text(input.responsibleName, 'El responsable', 120)
  requireThat(actor.email, 'La cuenta debe tener un correo electrónico.', 'failed-precondition')
  const ref = db.collection('applications').doc(actor.uid)
  const user = db.collection('users').doc(actor.uid)
  return db.runTransaction(async tx => {
    const [found, profile] = await tx.getAll(ref, user)
    if (profile.data()?.restaurantId) return { status: 'approved', restaurantId: profile.data().restaurantId }
    const now = Timestamp.now()
    if (found.exists) {
      const previous = found.data()
      if (previous.status !== 'rejected') return { status: previous.status, restaurantId: previous.restaurantId ?? null }
      tx.update(ref, {
        restaurantName, responsibleName, email: actor.email, status: 'pending', reason: '', reviewedBy: null,
        restaurantId: null, updatedAt: now, resubmittedAt: now,
      })
      return { status: 'pending', restaurantId: null }
    }
    tx.create(ref, {
      uid: actor.uid, restaurantName, responsibleName, email: actor.email, status: 'pending',
      reason: '', restaurantId: null, createdAt: now, updatedAt: now,
    })
    return { status: 'pending', restaurantId: null }
  })
}

async function approveApplication(context, input) {
  const { tx, db, now } = context
  const applicant = await get(context, 'applications', input.uid, 'La solicitud')
  if (applicant.data.status === 'approved') {
    return { restaurantId: applicant.data.restaurantId, status: 'approved', skipAudit: true }
  }
  requireThat(applicant.data.status === 'pending', 'Solo se puede aprobar una solicitud pendiente.', 'failed-precondition')
  const assignedPlan = id(input.planId, 'El plan')
  const plan = await getPlan(context, assignedPlan, true)
  const ownerUid = input.uid
  const restaurantId = input.restaurantId ? id(input.restaurantId, 'El restaurante') : ownerUid
  const restaurant = db.collection('restaurants').doc(restaurantId)
  const user = db.collection('users').doc(ownerUid)
  const [found, profile] = await tx.getAll(restaurant, user)
  const previous = found.data()
  requireThat(!input.restaurantId || found.exists, 'El restaurante que se intenta vincular no existe.', 'not-found')
  requireThat(!previous?.ownerUid || previous.ownerUid === ownerUid, 'El restaurante ya está vinculado con otro responsable.', 'already-exists')
  requireThat(!profile.data()?.restaurantId || profile.data().restaurantId === restaurantId, 'El responsable ya tiene un restaurante.', 'already-exists')

  const proposed = previous?.slug || (input.slug ? slug(input.slug) : slugOf(applicant.data.restaurantName) || 'restaurante')
  const proposedRef = db.collection('menuSlugs').doc(proposed)
  const reserved = (await tx.get(proposedRef)).data()
  let chosen = proposed
  if (reserved && reserved.restaurantId !== restaurantId) {
    requireThat(!previous?.slug && !input.slug, 'La dirección de la carta pertenece a otro restaurante.', 'already-exists')
    chosen = `${proposed}-${context.operationId.slice(0, 10)}`
    requireThat(!(await tx.get(db.collection('menuSlugs').doc(chosen))).exists, 'No se pudo reservar la dirección de la carta.', 'already-exists')
  }

  const patch = {
    name: previous?.name || applicant.data.restaurantName, slug: chosen, ownerUid,
    responsibleName: applicant.data.responsibleName, email: applicant.data.email,
    planId: assignedPlan, status: 'active', ...withStamps(activationWindow(input, now, plan.periodMonths)),
    overrides: overrides(input.overrides ?? previous?.overrides), updatedAt: stamp(now),
  }
  if (!previous) {
    tx.create(restaurant, { ...patch, createdAt: stamp(now), lastRenewalId: null })
    tx.create(restaurant.collection('draft').doc('profile'), { restaurant: { name: patch.name, logo: null, color: '#a44730' } })
  } else tx.update(restaurant, patch)
  tx.set(db.collection('menuSlugs').doc(chosen), { restaurantId })
  tx.set(user, { restaurantId, email: patch.email, name: patch.responsibleName }, { merge: true })
  tx.set(restaurant.collection('members').doc(ownerUid), { uid: ownerUid, role: 'owner', active: true })
  const reason = text(input.reason, 'El motivo', 1000, { required: false })
  tx.update(applicant.ref, { status: 'approved', reason, restaurantId, reviewedBy: context.actor.uid, updatedAt: stamp(now) })
  return { restaurantId, status: 'approved', slug: chosen, details: { planId: assignedPlan, endsAt: patch.endsAt, reason } }
}

async function rejectApplication(context, input) {
  const { tx, now } = context
  const application = await get(context, 'applications', input.uid, 'La solicitud')
  const reason = text(input.reason, 'El motivo del rechazo', 1000)
  if (application.data.status === 'rejected') return { status: 'rejected', skipAudit: true }
  requireThat(application.data.status === 'pending', 'Solo se puede rechazar una solicitud pendiente.', 'failed-precondition')
  tx.update(application.ref, { status: 'rejected', reason, updatedAt: stamp(now), reviewedBy: context.actor.uid })
  return { status: 'rejected', details: { applicantUid: input.uid, reason } }
}

async function savePlan(context, input) {
  const planId = input.planId ? id(input.planId, 'El plan') : context.operationId
  const ref = context.db.collection('plans').doc(planId)
  const found = await context.tx.get(ref)
  const previous = found.data()
  const patch = {
    name: text(input.name, 'El nombre del plan', 100),
    description: text(input.description, 'La descripción', 1000, { required: false }),
    price: integer(input.price, 'El precio en COP', 0, 999_999_999),
    periodMonths: integer(input.periodMonths, 'Los meses por período', 1, 24),
    modules: modules(input.modules), updatedAt: stamp(context.now),
  }
  if (previous) context.tx.update(ref, patch)
  else context.tx.create(ref, { ...patch, archived: false, createdAt: stamp(context.now) })
  return { planId, details: { planId, previousPrice: previous?.price ?? null, price: patch.price, modulesBefore: previous?.modules ?? [], modules: patch.modules } }
}

async function archivePlan(context, input) {
  const { ref, data } = await get(context, 'plans', input.planId, 'El plan')
  const archived = flag(input.archived, 'El archivado')
  if (Boolean(data.archived) === archived) return { planId: input.planId, archived, skipAudit: true }
  context.tx.update(ref, { archived, updatedAt: stamp(context.now) })
  return { planId: input.planId, archived, details: { planId: input.planId, archived } }
}

async function recordPayment(context, input, restaurant) {
  const { now, tx, db, operationId } = context
  requireThat(restaurant.data.status !== 'archived', 'Reactiva el restaurante archivado antes de registrar pagos.', 'failed-precondition')
  const paidAt = localDay(input.paidOn, 'La fecha del pago')
  requireThat(paidAt <= now, 'La fecha del pago no puede estar en el futuro.')
  const amount = integer(input.amount, 'El monto en COP', 1, 999_999_999)
  requireThat(['transfer', 'cash', 'other'].includes(input.method), 'El método de pago no es válido.')
  const plan = await getPlan(context, restaurant.data.planId)
  const paymentId = operationId
  let renewal = null
  if (input.renew) {
    const window = withStamps(renewalWindow(restaurant.data, record(input.renew, 'La renovación'), now, plan.periodMonths))
    renewal = {
      ...window, previousStartsAt: restaurant.data.startsAt, previousEndsAt: restaurant.data.endsAt,
      previousRenewalId: restaurant.data.lastRenewalId ?? null, planPrice: plan.price, periodMonths: plan.periodMonths,
    }
    tx.update(restaurant.ref, { ...window, lastRenewalId: paymentId, updatedAt: stamp(now) })
  }
  const payment = {
    restaurantId: input.restaurantId, restaurantName: restaurant.data.name,
    planId: restaurant.data.planId, planName: plan.name, amount, currency: 'COP',
    status: 'confirmed', paidAt: stamp(paidAt), method: input.method,
    reference: text(input.reference, 'La referencia', 200, { required: false }),
    notes: text(input.notes, 'La observación', 1500, { required: false }),
    renewal, createdAt: stamp(now), actorUid: context.actor.uid,
  }
  tx.create(db.collection('payments').doc(paymentId), payment)
  return { restaurantId: input.restaurantId, paymentId, details: { paymentId, amount, renewal } }
}

async function voidPayment(context, input) {
  const { now, tx } = context
  const { ref, data } = await get(context, 'payments', input.paymentId, 'El pago')
  if (data.status === 'void') return { paymentId: input.paymentId, restaurantId: data.restaurantId, skipAudit: true }
  requireThat(data.status === 'confirmed', 'Solo se puede anular un pago confirmado.', 'failed-precondition')
  const reason = text(input.reason, 'El motivo de la anulación', 1000)
  const restoresVigency = data.renewal ? flag(input.restoreVigency, 'La vigencia vinculada al pago') : false
  if (restoresVigency) {
    const restaurant = await get(context, 'restaurants', data.restaurantId, 'El restaurante')
    requireThat(restaurant.data.lastRenewalId === input.paymentId && timeOf(restaurant.data.endsAt) === timeOf(data.renewal.endsAt)
      && timeOf(restaurant.data.startsAt) === timeOf(data.renewal.startsAt),
    'Hubo cambios de vigencia posteriores a este pago. Puedes anularlo conservando la vigencia actual.', 'failed-precondition')
    tx.update(restaurant.ref, {
      startsAt: data.renewal.previousStartsAt, endsAt: data.renewal.previousEndsAt,
      lastRenewalId: data.renewal.previousRenewalId, updatedAt: stamp(now),
    })
  }
  tx.update(ref, { status: 'void', voidReason: reason, voidedAt: stamp(now), voidedBy: context.actor.uid, restoredVigency: restoresVigency })
  return { paymentId: input.paymentId, restaurantId: data.restaurantId, details: { paymentId: input.paymentId, reason, restoresVigency } }
}

async function restaurantAction(context, action, input) {
  const { tx, now, db } = context
  const restaurantId = id(input.restaurantId, 'El restaurante')
  const restaurant = await get(context, 'restaurants', restaurantId, 'El restaurante')
  const { ref, data } = restaurant
  let patch
  let details = {}
  if (['activate', 'renew', 'setPlan', 'suspend', 'reactivate'].includes(action)) {
    requireThat(data.status !== 'archived', 'El restaurante está archivado.', 'failed-precondition')
  }
  switch (action) {
    case 'updateRestaurant': {
      patch = { name: text(input.name, 'El nombre del restaurante', 120), responsibleName: text(input.responsibleName, 'El responsable', 120) }
      if (input.email !== undefined) {
        patch.email = text(input.email, 'El correo', 254).toLowerCase()
        requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patch.email), 'El correo no es válido.')
      }
      const profile = ref.collection('draft').doc('profile')
      const existing = (await tx.get(profile)).data()?.restaurant
      if (existing) tx.set(profile, { restaurant: { ...existing, name: patch.name } }, { merge: true })
      if (data.ownerUid) tx.set(db.collection('users').doc(data.ownerUid), { name: patch.responsibleName }, { merge: true })
      details = { previousName: data.name, name: patch.name, responsibleName: patch.responsibleName }
      break
    }
    case 'setPlan': {
      const planId = id(input.planId, 'El plan')
      if (planId === data.planId) return { restaurantId, skipAudit: true }
      await getPlan(context, planId, true)
      patch = { planId, planChangedAt: stamp(now) }
      details = { oldPlanId: data.planId, planId, effectiveAt: stamp(now) }
      break
    }
    case 'setOverrides':
      patch = { overrides: overrides(input.overrides) }
      details = { previous: data.overrides ?? {}, overrides: patch.overrides }
      break
    case 'activate': {
      const plan = await getPlan(context, data.planId)
      requireThat(data.status !== 'active' || timeOf(data.endsAt) <= now, 'La suscripción ya tiene una vigencia. Usa Renovar para extenderla.', 'failed-precondition')
      const window = withStamps(activationWindow(input, now, plan.periodMonths))
      patch = { ...window, status: 'active', lastRenewalId: context.operationId }
      details = { previousEndsAt: data.endsAt, ...window, planPrice: plan.price, periodMonths: plan.periodMonths }
      break
    }
    case 'renew': {
      const plan = await getPlan(context, data.planId)
      const window = withStamps(renewalWindow(data, input, now, plan.periodMonths))
      patch = { ...window, lastRenewalId: context.operationId }
      details = { previousEndsAt: data.endsAt, ...window, planId: data.planId, planPrice: plan.price, periodMonths: plan.periodMonths }
      break
    }
    case 'suspend':
      patch = { status: 'suspended', suspensionReason: text(input.reason, 'El motivo de la suspensión', 1000) }
      details = { previousStatus: data.status, reason: patch.suspensionReason }
      break
    case 'reactivate':
      requireThat(data.status === 'suspended' && hasVigency(data, now), 'La suspensión solo puede levantarse con una vigencia actual. Renueva la suscripción si venció.', 'failed-precondition')
      patch = { status: 'active', suspensionReason: '' }
      details = { previousStatus: data.status }
      break
    case 'archiveRestaurant': {
      const archived = flag(input.archived, 'El archivado')
      const reason = text(input.reason, 'El motivo', 1000)
      if ((data.status === 'archived') === archived) return { restaurantId, skipAudit: true }
      patch = { status: archived ? 'archived' : data.statusBeforeArchive === 'suspended' ? 'suspended' : 'active', statusBeforeArchive: archived ? data.status : null }
      details = { previousStatus: data.status, status: patch.status, reason }
      break
    }
    case 'withdrawMenu': {
      const reason = text(input.reason, 'El motivo del retiro de la carta', 1000)
      const publicMenu = db.collection('publicMenus').doc(slug(data.slug))
      if (!(await tx.get(publicMenu)).exists) return { restaurantId, skipAudit: true }
      tx.delete(publicMenu)
      tx.update(ref, { lastWithdrawalAt: stamp(now), updatedAt: stamp(now) })
      return { restaurantId, details: { slug: data.slug, reason } }
    }
    case 'recordPayment': return recordPayment(context, input, restaurant)
    default: requireThat(false, 'La operación no está disponible.')
  }
  tx.update(ref, { ...patch, updatedAt: stamp(now) })
  return { restaurantId, details }
}

const restaurantActions = ['updateRestaurant', 'setPlan', 'setOverrides', 'activate', 'renew', 'suspend', 'reactivate', 'archiveRestaurant', 'withdrawMenu', 'recordPayment']
export const platformOperations = {
  approveApplication, rejectApplication, savePlan, archivePlan, voidPayment,
  ...Object.fromEntries(restaurantActions.map(action => [action, (context, input) => restaurantAction(context, action, input)])),
}

async function queryCount(query) {
  return (await query.count().get()).data().count
}

export async function dashboard(db, input, now) {
  const to = input.to ? localDay(input.to, 'La fecha final') + DAY : now + 1
  const from = input.from ? localDay(input.from, 'La fecha inicial') : to - 30 * DAY
  requireThat(to > from, 'El período seleccionado no es válido.')
  const stampNow = stamp(now)
  const restaurants = db.collection('restaurants')
  const active = restaurants.where('status', '==', 'active').where('startsAt', '<=', stampNow).where('endsAt', '>', stampNow)
    .orderBy('startsAt', 'asc').orderBy('endsAt', 'asc')
  const payments = db.collection('payments').where('paidAt', '>=', stamp(from)).where('paidAt', '<', stamp(to))
  const [pending, activeCount, expiring, expired, suspended, paymentCount, totals] = await Promise.all([
    queryCount(db.collection('applications').where('status', '==', 'pending')),
    queryCount(active), queryCount(active.where('endsAt', '<=', stamp(now + 30 * DAY))),
    queryCount(restaurants.where('status', '==', 'active').where('endsAt', '<=', stampNow)),
    queryCount(restaurants.where('status', '==', 'suspended')),
    queryCount(payments),
    payments.where('status', '==', 'confirmed').aggregate({ revenue: AggregateField.sum('amount') }).get(),
  ])
  return { pending, active: activeCount, expiring, expired, suspended, paymentCount, ...totals.data() }
}

export async function planImpact(db, input) {
  const planId = id(input.planId, 'El plan')
  const plan = (await db.collection('plans').doc(planId).get()).data()
  requireThat(plan, 'El plan no existe.', 'not-found')
  const next = modules(input.modules)
  const diff = [...new Set([...plan.modules, ...next])].filter(module => plan.modules.includes(module) !== next.includes(module))
  if (!diff.length) return { count: 0 }
  const query = db.collection('restaurants').where('planId', '==', planId).orderBy('__name__').limit(200)
  let page = await query.get()
  let count = 0
  while (!page.empty) {
    count += page.docs.filter(doc => doc.data().status !== 'archived' && diff.some(module => !Object.hasOwn(doc.data().overrides ?? {}, module))).length
    if (page.size < 200) break
    page = await query.startAfter(page.docs.at(-1)).get()
  }
  return { count }
}
