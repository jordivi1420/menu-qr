import { MENU_PATH } from '../menu-data.js'

export const QR_SOURCE_PARAM = 'origen'

const EVENT_PREFIX = 'cartaviva:analytics:v1:event:'
const VISITOR_KEY = 'cartaviva:analytics:v1:visitor'
const SESSION_KEY = 'cartaviva:analytics:v1:session'
const SESSION_TIMEOUT = 30 * 60 * 1000
const types = new Set(['menu_open', 'qr_open', 'product_open', 'category_view', 'variant_select', 'video_play'])
const empty = Object.freeze([])
const listeners = new Set()
let snapshot
let currentSession

function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('')
}

function visitorId() {
  const stored = window.localStorage.getItem(VISITOR_KEY)
  if (stored) return stored
  const id = makeId()
  window.localStorage.setItem(VISITOR_KEY, id)
  return id
}

function getSession(timestamp, visitor) {
  try {
    currentSession = JSON.parse(window.sessionStorage.getItem(SESSION_KEY)) || currentSession
  } catch {
    // A restricted tab can still associate its current document's interactions.
  }
  if (currentSession?.visitor !== visitor || typeof currentSession?.id !== 'string' ||
      !Number.isFinite(currentSession?.lastEvent) || timestamp - currentSession.lastEvent >= SESSION_TIMEOUT) {
    currentSession = { id: makeId(), visitor, lastEvent: timestamp }
  } else {
    currentSession.lastEvent = timestamp
  }
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentSession))
  } catch {
    // Keep the in-memory session for this document.
  }
  return currentSession.id
}

function deviceType(agent) {
  if (/iPad|Tablet|PlayBook|Silk/i.test(agent) || (/Android/i.test(agent) && !/Mobile/i.test(agent))
    || (/Macintosh/i.test(agent) && navigator.maxTouchPoints > 1)) return 'tablet'
  if (navigator.userAgentData?.mobile || /Mobi|iPhone|iPod|Android/i.test(agent)) return 'mobile'
  return 'desktop'
}

function browserName(agent) {
  if (/Edg(?:A|iOS)?\//i.test(agent)) return 'Edge'
  if (/SamsungBrowser\//i.test(agent)) return 'Samsung Internet'
  if (/OPR\/|OPiOS\/|Opera\//i.test(agent)) return 'Opera'
  if (/Firefox\/|FxiOS\//i.test(agent)) return 'Firefox'
  if (/Chrome\/|CriOS\/|Chromium\//i.test(agent)) return 'Chrome'
  if (/Safari\//i.test(agent)) return 'Safari'
  return 'Otro'
}

function parseEvent(value) {
  try {
    const event = JSON.parse(value)
    return typeof event?.id === 'string' && /^\/menu\/[a-z0-9-]+$/.test(event.restaurantId || '')
      && types.has(event.type) && Number.isFinite(event.timestamp) ? event : null
  } catch {
    return null
  }
}

function sorted(events) {
  return events.sort((left, right) => left.timestamp - right.timestamp || left.id.localeCompare(right.id))
}

function readEvents() {
  try {
    const storage = window.localStorage
    const entries = []
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index)
      if (!key?.startsWith(EVENT_PREFIX)) continue
      const event = parseEvent(storage.getItem(key))
      if (event) entries.push(event)
    }
    return entries.length ? sorted(entries) : empty
  } catch {
    return empty
  }
}

function notify(next) {
  snapshot = next
  for (const listener of listeners) listener()
}

function onStorage(event) {
  if (event.storageArea !== window.localStorage) return
  if (event.key === null) {
    if (snapshot.length) notify(empty)
  } else if (event.key.startsWith(EVENT_PREFIX)) {
    const next = parseEvent(event.newValue)
    const remaining = snapshot.filter(({ id }) => EVENT_PREFIX + id !== event.key)
    if (next) notify(sorted([...remaining, next]))
    else if (remaining.length !== snapshot.length) notify(remaining.length ? remaining : empty)
  }
}

export function getAnalyticsEvents() {
  if (typeof window === 'undefined') return empty
  if (!snapshot) {
    snapshot = readEvents()
    window.addEventListener('storage', onStorage)
  }
  return snapshot
}

export function subscribeAnalytics(listener) {
  getAnalyticsEvents()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function recordAnalyticsEvent(type, details = {}, restaurantId = MENU_PATH) {
  if (typeof window === 'undefined' || !types.has(type)) return null
  let event
  try {
    const timestamp = Date.now()
    const visitor = visitorId()
    const agent = navigator.userAgent
    event = {
      ...details,
      id: makeId(),
      type,
      timestamp,
      restaurantId,
      visitorId: visitor,
      sessionId: getSession(timestamp, visitor),
      device: deviceType(agent),
      browser: browserName(agent),
    }
    window.localStorage.setItem(EVENT_PREFIX + event.id, JSON.stringify(event))
  } catch {
    return null
  }
  if (snapshot) notify(sorted([...snapshot, event]))
  return event
}
