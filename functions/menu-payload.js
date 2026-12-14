import { DRAFT_AREAS, id, integer, record, requireThat, text } from './domain.js'
import { productVideoPath } from './contract/product-video-reference.js'

const productTypes = ['simple', 'variant', 'combo', 'promotion']
const maxPayload = 860 * 1024
const assetProperties = new Set(['alternatePhoto', 'backgroundImage', 'cover', 'coverImage', 'image', 'logo', 'photo', 'photos', 'poster', 'src', 'video'])
const linkProperties = new Set(['buttonUrl', 'ctaUrl', 'href', 'url'])
const reservedKeys = new Set(['__proto__', 'prototype', 'constructor'])

export function selectFields(value, fields) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return Object.fromEntries(fields.filter(field => Object.hasOwn(source, field)).map(field => [field, source[field]]))
}

export function assertPayloadSize(value, max = maxPayload) {
  requireThat(Buffer.byteLength(JSON.stringify(value), 'utf8') <= max, 'Los datos superan el tamaño permitido. Reduce el número de escenas o imágenes.')
}

function array(input, label, max) {
  requireThat(Array.isArray(input) && input.length <= max, `${label} deben ser una lista de hasta ${max} elementos.`)
  return input
}

const hex = value => typeof value === 'string' && /^#[a-fA-F0-9]{6}$/.test(value)

export function validatedAsset(value) {
  requireThat(typeof value === 'string' && value.length <= 2048, 'El recurso gráfico no es válido.')
  if (!value || /^\/(?:images|template-thumbnails)\/[a-zA-Z\d_.-]+(?:\/[a-zA-Z\d_.-]+)*$/.test(value) && !value.includes('..')) return value
  if (/^cv-storage:[a-zA-Z\d_-]+(?:\/[a-zA-Z\d_.-]+)+$/.test(value) && !value.split('/').some(segment => segment === '..' || segment === '.')) return value
  let parsed
  try { parsed = new URL(value) } catch { /* handled below */ }
  requireThat(parsed && ['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password, 'Los recursos deben ser archivos de CartaViva o enlaces web válidos.')
  return parsed.href
}

function validatedLink(value) {
  if (/^#[a-zA-Z\d_-]+$/.test(value) || /^(?:mailto:[^\s@]+@[^\s@]+|tel:\+?[\d.-]{5,24})$/i.test(value)) return value
  if (/^\/[a-zA-Z\d_-]+(?:\/[a-zA-Z\d_.-]+)*$/.test(value) && !value.includes('..')) return value
  return validatedAsset(value)
}

export function safeTree(value, depth = 0, property, inArray = false) {
  requireThat(depth < 17, 'El diseño tiene demasiados niveles de configuración.')
  if (value === null || typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    requireThat(value.length <= 16000, 'Un campo del diseño supera el tamaño permitido.')
    if (linkProperties.has(property)) return validatedLink(value)
    return assetProperties.has(property) || value.startsWith('cv-storage:') ? validatedAsset(value) : value
  }
  if (Array.isArray(value)) {
    requireThat(!inArray && value.length <= 4000, 'El documento contiene una lista no compatible.')
    return value.map(child => safeTree(child, depth + 1, property, true))
  }
  record(value, 'Los datos del documento')
  const entries = Object.entries(value).filter(([, child]) => child !== undefined)
  requireThat(entries.length <= 1000 && entries.every(([key]) => key.length <= 150 && !reservedKeys.has(key) && !/^__.*__$/.test(key)), 'El documento contiene campos no compatibles.')
  return Object.fromEntries(entries.map(([key, child]) => [key, safeTree(child, depth + 1, key)]))
}

function publicCategory(source) {
  const item = record(source, 'La categoría')
  return { id: id(item.id, 'La categoría'), name: text(item.name, 'El nombre de la categoría', 120) }
}

function publicVariant(source) {
  const item = selectFields(record(source, 'La variante'), ['id', 'values', 'price', 'promoPrice', 'photo', 'description', 'available'])
  id(item.id, 'La variante')
  integer(item.price, 'El precio de la variante', 0, 99_999_999)
  record(item.values, 'Los valores de la variante')
  return item
}

function publicModifier(source) {
  const item = selectFields(record(source, 'El grupo de complementos'), ['id', 'name', 'min', 'max', 'options'])
  id(item.id, 'El grupo de complementos')
  item.name = text(item.name, 'El nombre del complemento', 120)
  item.options = array(item.options, 'Las opciones de complementos', 100).map(option => {
    const selected = selectFields(record(option, 'La opción del complemento'), ['id', 'name', 'price', 'photo', 'available'])
    id(selected.id, 'La opción del complemento')
    integer(selected.price, 'El precio del complemento', 0, 99_999_999)
    selected.name = text(selected.name, 'El nombre del complemento', 120)
    return selected
  })
  integer(item.min, 'El mínimo de complementos', 0, item.options.length)
  integer(item.max, 'El máximo de complementos', item.min, item.options.length)
  return item
}

function publicCombo(source) {
  const item = selectFields(record(source, 'El componente del combo'), ['id', 'quantity', 'options'])
  id(item.id, 'El componente del combo')
  integer(item.quantity, 'La cantidad del componente', 1, 999)
  item.options = array(item.options, 'Las opciones del combo', 100).map(option => {
    const selected = selectFields(record(option, 'La opción del combo'), ['id', 'productId', 'variantId'])
    id(selected.id, 'La opción del combo')
    id(selected.productId, 'El producto del combo')
    return selected
  })
  return item
}

function publicDish(source) {
  const item = selectFields(record(source, 'El producto'), ['id', 'name', 'type', 'categoryId', 'description', 'available', 'photo', 'photos', 'video', 'videoUpload', 'price', 'promoPrice', 'attributeGroups', 'variants', 'modifierGroups', 'comboItems', 'promotion'])
  id(item.id, 'El producto')
  id(item.categoryId, 'La categoría del producto')
  item.name = text(item.name, 'El nombre del producto', 160)
  item.description = text(item.description, 'La descripción del producto', 4000, { required: false })
  item.type ??= 'simple'
  requireThat(productTypes.includes(item.type), 'El tipo de producto no es compatible.')
  if (!productVideoPath(item.videoUpload)) delete item.videoUpload
  if (item.price != null) integer(item.price, 'El precio del producto', 0, 99_999_999)
  if (item.promoPrice != null) integer(item.promoPrice, 'El precio promocional', 0, 99_999_999)
  item.attributeGroups = array(item.attributeGroups ?? [], 'Los grupos de variantes', 20).map(group => {
    const picked = selectFields(record(group, 'El grupo de variantes'), ['id', 'name', 'values'])
    id(picked.id, 'El grupo de variantes')
    picked.name = text(picked.name, 'El nombre de la variante', 120)
    picked.values = array(picked.values, 'Los valores del grupo de variantes', 100).map(value => ({ id: id(value?.id), name: text(value?.name, 'El nombre de la opción', 120) }))
    return picked
  })
  item.variants = array(item.variants ?? [], 'Las variantes', 500).map(publicVariant)
  item.modifierGroups = array(item.modifierGroups ?? [], 'Los grupos de complementos', 30).map(publicModifier)
  item.comboItems = array(item.comboItems ?? [], 'Los componentes del combo', 50).map(publicCombo)
  if (item.promotion) item.promotion = selectFields(item.promotion, ['kind', 'productId', 'variantId', 'amount', 'giftProductId', 'giftVariantId', 'startDate', 'endDate', 'startTime', 'endTime', 'days', 'active'])
  return item
}

function publicDesign(input) {
  const design = selectFields(input, ['templateId', 'document', 'graphicDocument'])
  if (design.graphicDocument) {
    const graphic = design.graphicDocument
    const pages = array(graphic.pages, 'Las páginas gráficas', 120)
    requireThat(graphic.version === 2 && pages.length > 0, 'La selección gráfica no contiene páginas válidas.')
    const visibleBoard = (board, hasVariants = true) => {
      requireThat(board && Number.isFinite(board.width) && board.width > 0 && Number.isFinite(board.height) && board.height > 0, 'Una página gráfica no tiene dimensiones válidas.')
      const objects = array(board.objects, 'Los objetos de la página', 4000).filter(object => object && !object.hidden)
      const variants = hasVariants && board.variants ? Object.fromEntries(Object.entries(board.variants).map(([device, variant]) => [device, visibleBoard(variant, false)])) : undefined
      return { ...board, objects, ...(variants && { variants }) }
    }
    design.graphicDocument = { ...graphic, pages: pages.map(page => visibleBoard(page)) }
  }
  if (design.document) {
    const block = design.document
    requireThat(block.version === 1 && block.appearance, 'El diseño por bloques no está completo.')
    design.document = { ...block, blocks: array(block.blocks, 'Los bloques de la carta', 600).filter(item => item && !item.hidden) }
  }
  const configuration = input?.configurations?.[design.templateId]
  if (configuration) design.configurations = { [design.templateId]: selectFields(configuration, ['logo', 'cover', 'primary', 'secondary', 'font', 'textSize', 'showPhotos', 'showDescriptions', 'motion']) }
  return design
}

export function publicCatalogue(data) {
  const categories = array(data.categories, 'Las categorías', 200).map(publicCategory)
  const dishes = array(data.dishes, 'Los productos', 500).map(publicDish)
  requireThat(new Set(categories.map(({ id }) => id)).size === categories.length, 'Hay identificadores de categoría duplicados.')
  requireThat(new Set(dishes.map(({ id }) => id)).size === dishes.length, 'Hay identificadores de producto duplicados.')
  return safeTree({ categories, dishes })
}

export function publicPayload(data, restaurantName) {
  const restaurant = record(data.restaurant, 'El perfil del restaurante')
  requireThat(!restaurant.color || hex(restaurant.color), 'El color del restaurante no es válido.')
  requireThat(restaurant.logo == null || typeof restaurant.logo === 'string', 'El logotipo del restaurante no es válido.')
  const payload = {
    restaurant: { name: text(restaurant.name ?? restaurantName, 'El nombre del restaurante', 120), logo: restaurant.logo ?? null, color: restaurant.color ?? '#a44730' },
    ...publicCatalogue(data),
    design: publicDesign(data.design),
  }
  assertPayloadSize(payload)
  return safeTree(payload)
}

export function sourceMenu(drafts, name) {
  return {
    restaurant: drafts.profile?.restaurant ?? { name, logo: null, color: '#a44730' },
    categories: drafts.categories?.categories ?? [],
    dishes: [...(drafts.products?.dishes ?? []), ...(drafts.promotions?.dishes ?? [])],
    design: drafts.designs?.design ?? {},
  }
}

export function migrationPayload(value) {
  assertPayloadSize(value)
  const safe = safeTree(record(value, 'La carta local'))
  const data = publicPayload(safe)
  const designEditor = { ...(safe.designEditor ?? {}) }
  const brand = designEditor.brand
  delete designEditor.brand
  return {
    data,
    drafts: { products: { dishes: data.dishes.filter(dish => dish.type !== 'promotion') },
      promotions: { dishes: data.dishes.filter(dish => dish.type === 'promotion') }, categories: { categories: data.categories },
      profile: { restaurant: data.restaurant }, designs: { design: safe.design ?? {} }, editor: { designEditor },
      ...(brand && { brand: { brand } }),
    },
  }
}

export const MENU_DRAFT_AREAS = [...DRAFT_AREAS, 'brand']
