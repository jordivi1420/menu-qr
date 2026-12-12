import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { createGraphicTemplate, getGraphicTemplates, isGraphicDocument } from '../src/graphic/graphic-model.js'
import { graphicTemplateMetadata } from '../src/graphic/template-metadata.js'
import { seedMenu } from '../src/menu-data.js'

const productionProject = 'restaurantes-qr-dc746'
const emulatorProject = 'demo-cartaviva'
const expectedCount = 63
const baseVersionId = 'builtin-v1'

function validateFirestoreValue(value, depth = 0, parentIsArray = false) {
  if (depth > 20) throw new Error('Hay datos con demasiados niveles de anidamiento.')
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) return
  if (Array.isArray(value)) {
    if (parentIsArray) throw new Error('Una lista contiene otra lista directamente.')
    value.forEach(item => validateFirestoreValue(item, depth + 1, true))
    return
  }
  if (!value || Object.getPrototypeOf(value) !== Object.prototype) throw new Error('Hay un valor incompatible con Firestore.')
  for (const [key, item] of Object.entries(value)) {
    if (/^__.*__$/.test(key)) throw new Error(`El campo ${key} está reservado por Firestore.`)
    if (item !== undefined) validateFirestoreValue(item, depth + 1)
  }
}

export function prepareBuiltInCatalogue() {
  const factories = getGraphicTemplates(seedMenu)
  const factoryIds = new Set(factories.map(({ id }) => id))
  const metadataIds = new Set(graphicTemplateMetadata.map(({ id }) => id))
  if (factories.length !== expectedCount || graphicTemplateMetadata.length !== expectedCount || metadataIds.size !== expectedCount
      || factoryIds.size !== expectedCount || [...metadataIds].some(id => !factoryIds.has(id))) {
    throw new Error(`La galería y el motor gráfico deben compartir exactamente ${expectedCount} identificadores únicos.`)
  }

  return graphicTemplateMetadata.map(({ id, ...metadata }) => {
    const { thumbnail } = metadata
    if (!/^[a-z0-9-]+$/.test(id) || thumbnail?.src !== `/template-thumbnails/${id}.webp`
        || !(thumbnail.width > 0 && thumbnail.height > 0)
        || !existsSync(new URL(`../public${thumbnail.src}`, import.meta.url))) {
      throw new Error(`La plantilla ${id} tiene un identificador o una miniatura inválidos.`)
    }

    const recipe = createGraphicTemplate(seedMenu, id)
    if (!isGraphicDocument(recipe) || recipe.templateId !== id) {
      throw new Error(`El motor no generó un documento válido para ${id}.`)
    }

    // Omit undefined fields the same way the editor's JSON export does.
    const catalogue = { ...metadata, builtin: true, status: 'published', baseVersionId }
    const rawVersion = { status: 'published', kind: 'builtin', recipeId: id, metadata, document: recipe }
    try { validateFirestoreValue(rawVersion) }
    catch (error) { throw new Error(`Plantilla ${id}: ${error.message}`, { cause: error }) }
    const version = JSON.parse(JSON.stringify(rawVersion))
    const bytes = Buffer.byteLength(JSON.stringify(version))
    if (bytes > 750 * 1024) throw new Error(`La versión de ${id} excede el tamaño previsto para Firestore.`)
    return { id, catalogue, version, bytes }
  })
}

async function publish(db, recipes, timestamp) {
  const references = recipes.map(recipe => {
    const catalogue = db.collection('templates').doc(recipe.id)
    return { catalogue, version: catalogue.collection('versions').doc(baseVersionId) }
  })

  return db.runTransaction(async tx => {
    const catalogues = await tx.getAll(...references.map(({ catalogue }) => catalogue))
    const versions = await tx.getAll(...references.map(({ version }) => version), {
      fieldMask: ['kind', 'recipeId', 'status'],
    })
    const result = { created: 0, completed: 0, preserved: 0, archived: 0, versionsCreated: 0, versionsPreserved: 0 }

    recipes.forEach(({ id, catalogue, version }, index) => {
      const previous = catalogues[index].data()
      const previousVersion = versions[index].data()
      const refs = references[index]

      if (previous && (previous.builtin === false || previous.versionId || previous.baseVersionId && previous.baseVersionId !== baseVersionId)) {
        throw new Error(`El identificador de catálogo reservado ${id} está asociado a otra versión o plantilla.`)
      }

      if (previousVersion) {
        if (previousVersion.kind !== 'builtin' || previousVersion.recipeId !== id || previousVersion.status !== 'published') {
          throw new Error(`La versión reservada ${id}/${baseVersionId} ya está ocupada por otro documento.`)
        }
        result.versionsPreserved++
      } else {
        tx.create(refs.version, { ...version, publishedAt: timestamp })
        result.versionsCreated++
      }

      if (!previous) {
        tx.create(refs.catalogue, { ...catalogue, createdAt: timestamp, updatedAt: timestamp, publishedAt: timestamp })
        result.created++
        return
      }

      if (previous.status === 'archived') result.archived++
      const additions = Object.fromEntries(Object.entries(catalogue).filter(([key]) => !Object.hasOwn(previous, key)))
      if (Object.keys(additions).length) {
        tx.update(refs.catalogue, additions)
        result.completed++
      } else result.preserved++
    })

    return result
  })
}

async function main() {
  const { values } = parseArgs({
    options: { project: { type: 'string' }, apply: { type: 'boolean' }, 'dry-run': { type: 'boolean' } },
  })
  const { project, apply, 'dry-run': dryRun } = values
  if (![productionProject, emulatorProject].includes(project) || apply && dryRun) {
    throw new Error(`Usa --project ${productionProject} o --project ${emulatorProject}, con --dry-run o --apply.`)
  }
  const recipes = prepareBuiltInCatalogue()
  const totalBytes = recipes.reduce((total, recipe) => total + recipe.bytes, 0)
  if (totalBytes > 6 * 1024 * 1024) throw new Error('El catálogo excede el tamaño previsto para una transacción.')
  const summary = { project, baseVersionId, templates: recipes.length, totalBytes, largestVersionBytes: Math.max(...recipes.map(recipe => recipe.bytes)) }
  if (!apply) {
    console.log(JSON.stringify({ ...summary, mode: 'dry-run' }, null, 2))
    return
  }

  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST
  if (project === productionProject && emulatorHost) throw new Error('Quita FIRESTORE_EMULATOR_HOST para publicar en el proyecto real.')
  if (project === emulatorProject && !/^(127\.0\.0\.1|localhost):\d+$/.test(emulatorHost ?? '')) {
    throw new Error('Para probar la publicación, configura FIRESTORE_EMULATOR_HOST con un emulador local de Firestore.')
  }
  const require = createRequire(new URL('../functions/package.json', import.meta.url))
  const { deleteApp, initializeApp } = require('firebase-admin/app')
  const { FieldValue, getFirestore } = require('firebase-admin/firestore')
  const app = initializeApp({ projectId: project })
  try {
    const result = await publish(getFirestore(app), recipes, FieldValue.serverTimestamp())
    console.log(JSON.stringify({ ...summary, mode: 'apply', ...result }, null, 2))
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
