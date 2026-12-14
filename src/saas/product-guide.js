import { doc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { hasLocalProductGuideVisit } from '../products/product-guide-preference.js'

const verifiedVisits = new WeakMap()

export async function recordRestaurantProductGuideVisit(database, restaurantId) {
  if (!database || !restaurantId) return false
  if (!verifiedVisits.has(database)) verifiedVisits.set(database, new Set())
  const visited = verifiedVisits.get(database)
  if (visited.has(restaurantId)) return false

  const alreadySeenInBrowser = hasLocalProductGuideVisit(restaurantId)
  const visit = doc(database, 'restaurants', restaurantId, 'onboarding', 'productGuide')
  const shouldOpen = await runTransaction(database, async (transaction) => {
    if ((await transaction.get(visit)).exists()) return false
    transaction.set(visit, { seenAt: serverTimestamp() })
    return !alreadySeenInBrowser
  })

  visited.add(restaurantId)
  return shouldOpen
}
