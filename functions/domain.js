import { createHash } from 'node:crypto'

export const REGION = 'southamerica-east1'
export const MODULES = ['overview', 'products', 'categories', 'promotions', 'designs', 'editor', 'brand', 'qr']
export const DRAFT_AREAS = ['products', 'promotions', 'categories', 'profile', 'designs', 'editor']
export const DRAFT_MODULES = { products: 'products', promotions: 'promotions', categories: 'categories', profile: 'brand', designs: 'designs', editor: 'editor' }
export const DAY = 86_400_000
const BOGOTA_OFFSET = 5 * 60 * 60 * 1000

export class DomainError extends Error {
  constructor(code, message, details) {
    super(message)
    this.code = code
    this.details = details
  }
}

export function requireThat(condition, message, code = 'invalid-argument') {
  if (!condition) throw new DomainError(code, message)
}

export function record(value, label = 'Los datos') {
  requireThat(value && typeof value === 'object' && !Array.isArray(value), `${label} deben estar en un objeto.`)
  return value
}

export function text(value, label, max, { required = true } = {}) {
  if (!required && value == null) return ''
  requireThat(typeof value === 'string', `${label} debe ser texto.`)
  const result = value.trim()
  requireThat((!required || result.length > 0) && result.length <= max, `${label} debe tener ${required ? 'entre 1 y ' : 'hasta '}${max} caracteres.`)
  return result
}

export function id(value, label = 'El identificador') {
  requireThat(typeof value === 'string' && /^[\w-]{1,128}$/.test(value), `${label} no es válido.`)
  return value
}

export function integer(value, label, min, max) {
  requireThat(Number.isSafeInteger(value) && value >= min && value <= max, `${label} debe ser un entero entre ${min} y ${max}.`)
  return value
}

export function flag(value, label) {
  requireThat(typeof value === 'boolean', `${label} requiere una decisión explícita.`)
  return value
}

export function modules(values) {
  requireThat(Array.isArray(values) && values.length <= MODULES.length && values.every(value => MODULES.includes(value)), 'La lista de módulos no es válida.')
  return MODULES.filter(value => values.includes(value))
}

export function overrides(values = {}) {
  record(values, 'Las excepciones')
  requireThat(Object.entries(values).every(([key, value]) => MODULES.includes(key) && typeof value === 'boolean'), 'Las excepciones de módulos no son válidas.')
  return values
}

export function timeOf(value) {
  return value?.toMillis?.() ?? value ?? NaN
}

export function hasVigency(restaurant, now) {
  return timeOf(restaurant.startsAt) <= now && timeOf(restaurant.endsAt) > now
}

export function allowedModule(restaurant, plan, module, now) {
  return restaurant.status === 'active' && hasVigency(restaurant, now)
    && (restaurant.overrides?.[module] ?? Boolean(plan?.modules?.includes(module)))
}

export function localDay(value, label) {
  requireThat(typeof value === 'string' && /^20\d\d-\d\d-\d\d$/.test(value), `${label} debe tener el formato AAAA-MM-DD.`)
  const utc = Date.parse(`${value}T00:00:00Z`)
  requireThat(Number.isFinite(utc) && new Date(utc).toISOString().slice(0, 10) === value, `${label} no es una fecha válida.`)
  return utc + BOGOTA_OFFSET
}

export function bogotaDay(now) {
  return Math.floor((now - BOGOTA_OFFSET) / DAY) * DAY + BOGOTA_OFFSET
}

export function addCalendarMonths(instant, months) {
  const local = new Date(instant - BOGOTA_OFFSET)
  const day = local.getUTCDate()
  local.setUTCDate(1)
  local.setUTCMonth(local.getUTCMonth() + months)
  const availableDays = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)).getUTCDate()
  local.setUTCDate(Math.min(day, availableDays))
  return local.getTime() + BOGOTA_OFFSET
}

export function activationWindow(input, now, periodMonths) {
  const startsAt = input.startsOn ? localDay(input.startsOn, 'La fecha de inicio') : now
  const endsAt = input.endsOn ? localDay(input.endsOn, 'La fecha de vencimiento') + DAY : addCalendarMonths(startsAt, periodMonths)
  requireThat(endsAt > startsAt && endsAt > now, 'La vigencia debe finalizar después del inicio y del momento actual.')
  return { startsAt, endsAt }
}

export function renewalWindow(restaurant, input, now, periodMonths) {
  const lastEnd = timeOf(restaurant.endsAt)
  const existing = lastEnd > now
  const startsAt = existing ? timeOf(restaurant.startsAt)
    : input.startsOn ? localDay(input.startsOn, 'La fecha de reactivación') : now
  requireThat(existing || !Number.isFinite(lastEnd) || startsAt >= bogotaDay(lastEnd), 'La reactivación no puede comenzar antes del vencimiento anterior.')
  const base = existing ? lastEnd : startsAt
  const periods = integer(input.periods ?? 1, 'Los períodos', 1, 24)
  const endsAt = input.endsOn ? localDay(input.endsOn, 'La fecha de vencimiento') + DAY : addCalendarMonths(base, periodMonths * periods)
  requireThat(endsAt > base && endsAt > now, 'El nuevo vencimiento debe extender la vigencia y quedar en el futuro.')
  return { startsAt, endsAt }
}

export function slugOf(name) {
  return name.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64).replace(/-$/, '')
}

export function slug(value) {
  requireThat(typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 80, 'La dirección de la carta debe usar letras minúsculas, números y guiones.')
  return value
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]))
  return value
}

export function keyOf(...value) {
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex')
}
