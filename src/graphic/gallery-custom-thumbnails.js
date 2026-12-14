import { useEffect, useMemo, useRef, useState } from 'react'

const databaseName = 'cartaviva-graphic-thumbnails'
const storeName = 'thumbnails'
const cacheVersion = 1
const pending = new Map()
const memory = new Map()
let database
let renderQueue = Promise.resolve()

export function getCustomGalleryItems(graphics, blocks) {
  const items = []
  for (const [source, records] of [['graphic', graphics], ['blocks', blocks]]) {
    if (!Array.isArray(records)) continue
    for (const record of records) {
      const page = record?.document?.pages?.[0]
      const validGraphic = record?.document?.version === 2 && page?.width > 0 && page?.height > 0 && Array.isArray(page.objects)
      const validBlocks = record?.document?.version === 1 && Array.isArray(record.document.blocks) && record.document.appearance
      if (!record?.id || !record.name || !(source === 'graphic' ? validGraphic : validBlocks)) continue
      const { width = 1000, height = 1250, background } = page || {}
      const ratio = width / height
      const importedPdf = record.document.importedPdf === true
      const preview = importedPdf && record.thumbnail?.src ? record.thumbnail : { width, height }
      items.push({
        id: record.id, name: record.name, document: record.document, source, custom: true,
        style: importedPdf ? 'Importado de PDF' : 'Personalizado', cuisine: 'Personalizado', restaurantType: '', gastronomy: '',
        orientation: ratio > 1.04 ? 'Horizontal' : ratio < .96 ? 'Vertical' : 'Cuadrada',
        color: background || record.document.appearance?.background,
        description: importedPdf ? 'Carta importada de PDF con capas editables.' : 'Diseño guardado en tu biblioteca.',
        thumbnail: preview,
      })
    }
  }
  return items
}

function signature(document) {
  const text = JSON.stringify(document)
  let hash = 2166136261
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619)
  return `${cacheVersion}/${text.length}/${hash >>> 0}`
}

function openDatabase() {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('La caché de miniaturas está ocupada.'))
  }).catch(() => null)
  return database
}

async function accessThumbnailCache(id, entry) {
  const db = await openDatabase()
  if (!db) return null
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, entry ? 'readwrite' : 'readonly')
    const store = transaction.objectStore(storeName)
    const request = entry ? store.put(entry, id) : store.get(id)
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error)
    transaction.onerror = () => reject(transaction.error)
  }).catch(() => null)
}

function loadImage(item, data, revision) {
  const { id, source, document } = item
  const key = `${source}/${id}`
  const existing = memory.get(key)
  if (existing?.revision === revision) return Promise.resolve(existing.blob)
  const requestKey = `${key}/${revision}`
  if (pending.has(requestKey)) return pending.get(requestKey)

  const job = (async () => {
    const cached = await accessThumbnailCache(key)
    if (cached?.revision === revision && cached.blob instanceof Blob) return cached.blob

    const draw = renderQueue.then(async () => {
      const { renderCustomThumbnail } = await import('./render-custom-thumbnail.jsx')
      let graphic = document
      if (source === 'blocks') {
        const { migrateDesign } = await import('./graphic-migrate.js')
        graphic = migrateDesign(document, data, item.name)
      }
      return renderCustomThumbnail(graphic, data)
    })
    renderQueue = draw.catch(() => {})
    const blob = await draw
    await accessThumbnailCache(key, { revision, blob })
    return blob
  })().then((blob) => {
    memory.delete(key)
    memory.set(key, { revision, blob })
    if (memory.size > 40) memory.delete(memory.keys().next().value)
    return blob
  }).finally(() => pending.delete(requestKey))
  pending.set(requestKey, job)
  return job
}

export function useCustomGalleryImage(item, data, enabled) {
  const [image, setImage] = useState({ src: '', status: 'loading' })
  const input = useRef({ item, data })
  const revision = useMemo(() => enabled ? signature(item.document) : null, [enabled, item.document])
  input.current = { item, data }

  useEffect(() => {
    if (!revision) return
    let mounted = true
    let src
    setImage({ src: '', status: 'loading' })
    const { item: currentItem, data: currentData } = input.current
    loadImage(currentItem, currentData, revision).then((blob) => {
      if (!mounted) return
      src = URL.createObjectURL(blob)
      setImage({ src, status: 'ready' })
    }).catch(() => {
      if (mounted) setImage({ src: '', status: 'error' })
    })
    return () => {
      mounted = false
      if (src) URL.revokeObjectURL(src)
    }
  }, [item.id, item.source, revision])
  return image
}
