import { getBlob, ref, uploadBytes, uploadBytesResumable } from 'firebase/storage'
import { MAX_PRODUCT_VIDEO_BYTES, PRODUCT_VIDEO_INPUT_TYPES, productVideoInputFormat } from '../../functions/contract/product-video.js'
import { productVideoPath } from '../../functions/contract/product-video-reference.js'
import { newId } from '../menu-data.js'
import { invoke, storage } from './firebase.js'

const prefix = 'cv-storage:'
const imageSize = 5 * 1024 * 1024
const safeImageTypes = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/avif': 'avif' }
const imageCache = import.meta.hot?.data.imageCache ?? { downloads: new Map(), originals: new Map() }
if (import.meta.hot) import.meta.hot.data.imageCache = imageCache
const { downloads, originals } = imageCache
const videoUploads = new WeakMap()

export async function uploadImage(file, path) {
  const extension = safeImageTypes[file.type]
  const maxMB = path.startsWith('templateDrafts/') ? 4 : 5
  if (!extension || !file.size || file.size > maxMB * 1024 * 1024) throw new Error(`Usa una imagen JPG, PNG, WebP o AVIF de hasta ${maxMB} MB.`)
  const destination = path.match(/\.(png|jpe?g|webp|avif)$/i) ? path : `${path}.${extension}`
  await uploadBytes(ref(storage, destination), file, { contentType: file.type })
  return prefix + destination
}

export async function uploadProductVideo(file, restaurantId, area) {
  if (!file?.size || file.size > MAX_PRODUCT_VIDEO_BYTES) throw new Error('El video debe pesar como máximo 30 MB.')
  const format = productVideoInputFormat(file)
  if (!format) throw new Error('Selecciona un video en formato MP4, MOV o WebM.')
  const scope = `${restaurantId}/${area}`
  let upload = videoUploads.get(file)
  if (upload?.scope !== scope) {
    const uploadId = newId()
    const pending = uploadBytesResumable(ref(storage, `productVideoUploads/${scope}/${uploadId}.${format}`), file, {
      contentType: PRODUCT_VIDEO_INPUT_TYPES[format],
    })
    upload = { scope, uploadId, pending }
    videoUploads.set(file, upload)
  }
  try { await upload.pending }
  catch (error) {
    if (videoUploads.get(file) === upload) videoUploads.delete(file)
    throw error
  }
  try {
    const { reference } = await invoke('validateProductVideo', { restaurantId, area, uploadId: upload.uploadId, format }, { timeout: 185_000 })
    if (!productVideoPath(reference)) throw new Error('No pudimos guardar el video. Vuelve a intentar.')
    return reference
  } catch (error) {
    if (['functions/invalid-argument', 'functions/failed-precondition'].includes(error.code) && videoUploads.get(file) === upload) videoUploads.delete(file)
    throw error
  }
}

export async function loadProductVideo(value) {
  const path = productVideoPath(value)
  if (!path || !storage) throw new Error('El video no está disponible.')
  const blob = await getBlob(ref(storage, path), MAX_PRODUCT_VIDEO_BYTES)
  return URL.createObjectURL(blob)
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
  return transform(value, text => text.startsWith(prefix) && !productVideoPath(text) ? mediaBlob(text).catch(() => text) : text)
}

export function resolveImageResource(src) {
  return typeof src === 'string' && src.startsWith(prefix) ? mediaBlob(src) : Promise.resolve(src)
}

export async function hydrateBrandDraft(value) {
  if (!Array.isArray(value?.brand?.images)) return hydrateMedia(value)
  const { images, ...brand } = value.brand
  const hydrated = await hydrateMedia(brand)
  return { ...value, brand: { ...hydrated, images } }
}

const inFlight = new Map()

export async function storeMedia(value, restaurantId, area) {
  // Resolve previews back to their persisted references before starting any uploads.
  const restored = await transform(value, text => {
    if (!text.startsWith('blob:')) return text
    const reference = originals.get(text)
    if (reference) return reference
    throw Object.assign(new Error('Recarga el panel para recuperar las imágenes del catálogo y vuelve a guardar.'), {
      code: 'cartaviva/missing-media-reference',
    })
  })
  return transform(restored, text => {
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
