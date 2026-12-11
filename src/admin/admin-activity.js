import { useSyncExternalStore } from 'react'

const key = 'cartaviva:admin:activity'
const signal = 'cartaviva:admin:activity-changed'
const empty = Object.freeze([])
let previous
let snapshot = empty

function getActivity() {
  try {
    const stored = localStorage.getItem(key)
    if (stored !== previous) {
      previous = stored
      const decoded = JSON.parse(stored)
      snapshot = Array.isArray(decoded) ? decoded : empty
    }
  } catch {
    snapshot = empty
  }
  return snapshot
}

function subscribe(listener) {
  function onStorage(event) {
    if (event.key === null || event.key === key) listener()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(signal, listener)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(signal, listener)
  }
}

export function notifyAdmin(message) {
  const createdAt = Date.now()
  try {
    const id = globalThis.crypto?.randomUUID?.() || `${createdAt}-${Math.random().toString(36).slice(2)}`
    localStorage.setItem(key, JSON.stringify([{ id, message, createdAt }, ...getActivity()].slice(0, 30)))
    window.dispatchEvent(new Event(signal))
  } catch {
    // Keep the editor and catalog's own success feedback when storage is unavailable.
  }
}

export function useAdminActivity() {
  return useSyncExternalStore(subscribe, getActivity, () => empty)
}
