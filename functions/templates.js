import { Timestamp } from 'firebase-admin/firestore'
import { id, integer, record, requireThat, text, flag } from './domain.js'
import { assertPayloadSize, validatedAsset } from './menu-payload.js'
import { checkTemplateReferences, publishTemplateAssets } from './media.js'
import { validateTemplateDefinition } from './contract/template-format.js'

const bundledIds = new Set(`lima-cevicheria marrakech buenos-aires levant-table pacific-bowl louisiana-crispy nordic-table manga-ramen brasil-acai le-journal pop-art-burger nautical-club swiss-typography gelato-dream chalk-and-soul rose-gold-events match-day sunrise-breakfast brutalist-food liquid-chrome seoul-street retro-diner bauhaus-kitchen guajira-ancestral botanical-atelier royal-masala sunday-brunch artisan-bakery midnight-jazz bodega-espanola japanese-noir urban-burger french-bistro italian-heritage golden-steakhouse mediterranean-coast coffee-house tropical-caribbean dessert-boutique art-deco-cocktail minimal-editorial mexican-fiesta classic-premium minimalist gastronomic fast-food rustic luxury pizzeria cafeteria sushi mexicana cocteleria marisqueria parrilla reposteria vegetal tropical art-deco retro gourmet moderno hamburgueseria`.split(' '))

function displayMetadata(input) {
  requireThat(['Vertical', 'Horizontal', 'Cuadrada'].includes(input.orientation), 'La orientación de la plantilla no es válida.')
  return {
    name: text(input.name, 'El nombre de la plantilla', 120),
    description: text(input.description, 'La descripción', 1000, { required: false }),
    style: text(input.style, 'El estilo', 100), cuisine: text(input.cuisine, 'La gastronomía', 100), orientation: input.orientation,
  }
}

function metadata(input) {
  const thumbnail = record(input.thumbnail, 'La miniatura')
  const src = validatedAsset(thumbnail.src)
  requireThat(src, 'Agrega la miniatura de la plantilla.')
  return {
    ...displayMetadata(input),
    restaurantType: text(input.restaurantType || input.cuisine, 'El tipo de restaurante', 100),
    gastronomy: text(input.gastronomy || input.cuisine, 'La gastronomía', 100),
    thumbnail: { src, width: integer(thumbnail.width, 'El ancho de la miniatura', 1, 4000), height: integer(thumbnail.height, 'La altura de la miniatura', 1, 4000) },
    color: typeof input.color === 'string' && /^#[a-f\d]{6}$/i.test(input.color) ? input.color : '#fbf6e9',
  }
}

function validatedDefinition(value) {
  try { return validateTemplateDefinition(value) }
  catch (error) { requireThat(false, error.message || 'La definición no es válida.') }
}

async function saveTemplate(context, input) {
  const templateId = input.templateId ? id(input.templateId, 'La plantilla') : context.operationId
  requireThat(!bundledIds.has(templateId), 'Las plantillas incorporadas no se pueden reemplazar. Crea una plantilla nueva.', 'failed-precondition')
  const draft = context.db.collection('templateDrafts').doc(templateId)
  const catalogue = context.db.collection('templates').doc(templateId)
  const [previousDraft, current] = await context.tx.getAll(draft, catalogue)
  const document = validatedDefinition(input.document)
  const meta = metadata(input)
  assertPayloadSize({ document, metadata: meta })
  checkTemplateReferences({ document, metadata: meta }, templateId)
  const updatedAt = Timestamp.fromMillis(context.now)
  context.tx.set(draft, { status: 'draft', document, metadata: meta, updatedAt, editedBy: context.actor.uid })
  return { templateId, status: current.data()?.status || 'draft', details: { templateId, name: meta.name, replacedDraft: previousDraft.exists } }
}

export async function prepareTemplatePublication(context, input) {
  const templateId = id(input.templateId, 'La plantilla')
  requireThat(!bundledIds.has(templateId), 'Las plantillas incorporadas no se pueden reemplazar. Crea una plantilla nueva.', 'failed-precondition')
  const ref = context.db.collection('templateDrafts').doc(templateId)
  const draft = await ref.get()
  requireThat(draft.exists, 'Guarda primero un borrador de la plantilla.', 'not-found')
  const data = draft.data()
  const document = validatedDefinition(data.document)
  const meta = metadata(data.metadata)
  const versionId = context.operationId
  const copied = await publishTemplateAssets({ document, metadata: meta }, templateId, versionId)
  return { templateId, versionId, draft, ...copied }
}

async function publishTemplate(context) {
  const { db, tx, now, actor } = context
  const { templateId, versionId, draft, document, metadata: meta } = context.prepared
  const catalogue = db.collection('templates').doc(templateId)
  const [currentDraft, currentCatalogue] = await tx.getAll(draft.ref, catalogue)
  requireThat(currentDraft.exists && draft.updateTime.isEqual(currentDraft.updateTime), 'Cambió el borrador mientras se preparaba. Revisa la versión y vuelve a publicar.', 'aborted')
  const publishedAt = Timestamp.fromMillis(now)
  tx.create(catalogue.collection('versions').doc(versionId), { document, metadata: meta, status: 'published', publishedAt, publishedBy: actor.uid })
  tx.set(catalogue, {
    ...meta, status: 'published', versionId, builtin: false, publishedAt,
    createdAt: currentCatalogue.data()?.createdAt ?? publishedAt, updatedAt: publishedAt,
  })
  tx.delete(draft.ref)
  return { templateId, versionId, status: 'published', details: { templateId, versionId, name: meta.name, previousVersionId: currentCatalogue.data()?.versionId ?? null } }
}

async function updateBuiltinTemplate(context, input) {
  const { db, tx, now } = context
  const templateId = id(input.templateId, 'La plantilla')
  requireThat(bundledIds.has(templateId), 'Selecciona un diseño incluido en CartaViva.', 'failed-precondition')
  const ref = db.collection('templates').doc(templateId)
  const found = await tx.get(ref)
  const current = found.data()
  requireThat(current?.builtin === true && current.baseVersionId, 'La plantilla incluida aún no está guardada en la biblioteca.', 'failed-precondition')
  const changes = displayMetadata(input)
  if (changes.cuisine !== current.cuisine) changes.gastronomy = changes.cuisine
  const changedFields = Object.keys(changes).filter(field => current[field] !== changes[field])
  if (!changedFields.length) return { templateId, status: current.status, skipAudit: true }
  tx.update(ref, { ...changes, updatedAt: Timestamp.fromMillis(now) })
  return { templateId, status: current.status, details: { templateId, name: changes.name, fields: changedFields } }
}

async function archiveTemplate(context, input) {
  const { db, tx, now } = context
  const templateId = id(input.templateId, 'La plantilla')
  const archived = input.archived === undefined ? true : flag(input.archived, 'El archivado')
  const ref = db.collection('templates').doc(templateId)
  const draftRef = db.collection('templateDrafts').doc(templateId)
  const [found, draft] = await tx.getAll(ref, draftRef)
  const previous = found.data()
  const builtin = bundledIds.has(templateId)
  const updatedAt = Timestamp.fromMillis(now)
  if (builtin && previous?.builtin === true && previous.baseVersionId) {
    const status = archived ? 'archived' : 'published'
    if (previous.status === status) return { templateId, status, skipAudit: true }
    tx.update(ref, { status, updatedAt })
    return { templateId, status, details: { templateId, archived, builtin } }
  }
  if (builtin) {
    if (!archived && found.exists) tx.delete(ref)
    if (archived && !found.exists) {
      const meta = metadata(input)
      requireThat(meta.thumbnail.src === `/template-thumbnails/${templateId}.webp`, 'La miniatura incorporada no es válida.')
      tx.create(ref, { ...meta, status: 'archived', builtin: true, createdAt: updatedAt, updatedAt })
    }
    if (found.exists === archived) return { templateId, status: archived ? 'archived' : 'builtin', skipAudit: true }
  } else {
    requireThat(found.exists || draft.exists, 'La plantilla no existe.', 'not-found')
    const status = archived ? 'archived' : previous?.versionId ? 'published' : 'draft'
    if (previous?.status === status) return { templateId, status, skipAudit: true }
    if (previous) tx.update(ref, { status, updatedAt })
    else tx.set(ref, { ...draft.data().metadata, builtin: false, status, createdAt: updatedAt, updatedAt })
  }
  return { templateId, archived, details: { templateId, archived, builtin } }
}

export async function listTemplateDrafts(db, input) {
  const limit = integer(input.limit ?? 25, 'El tamaño de página', 1, 100)
  let query = db.collection('templateDrafts').select('metadata', 'updatedAt').orderBy('__name__').limit(limit + 1)
  if (input.after) query = query.startAfter(id(input.after, 'El cursor'))
  const { docs } = await query.get()
  const items = docs.slice(0, limit).map(doc => ({ ...doc.data().metadata, id: doc.id, status: 'draft', updatedAt: doc.data().updatedAt }))
  return { items, next: docs.length > limit ? items.at(-1).id : null }
}

export const templateOperations = { saveTemplate, publishTemplate, archiveTemplate, updateBuiltinTemplate }
