import { formatPrice, formatProductPrice, newId } from '../menu-data.js'
import { getProductPhoto, getProductPricing, getProductReference, getValidVariants, getVariantPricing, variantLabel } from '../product-model.js'
import { TEMPLATES } from '../template-registry.js'
import { createDesign, getCustomTemplates, getPublishedDesign, isDesignDocument } from '../design/design-model.js'
import { brandIdentity } from '../design/brand-model.js'
import { brandGraphic, brandGraphicRecipe } from './graphic-brand.js'
import { migrateDesign } from './graphic-migrate.js'
import { GRAPHIC_COLLECTION } from './graphic-collection.js'
import { extendCollectionDocument } from './graphic-collection-kit.js'
import { reflowGraphicCatalogue } from './graphic-catalogue.js'


export const DEVICE_WIDTHS = { desktop: 1000, tablet: 768, mobile: 360 }

export const OBJECT_TYPES = {
  text: 'Texto', image: 'Imagen', video: 'Video', shape: 'Forma', line: 'Línea',
  icon: 'Icono', ornament: 'Ornamento', pattern: 'Patrón', catalog: 'Grupo de productos',
}

export const ELEMENT_LIBRARY = [
  { id: 'heading', label: 'Título de carta', category: 'Texto', type: 'text', props: { text: 'Carta del restaurante', semantic: 'heading' }, style: { size: 46, weight: 750, font: 'fraunces' } },
  { id: 'caption', label: 'Texto breve', category: 'Texto', type: 'text', props: { text: 'Escribe aquí tu texto' }, style: { size: 19 } },
  { id: 'promotion', label: 'Etiqueta de promoción', category: 'Texto', type: 'text', props: { text: 'Especial de la casa' }, style: { background: '#a44730', color: '#ffffff', size: 22, align: 'center', weight: 750 } },
  { id: 'rectangle', label: 'Rectángulo', category: 'Formas', type: 'shape', props: { shape: 'rectangle' } },
  { id: 'circle', label: 'Círculo', category: 'Formas', type: 'shape', props: { shape: 'ellipse' }, width: 96, height: 96 },
  { id: 'triangle', label: 'Triángulo', category: 'Formas', type: 'shape', props: { shape: 'triangle' }, width: 96, height: 96 },
  { id: 'diamond', label: 'Rombo', category: 'Formas', type: 'shape', props: { shape: 'diamond' }, width: 96, height: 96 },
  { id: 'separator', label: 'Línea fina', category: 'Ornamentos', type: 'line', style: { borderWidth: 1 } },
  { id: 'frame', label: 'Marco doble', category: 'Ornamentos', type: 'ornament', props: { variant: 'frame' }, width: 230, height: 176 },
  { id: 'botanical', label: 'Rama botánica', category: 'Ornamentos', type: 'ornament', props: { variant: 'botanical' }, style: { color: '#536044' } },
  { id: 'waves', label: 'Ondas', category: 'Ornamentos', type: 'ornament', props: { variant: 'waves' } },
  { id: 'deco', label: 'Filete Art Déco', category: 'Ornamentos', type: 'ornament', props: { variant: 'deco' } },
  { id: 'sun', label: 'Sol grabado', category: 'Ornamentos', type: 'ornament', props: { variant: 'sun' } },
  { id: 'grain', label: 'Textura de papel', category: 'Patrones', type: 'pattern', props: { variant: 'paper' }, style: { fill: '#c99c73', opacity: 0.32 } },
  { id: 'dots', label: 'Trama de puntos', category: 'Patrones', type: 'pattern', props: { variant: 'dots' }, style: { fill: '#996246', opacity: 0.45 } },
  { id: 'checker', label: 'Damero', category: 'Patrones', type: 'pattern', props: { variant: 'checker' }, style: { fill: '#99553d', opacity: 0.5 } },
  { id: 'coffee', label: 'Café', category: 'Iconos', type: 'icon', props: { icon: 'coffee' } },
  { id: 'utensils', label: 'Cubiertos', category: 'Iconos', type: 'icon', props: { icon: 'utensils' } },
  { id: 'fish', label: 'Pescado', category: 'Iconos', type: 'icon', props: { icon: 'fish' } },
  { id: 'pizza', label: 'Porción de pizza', category: 'Iconos', type: 'icon', props: { icon: 'pizza' } },
  { id: 'cocktail', label: 'Copa', category: 'Iconos', type: 'icon', props: { icon: 'martini' } },
  { id: 'pin', label: 'Ubicación', category: 'Iconos', type: 'icon', props: { icon: 'map-pin' } },
  { id: 'photo-pargo', label: 'Pargo caribeño', category: 'Fotografías', type: 'image', props: { src: '/images/hero.webp', alt: 'Pargo caribeño' }, src: '/images/hero.webp' },
  { id: 'photo-sushi', label: 'Selección de sushi', category: 'Fotografías', type: 'image', props: { src: '/images/cover-sushi.webp', alt: 'Selección de sushi' }, src: '/images/cover-sushi.webp' },
  { id: 'photo-coffee', label: 'Café y croissant', category: 'Fotografías', type: 'image', props: { src: '/images/cover-coffee.webp', alt: 'Café y croissant' }, src: '/images/cover-coffee.webp' },
  { id: 'photo-pizza', label: 'Pizza artesanal', category: 'Fotografías', type: 'image', props: { src: '/images/cover-pizza.webp', alt: 'Pizza artesanal' }, src: '/images/cover-pizza.webp' },
  { id: 'name', label: 'Nombre del restaurante', category: 'Vinculados', type: 'text', binding: { kind: 'restaurant', field: 'name' }, style: { size: 38, font: 'fraunces', weight: 700 } },
  { id: 'logo', label: 'Logotipo del restaurante', category: 'Vinculados', type: 'image', props: { logo: true, fit: 'contain' }, binding: { kind: 'restaurant', field: 'logo' }, width: 92, height: 92 },
  { id: 'catalog', label: 'Grupo de productos', category: 'Vinculados', type: 'catalog', props: { showPhotos: true, showDescriptions: true } },
]

const objectDefaults = {
  text: { width: 260, height: 70, props: { text: 'Nuevo texto' }, style: { size: 24, color: '#2a2b22', lineHeight: 1.16 } },
  image: { width: 230, height: 164, props: {}, style: { objectFit: 'cover' } },
  video: { width: 270, height: 152, props: { url: '' } },
  shape: { width: 154, height: 98, props: { shape: 'rectangle' }, style: { fill: '#c37a57' } },
  line: { width: 180, height: 10, style: { borderColor: '#665848', borderWidth: 1 } },
  icon: { width: 52, height: 52, props: { icon: 'utensils' }, style: { color: '#483b30' } },
  ornament: { width: 175, height: 68, props: { variant: 'botanical' }, style: { color: '#746346' } },
  pattern: { width: 230, height: 128, props: { variant: 'paper' }, style: { fill: '#9e6945', opacity: 0.35 } },
  catalog: { width: 416, height: 406, props: { showPhotos: true, showDescriptions: true }, style: { size: 15, color: '#30271e' } },
}

export function makeGraphicObject(type, input = {}, position = {}, page) {
  const defaults = objectDefaults[type]
  if (!defaults) return null
  const { props, style, binding, name, width, height, ...content } = input || {}
  const w = Math.min(width || defaults.width, Math.max(60, page.width - 32))
  return {
    id: newId(), type, name: name || OBJECT_TYPES[type],
    x: position.x ?? Math.max(16, Math.round((page.width - w) / 2)),
    y: position.y ?? 38 + 16 * (page.objects.length % 8),
    width: w, height: height || defaults.height, rotation: 0, hidden: false, locked: false,
    props: { ...defaults.props, ...content, ...props },
    style: { ...defaults.style, ...style },
    binding: binding || null,
  }
}

export function blankGraphicPage(number = 1, size = {}) {
  return {
    id: newId(), name: `Página ${number}`, width: size.width || 800, height: size.height || 1060,
    background: size.background || '#fbf6e9', backgroundImage: null, objects: [],
  }
}

export function blankGraphicDocument() {
  return {
    version: 2, templateId: 'blank', name: 'Mi carta', mode: 'free',
    appearance: { primary: '#9b4933', secondary: '#49553b', ink: '#252820', background: '#fbf6e9', font: 'dm-sans', showPhotos: true, showDescriptions: true },
    pages: [blankGraphicPage()],
  }
}

export function isGraphicDocument(value) {
  return value?.version === 2 && Array.isArray(value.pages) && value.pages.length > 0
    && value.pages.every((page) => page && Array.isArray(page.objects) && page.width > 0 && page.height > 0)
}

export function getCustomGraphics(data) {
  return (data.designEditor?.graphicTemplates || []).filter((record) => isGraphicDocument(record?.document))
}

const legacyCuisine = {
  'classic-premium': 'Bar y coctelería', minimalist: 'Restaurante', gastronomic: 'Restaurante', 'fast-food': 'Hamburguesería', rustic: 'Restaurante', luxury: 'Gourmet',
  pizzeria: 'Pizzería', cafeteria: 'Cafetería', sushi: 'Asiático', mexicana: 'Mexicana', cocteleria: 'Bar y coctelería', marisqueria: 'Mariscos', parrilla: 'Parrilla', reposteria: 'Repostería', vegetal: 'Vegetariano', tropical: 'Caribeña', 'art-deco': 'Bar y coctelería', retro: 'Cafetería', gourmet: 'Gourmet', moderno: 'Restaurante', hamburgueseria: 'Hamburguesería',
}

const legacyGraphics = TEMPLATES.map((template) => ({
  id: template.id, name: template.name, style: template.style, cuisine: legacyCuisine[template.id] || 'Restaurante',
  color: template.background, orientation: 'Vertical', description: template.description,
  create: (data) => migrateDesign(createDesign(template), data, template.name),
}))
const stockGraphics = new Map([...GRAPHIC_COLLECTION, ...legacyGraphics].map(template => [template.id, template]))

export function getGraphicTemplates(data) {
  const custom = getCustomGraphics(data).map((record) => {
    const page = record.document.pages[0]
    return {
      ...record, style: 'Personalizadas', cuisine: 'Personalizado', color: page.background,
      orientation: page.width > page.height ? 'Horizontal' : 'Vertical', description: 'Plantilla guardada en tu biblioteca.',
      create: () => ({ ...record.document, originId: record.id }),
    }
  })
  const savedBlocks = getCustomTemplates(data).map((record) => ({
    id: record.id, name: record.name, style: 'Personalizadas', cuisine: 'Personalizado',
    color: record.document.appearance.background, orientation: 'Vertical', description: 'Plantilla guardada en tu biblioteca.',
    create: () => ({ ...migrateDesign(record.document, data, record.name), originId: record.id }),
  }))
  return [...custom, ...savedBlocks, ...GRAPHIC_COLLECTION, ...legacyGraphics]
}

export function createGraphicTemplate(data, id) {
  if (id === 'blank') return blankGraphicDocument()
  const remote = data.remoteDefinitions?.[id]
  if (isGraphicDocument(remote)) return { ...remote, catalogSnapshot: data.dishes.map(dish => dish.id) }
  const template = getGraphicTemplates(data).find((item) => item.id === id)
  if (!template) return null
  const result = template.create(data)
  return { ...result, catalogSnapshot: result.catalogSnapshot ?? data.dishes.map(({ id: dishId }) => dishId) }
}

export function syncGraphicCatalogue(document, data) {
  const create = stockGraphics.get(document.templateId)?.create
  const snapshot = document.appearance?.brandStyles
  const recipe = create && snapshot ? catalog => brandGraphicRecipe(create(catalog), snapshot) : create
  return extendCollectionDocument(reflowGraphicCatalogue(document, data, recipe), data)
}

export function currentGraphic(data, { draft = true } = {}) {
  if (draft && isGraphicDocument(data.designEditor?.graphicDraft)) return syncGraphicCatalogue(data.designEditor.graphicDraft, data)
  if (isGraphicDocument(data.design?.graphicDocument)) return syncGraphicCatalogue(data.design.graphicDocument, data)
  const legacy = draft && isDesignDocument(data.designEditor?.draft) ? data.designEditor.draft : getPublishedDesign(data)
  const name = TEMPLATES.find(({ id }) => id === legacy.templateId)?.name || data.restaurant.name
  const custom = getCustomTemplates(data).find(({ id }) => id === legacy.originId)
  return { ...migrateDesign(legacy, data, custom?.name || name), originId: custom?.id, catalogSnapshot: data.dishes.map(({ id }) => id) }
}

export function applySavedBrand(document, data) {
  if (!data.designEditor?.brand) return document
  const brand = brandIdentity(data)
  const remote = data.remoteDefinitions?.[document.templateId]
  const recipe = stockGraphics.get(document.templateId)
  const reference = isGraphicDocument(remote) ? remote : recipe?.create(data)
  return brandGraphic(document, brand, reference)
}

export function applySavedBrandToDraft(data) {
  const graphicDraft = applySavedBrand(currentGraphic(data), data)
  return { ...data, designEditor: { ...data.designEditor, graphicDraft } }
}

export function supportsGraphicTextOverride(object) {
  const { kind, field } = object?.binding || {}
  return object?.type === 'text' && (
    (field === 'name' && ['restaurant', 'category', 'dish'].includes(kind))
    || (field === 'description' && kind === 'dish')
  )
}

export function graphicBinding(object, data) {
  const value = rawGraphicBinding(object, data)
  const override = object.props?.textOverride
  return value !== null && supportsGraphicTextOverride(object) && typeof override === 'string' ? override : value
}

export function rawGraphicBinding(object, data) {
  const { binding } = object
  if (!binding) return undefined
  const products = data.dishes || []
  const record = binding.kind === 'restaurant' ? data.restaurant
    : binding.kind === 'category' ? data.categories.find(({ id }) => id === binding.id)
      : products.find(({ id }) => id === binding.id)
  if (!record) return null
  const { field, variantId } = binding
  if (binding.kind !== 'dish') return record[field] ?? ''
  if (field === 'price') return formatProductPrice(record, products)
  if (field === 'photo') return getProductPhoto(record, record.photo ? undefined : getProductPricing(record, products)) || ''

  const variant = variantId && record.type === 'variant' ? getValidVariants(record).find(({ id }) => id === variantId) : undefined
  if (field === 'variantPrice') return variant ? formatPrice(getVariantPricing(variant).price) : ''
  if (field === 'variantPhoto') return variant ? variant.photo || record.photo || '' : ''
  if (field === 'variants') {
    if (record.type !== 'variant') return ''
    return getValidVariants(record).map((option) => {
      const { price, available } = getVariantPricing(option)
      const stock = available && record.available !== false ? '' : ' · Agotado'
      return `${variantLabel(record, option)}: ${formatPrice(price)}${stock}`
    }).join('\n')
  }
  if (field === 'comboContent') {
    if (record.type !== 'combo') return ''
    return (record.comboItems || []).map(({ quantity, options }) => {
      const references = (options || []).map(({ productId, variantId: optionId }) => getProductReference(products, productId, optionId)).filter(Boolean)
      const labels = references.map(({ name, available }) => available ? name : `${name} (agotado)`)
      return labels.length ? `${quantity} × ${labels.join(' o ')}` : ''
    }).filter(Boolean).join('\n')
  }
  if (field === 'promoPrice' || field === 'promoLabel' || field === 'available') {
    if (variantId && !variant) return ''
    const pricing = variant ? getVariantPricing(variant) : getProductPricing(record, products)
    if (field === 'available') {
      const available = pricing.available && record.available !== false
      return available ? (object.props?.hideAvailable || object.props?.text === '' ? '' : 'Disponible') : 'Agotado'
    }
    if (pricing.active === false) return ''
    if (field === 'promoPrice') return pricing.originalPrice == null ? '' : formatPrice(pricing.price)
    if (record.type === 'promotion') return pricing.label
    return pricing.originalPrice == null ? '' : 'Oferta'
  }
  return record[field] ?? ''
}

function reflowPage(page, device) {
  const width = DEVICE_WIDTHS[device]
  const gutter = width < 600 ? 20 : 42
  const usable = width - gutter * 2
  let y = gutter
  const visual = [...page.objects].sort((left, right) => left.y - right.y || left.x - right.x)
  const objects = []
  for (const object of visual) {
    const visible = !object.hidden
    const style = { ...object.style }
    const geometry = { x: gutter, y, width: usable, height: object.height, rotation: 0 }
    if (object.type === 'text') {
      style.size = Math.min(width < 500 ? 40 : 58, Math.max(14, style.size || 18))
      const estimatedLength = object.props?.text?.length || (object.binding?.field === 'description' ? 130 : 32)
      geometry.height = Math.max(style.size * 1.26, Math.ceil(estimatedLength / (usable / (style.size * 0.57))) * style.size * (style.lineHeight || 1.18))
    } else if (['image', 'video'].includes(object.type)) {
      geometry.height = Math.min(usable * 0.73, Math.round(object.height * usable / Math.max(40, object.width)))
      if (object.props?.logo) {
        geometry.width = Math.min(usable, 86)
        geometry.height = geometry.width
      }
    } else if (object.type === 'catalog') {
      geometry.height = Math.max(380, object.height)
    } else {
      geometry.height = Math.min(object.height, object.type === 'line' ? 8 : 82)
    }
    objects.push({ ...object, ...geometry, style })
    if (visible) y += geometry.height + (object.type === 'text' ? 7 : 14)
  }
  return { ...page, width, height: Math.max(460, Math.ceil(y + gutter)), objects }
}

export function resolveGraphicPage(page, device, mode = 'free') {
  if (device === 'desktop') return page
  const variant = page.variants?.[device]
  const cut = page.detailStartByDevice || {}
  const layout = variant ? { ...page, ...variant, detailStart: variant.detailStart, motion: page.motion }
    : mode === 'adaptive' ? { ...reflowPage(page, device), detailStart: undefined } : page
  return Object.hasOwn(cut, device) ? { ...layout, detailStart: cut[device] } : layout
}

export function makeGraphicVariant(page, device, mode) {
  const target = DEVICE_WIDTHS[device]
  if (mode === 'adaptive') {
    const { width, height, objects } = reflowPage(page, device)
    return { width, height, objects }
  }
  const scale = target / page.width
  const objects = page.objects.map((object) => ({
    ...object,
    x: Math.round(object.x * scale), y: Math.round(object.y * scale),
    width: Math.max(12, Math.round(object.width * scale)), height: Math.max(10, Math.round(object.height * scale)),
    style: { ...object.style, ...(object.type === 'text' && { size: Math.max(10, Math.round((object.style?.size || 20) * scale)) }) },
  }))
  return {
    width: target, height: Math.max(240, Math.round(page.height * scale)), objects,
    ...(Number.isFinite(page.detailStart) && { detailStart: Math.round(page.detailStart * scale) }),
  }
}

export function duplicateGraphicPage(page) {
  const ids = new Map()
  const groups = new Map()
  function copyObjects(objects) {
    return objects.map((object) => {
      if (!ids.has(object.id)) ids.set(object.id, newId())
      if (object.groupId && !groups.has(object.groupId)) groups.set(object.groupId, newId())
      return { ...object, id: ids.get(object.id), groupId: groups.get(object.groupId) }
    })
  }
  const objects = copyObjects(page.objects)
  const variants = Object.fromEntries(Object.entries(page.variants || {}).map(([device, variant]) => [device, { ...variant, objects: copyObjects(variant.objects) }]))
  return { ...page, id: newId(), name: `${page.name} · copia`, objects, variants }
}
