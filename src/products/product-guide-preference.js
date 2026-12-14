const sessionVisits = new Set()

function visitKey(restaurantId) {
  const scope = restaurantId ? `restaurant:${restaurantId}` : 'demo'
  return `cartaviva:product-guide:seen:${scope}`
}

export function hasLocalProductGuideVisit(restaurantId) {
  const key = visitKey(restaurantId)
  if (sessionVisits.has(key)) return true
  try { return localStorage.getItem(key) === '1' } catch { return false }
}

export function recordProductGuideVisit() {
  if (hasLocalProductGuideVisit()) return false
  const key = visitKey()
  try {
    localStorage.setItem(key, '1')
  } catch {
    sessionVisits.add(key)
  }

  return true
}
