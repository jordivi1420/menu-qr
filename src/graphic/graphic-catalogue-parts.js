import { formatProductPrice } from '../menu-data.js'
import { getProductPhoto, getProductPricing } from '../product-model.js'
import { graphicCatalogueLayout } from './graphic-catalogue-layout.js'
import { safeGraphicImage } from './graphic-media.js'

export const CATALOGUE_PART_LIMIT = 4096
export const CATALOGUE_PART_SCALE = { min: .2, max: 6 }
const defaultCatalogueText = { 'currency:': 'Precios en pesos colombianos (COP)', 'heading:': 'Otros productos', 'cover-label:': 'Carta' }
const catalogueTextBindings = {
  heading: ['category', 'name'], 'cover-label': ['category', 'name'],
  name: ['dish', 'name'], description: ['dish', 'description'], price: ['dish', 'price'],
}

const partLabels = {
  section: name => name,
  row: name => name,
  heading: name => `Título de ${name}`,
  'cover-label': () => 'Categoría de portada',
  name: name => `Nombre de ${name}`,
  description: name => `Descripción de ${name}`,
  photo: name => `Foto de ${name}`,
  price: name => `Precio de ${name}`,
  'original-price': name => `Precio anterior de ${name}`,
  availability: name => `Disponibilidad de ${name}`,
  'sold-out': name => `Sello de agotado de ${name}`,
  currency: () => 'Nota sobre la moneda',
}

const textAppearance = ['font', 'size', 'weight', 'color', 'background']
const areaAppearance = ['background', 'radius']
const partAppearanceFields = {
  heading: textAppearance, 'cover-label': textAppearance, name: textAppearance, description: textAppearance,
  price: textAppearance, 'original-price': textAppearance, availability: textAppearance, 'sold-out': textAppearance, currency: textAppearance,
  photo: ['src', 'width', 'height', 'fit', 'radius'],
  row: areaAppearance, section: areaAppearance,
}
const noAppearance = Object.freeze({})
const appearanceLimits = { size: [6, 180], weight: [100, 900], width: [12, 1200], height: [12, 1200], radius: [0, 300] }

export function graphicCataloguePart(kind, id = '') {
  return `${kind}:${id ?? ''}`
}

export function cataloguePartDescriptor(kind, id, name) {
  return { key: graphicCataloguePart(kind, id), label: partLabels[kind](name) }
}

export function graphicCatalogueSections(object, data) {
  const categoryId = object.props?.categoryId
  if (categoryId) return [{
    id: categoryId, name: data.categories.find(category => category.id === categoryId)?.name || 'Categoría',
    products: data.dishes.filter(dish => dish.categoryId === categoryId),
  }]
  const sections = new Map(data.categories.map(({ id, name }) => [id, { id, name, products: [] }]))
  const other = { id: null, name: defaultCatalogueText['heading:'], products: [] }
  for (const dish of data.dishes) (sections.get(dish.categoryId) || other).products.push(dish)
  return [...sections.values(), other].filter(({ products }) => products.length)
}

export function graphicCatalogueProduct(object, dish, products, layout, brand) {
  const pricing = getProductPricing(dish, products)
  const props = object.props || {}
  const photo = catalogueImageSource(cataloguePartAppearance(object, graphicCataloguePart('photo', dish.id)).src)
    || getProductPhoto(dish, pricing) || ''
  const price = props.showPrices === false ? '' : formatProductPrice(dish, products)
  const description = cataloguePartText(object, graphicCataloguePart('description', dish.id), dish.description)
  return {
    photo, price, description, pricing,
    showPhoto: props.showPhotos !== false && Boolean(photo),
    showDescription: props.showDescriptions !== false && Boolean(description),
    showOriginalPrice: Boolean(layout && price && pricing.active !== false && pricing.originalPrice > pricing.price),
    showAvailability: Boolean(brand && price && pricing.available),
  }
}

export function graphicCataloguePartTree(object, data) {
  if (object?.type !== 'catalog') return []
  const sections = graphicCatalogueSections(object, data)
  const categoryId = object.props?.categoryId
  if (!categoryId && object.style?.effect === 'category-label') {
    return [cataloguePartDescriptor('cover-label', sections[0]?.id)]
  }
  const layout = graphicCatalogueLayout(object)
  const tree = sections.flatMap(({ id, name, products }) => {
    const rows = products.map(dish => {
      const shown = graphicCatalogueProduct(object, dish, data.dishes, layout, data.graphicBrand)
      const kinds = ['name']
      if (shown.showDescription) kinds.push('description')
      if (shown.showPhoto) kinds.push('photo')
      if (shown.price) kinds.push('price')
      if (shown.showOriginalPrice) kinds.push('original-price')
      if (shown.showAvailability) kinds.push('availability')
      if (!shown.pricing.available) kinds.push('sold-out')
      return { ...cataloguePartDescriptor('row', dish.id, dish.name), children: kinds.map(kind => cataloguePartDescriptor(kind, dish.id, dish.name)) }
    })
    if (categoryId) return rows
    return [{
      ...cataloguePartDescriptor('section', id, name),
      children: [cataloguePartDescriptor('heading', id, name), ...rows],
    }]
  })
  if (layout && sections.length) tree.push(cataloguePartDescriptor('currency'))
  return tree
}

export function cataloguePartIdentity(key) {
  const separator = key.indexOf(':')
  return { kind: key.slice(0, separator), id: key.slice(separator + 1) }
}

export function isGraphicPart(object, key) {
  if (!object || typeof key !== 'string' || !key.includes(':')) return false
  const { kind, id } = cataloguePartIdentity(key)
  return object.type === 'catalog' ? Object.hasOwn(partAppearanceFields, kind)
    : kind === 'sold-out' && object.binding?.kind === 'dish' && object.binding.id === id
}

function catalogueImageSource(value) {
  return typeof value === 'string' && /^cv-storage:[\w.-]+(?:\/[\w.-]+)+$/.test(value) ? value : safeGraphicImage(value)
}

export function cataloguePartAppearance(object, key) {
  return object.props?.catalogueAppearance?.[key] || noAppearance
}

function validPartAppearance(field, value) {
  if (field === 'src') return Boolean(catalogueImageSource(value))
  if (field === 'font') return typeof value === 'string' && /^[a-z\d-]{1,50}$/.test(value)
  if (field === 'fit') return ['cover', 'contain', 'fill'].includes(value)
  if (field === 'color' || field === 'background') return typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value)
  const [min, max] = appearanceLimits[field]
  return Number.isFinite(value) && value >= min && value <= max
}

export function writeCataloguePartAppearance(object, key, patch) {
  if (!isGraphicPart(object, key) || object.locked || object.hidden) return object
  const { kind } = cataloguePartIdentity(key)
  const previous = cataloguePartAppearance(object, key)
  const appearance = patch === null ? {} : { ...previous }
  for (const field of partAppearanceFields[kind]) {
    if (!patch || !Object.hasOwn(patch, field)) continue
    const value = patch[field]
    if (value === null) delete appearance[field]
    else if (validPartAppearance(field, value)) appearance[field] = value
  }
  const fields = Object.keys(appearance)
  if (fields.length === Object.keys(previous).length && fields.every(field => appearance[field] === previous[field])) return object
  const catalogueAppearance = { ...object.props?.catalogueAppearance }
  if (fields.length) catalogueAppearance[key] = appearance
  else delete catalogueAppearance[key]
  const props = { ...object.props }
  if (Object.keys(catalogueAppearance).length) props.catalogueAppearance = catalogueAppearance
  else delete props.catalogueAppearance
  return { ...object, props }
}

export function cataloguePartText(object, key, fallback = defaultCatalogueText[key]) {
  const value = object.props?.catalogueTexts?.[key]
  return typeof value === 'string' ? value : fallback
}

export function catalogueTextElement(object, key) {
  if (object?.type !== 'catalog') return null
  const { kind, id } = cataloguePartIdentity(key)
  const [bindingKind, field] = Object.hasOwn(catalogueTextBindings, kind) ? catalogueTextBindings[kind] : []
  if (!id || !bindingKind) {
    if (!Object.hasOwn(defaultCatalogueText, key)) return null
    return { type: 'text', locked: object.locked, props: { text: cataloguePartText(object, key) } }
  }
  return {
    type: 'text', locked: object.locked, binding: { kind: bindingKind, id, field },
    props: { textOverride: object.props?.catalogueTexts?.[key] },
  }
}

export function writeCataloguePartText(object, key, value) {
  const props = { ...object.props }
  const texts = { ...props.catalogueTexts }
  if (typeof value === 'string' && value !== defaultCatalogueText[key]) texts[key] = value
  else delete texts[key]
  if (Object.keys(texts).length) props.catalogueTexts = texts
  else delete props.catalogueTexts
  return { ...object, props }
}

function coordinate(value) {
  if (!Number.isFinite(value)) return 0
  return Math.round(Math.max(-CATALOGUE_PART_LIMIT, Math.min(CATALOGUE_PART_LIMIT, value)) * 100) / 100
}

export function cataloguePartOffset(object, key) {
  const offset = object.props?.catalogueOffsets?.[key]
  return { x: coordinate(offset?.x), y: coordinate(offset?.y) }
}

export function placeCataloguePart(object, key, position) {
  if (!isGraphicPart(object, key) || object.locked || object.hidden) return object
  const x = coordinate(position.x)
  const y = coordinate(position.y)
  const previous = cataloguePartOffset(object, key)
  if (x === previous.x && y === previous.y) return object

  const props = { ...object.props }
  const offsets = { ...props.catalogueOffsets }
  if (x || y) offsets[key] = { x, y }
  else delete offsets[key]
  if (Object.keys(offsets).length) props.catalogueOffsets = offsets
  else delete props.catalogueOffsets
  return { ...object, props }
}

function partScale(value) {
  return Math.round(Math.max(CATALOGUE_PART_SCALE.min, Math.min(CATALOGUE_PART_SCALE.max, value)) * 10000) / 10000
}

function partRotation(value) {
  const degrees = Math.round(((value % 360 + 540) % 360 - 180) * 100) / 100
  return degrees === 180 ? -180 : degrees || 0
}

export function cataloguePartTransform(object, key) {
  const transform = object?.props?.catalogueTransforms?.[key]
  return {
    scale: Number.isFinite(transform?.scale) ? partScale(transform.scale) : 1,
    rotation: Number.isFinite(transform?.rotation) ? partRotation(transform.rotation) : 0,
  }
}

export function transformCataloguePart(object, key, patch) {
  if (!isGraphicPart(object, key) || object.locked || object.hidden) return object
  const offset = cataloguePartOffset(object, key)
  const placed = placeCataloguePart(object, key, {
    x: Number.isFinite(patch.x) ? patch.x : offset.x,
    y: Number.isFinite(patch.y) ? patch.y : offset.y,
  })
  const previous = cataloguePartTransform(object, key)
  const scale = Number.isFinite(patch.scale) ? partScale(patch.scale) : previous.scale
  const rotation = Number.isFinite(patch.rotation) ? partRotation(patch.rotation) : previous.rotation
  if (scale === previous.scale && rotation === previous.rotation) return placed

  const props = { ...placed.props }
  const transforms = { ...props.catalogueTransforms }
  if (scale !== 1 || rotation) transforms[key] = { scale, rotation }
  else delete transforms[key]
  if (Object.keys(transforms).length) props.catalogueTransforms = transforms
  else delete props.catalogueTransforms
  return { ...placed, props }
}
