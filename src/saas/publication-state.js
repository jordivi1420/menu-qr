import { useEffect, useState } from 'react'
import { toMillis } from './permissions.js'
import { publicationHasChanges } from './publication-design.js'
import { useDocument } from './session.js'

export function usePublicationState(restaurant, draft, enabled) {
  const live = useDocument(enabled ? ['publicMenus', restaurant.slug] : null)
  const latest = live.value?.data
  const known = enabled && !live.loading && !live.error
  const liveKey = latest ? JSON.stringify({ design: latest.design, restaurant: latest.restaurant }) : null
  const draftKey = JSON.stringify({ ...draft, name: restaurant.name })
  const [comparison, setComparison] = useState(null)

  useEffect(() => {
    if (!known || !liveKey) return
    let active = true
    publicationHasChanges(JSON.parse(draftKey), JSON.parse(liveKey)).then(changed => {
      if (active) setComparison({ liveKey, draftKey, changed })
    }, () => {})
    return () => { active = false }
  }, [draftKey, liveKey, known])

  const historicalPublication = restaurant.publishedAt && (!restaurant.lastWithdrawalAt
    || toMillis(restaurant.publishedAt) > toMillis(restaurant.lastWithdrawalAt))
  return {
    isPublished: known ? Boolean(latest) : Boolean(historicalPublication),
    needsPublication: known && (!latest || Boolean(comparison?.liveKey === liveKey && comparison?.draftKey === draftKey && comparison.changed)),
  }
}
