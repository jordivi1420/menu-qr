import { getApp } from 'firebase-admin/app'
import { getStorage } from 'firebase-admin/storage'
import { DomainError, keyOf, requireThat } from './domain.js'
import { MAX_PRODUCT_VIDEO_BYTES, PRODUCT_VIDEO_INPUT_TYPES, PRODUCT_VIDEO_MIME, ProductVideoValidationError } from './contract/product-video.js'
import { isProductVideoUploadId, productVideoPath } from './contract/product-video-reference.js'
import { prepareProductVideo } from './video-conversion.js'

const assetPrefix = 'cv-storage:'
const assetName = /^[a-zA-Z\d_-][a-zA-Z\d_.-]{0,157}$/
const draftAreas = ['products', 'promotions', 'brand', 'editor', 'designs']
const videoMetadata = { contentType: PRODUCT_VIDEO_MIME, cacheControl: 'private,no-store', metadata: { cartavivaVideo: '1' } }
const has = (source, index, target) => source.subarray(index, index + target.length).equals(Buffer.from(target))

export function imageType(bytes) {
  if (has(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (has(bytes, 0, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (has(bytes, 0, 'RIFF') && has(bytes, 8, 'WEBP')) return 'image/webp'
  if (has(bytes, 0, 'GIF89a') || has(bytes, 0, 'GIF87a')) return 'image/gif'
  if (has(bytes, 0, 'BM')) return 'image/bmp'
  if (has(bytes, 4, 'ftyp') && (has(bytes, 8, 'avif') || has(bytes, 8, 'avis'))) return 'image/avif'
  return null
}

function bucket() {
  const app = getApp()
  const project = process.env.GCLOUD_PROJECT || app.options.projectId
  if (process.env.FIREBASE_STORAGE_EMULATOR_HOST || process.env.STORAGE_EMULATOR_HOST) {
    return getStorage().bucket(process.env.CARTAVIVA_STORAGE_BUCKET || app.options.storageBucket || `${project}.appspot.com`)
  }
  return getStorage().bucket(process.env.CARTAVIVA_STORAGE_BUCKET || app.options.storageBucket)
}

function walk(value, transform) {
  if (typeof value === 'string' && value.startsWith(assetPrefix)) return transform(value)
  if (Array.isArray(value)) return value.map(child => walk(child, transform))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, walk(child, transform)]))
  return value
}

export function storageReferences(value) {
  const references = new Set()
  walk(value, reference => { references.add(reference); return reference })
  requireThat(references.size <= 240, 'Hay demasiados archivos en el documento.')
  return references
}

export function ownedRestaurantAsset(reference, restaurantId) {
  const [namespace, id, area, file, trailing] = reference.slice(assetPrefix.length).split('/')
  return !trailing && namespace === 'restaurants' && id === restaurantId && draftAreas.includes(area) && typeof file === 'string' && assetName.test(file)
    ? { area, file }
    : null
}

function isPublishedTemplateAsset(reference) {
  const parts = reference.slice(assetPrefix.length).split('/')
  return parts.length === 4 && parts[0] === 'templatePublic' && parts.slice(1).every(part => assetName.test(part))
}

async function copyImage(sourcePath, destinationPath, maxSize) {
  const store = bucket()
  const source = store.file(sourcePath)
  let sourceMetadata
  try { [sourceMetadata] = await source.getMetadata() }
  catch (error) {
    if (Number(error.code) === 404) requireThat(false, 'Falta uno de los archivos de la carta. Vuelve a cargarlo antes de publicar.', 'failed-precondition')
    throw error
  }
  requireThat(Number(sourceMetadata.size) > 0 && Number(sourceMetadata.size) <= maxSize, 'Un archivo excede el límite de almacenamiento.')
  requireThat(typeof sourceMetadata.generation === 'string', 'El archivo no tiene una versión de almacenamiento válida.')
  const destination = destinationPath(sourceMetadata.generation)
  const result = store.file(destination)
  const [alreadyCopied] = await result.exists()
  if (alreadyCopied) return `${assetPrefix}${destination}`
  const [bytes] = await store.file(sourcePath, { generation: sourceMetadata.generation }).download()
  const contentType = imageType(bytes)
  requireThat(bytes.length <= maxSize && contentType && contentType === sourceMetadata.contentType, 'El contenido gráfico no coincide con el tipo de archivo permitido.')
  try {
    await result.save(bytes, { resumable: false, preconditionOpts: { ifGenerationMatch: 0 }, metadata: { contentType, cacheControl: 'private,no-store' } })
  } catch (error) {
    if (Number(error.code) !== 412) throw error
  }
  return `${assetPrefix}${destination}`
}

async function existingMetadata(file) {
  try { return (await file.getMetadata())[0] }
  catch (error) {
    if (Number(error.code) === 404) return null
    throw error
  }
}

function videoSizeAllowed(size) {
  return Number.isSafeInteger(Number(size)) && Number(size) > 0 && Number(size) <= MAX_PRODUCT_VIDEO_BYTES
}

function validatedVideoMetadata(metadata) {
  return metadata?.contentType === PRODUCT_VIDEO_MIME && metadata.metadata?.cartavivaVideo === '1' && videoSizeAllowed(metadata.size)
}

export async function validateProductVideoUpload(restaurantId, area, uploadId, format = 'mp4') {
  requireThat(isProductVideoUploadId(uploadId), 'No se reconoció el archivo de video.')
  requireThat(typeof format === 'string' && Object.hasOwn(PRODUCT_VIDEO_INPUT_TYPES, format), 'Selecciona un video en formato MP4, MOV o WebM.')
  const store = bucket()
  const name = `${uploadId}.mp4`
  const destination = `restaurants/${restaurantId}/${area}/${name}`
  const result = store.file(destination)
  const reference = `${assetPrefix}${destination}`
  if (validatedVideoMetadata(await existingMetadata(result))) return { reference }
  const stagedPath = `productVideoUploads/${restaurantId}/${area}/${uploadId}.${format}`
  const metadata = await existingMetadata(store.file(stagedPath))
  if (!metadata && validatedVideoMetadata(await existingMetadata(result))) return { reference }
  requireThat(metadata && typeof metadata.generation === 'string', 'El video no terminó de cargarse. Vuelve a intentar.', 'failed-precondition')
  const staged = store.file(stagedPath, { generation: metadata.generation })
  const clean = () => staged.delete({ ignoreNotFound: true, ifGenerationMatch: metadata.generation }).catch(() => {})

  try {
    requireThat(videoSizeAllowed(metadata.size), 'El video debe pesar como máximo 30 MB.')
    requireThat(metadata.contentType === PRODUCT_VIDEO_INPUT_TYPES[format] && !metadata.contentEncoding, 'Sube un video en formato MP4, MOV o WebM.')
    const [bytes] = await staged.download({ decompress: false })
    const normalized = await prepareProductVideo(bytes, format)
    try {
      await result.save(normalized, { resumable: false, preconditionOpts: { ifGenerationMatch: 0 }, metadata: videoMetadata })
    } catch (error) {
      if (Number(error.code) !== 412 || !validatedVideoMetadata(await existingMetadata(result))) throw error
    }
  } catch (error) {
    if (error instanceof ProductVideoValidationError && error.code === 'timeout') {
      throw new DomainError('deadline-exceeded', error.message)
    }
    if (error instanceof DomainError || error instanceof ProductVideoValidationError) await clean()
    if (!(error instanceof ProductVideoValidationError)) throw error
    throw new DomainError('invalid-argument', error.message)
  }
  await clean()
  return { reference }
}

async function copyProductVideo(sourcePath, destinationPath) {
  const store = bucket()
  const metadata = await existingMetadata(store.file(sourcePath))
  if (!validatedVideoMetadata(metadata) || typeof metadata.generation !== 'string') return null
  const destination = destinationPath(metadata.generation)
  const result = store.file(destination)
  const [alreadyCopied] = await result.exists()
  if (alreadyCopied) return `${assetPrefix}${destination}`
  try {
    await store.file(sourcePath, { generation: metadata.generation }).copy(result, {
      contentType: PRODUCT_VIDEO_MIME, cacheControl: 'private,no-store', preconditionOpts: { ifGenerationMatch: 0 },
    })
  } catch (error) {
    if (Number(error.code) !== 412) throw error
  }
  return `${assetPrefix}${destination}`
}

async function prepareAssets(value, prepare) {
  const references = [...storageReferences(value)]
  const mapped = new Map()
  for (let i = 0; i < references.length; i += 6) {
    await Promise.all(references.slice(i, i + 6).map(async reference => mapped.set(reference, await prepare(reference))))
  }
  return { value: walk(value, reference => mapped.get(reference)), references: [...new Set(mapped.values())].filter(Boolean) }
}

export function checkRestaurantReferences(value, restaurantId) {
  for (const reference of storageReferences(value)) {
    requireThat(ownedRestaurantAsset(reference, restaurantId) || isPublishedTemplateAsset(reference), 'Un recurso pertenece a otro restaurante o a una plantilla privada.', 'permission-denied')
  }
}

export async function publishRestaurantAssets(value, restaurantId, slug) {
  const destination = `menuPublic/${slug}/`
  const result = await prepareAssets(value, reference => {
    if (isPublishedTemplateAsset(reference)) return reference
    const owned = ownedRestaurantAsset(reference, restaurantId)
    requireThat(owned, 'Un recurso pertenece a otro restaurante o a una plantilla privada.', 'permission-denied')
    const piece = `${owned.area}--${keyOf(owned.file).slice(0, 12)}--${owned.file}`.slice(0, 125)
    if (productVideoPath(reference)) return copyProductVideo(reference.slice(assetPrefix.length), generation => `${destination}${generation}--${piece}`)
    return copyImage(reference.slice(assetPrefix.length), generation => `${destination}${generation}--${piece}`, 8 * 1024 * 1024)
  })
  return { data: result.value, assetFiles: result.references.filter(reference => reference.startsWith(`${assetPrefix}${destination}`)).map(reference => reference.slice(assetPrefix.length + destination.length)) }
}

export function checkTemplateReferences(value, templateId) {
  const prefix = `templateDrafts/${templateId}/`
  for (const reference of storageReferences(value)) {
    const source = reference.slice(assetPrefix.length)
    const isOwnPublished = source.startsWith(`templatePublic/${templateId}/`) && isPublishedTemplateAsset(reference)
    requireThat(isOwnPublished || source.startsWith(prefix) && assetName.test(source.slice(prefix.length)), 'Un recurso no pertenece al borrador de esta plantilla.', 'permission-denied')
  }
}

export async function publishTemplateAssets(value, templateId, versionId) {
  checkTemplateReferences(value, templateId)
  return (await prepareAssets(value, reference => {
    const source = reference.slice(assetPrefix.length)
    if (isPublishedTemplateAsset(reference)) return reference
    const file = source.split('/').at(-1).slice(0, 125)
    return copyImage(source, generation => `templatePublic/${templateId}/${versionId}/${generation}--${file}`, 4 * 1024 * 1024)
  })).value
}
