export const CATALOGUE_PART_LIMIT = 4096
const defaultCatalogueText = { 'currency:': 'Precios en pesos colombianos (COP)', 'heading:': 'Otros productos' }
const catalogueTextBindings = {
  heading: ['category', 'name'], name: ['dish', 'name'], description: ['dish', 'description'], price: ['dish', 'price'],
}

export function graphicCataloguePart(kind, id = '') {
  return `${kind}:${id ?? ''}`
}

export function cataloguePartIdentity(key) {
  const separator = key.indexOf(':')
  return { kind: key.slice(0, separator), id: key.slice(separator + 1) }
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
  if (object.type !== 'catalog' || object.locked) return object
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
