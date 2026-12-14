import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { validateTemplateDefinition } from '../functions/contract/template-format.js'
import { graphicTemplateMetadata } from '../src/graphic/template-metadata.js'
import { afiches, aficheDefinition, versionId as postersVersion } from './catalogue/afiches/definitions.mjs'
import { referencias, referenciaDefinition, versionId as referencesVersion } from './catalogue/referencias/definitions.mjs'

const productionProject = 'restaurantes-qr-dc746'
const testProject = 'demo-cartaviva'
const database = '(default)'
const collection = 'templates'
const collections = {
  afiches: {
    source: 'cartaviva-afiches', versionId: postersVersion, count: 10,
    entries: afiches.map(entry => ({ ...entry, assets: ['cover'] })),
    define: (id, images) => aficheDefinition(id, images.cover),
  },
  referencias: {
    source: 'cartaviva-cartas-de-autor', versionId: referencesVersion, count: 6, entries: referencias, define: referenciaDefinition,
  },
}

const hash = bytes => createHash('sha256').update(bytes).digest('hex')

async function asset(folder, id, versionId, role) {
  const bytes = await readFile(new URL(`./catalogue/${folder}/media/${id}-${role}.webp`, import.meta.url))
  if (bytes.length > 512 * 1024 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error(`El archivo ${id}-${role} debe ser un WebP de hasta 512 KB.`)
  }
  const checksum = hash(bytes)
  const path = `templatePublic/${id}/${versionId}/${role}-${checksum.slice(0, 20)}.webp`
  return { bytes, checksum, path, reference: `cv-storage:${path}` }
}

export async function prepareTemplateCollection(folder) {
  if (!Object.hasOwn(collections, folder)) throw new Error('Selecciona una colección registrada.')
  const { entries, count, versionId, source, define } = collections[folder]
  const sizes = JSON.parse(await readFile(new URL(`./catalogue/${folder}/thumbnail-sizes.json`, import.meta.url), 'utf8'))
  const originals = new Set(graphicTemplateMetadata.map(({ id }) => id))
  if (entries.length !== count || new Set(entries.map(({ id }) => id)).size !== count || entries.some(({ id }) => originals.has(id))) {
    throw new Error(`La colección debe contener ${count} identificadores nuevos y únicos.`)
  }
  return Promise.all(entries.map(async ({ id, assets: roles, metadata: display }) => {
    const [thumbnail, ...images] = await Promise.all(['thumbnail', ...roles].map(role => asset(folder, id, versionId, role)))
    const { width, height } = sizes[id] || {}
    if (![width, height].every(size => Number.isInteger(size) && size > 0 && size <= 960)) {
      throw new Error(`Faltan las dimensiones de la miniatura de ${id}.`)
    }
    const metadata = { ...display, thumbnail: { src: thumbnail.reference, width, height } }
    const document = validateTemplateDefinition(define(id, Object.fromEntries(roles.map((role, index) => [role, images[index].reference]))))
    const fingerprint = hash(JSON.stringify({ document, metadata }))
    const version = { document, metadata, status: 'published', source, fingerprint }
    const catalogue = { ...metadata, status: 'published', versionId, builtin: false, source, fingerprint }
    return { id, catalogue, version, assets: [...images, thumbnail] }
  }))
}

export const prepareAfiches = () => prepareTemplateCollection('afiches')

function references(db, records) {
  return records.map(record => {
    const catalogue = db.collection(collection).doc(record.id)
    return { record, catalogue, version: catalogue.collection('versions').doc(record.catalogue.versionId), draft: db.collection('templateDrafts').doc(record.id) }
  })
}

async function plan(reader, refs) {
  const snapshots = await reader.getAll(...refs.flatMap(({ catalogue, version, draft }) => [catalogue, version, draft]))
  return refs.map((entry, index) => {
    const [catalogue, version, draft] = snapshots.slice(index * 3, index * 3 + 3)
    if (!catalogue.exists && !version.exists && !draft.exists) return { ...entry, exists: false }
    const { source, fingerprint, versionId } = entry.record.catalogue
    if (catalogue.get('source') !== source || catalogue.get('fingerprint') !== fingerprint
        || version.get('source') !== source || version.get('fingerprint') !== fingerprint || version.get('status') !== 'published') {
      throw new Error(`El identificador ${entry.record.id} o su versión ${versionId} está ocupado. Se conservó el documento existente.`)
    }
    return { ...entry, exists: true, status: catalogue.get('status'), activeVersion: catalogue.get('versionId') }
  })
}

async function store(bucket, asset) {
  const file = bucket.file(asset.path)
  try {
    await file.save(asset.bytes, {
      resumable: false, preconditionOpts: { ifGenerationMatch: 0 },
      metadata: { contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' },
    })
  } catch (error) {
    if (Number(error.code) !== 412) throw error
  }
  const [stored] = await file.download()
  if (hash(stored) !== asset.checksum) throw new Error(`El recurso ${asset.path} ya existe con contenido distinto.`)
}

async function publish(db, bucket, refs, timestamp) {
  const preflight = await plan(db, refs)
  const pending = preflight.filter(({ exists }) => !exists)
  await Promise.all(pending.flatMap(({ record }) => record.assets.map(file => store(bucket, file))))

  return db.runTransaction(async tx => {
    const latest = await plan(tx, refs)
    for (const { record, catalogue, version, exists } of latest) {
      if (exists) continue
      tx.create(version, { ...record.version, publishedAt: timestamp })
      tx.create(catalogue, { ...record.catalogue, createdAt: timestamp, updatedAt: timestamp, publishedAt: timestamp })
    }
    return latest.filter(({ exists }) => !exists).length
  })
}

async function verify(db, bucket, refs, storageOrigin) {
  const current = await plan(db, refs)
  if (current.some(({ exists }) => !exists)) throw new Error(`Pendientes: ${current.filter(({ exists }) => !exists).map(({ record }) => record.id).join(', ')}`)
  const versions = await db.getAll(...current.map(({ version }) => version))
  for (const [index, { record }] of current.entries()) {
    const stored = versions[index]
    if (!isDeepStrictEqual(stored.get('document'), record.version.document) || !isDeepStrictEqual(stored.get('metadata'), record.version.metadata)) {
      throw new Error(`La versión publicada de ${record.id} contiene una definición o metadatos distintos.`)
    }
  }
  // Read the same public media endpoints used by Firebase Storage in the browser.
  for (const { record } of current) {
    await Promise.all(record.assets.map(async file => {
      const url = `${storageOrigin}/v0/b/${bucket.name}/o/${encodeURIComponent(file.path)}?alt=media`
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
      if (!response.ok || response.headers.get('content-type')?.split(';')[0] !== 'image/webp'
          || hash(Buffer.from(await response.arrayBuffer())) !== file.checksum) {
        throw new Error(`No se pudo verificar ${file.path} desde Firebase Storage (HTTP ${response.status}).`)
      }
    }))
  }
  return current.map(({ record, status, activeVersion }) => ({
    id: record.id, versionId: record.catalogue.versionId, status, activeVersion, assetsVerified: record.assets.length,
  }))
}

async function main() {
  const { values } = parseArgs({ options: {
    project: { type: 'string' }, apply: { type: 'boolean' }, 'dry-run': { type: 'boolean' }, verify: { type: 'boolean' },
    collection: { type: 'string', default: 'afiches' },
  } })
  const { project, collection: folder, apply, 'dry-run': dryRun, verify: verifyOnly } = values
  if (![productionProject, testProject].includes(project) || [apply, dryRun, verifyOnly].filter(Boolean).length !== 1) {
    throw new Error(`Usa --project ${productionProject} o ${testProject}, y uno de --dry-run, --apply o --verify.`)
  }
  const { FIRESTORE_EMULATOR_HOST: firestoreHost, FIREBASE_STORAGE_EMULATOR_HOST: storageHost, STORAGE_EMULATOR_HOST: gcsHost } = process.env
  const local = project === testProject
  if (!local && (firestoreHost || storageHost || gcsHost)) throw new Error('El destino real requiere quitar las variables de emuladores de Firestore y Storage.')
  if (local && ![firestoreHost, storageHost].every(host => /^(localhost|127\.0\.0\.1):\d+$/.test(host || ''))) {
    throw new Error('Inicia ambos emuladores locales para usar el proyecto de pruebas.')
  }

  const records = await prepareTemplateCollection(folder)
  const storageBucket = local ? `${testProject}.appspot.com` : `${productionProject}.firebasestorage.app`
  console.log(JSON.stringify({ project, database, collection, versionId: collections[folder].versionId, storageBucket, ids: records.map(({ id }) => id) }, null, 2))
  const require = createRequire(new URL('../functions/package.json', import.meta.url))
  const { deleteApp, initializeApp } = require('firebase-admin/app')
  const { FieldValue, getFirestore } = require('firebase-admin/firestore')
  const { getStorage } = require('firebase-admin/storage')
  const app = initializeApp({ projectId: project, storageBucket })
  try {
    const db = getFirestore(app)
    const bucket = getStorage(app).bucket()
    const refs = references(db, records)
    if (dryRun) {
      const state = await plan(db, refs)
      console.log(JSON.stringify({ pending: state.filter(({ exists }) => !exists).map(({ record }) => record.id), existing: state.filter(({ exists }) => exists).length }, null, 2))
      return
    }
    if (apply) {
      const created = await publish(db, bucket, refs, FieldValue.serverTimestamp())
      console.log(JSON.stringify({ created, preserved: records.length - created }))
    }
    const origin = local ? `http://${storageHost}` : 'https://firebasestorage.googleapis.com'
    const result = await verify(db, bucket, refs, origin)
    console.table(result)
  } finally {
    await deleteApp(app)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
