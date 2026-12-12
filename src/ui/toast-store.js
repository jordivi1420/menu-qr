const EMPTY = Object.freeze([])
const durations = { success: 4200, error: 7500, warning: 6000, info: 4200 }

export function createToastStore(limit = 4) {
  let snapshot = EMPTY
  let nextId = 0
  const listeners = new Set()
  function emit(next) {
    snapshot = next.length ? next : EMPTY
    for (const listener of listeners) listener()
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    publish(notice) {
      if (!notice?.text || !String(notice.text).trim()) return null
      const type = Object.hasOwn(durations, notice.type) ? notice.type : 'info'
      const text = String(notice.text).trim()
      const existing = snapshot.find((item) => item.type === type && item.text === text)
      if (existing) return existing.id
      const item = { id: ++nextId, type, text, duration: durations[type] }
      emit([...snapshot, item].slice(-limit))
      return item.id
    },
    dismiss(id) {
      if (snapshot.some((item) => item.id === id)) emit(snapshot.filter((item) => item.id !== id))
    },
  }
}

export const toastStore = createToastStore()
export const notifyToast = (notice) => toastStore.publish(notice)
export const toast = Object.fromEntries(Object.keys(durations).map((type) => [type, (text) => notifyToast({ type, text })]))
