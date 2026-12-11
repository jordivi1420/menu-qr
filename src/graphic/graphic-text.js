import { parseCop } from '../admin/currency.js'
import { getProductPricing, getProductReference, getValidVariants, getVariantPricing } from '../product-model.js'
import { graphicBinding, supportsGraphicTextOverride } from './graphic-model.js'

const nameLimits = { restaurant: 60, category: 40, dish: 80 }
const priceLimit = 99999999
const equalNames = (left, right) => left.trim().toLocaleLowerCase('es') === right.trim().toLocaleLowerCase('es')

function findRecord(data, { kind, id }) {
  if (kind === 'restaurant') return data.restaurant
  if (kind === 'category') return data.categories.find(category => category.id === id)
  if (kind === 'dish') return data.dishes.find(dish => dish.id === id)
  return undefined
}

function originalTarget(object, data) {
  const { kind, id, field, variantId } = object.binding
  const record = findRecord(data, object.binding)
  if (!record) return null
  if (supportsGraphicTextOverride(object)) return { kind, id, field, value: record[field] }
  if (kind !== 'dish') return null
  if (field === 'price' && record.type === 'combo') return { kind, id, field, value: record.price }
  if ((field === 'price' || field === 'promoPrice') && (!record.type || record.type === 'simple')) {
    const pricing = getProductPricing(record, data.dishes)
    if (pricing.originalPrice != null) {
      return { kind, id, field: 'promoPrice', value: record.promoPrice, priceCeiling: pricing.originalPrice }
    }
    if (field === 'price' && record.promoPrice == null) return { kind, id, field, value: record.price }
  }
  if ((field === 'variantPrice' || field === 'promoPrice') && variantId && record.type === 'variant') {
    const variant = getValidVariants(record).find(item => item.id === variantId)
    if (!variant) return null
    const pricing = getVariantPricing(variant)
    if (pricing.originalPrice != null) {
      return { kind, id, variantId, field: 'promoPrice', value: variant.promoPrice, priceCeiling: pricing.originalPrice }
    }
    if (field === 'variantPrice' && variant.promoPrice == null) return { kind, id, variantId, field: 'price', value: variant.price }
  }
  if ((field === 'price' || field === 'promoPrice') && record.type === 'promotion' && record.promotion?.kind === 'special') {
    const pricing = getProductPricing(record, data.dishes)
    if (pricing.active && pricing.priceAvailable && pricing.reference) {
      return {
        kind, id, field: 'promotion.amount', value: record.promotion.amount, priceCeiling: pricing.reference.price,
        referenceId: record.promotion.productId, referenceVariantId: record.promotion.variantId || '',
      }
    }
  }
  return null
}

export function getGraphicText(object, data) {
  const value = object.binding ? graphicBinding(object, data) : object.props?.text
  return String(value ?? '')
}

export function getGraphicTextCapabilities(object, data) {
  if (!object || object.type !== 'text' || object.locked) {
    return { kind: 'derived', canOriginal: false, canLocal: false, canRestore: false, note: 'Este elemento no se puede editar.' }
  }
  if (!object.binding) {
    return { kind: 'free', canOriginal: false, canLocal: true, canRestore: false, note: '' }
  }

  const record = findRecord(data, object.binding)
  const target = record ? originalTarget(object, data) : null
  const override = supportsGraphicTextOverride(object)
  const canRestore = override && typeof object.props?.textOverride === 'string'
  const canLocal = Boolean(record) && override
  if (target) {
    return {
      kind: 'editable', canOriginal: true, canLocal, canRestore,
      note: canLocal
        ? 'Elige dónde quieres aplicar el cambio.'
        : target.priceCeiling
          ? 'Este precio promocional debe quedar por debajo del precio habitual.'
          : 'El precio se actualiza en el catálogo y en el detalle de la carta.',
    }
  }
  return {
    kind: 'derived', canOriginal: false, canLocal, canRestore,
    note: !record ? 'El dato vinculado ya no existe.' : 'El catálogo calcula este valor. Actualízalo desde Productos.',
  }
}

function canonicalValue(text, target, data) {
  if (target.field === 'price' || target.field === 'promoPrice' || target.field === 'promotion.amount') {
    const value = parseCop(text)
    if (!Number.isSafeInteger(value) || value > priceLimit) return { error: 'Ingresa un precio entero entre $ 0 y $ 99.999.999.' }
    if (target.priceCeiling !== undefined && value >= target.priceCeiling) return { error: 'El precio promocional debe ser menor que el precio habitual.' }
    return { value }
  }
  if (target.field === 'description') {
    const value = text.trim()
    if (!value) return { error: 'Escribe una descripción para actualizarla en el catálogo.' }
    if (value.length > 500) return { error: 'La descripción del catálogo admite hasta 500 caracteres.' }
    return { value }
  }

  const value = text.trim().replace(/\s*\n\s*/g, ' ')
  const max = nameLimits[target.kind]
  if (!value) return { error: 'Escribe un nombre para actualizar el dato original.' }
  if (value.length > max) return { error: `El nombre admite hasta ${max} caracteres.` }
  if (target.kind === 'category' && data.categories.some(({ id, name }) =>
    id !== target.id && equalNames(name, value))) {
    return { error: 'Ya existe una categoría con este nombre.' }
  }
  return { value }
}

export function planGraphicTextEdit(object, data, { text = '', height, mode } = {}) {
  const capabilities = getGraphicTextCapabilities(object, data)
  const value = String(text).replace(/\r\n?/g, '\n')
  const display = object ? getGraphicText(object, data) : ''
  const success = (props = null, catalogChange = null) => {
    if (!props && !catalogChange) return { ok: true, patch: {}, catalogChange: null }
    const patch = props ? { props } : {}
    if (Number.isFinite(height) && height > object.height) patch.height = Math.ceil(height)
    return { ok: true, patch, catalogChange }
  }
  const reject = (error = 'Este texto no admite esa acción.') => ({ ok: false, error })

  if (mode === 'restore') {
    return capabilities.canRestore ? success({ textOverride: undefined }) : reject()
  }
  if (mode === 'local') {
    if (!capabilities.canLocal) return reject()
    if (value === display) return success()
    return capabilities.kind === 'free' ? success({ text: value }) : success({ textOverride: value })
  }
  if (mode !== 'original' || !capabilities.canOriginal) return reject(capabilities.note)
  if (value === display && !capabilities.canRestore) return success()

  const target = originalTarget(object, data)
  const { value: before, priceCeiling, ...location } = target
  const next = canonicalValue(value, { ...location, priceCeiling }, data)
  if (next.error) return reject(next.error)
  const change = Object.is(before, next.value) ? null : { ...location, before, after: next.value }
  return success(capabilities.canRestore ? { textOverride: undefined } : null, change)
}

export function applyGraphicTextCatalog(data, change, direction = 'forward') {
  if (!change) return data
  const { kind, id, variantId, field, before, after } = change
  const record = findRecord(data, change)
  const variant = variantId ? record?.variants?.find(item => item.id === variantId) : null
  const target = variantId ? variant : record
  const expected = direction === 'backward' ? after : before
  const value = direction === 'backward' ? before : after
  const stale = () => new Error('El catálogo cambió desde que editaste este texto. Abre el elemento nuevamente.')

  if (!target) throw new Error('El dato vinculado ya no existe en el catálogo.')
  if (field === 'promotion.amount') {
    const rule = record.promotion
    const sameReference = rule?.productId === change.referenceId && (rule?.variantId || '') === change.referenceVariantId
    const reference = sameReference && getProductReference(data.dishes, rule.productId, rule.variantId)
    if (record.type !== 'promotion' || rule?.kind !== 'special' || !reference || !Object.is(rule.amount, expected) ||
      value >= reference.price || expected >= reference.price) throw stale()
    const promotion = { ...record, promotion: { ...rule, amount: value } }
    return { ...data, dishes: data.dishes.map(dish => dish.id === id ? promotion : dish) }
  }
  if (!Object.is(target[field], expected)) throw stale()
  if (field === 'price') {
    const correctKind = variantId ? record.type === 'variant' : ['simple', 'combo'].includes(record.type || 'simple')
    if (!correctKind || record.type !== 'combo' && target.promoPrice != null) throw stale()
  } else if (field === 'promoPrice') {
    const correctKind = variantId ? record.type === 'variant' : (!record.type || record.type === 'simple')
    if (!correctKind || !Number.isSafeInteger(target.price) || value >= target.price || expected >= target.price) throw stale()
  }
  if (kind === 'category' && field === 'name' && data.categories.some(category => category.id !== id && equalNames(category.name, value))) {
    throw new Error('Ya existe una categoría con este nombre.')
  }

  const next = { ...target, [field]: value }
  if (kind === 'restaurant') return { ...data, restaurant: next }
  if (kind === 'category') return { ...data, categories: data.categories.map(category => category.id === id ? next : category) }
  const product = variantId ? { ...record, variants: record.variants.map(item => item.id === variantId ? next : item) } : next
  return { ...data, dishes: data.dishes.map(dish => dish.id === id ? product : dish) }
}
