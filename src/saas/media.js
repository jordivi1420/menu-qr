import { getBlob, ref, uploadBytes } from 'firebase/storage'
import { storage } from './firebase.js'

const prefix = 'cv-storage:'
const imageSize = 5 * 1024 * 1024
const safeImageTypes = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/avif': 'avif' }
const downloads = new Map()
const originals = new Map()

export async function uploadImage(file, path) {
  const extension = safeImageTypes[file.type]
  const maxMB = path.startsWith('templateDrafts/') ? 4 : 5
  if (!extension || !file.size || file.size > maxMB * 1024 * 1024) throw new Error(`Usa una imagen JPG, PNG, WebP o AVIF de hasta ${maxMB} MB.`)
  const destination = path.match(/\.(png|jpe?g|webp|avif)$/i) ? path : `${path}.${extension}`
  await uploadBytes(ref(storage, destination), file, { contentType: file.type })
  return prefix + destination
}

function mediaBlob(value) {
  if (!downloads.has(value)) {
    const load = getBlob(ref(storage, value.slice(prefix.length)), imageSize).then(blob => {
      const url = URL.createObjectURL(blob)
      originals.set(url, value)
      return url
    }).catch(error => {
      downloads.delete(value)
      throw error
    })
    downloads.set(value, load)
  }
  return downloads.get(value)
}

async function transform(value, map) {
  if (typeof value === 'string') return map(value)
  if (Array.isArray(value)) return Promise.all(value.map(item => transform(item, map)))
  if (!value || Object.getPrototypeOf(value) !== Object.prototype) return value
  return Object.fromEntries(await Promise.all(Object.entries(value).filter(([, entry]) => entry !== undefined)
    .map(async ([key, entry]) => [key, await transform(entry, map)])))
}

export function hydrateMedia(value) {
  return transform(value, text => text.startsWith(prefix) ? mediaBlob(text).catch(() => null) : text)
}

const inFlight = new Map()

export function storeMedia(value, restaurantId, area) {
  return transform(value, async text => {
    if (originals.has(text)) return originals.get(text)
    if (!text.startsWith('data:image/')) return text
    const key = `${restaurantId}/${area}/${text}`
    if (!inFlight.has(key)) {
      const operation = fetch(text).then(response => response.blob())
        .then(blob => uploadImage(blob, `restaurants/${restaurantId}/${area}/${crypto.randomUUID()}`))
        .finally(() => inFlight.delete(key))
      inFlight.set(key, operation)
    }
    return inFlight.get(key)
  })
}

export function releaseMedia() {
  for (const url of originals.keys()) URL.revokeObjectURL(url)
  originals.clear()
  downloads.clear()
}
