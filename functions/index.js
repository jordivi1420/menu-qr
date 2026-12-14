import { initializeApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { onDocumentWritten } from 'firebase-functions/v2/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { error as logError } from 'firebase-functions/logger'
import { DomainError, REGION, id, keyOf, record, requireThat } from './domain.js'
import { dashboard, planImpact, platformOperations, requestAccess as writeApplication } from './platform.js'
import { prepareAccountRegistration, registerAccount } from './registrations.js'
import { listTemplateDrafts, prepareTemplatePublication, templateOperations } from './templates.js'
import { migrateMenu as storeMigration, prepareMenuPublication, prepareMigration, publishMenu as storePublication, registerProductVideo, syncPublishedCatalogue } from './menus.js'
import { getTableOrderOptions as loadOrderOptions, readTableOrders as loadOrders, submitTableOrder as createOrder, updateTableOrder as updateOrder } from './orders.js'

initializeApp()
const db = getFirestore()
const options = { region: REGION, timeoutSeconds: 120, memory: '512MiB', concurrency: 4 }

function authenticated(request, admin = false) {
  const account = request.auth
  requireThat(account, 'Inicia sesión para continuar.', 'unauthenticated')
  requireThat(account.token.email_verified === true, 'Verifica tu correo electrónico para continuar.', 'failed-precondition')
  requireThat(!admin || account.token.platformAdmin === true, 'Se requiere acceso de administrador de CartaViva.', 'permission-denied')
  return { uid: id(account.uid, 'La cuenta'), email: typeof account.token.email === 'string' ? account.token.email : '' }
}

async function execute(actor, action, input, mutate, prepare = undefined) {
  const requestId = id(input.requestId, 'La clave de la operación')
  const operationId = keyOf(actor.uid, action, requestId)
  const fingerprint = keyOf(input)
  const operation = db.collection('operations').doc(operationId)
  const audit = db.collection('audit').doc(operationId)
  function previousResult(snapshot) {
    const data = snapshot.data()
    requireThat(data.fingerprint === fingerprint, 'La clave de reintento pertenece a otra operación.', 'already-exists')
    return data.result
  }
  const context = { db, actor, operationId }
  let prepared
  if (prepare) {
    const previous = await operation.get()
    if (previous.exists) return previousResult(previous)
    try { prepared = await prepare({ ...context, now: Date.now() }, input) }
    catch (error) {
      const retried = await operation.get()
      if (retried.exists) return previousResult(retried)
      throw error
    }
  }
  return db.runTransaction(async tx => {
    const previous = await tx.get(operation)
    if (previous.exists) return previousResult(previous)
    const now = Date.now()
    const createdAt = Timestamp.fromMillis(now)
    const { details = {}, skipAudit, ...result } = await mutate({ ...context, now, tx, prepared }, input)
    tx.create(operation, { actorUid: actor.uid, fingerprint, result, createdAt })
    if (!skipAudit) tx.create(audit, {
      actorUid: actor.uid, actorEmail: actor.email, restaurantId: result.restaurantId ?? null,
      action, details, createdAt,
    })
    return result
  })
}

function callable(handler, overrides = {}) {
  return onCall({ ...options, ...overrides }, async request => {
    try { return await handler(request, record(request.data)) }
    catch (error) {
      if (error instanceof DomainError) throw new HttpsError(error.code, error.message, error.details)
      logError('Error al ejecutar la operación de CartaViva', { code: error?.code, message: error?.message })
      throw new HttpsError('internal', 'La operación no pudo completarse. Puedes reintentar con la misma clave.')
    }
  })
}

const writes = { ...platformOperations, ...templateOperations, registerAccount }
const preparations = new Map([
  ['publishTemplate', prepareTemplatePublication],
  ['registerAccount', prepareAccountRegistration],
])
export const platformAction = callable((request, input) => {
  const actor = authenticated(request, true)
  const { action } = input
  if (action === 'dashboard') return dashboard(db, input, Date.now())
  if (action === 'planImpact') return planImpact(db, input)
  if (action === 'listTemplateDrafts') return listTemplateDrafts(db, input)
  requireThat(typeof action === 'string' && Object.hasOwn(writes, action), 'La operación no está disponible.')
  return execute(actor, action, input, writes[action], preparations.get(action))
})

export const requestAccess = callable((request, input) => writeApplication(db, authenticated(request), input))
export const publishMenu = callable((request, input) => execute(authenticated(request), 'publishMenu', input, storePublication, prepareMenuPublication))
export const migrateMenu = callable((request, input) => execute(authenticated(request), 'migrateMenu', input, storeMigration, prepareMigration))
export const validateProductVideo = callable((request, input) => registerProductVideo(db, authenticated(request), input), {
  concurrency: 1, memory: '1GiB', timeoutSeconds: 180,
})
export const getTableOrderOptions = callable((request, input) => loadOrderOptions(db, input))
export const submitTableOrder = callable((request, input) => createOrder(db, input))
export const readTableOrders = callable((request, input) => loadOrders(db, authenticated(request), input))
export const updateTableOrder = callable((request, input) => execute(authenticated(request), 'updateTableOrder', input, updateOrder))

export const syncMenuCatalogue = onDocumentWritten({
  ...options,
  region: 'us-central1',
  document: 'restaurants/{restaurantId}/draft/{area}',
  retry: true,
}, async event => {
  const { restaurantId, area } = event.params
  try { await syncPublishedCatalogue(db, restaurantId, area) }
  catch (error) {
    if (!(error instanceof DomainError) || error.code === 'aborted') throw error
    logError('No se pudo actualizar el catálogo publicado', { restaurantId, area, code: error.code, message: error.message })
  }
})
