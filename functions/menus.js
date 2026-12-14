import { isDeepStrictEqual } from 'node:util'
import { Timestamp } from 'firebase-admin/firestore'
import { allowedModule, id, requireThat, slug } from './domain.js'
import { MENU_DRAFT_AREAS, assertPayloadSize, migrationPayload, publicCatalogue, publicPayload, sourceMenu } from './menu-payload.js'
import { checkRestaurantReferences, publishRestaurantAssets, storageReferences, validateProductVideoUpload } from './media.js'

async function snapshot(context, refs) {
  return (context.tx ?? context.db).getAll(...refs)
}

async function tenant(context, restaurantId) {
  const ref = context.db.collection('restaurants').doc(id(restaurantId, 'El restaurante'))
  const [restaurant, member] = await snapshot(context, [ref, ref.collection('members').doc(context.actor.uid)])
  requireThat(restaurant.exists && member.data()?.active === true && member.data()?.role === 'owner', 'No tienes acceso a este restaurante.', 'permission-denied')
  const data = restaurant.data()
  const [plan] = await snapshot(context, [context.db.collection('plans').doc(id(data.planId, 'El plan'))])
  return { ref, restaurant, data, allows: module => allowedModule(data, plan.data(), module, context.now) }
}

async function authorizedPublisher(context, restaurantId) {
  const owned = await tenant(context, restaurantId)
  requireThat(['designs', 'editor', 'qr'].some(owned.allows), 'Tu suscripción no permite publicar cartas.', 'permission-denied')
  return owned
}

export async function registerProductVideo(db, actor, input) {
  const { restaurantId, area, uploadId, format } = input
  requireThat(area === 'products' || area === 'promotions', 'El apartado del producto no es válido.')
  const owned = await tenant({ db, actor, now: Date.now() }, restaurantId)
  requireThat(owned.data.ownerUid === actor.uid && owned.allows(area), 'Tu cuenta no tiene acceso a este catálogo.', 'permission-denied')
  return validateProductVideoUpload(restaurantId, area, uploadId, format)
}

function draftRefs(restaurantRef) {
  return MENU_DRAFT_AREAS.map(area => restaurantRef.collection('draft').doc(area))
}

function sourceDraft(drafts) {
  const parts = Object.fromEntries(drafts.map(doc => [doc.id, doc.data()]))
  const products = parts.products?.dishes ?? []
  const promotions = parts.promotions?.dishes ?? []
  requireThat(Array.isArray(products) && products.every(item => item && item.type !== 'promotion')
    && Array.isArray(promotions) && promotions.every(item => item?.type === 'promotion'),
  'Hay productos en un apartado de catálogo incorrecto.', 'failed-precondition')
  return parts
}

function sameVersion(oldSnapshot, current) {
  return oldSnapshot.exists === current.exists && (!oldSnapshot.exists || oldSnapshot.updateTime.isEqual(current.updateTime))
}

export async function prepareMenuPublication(context, input) {
  const owned = await authorizedPublisher(context, input.restaurantId)
  const menuSlug = slug(owned.data.slug)
  const drafts = await snapshot(context, draftRefs(owned.ref))
  const payload = publicPayload(sourceMenu(sourceDraft(drafts), owned.data.name))
  const assets = await publishRestaurantAssets(payload, input.restaurantId, menuSlug)
  assertPayloadSize(assets)
  return { ...assets, restaurant: owned.restaurant, drafts, slug: menuSlug }
}

export async function publishMenu(context, input) {
  const { prepared, tx, db, now } = context
  const owned = await authorizedPublisher(context, input.restaurantId)
  const drafts = await snapshot(context, draftRefs(owned.ref))
  requireThat(sameVersion(prepared.restaurant, owned.restaurant) && prepared.drafts.every((draft, index) => sameVersion(draft, drafts[index])),
    'La carta o la suscripción cambió mientras se preparaba. Revisa los cambios y vuelve a publicar.', 'aborted')
  const publicRef = db.collection('publicMenus').doc(prepared.slug)
  const reservationRef = db.collection('menuSlugs').doc(prepared.slug)
  const [reservation] = await snapshot(context, [reservationRef])
  requireThat(reservation.data()?.restaurantId === input.restaurantId, 'La dirección no está reservada para este restaurante.', 'failed-precondition')
  tx.set(publicRef, { data: prepared.data, assetFiles: prepared.assetFiles, publishedAt: Timestamp.fromMillis(now) })
  tx.update(owned.ref, { publishedAt: Timestamp.fromMillis(now) })
  return { restaurantId: input.restaurantId, slug: prepared.slug, details: { slug: prepared.slug, productCount: prepared.data.dishes.length } }
}

const catalogueAreas = ['products', 'promotions', 'categories']

async function prepareCatalogueSync(db, restaurantId, area) {
  const restaurant = await db.collection('restaurants').doc(restaurantId).get()
  if (!restaurant.exists) return null
  const account = restaurant.data()
  const menuSlug = slug(account.slug)
  const [plan, reservation, published] = await db.getAll(
    db.collection('plans').doc(id(account.planId, 'El plan')),
    db.collection('menuSlugs').doc(menuSlug),
    db.collection('publicMenus').doc(menuSlug),
  )
  if (!published.exists || reservation.get('restaurantId') !== restaurantId) return null
  const now = Date.now()
  const areas = catalogueAreas.filter(section => allowedModule(account, plan.data(), section, now))
  if (!areas.length || area && !areas.includes(area)) return null
  const drafts = await db.getAll(...areas.map(section => restaurant.ref.collection('draft').doc(section)))
  const current = published.get('data')
  const parts = sourceDraft(drafts)
  const categories = areas.includes('categories') ? parts.categories?.categories ?? [] : current.categories
  const draftCatalogue = publicCatalogue({ categories, dishes: [...(parts.products?.dishes ?? []), ...(parts.promotions?.dishes ?? [])] })
  const { data: next } = await publishRestaurantAssets(draftCatalogue, restaurantId, menuSlug)
  const pick = (section, predicate) => (areas.includes(section) ? next.dishes : current.dishes).filter(predicate)
  const dishes = [...pick('products', item => item.type !== 'promotion'), ...pick('promotions', item => item.type === 'promotion')]
  const catalogue = publicCatalogue({ categories: next.categories, dishes })
  const prefix = `cv-storage:menuPublic/${menuSlug}/`
  const assetFiles = [...storageReferences({ ...current, ...catalogue })].filter(ref => ref.startsWith(prefix)).map(ref => ref.slice(prefix.length)).sort()
  assertPayloadSize({ data: { ...current, ...catalogue }, assetFiles })
  return { account, areas, documents: [restaurant, plan, reservation, published, ...drafts], published, current, catalogue, assetFiles }
}

export async function syncPublishedCatalogue(db, restaurantId, area) {
  if (area && !catalogueAreas.includes(area)) return { status: 'ignored' }
  for (let attempt = 0; attempt < 4; attempt++) {
    const prepared = await prepareCatalogueSync(db, restaurantId, area)
    if (!prepared) return { status: 'ignored' }
    const { account, areas, documents, published, current, catalogue, assetFiles } = prepared
    const result = await db.runTransaction(async tx => {
      const latest = await tx.getAll(...documents.map(document => document.ref))
      if (documents.some((document, index) => !sameVersion(document, latest[index]))) return { status: 'retry' }
      const now = Date.now()
      if (!areas.every(section => allowedModule(account, latest[1].data(), section, now))) return { status: 'ignored' }
      const matches = isDeepStrictEqual(current.categories, catalogue.categories) && isDeepStrictEqual(current.dishes, catalogue.dishes)
      if (matches && isDeepStrictEqual([...(published.get('assetFiles') ?? [])].sort(), assetFiles)) return { status: 'current' }
      tx.update(published.ref, { 'data.categories': catalogue.categories, 'data.dishes': catalogue.dishes, assetFiles, catalogueUpdatedAt: Timestamp.fromMillis(now) })
      return { status: 'updated', productCount: catalogue.dishes.length }
    })
    if (result.status !== 'retry') return result
  }
  requireThat(false, 'El catálogo cambió mientras se actualizaba. Vuelve a sincronizarlo.', 'aborted')
}

async function migrationTenant(context, input, payload) {
  const owned = await authorizedPublisher(context, input.restaurantId)
  requireThat(owned.data.slug === 'sabor-guajiro', 'La importación local requiere un restaurante con la dirección original sabor-guajiro. Pide al administrador que vincule esa dirección.', 'failed-precondition')
  const areas = payload.drafts
  const required = [areas.products.dishes.length && 'products', areas.promotions.dishes.length && 'promotions',
    areas.categories.categories.length && 'categories', Object.keys(areas.designs.design).length && 'designs',
    Object.keys(areas.editor.designEditor).length && 'editor', (areas.brand || areas.profile.restaurant.logo) && 'brand'].filter(Boolean)
  requireThat(required.every(owned.allows), 'Tu plan debe permitir los módulos de los datos que se van a importar.', 'permission-denied')
  return owned
}

export async function prepareMigration(context, input) {
  const payload = migrationPayload(input.data)
  const owned = await migrationTenant(context, input, payload)
  const marker = owned.ref.collection('migrations').doc('local-v1')
  if ((await marker.get()).exists) return { payload, marker, alreadyMigrated: true }
  const publicRef = context.db.collection('publicMenus').doc(owned.data.slug)
  checkRestaurantReferences(payload, input.restaurantId)
  const existingPublic = await publicRef.get()
  const publication = existingPublic.exists ? null : await publishRestaurantAssets(payload.data, input.restaurantId, owned.data.slug)
  if (publication) assertPayloadSize(publication)
  return { payload, marker, publicRef, publication }
}

export async function migrateMenu(context, input) {
  const { tx, db, now, prepared } = context
  const { payload, marker, publicRef, publication } = prepared
  const owned = await migrationTenant(context, input, payload)
  if ((await tx.get(marker)).exists) return { restaurantId: input.restaurantId, slug: owned.data.slug, alreadyMigrated: true, skipAudit: true }
  requireThat(!prepared.alreadyMigrated, 'Vuelve a intentar la importación.', 'aborted')
  const [reservation, existingPublic, ...existingDrafts] = await tx.getAll(db.collection('menuSlugs').doc(owned.data.slug), publicRef, ...draftRefs(owned.ref))
  requireThat(reservation.data()?.restaurantId === input.restaurantId, 'La dirección original no pertenece a este restaurante.', 'failed-precondition')
  const existing = sourceDraft(existingDrafts)
  requireThat(!existing.products?.dishes?.length && !existing.promotions?.dishes?.length && !existing.categories?.categories?.length
    && !Object.keys(existing.designs?.design ?? {}).length && !Object.keys(existing.editor?.designEditor ?? {}).length && !existing.brand?.brand,
  'El restaurante ya tiene contenido en la nube. La importación inicial no lo reemplazará.', 'failed-precondition')
  for (const [area, data] of Object.entries(payload.drafts)) tx.set(owned.ref.collection('draft').doc(area), data)
  const published = !existingPublic.exists
  if (published) {
    requireThat(publication, 'La publicación cambió mientras se preparaba la importación. Vuelve a intentarlo.', 'aborted')
    tx.create(publicRef, { ...publication, publishedAt: Timestamp.fromMillis(now) })
    tx.update(owned.ref, { publishedAt: Timestamp.fromMillis(now) })
  }
  tx.create(marker, { importedBy: context.actor.uid, importedAt: Timestamp.fromMillis(now), published })
  return { restaurantId: input.restaurantId, slug: owned.data.slug, published, details: { productCount: payload.data.dishes.length, published } }
}
