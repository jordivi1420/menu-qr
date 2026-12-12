import { useEffect, useState } from 'react'
import { collection, doc, documentId, getDoc, getDocs, limit, orderBy, query, startAfter, where } from 'firebase/firestore'
import { db, invoke } from '../firebase.js'
import { accessStatus } from '../permissions.js'

export const PAGE_SIZE = 12
const dayFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' })
const timeFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' })
const dateFieldFormat = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Bogota' })

export function dateMillis(value) {
  if (value == null) return NaN
  if (typeof value.toMillis === 'function') return value.toMillis()
  if (typeof value === 'object' && (value.seconds != null || value._seconds != null)) return (value.seconds ?? value._seconds) * 1000
  return new Date(value).getTime()
}

export function formatAdminDate(value, withTime = false) {
  const millis = dateMillis(value)
  return Number.isFinite(millis) ? (withTime ? timeFormat : dayFormat).format(millis) : 'Sin fecha'
}

export function throughDate(value) {
  const millis = dateMillis(value)
  return formatAdminDate(Number.isFinite(millis) ? millis - 1 : null)
}

export function dateField(value = new Date()) {
  const values = Object.fromEntries(dateFieldFormat.formatToParts(value).map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

export const statusText = {
  pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada', active: 'Activa', scheduled: 'Programada',
  expiring: 'Próxima a vencer', expired: 'Vencida', suspended: 'Suspendida', archived: 'Archivada',
  confirmed: 'Confirmado', void: 'Anulado', draft: 'Borrador', published: 'Publicada', builtin: 'Incluida',
}

export const methods = { transfer: 'Transferencia', cash: 'Efectivo', other: 'Otro medio' }

export function subscriptionStatus(restaurant, now = Date.now()) {
  const status = accessStatus(restaurant, now) || 'pending'
  if (status !== 'active') return status
  const end = dateMillis(restaurant.endsAt)
  if (end - now < 30 * 86_400_000) return 'expiring'
  return status
}

const normalized = (text) => String(text || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim()
export function matchesSearch(search, ...fields) {
  const needle = normalized(search)
  return !needle || fields.some((field) => normalized(field).includes(needle))
}

export function errorMessage(error) {
  const code = error?.code?.split('/').at(-1)
  if (code === 'permission-denied') return 'Tu sesión no tiene permiso para esta operación.'
  if (code === 'unavailable') return 'El servicio no está disponible en este momento. Puedes reintentar.'
  return error?.message || 'La operación no pudo completarse. Inténtalo nuevamente.'
}

const pendingActions = new Map()
const uncertainErrors = new Set(['functions/internal', 'functions/deadline-exceeded', 'functions/unavailable', 'functions/unknown', 'functions/cancelled'])

async function actionKey(action, fields) {
  const payload = JSON.stringify({ action, ...fields }, (_key, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]])) : value)
  if (!crypto.subtle) return { key: payload, durable: false }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload))
  return { key: `cartaviva:pending-action:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')}`, durable: true }
}

export async function platformAction(action, fields, requestId) {
  if (!requestId) return invoke('platformAction', { action, ...fields })
  const { key, durable } = await actionKey(action, fields)
  let existing = pendingActions.get(key)
  if (durable && !existing) {
    try { existing = JSON.parse(sessionStorage.getItem(key)) } catch { /* storage can be unavailable */ }
  }
  const operation = existing?.expiresAt > Date.now() ? existing : { id: requestId, expiresAt: Date.now() + 86_400_000 }
  pendingActions.set(key, operation)
  if (durable) try { sessionStorage.setItem(key, JSON.stringify(operation)) } catch { /* retain in memory */ }
  function settle() {
    pendingActions.delete(key)
    if (durable) try { sessionStorage.removeItem(key) } catch { /* no stored copy */ }
  }
  try {
    const result = await invoke('platformAction', { action, ...fields, requestId: operation.id })
    settle()
    return result
  } catch (error) {
    if (error?.code && !uncertainErrors.has(error.code)) settle()
    throw error
  }
}

async function fetchPage(path, cursor, { match, filters = [], order }) {
  const source = collection(db, path)
  const conditions = filters.map((filter) => where(...filter))
  const sort = order?.length ? orderBy(...order) : orderBy(documentId())
  const rows = []
  let lastMatch = null
  let hasMore = false
  const batchSize = match ? 30 : PAGE_SIZE + 1

  while (true) {
    const read = await getDocs(query(source, ...conditions, sort, ...(cursor ? [startAfter(cursor)] : []), limit(batchSize)))
    for (const entry of read.docs) {
      const row = { ...entry.data(), id: entry.id }
      if (match && !match(row)) continue
      if (rows.length === PAGE_SIZE) { hasMore = true; break }
      rows.push(row)
      lastMatch = entry
    }
    if (hasMore || read.size < batchSize) break
    cursor = read.docs.at(-1)
  }
  return { rows, next: hasMore ? lastMatch : null }
}

export function useAdminPage(path, criteria, revision, options = {}) {
  const key = `${path}:${JSON.stringify(criteria)}`
  const [cursor, setCursor] = useState({ key, offsets: [null] })
  const offsets = cursor.key === key ? cursor.offsets : [null]
  const current = offsets.at(-1)
  const [page, setPage] = useState({ key: '', rows: [], loading: true, next: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (options.enabled === false) return
    let cancelled = false
    setPage((previous) => ({ ...previous, key, loading: true, error: null }))
    const result = options.fetch ? options.fetch(current) : fetchPage(path, current, options)
    result.then((result) => {
      if (!cancelled) setPage({ ...result, key, loading: false, error: null })
    }).catch((error) => {
      if (!cancelled) setPage({ rows: [], key, loading: false, next: null, error })
    })
    return () => { cancelled = true }
  }, [key, current, revision, attempt, options.enabled])

  const applicable = page.key === key
  return {
    ...page, loading: !applicable || page.loading, rows: applicable ? page.rows : [], page: offsets.length,
    previous: offsets.length > 1 ? () => setCursor({ key, offsets: offsets.slice(0, -1) }) : null,
    advance: applicable && page.next ? () => setCursor({ key, offsets: [...offsets, page.next] }) : null,
    retry: () => setAttempt((count) => count + 1),
  }
}

export function useAdminData(loader, dependencies) {
  const [state, setState] = useState({ data: undefined, error: null, loading: true })
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let live = true
    setState({ data: undefined, error: null, loading: true })
    Promise.resolve().then(loader).then((data) => {
      if (live) setState({ data, error: null, loading: false })
    }).catch((error) => {
      if (live) setState({ data: undefined, error, loading: false })
    })
    return () => { live = false }
  }, [...dependencies, retry])
  return { ...state, retry: () => setRetry((count) => count + 1) }
}

export async function loadAdminDoc(path, id) {
  if (!id) return null
  const snapshot = await getDoc(doc(db, path, id))
  return snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } : null
}

export async function loadBuiltinTemplates() {
  const source = query(collection(db, 'templates'), where('builtin', '==', true), limit(100))
  const snapshot = await getDocs(source)
  return new Map(snapshot.docs.map((entry) => [entry.id, entry.data()]))
}

export async function loadAdminPlans() {
  const source = collection(db, 'plans')
  const all = []
  let cursor = null
  do {
    const batch = await getDocs(query(source, orderBy(documentId()), ...(cursor ? [startAfter(cursor)] : []), limit(50)))
    all.push(...batch.docs.map((item) => ({ ...item.data(), id: item.id })))
    cursor = batch.size === 50 ? batch.docs.at(-1) : null
  } while (cursor)
  return all.filter(({ name }) => typeof name === 'string' && name.trim())
    .sort((left, right) => left.name.localeCompare(right.name, 'es'))
}
