export const PRODUCT_TYPES = {
  simple: 'Producto simple', variant: 'Producto con variantes', combo: 'Combo', promotion: 'Promoción',
}

export const PROMOTION_TYPES = {
  '2x1': '2×1', '3x2': '3×2', percent: 'Descuento porcentual', fixed: 'Descuento de valor fijo',
  special: 'Precio especial', gift: 'Producto adicional gratuito',
}

export const PROMOTION_TIME_ZONE = 'America/Bogota'
const limitPrice = 99999999
const weekdays = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: PROMOTION_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const dates = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const typeIs = (type) => Object.hasOwn(PRODUCT_TYPES, type)
const validPrice = (price) => Number.isSafeInteger(price) && price >= 0 && price <= limitPrice
const hasName = (name) => typeof name === 'string' && Boolean(name.trim())
const nameKey = (name) => name.trim().normalize('NFKC').toLocaleLowerCase('es')

export function emptyProduct(type = 'simple') {
  return {
    type, name: '', description: '', categoryId: '', price: 0, promoPrice: null, photo: null, photos: [], video: '', videoUpload: '', available: true,
    attributeGroups: [], variants: [], modifierGroups: [], comboItems: [],
    promotion: {
      kind: '2x1', productId: '', variantId: '', amount: 0, giftProductId: '', giftVariantId: '',
      startDate: '', endDate: '', startTime: '', endTime: '', days: [],
    },
  }
}

export function normalizeProduct(product) {
  const type = typeIs(product.type) ? product.type : 'simple'
  const gallery = Array.isArray(product.photos) ? product.photos.filter(photo => typeof photo === 'string' && photo) : []
  const photos = gallery.length ? [...new Set(gallery)] : [product.photo].filter(photo => typeof photo === 'string' && photo)
  return { ...emptyProduct(type), ...product, type, photos, photo: photos[0] || null }
}

function variantKey(values) {
  return JSON.stringify(Object.entries(values || {}).sort(([left], [right]) => left.localeCompare(right)))
}

export function getValidVariants(product) {
  const groups = product.attributeGroups || []
  if (!groups.length) return []
  return (product.variants || []).filter(({ values }) => values && Object.keys(values).length === groups.length
    && groups.every((group) => group.values.some(({ id }) => values[group.id] === id)))
}

export function generateVariants(groups, existing = [], basePrice = 0) {
  if (!groups.length || groups.some((group) => !group.values.length)) return []
  const count = groups.reduce((total, group) => total * group.values.length, 1)
  if (count > 500) throw new Error('Esta selección genera más de 500 combinaciones. Genera menos valores a la vez o agrega las variantes que ofreces manualmente.')

  const combinations = groups.reduce((current, group) => current.flatMap((values) => group.values.map((value) => ({ ...values, [group.id]: value.id }))), [{}])
  const byKey = new Map(existing.map((variant) => [variantKey(variant.values), variant]))
  return combinations.map((values) => byKey.get(variantKey(values)) || {
    id: [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join(''),
    values, price: validPrice(basePrice) ? basePrice : 0, promoPrice: null, photo: null, description: '', available: true,
  })
}

export function variantLabel(product, variant) {
  return (product.attributeGroups || []).map((group) => group.values.find(({ id }) => id === variant?.values?.[group.id])?.name).filter(Boolean).join(' · ')
}

function pricedEntry(entry, offers = true) {
  const base = validPrice(entry?.price) ? entry.price : 0
  const reduced = offers && validPrice(entry?.promoPrice) && entry.promoPrice < base
  return { price: reduced ? entry.promoPrice : base, originalPrice: reduced ? base : null, available: Boolean(entry) && entry.available !== false }
}

export function getVariantPricing(variant) {
  return pricedEntry(variant)
}

export function getProductReference(products, productId, variantId = '') {
  const product = products.find(({ id }) => id === productId)
  if (!product || product.type === 'combo' || product.type === 'promotion') return null
  const variant = variantId ? getValidVariants(product).find(({ id }) => id === variantId) : null
  if ((product.type === 'variant' || variantId) && !variant) return null
  const price = variant ? getVariantPricing(variant) : pricedEntry(product)
  return {
    ...price, product, variant,
    name: variant ? `${product.name} · ${variantLabel(product, variant)}` : product.name,
    photo: variant?.photo || product.photo, available: product.available !== false && price.available,
  }
}

function dateValue(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}

function timeValue(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

function dateParts(now) {
  const parts = Object.fromEntries(clock.formatToParts(now).map(({ type, value }) => [type, value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

export function isPromotionScheduled(rule, now = new Date()) {
  if (!rule || rule.active === false) return false
  let { date, time } = dateParts(now)
  const { startDate, endDate, startTime, endTime, days = [] } = rule
  const overnight = startTime && endTime && startTime > endTime
  if (overnight && time <= endTime) {
    date = new Date(Date.parse(`${date}T00:00:00Z`) - 86400000).toISOString().slice(0, 10)
  } else if ((startTime && time < startTime) || (!overnight && endTime && time > endTime)) {
    return false
  }
  if ((startDate && date < startDate) || (endDate && date > endDate)) return false
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return !days.length || days.includes(day)
}

export function getPromotionSchedule(product) {
  const { startDate, endDate, startTime, endTime, days = [] } = product.promotion || {}
  const formatted = (date) => dates.format(new Date(`${date}T00:00:00Z`))
  const start = dateValue(startDate) ? formatted(startDate) : ''
  const end = dateValue(endDate) ? formatted(endDate) : ''
  const calendar = start && end ? `${start} – ${end}` : start ? `Desde el ${start}` : end ? `Hasta el ${end}` : ''
  const hours = startTime && endTime ? `${startTime} – ${endTime}` : startTime ? `Desde las ${startTime}` : endTime ? `Hasta las ${endTime}` : ''
  return [calendar, days.map((day) => weekdays[day]).filter(Boolean).join(', '), hours && `${hours} (hora de Colombia)`].filter(Boolean).join(' · ')
}

function promotionPricing(product, products, now) {
  const rule = product.promotion
  const reference = getProductReference(products, rule?.productId, rule?.variantId)
  const gift = rule?.kind === 'gift' ? getProductReference(products, rule.giftProductId, rule.giftVariantId) : null
  const base = reference?.price || 0
  const amount = Number.isFinite(rule?.amount) ? rule.amount : 0
  let price = base
  let originalPrice = base
  switch (rule?.kind) {
    case '2x1': originalPrice = base * 2; break
    case '3x2': originalPrice = base * 3; price = base * 2; break
    case 'percent': price = Math.max(0, base - Math.round(base * amount / 100)); break
    case 'fixed': price = Math.max(0, base - amount); break
    case 'special': price = amount; break
    case 'gift': originalPrice += gift?.price || 0; break
  }
  const prior = Math.max(0, originalPrice)
  const valid = Boolean(reference && (rule?.kind !== 'gift' || gift) && price < prior)
  const active = product.available !== false && valid && isPromotionScheduled(rule, now)
  return {
    price, originalPrice: price < prior ? prior : null, from: false, active,
    available: Boolean(active && reference.available && (!gift || gift.available)), priceAvailable: valid,
    label: PROMOTION_TYPES[rule?.kind] || 'Promoción', reference, gift,
  }
}

export function getProductPricing(product, products = [], now = new Date()) {
  if (!product) return { price: 0, originalPrice: null, from: false, available: false, active: false, label: '', priceAvailable: false }
  if (product.type === 'promotion') return promotionPricing(product, products, now)
  if (product.type === 'variant') {
    const all = getValidVariants(product).map((variant) => ({ ...getVariantPricing(variant), variant }))
    const buyable = all.filter(({ available }) => available)
    const shown = buyable.length ? buyable : all
    const best = shown.reduce((low, current) => !low || current.price < low.price ? current : low, null)
    return {
      price: best?.price ?? 0, originalPrice: best?.originalPrice ?? null, variant: best?.variant,
      from: all.some(({ price }) => price !== all[0].price), available: product.available !== false && buyable.length > 0,
      active: true, label: best?.originalPrice !== null && best?.originalPrice !== undefined ? 'Oferta' : '', priceAvailable: all.length > 0,
    }
  }
  const pack = product.type === 'combo' ? product.comboItems || [] : null
  const available = product.available !== false && (!pack || (pack.length > 0 && pack.every(({ options }) => options.some((option) => getProductReference(products, option.productId, option.variantId)?.available))))
  const price = pricedEntry(product, !pack)
  return {
    ...price, from: false, available,
    active: true, label: pack ? 'Combo' : price.originalPrice != null ? 'Oferta' : '', priceAvailable: validPrice(product.price),
  }
}

export function getProductPhoto(product, pricing) {
  return product.photo || pricing?.variant?.photo || pricing?.reference?.photo || null
}

export function findProductDependents(products, productId, variantId) {
  const matches = (id, referenceVariant) => id === productId && (variantId === undefined || referenceVariant === variantId)
  return products.filter((product) => {
    if (product.id === productId) return false
    if (product.type === 'combo') return (product.comboItems || []).some(({ options }) => options.some((option) => matches(option.productId, option.variantId)))
    if (product.type !== 'promotion' || !product.promotion) return false
    const rule = product.promotion
    return matches(rule.productId, rule.variantId) || (rule.kind === 'gift' && matches(rule.giftProductId, rule.giftVariantId))
  })
}

export function getVariantPriceIssue(product) {
  for (const variant of product.variants || []) {
    let field
    let instructions
    if (!validPrice(variant.price)) {
      field = 'price'
      instructions = 'ingresa un precio entero en pesos colombianos'
    } else if (variant.promoPrice != null && (!validPrice(variant.promoPrice) || variant.promoPrice >= variant.price)) {
      field = 'promoPrice'
      instructions = 'ingresa un precio promocional menor que el precio normal'
    }
    if (field) return { id: variant.id, field, message: `En «${variantLabel(product, variant)}», ${instructions}.` }
  }
  return null
}

function validateVariantProduct(product) {
  const { attributeGroups = [], variants = [] } = product
  if (!attributeGroups.length || attributeGroups.some((group) => !hasName(group.name) || !group.values.length || group.values.some((value) => !hasName(value.name)))) {
    return 'Completa el nombre y al menos un valor de cada atributo.'
  }
  const uniqueNames = (entries) => new Set(entries.map(({ name }) => nameKey(name))).size === entries.length
  if (!uniqueNames(attributeGroups) || attributeGroups.some((group) => !uniqueNames(group.values))) return 'Los atributos y los valores de cada atributo deben tener nombres distintos.'
  if (!variants.length || getValidVariants(product).length !== variants.length) return 'Agrega al menos una variante y selecciona un valor válido para cada atributo.'
  if (new Set(variants.map(({ values }) => variantKey(values))).size !== variants.length || new Set(variants.map(({ id }) => id)).size !== variants.length) return 'Hay combinaciones duplicadas. Cambia o elimina la fila repetida.'
  return getVariantPriceIssue(product)?.message || ''
}

function validateModifiers(groups) {
  for (const { name, min, max, options } of groups) {
    if (!hasName(name) || !options.length || options.some((option) => !hasName(option.name) || !validPrice(option.price))) return 'Completa el nombre y precio de cada complemento. Usa 0 si es gratuito.'
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < Math.max(1, min) || max > options.length) return 'Los límites de complementos deben corresponder a las opciones del grupo.'
    if (new Set(options.map((option) => nameKey(option.name))).size !== options.length) return 'Cada complemento de un grupo debe tener un nombre distinto.'
  }
  return ''
}

function validateCombo(product, products) {
  const items = product.comboItems || []
  if (!items.length) return 'Agrega por lo menos un componente al combo.'
  for (const item of items) {
    const { quantity, options } = item
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) return 'La cantidad de cada componente debe ser un entero entre 1 y 999.'
    if (!options.length || options.some(({ productId, variantId }) => productId === product.id || !getProductReference(products, productId, variantId))) return 'Elige un producto y, cuando corresponda, una variante válida para cada componente.'
    if (new Set(options.map(({ productId, variantId }) => JSON.stringify([productId, variantId || '']))).size !== options.length) return 'Usa opciones distintas dentro de cada componente del combo.'
  }
  return ''
}

function validatePromotion(product, products) {
  const rule = product.promotion || {}
  if (!Object.hasOwn(PROMOTION_TYPES, rule.kind)) return 'Selecciona una modalidad de promoción.'
  const source = rule.productId !== product.id && getProductReference(products, rule.productId, rule.variantId)
  if (!source) return 'Elige el producto de la promoción y su variante cuando corresponda.'
  if (rule.kind === 'gift' && (rule.giftProductId === product.id || !getProductReference(products, rule.giftProductId, rule.giftVariantId))) return 'Elige el producto adicional gratuito y su variante cuando corresponda.'
  if (rule.kind === 'percent' && (!Number.isInteger(rule.amount) || rule.amount <= 0 || rule.amount > 100)) return 'El porcentaje debe ser un número entero entre 1 y 100.'
  if (rule.kind === 'fixed' && (!validPrice(rule.amount) || rule.amount <= 0 || rule.amount > source.price)) return 'El descuento fijo debe ser positivo y no superar el precio del producto.'
  if (rule.kind === 'special' && (!validPrice(rule.amount) || rule.amount >= source.price)) return 'El precio especial debe ser menor que el precio del producto.'
  const { startDate, endDate, startTime, endTime, days = [] } = rule
  if ((startDate && !dateValue(startDate)) || (endDate && !dateValue(endDate)) || (startDate && endDate && endDate < startDate)) return 'Comprueba la fecha inicial y final de la promoción.'
  if ((startTime && !timeValue(startTime)) || (endTime && !timeValue(endTime)) || (startTime && startTime === endTime)) return 'Comprueba la hora inicial y final de la promoción.'
  if (days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) return 'Selecciona días de vigencia válidos.'
  return ''
}

export function validateProduct(product, products = [], { scope = 'all' } = {}) {
  if (scope === 'modifiers') return validateModifiers(product.modifierGroups || [])
  if (scope === 'all' && (!hasName(product.name) || !product.categoryId)) return 'Completa el nombre del producto y selecciona una categoría.'
  if ((product.type === 'simple' || product.type === 'combo') && !validPrice(product.price)) return 'Ingresa un precio entero en pesos colombianos.'
  if (product.type === 'simple' && product.promoPrice != null && (!validPrice(product.promoPrice) || product.promoPrice >= product.price)) {
    return 'El precio promocional debe ser menor que el precio normal.'
  }
  const previous = products.find(({ id }) => id === product.id)
  if (previous && previous.type !== product.type && findProductDependents(products, product.id).length) return 'Este producto forma parte de un combo o promoción. Actualiza sus referencias antes de cambiar el tipo.'
  if (previous?.type === 'variant' && product.type === 'variant') {
    const surviving = new Set(getValidVariants(product).map(({ id }) => id))
    const removed = (previous.variants || []).find(({ id }) => !surviving.has(id) && findProductDependents(products, product.id, id).length)
    if (removed) return 'Una variante que quitaste se usa en un combo o promoción. Actualiza esa referencia o desactiva la variante.'
  }
  if (scope === 'all') {
    const modifierError = validateModifiers(product.modifierGroups || [])
    if (modifierError) return modifierError
  }
  if (product.type === 'variant') return validateVariantProduct(product)
  if (product.type === 'combo') return validateCombo(product, products)
  if (product.type === 'promotion') return validatePromotion(product, products)
  return ''
}
