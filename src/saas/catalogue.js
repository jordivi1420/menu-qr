import { useEffect, useState } from 'react'
import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, startAfter, where } from 'firebase/firestore'
import { db } from './firebase.js'
import { hydrateMedia } from './media.js'

export function useRemoteCatalogue(enabled) {
  const [catalogue, setCatalogue] = useState(null)
  useEffect(() => {
    if (!enabled) return
    let stopped = false
    let sequence = 0
    const templateQuery = collection(db, 'templates')
    const conditions = [where('status', 'in', ['published', 'archived']), orderBy('__name__')]
    return stopOnCleanup(onSnapshot(query(templateQuery, ...conditions, limit(100)), async first => {
      const revision = ++sequence
      try {
        const items = [...first.docs]
        let page = first
        while (page.size === 100 && !stopped) {
          page = await getDocs(query(templateQuery, ...conditions, startAfter(page.docs.at(-1)), limit(100)))
          items.push(...page.docs)
        }
        const visible = items.map(snapshot => ({ ...snapshot.data(), id: snapshot.id }))
        if (!stopped && sequence === revision) setCatalogue(visible)
      } catch { if (!stopped) setCatalogue([]) }
    }, () => { if (!stopped) setCatalogue([]) }), () => { stopped = true })
  }, [enabled])
  return enabled ? catalogue : []
}

function stopOnCleanup(stop, before) { return () => { before(); stop() } }

export async function loadRemoteTemplate(item) {
  if (!item || item.status !== 'published' || !item.versionId) return null
  const snapshot = await getDoc(doc(db, 'templates', item.id, 'versions', item.versionId))
  if (!snapshot.exists() || snapshot.data().status !== 'published') return null
  const document = await hydrateMedia(snapshot.data().document)
  return { ...document, templateId: item.id, templateVersion: item.versionId, name: item.name }
}
