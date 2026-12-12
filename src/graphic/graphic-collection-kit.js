import { formatProductPrice } from '../menu-data.js'
import { getProductPhoto, getProductPricing } from '../product-model.js'

export function object(id, type, name, x, y, width, height, style = {}, props = {}, extra = {}) {
  return { id, type, name, x, y, width, height, rotation: 0, groupId: null, style, props, binding: null, locked: false, hidden: false, ...extra }
}

export function text(id, name, value, x, y, width, height, style, binding = null, props = {}) {
  return object(id, 'text', name, x, y, width, height, { lineHeight: 1.14, ...style }, { text: value, ...props }, { binding })
}

export function shape(id, name, shapeType, x, y, width, height, fill, options = {}) {
  const { rotation = 0, ...style } = options
  return object(id, 'shape', name, x, y, width, height, { fill, ...style }, { shape: shapeType }, { rotation })
}

export function ornament(id, name, variant, x, y, width, height, color, options = {}) {
  const { rotation = 0, ...style } = options
  return object(id, 'ornament', name, x, y, width, height, { color, ...style }, { variant }, { rotation })
}

export function rule(id, x, y, width, color, thick = 1) {
  return object(id, 'line', 'Filete de la carta', x, y, width, thick, { color, borderColor: color, borderWidth: thick })
}

export function image(id, name, src, x, y, width, height, options = {}) {
  const { fit = 'cover', rotation = 0, opacity = 1, alt = '', binding = null, ...style } = options
  return object(id, 'image', name, x, y, width, height, { opacity, ...style }, { src, alt, fit }, { rotation, binding })
}

export const bound = (kind, id, field) => ({ kind, id, field })

export function restaurantTitle(data, x, y, width, height, style) {
  return text('restaurant-name', 'Nombre del restaurante', data.restaurant.name, x, y, width, height, style,
    bound('restaurant', 'restaurant', 'name'), { semantic: 'heading' })
}

export function restaurantLogo(data, x, y, size, color = '#614533') {
  const logo = image('restaurant-logo', 'Logotipo del restaurante', data.restaurant.logo || '', x, y, size, size, {
    fit: 'contain', color, binding: bound('restaurant', 'restaurant', 'logo'),
  })
  return { ...logo, props: { ...logo.props, logo: true } }
}

export function kindLabel(value, x, y, width, height, style) {
  return text('menu-title', 'Título de la carta', value, x, y, width, height, style)
}

export function imprint(width, y, color, options = {}) {
  const { align = 'center', inset = 32, size = 12 } = options
  return text('currency', 'Moneda de la carta', 'Precios en pesos colombianos (COP)', inset, y, width - inset * 2, 24, {
    font: 'dm-sans', size, color, align,
  })
}

export function estimatedLines(value, width, size, factor) {
  const capacity = Math.max(1, Math.floor(width / (size * factor)))
  const words = String(value || '').split(/\s+/)
  let lines = 1
  let occupied = 0
  for (const word of words) {
    if (occupied && occupied + 1 + word.length > capacity) {
      lines += 1
      occupied = 0
    }
    lines += Math.max(0, Math.ceil(word.length / capacity) - 1)
    occupied = (occupied ? occupied + 1 : 0) + ((word.length - 1) % capacity) + 1
  }
  return lines
}

export function menuColumn(objects, data, categories, options) {
  const {
    x, y, width, style, gap = 24, titleSize = 24, nameSize = 19, descriptionSize = 14,
    priceSize = 16, rowMin = 66, heading = 'rule', photos = false, categoryAlign = 'left', showCategoryHeading = true,
  } = options
  const catalog = data.catalogProducts || data.dishes
  let top = y

  for (const category of categories) {
    const products = data.dishes.filter((dish) => dish.categoryId === category.id)
    if (showCategoryHeading) {
      const categoryHeight = Math.max(titleSize * 1.18, estimatedLines(category.name, width - 18, titleSize, .59) * titleSize * 1.11)
      const band = heading === 'band'
      if (band) objects.push(shape(`band-${category.id}`, 'Fondo del título de categoría', 'rectangle', x, top, width, categoryHeight + 13, style.accent))
      objects.push(text(`category-${category.id}`, 'Título de categoría', category.name, x + (band ? 11 : 0), top + (band ? 5 : 0),
        width - (band ? 22 : 0), categoryHeight, {
          font: style.display, size: titleSize, weight: style.categoryWeight || 650, color: band ? style.onAccent : style.accent,
          align: categoryAlign, letterSpacing: style.categoryTracking || 0, textCase: style.categoryCase || 'none', lineHeight: 1.02,
        }, bound('category', category.id, 'name'), { semantic: 'heading' }))
      if (heading === 'rule') objects.push(rule(`category-filete-${category.id}`, x, top + categoryHeight + 4, width, style.rule))
      top += categoryHeight + (band ? 22 : 20)
    }

    if (!products.length) {
      objects.push(text(`empty-${category.id}`, 'Mensaje de categoría vacía', 'Esta categoría aún no tiene platos.', x, top, width, 32, {
        font: style.body || 'dm-sans', size: descriptionSize, color: style.muted,
      }))
      top += 34
    }

    for (const dish of products) {
      const pricing = getProductPricing(dish, catalog)
      const photo = getProductPhoto(dish, pricing)
      const photoSlot = photos && photo
      const photoSize = typeof photos === 'number' ? photos : 52
      const offset = photoSlot ? photoSize + 12 : 0
      const price = formatProductPrice(dish, catalog)
      const priceWidth = Math.max(priceSize * 5.3, Math.min(width * .31, price.length * priceSize * .64))
      const copyWidth = Math.max(85, width - offset - priceWidth - 13)
      const nameFactor = style.nameFactor || (['barlow', 'teko', 'oswald'].includes(style.heading) ? .43 : .56)
      const nameHeight = Math.max(nameSize * 1.18, estimatedLines(dish.name, copyWidth, nameSize, nameFactor) * nameSize * 1.12)
      const descriptionHeight = dish.description
        ? Math.max(descriptionSize * 1.28, estimatedLines(dish.description, copyWidth, descriptionSize, .5) * descriptionSize * 1.27)
        : 0
      const lineTop = top + nameHeight + 4
      const productId = `dish-${dish.id}`
      if (photoSlot) {
        objects.push(image(`${productId}-photo`, 'Foto del plato', photo, x, top, photoSize, photoSize, {
          binding: bound('dish', dish.id, 'photo'),
        }))
      }
      objects.push(text(`${productId}-name`, 'Nombre del plato', dish.name, x + offset, top, copyWidth, nameHeight + 1, {
        font: style.heading || style.body || 'dm-sans', size: nameSize, weight: style.nameWeight || 700, color: style.ink,
        lineHeight: 1.08,
      }, bound('dish', dish.id, 'name')))
      objects.push(text(`${productId}-price`, 'Precio del plato', price, x + width - priceWidth, top + 1, priceWidth, priceSize * 1.4, {
        font: style.priceFont || style.body || 'dm-sans', size: priceSize, weight: 760, color: style.price || style.accent,
        align: 'right',
      }, bound('dish', dish.id, 'price')))
      objects.push(text(`${productId}-available`, 'Disponibilidad del plato', pricing.available ? '' : 'Agotado', x + width - priceWidth, top + priceSize * 1.44 + 3, priceWidth, 20, {
        font: style.body || 'dm-sans', size: Math.max(11, descriptionSize - 2), weight: 700, color: style.muted, align: 'right',
      }, bound('dish', dish.id, 'available'), { hideAvailable: true }))
      if (descriptionHeight) {
        objects.push(text(`${productId}-description`, 'Descripción del plato', dish.description, x + offset, lineTop, copyWidth, descriptionHeight + 2, {
          font: style.body || 'dm-sans', size: descriptionSize, color: style.muted, lineHeight: 1.24,
        }, bound('dish', dish.id, 'description')))
      }
      const rowHeight = Math.max(rowMin, photoSlot ? photoSize + 10 : 0, nameHeight + descriptionHeight + 15)
      if (style.rowRule) objects.push(rule(`${productId}-rule`, x, top + rowHeight - 3, width, style.rowRule))
      top += rowHeight
    }
    top += gap
  }
  return top
}

export function pairedMenu(objects, data, options, width) {
  const groups = [data.categories.filter((_, i) => i % 2 === 0), data.categories.filter((_, i) => i % 2 === 1)]
  return Math.max(
    menuColumn(objects, data, groups[0], options),
    menuColumn(objects, data, groups[1], { ...options, x: width - options.x - options.width }),
  )
}

export function emptyMenu(objects, data, y, width, style) {
  if (data.categories.length === 0) objects.push(text('empty-menu', 'Carta vacía', 'La carta aún no tiene platos.', 24, y, width - 48, 40, {
    font: style.body || 'dm-sans', size: 19, color: style.muted, align: 'center',
  }))
}

export function legacyCollectionDocument(id, name, appearance, desktop, mobile) {
  const { primary, secondary, background, ink, font } = appearance
  const tabletWidth = 768
  const tabletScale = 1.56
  const tabletInset = (tabletWidth - mobile.width * tabletScale) / 2
  const tablet = {
    width: tabletWidth,
    height: Math.ceil(mobile.height * tabletScale),
    objects: mobile.objects.map((item) => {
      const { style } = item
      return {
        ...item,
        x: item.x * tabletScale + tabletInset,
        y: item.y * tabletScale,
        width: item.width * tabletScale,
        height: item.height * tabletScale,
        style: {
          ...style,
          ...(Number.isFinite(style.size) && { size: style.size * tabletScale }),
          ...(Number.isFinite(style.letterSpacing) && { letterSpacing: style.letterSpacing * tabletScale }),
          ...(Number.isFinite(style.borderWidth) && { borderWidth: style.borderWidth * tabletScale }),
        },
      }
    }),
  }
  return {
    version: 2, templateId: id, name, mode: 'free',
    appearance: { primary, secondary, background, ink, font, showPhotos: true, showDescriptions: true },
    pages: [{
      id: 'main-page', name: 'Carta', width: desktop.width, height: Math.ceil(desktop.height),
      background, backgroundImage: '', objects: desktop.objects,
      variants: { tablet, mobile: { width: mobile.width, height: Math.ceil(mobile.height), objects: mobile.objects } },
    }],
  }
}

const collectionDevices = { desktop: 1000, tablet: 768, mobile: 360 }
const pageCapacity = 10

function paginateCollection(data) {
  const byCategory = new Map(data.categories.map((category) => [category.id, []]))
  for (const dish of data.dishes) byCategory.get(dish.categoryId)?.push(dish)

  const pages = []
  let categories = new Map()
  let dishes = []
  let units = 0
  function pushPage() {
    pages.push({ ...data, catalogProducts: data.catalogProducts || data.dishes, categories: [...categories.values()], dishes })
    categories = new Map()
    dishes = []
    units = 0
  }
  for (const category of data.categories) {
    const products = byCategory.get(category.id)
    for (const dish of products.length ? products : [null]) {
      const cost = 1 + Math.floor((dish?.description?.length || 0) / 150)
      if (units && units + cost > pageCapacity) pushPage()
      categories.set(category.id, category)
      if (dish) dishes.push(dish)
      units += cost
    }
  }
  if (units || !pages.length) pushPage()
  return pages
}

function collectionPage(id, name, background, render) {
  const desktop = render('desktop')
  const tablet = render('tablet')
  const mobile = render('mobile')
  const board = ({ width, height, objects, detailStart }) => ({
    width, height: Math.ceil(height), objects,
    ...(Number.isFinite(detailStart) && { detailStart }),
  })
  return { id, name, background, backgroundImage: '', ...board(desktop), variants: { tablet: board(tablet), mobile: board(mobile) } }
}

function continuation(data, device, appearance) {
  const width = collectionDevices[device]
  const compact = device === 'mobile'
  const inset = compact ? 25 : 52
  const style = {
    ...appearance,
    accent: appearance.accent || appearance.primary,
    onAccent: appearance.onAccent || appearance.background,
    muted: appearance.muted || appearance.ink,
    rule: appearance.rule || appearance.primary,
    display: appearance.display || appearance.font,
  }
  const objects = [
    restaurantTitle(data, inset, compact ? 24 : 32, width - inset * 2, compact ? 66 : 65, {
      font: style.display, color: style.ink, size: compact ? 25 : 35, weight: 680, align: 'center', lineHeight: 1.1,
    }),
    rule('continuation-rule', inset, compact ? 90 : 99, width - inset * 2, style.rule),
    ornament('continuation-mark', 'Ornamento de la carta', appearance.continuationOrnament || 'deco', width / 2 - 27,
      compact ? 92 : 100, 54, 16, style.accent),
  ]
  const options = {
    x: inset, y: compact ? 121 : 137, width: width - inset * 2, style, titleSize: compact ? 25 : 31,
    nameSize: compact ? 17 : 20, descriptionSize: compact ? 13 : 15, priceSize: compact ? 15 : 17,
    rowMin: compact ? 68 : 70, photos: false, gap: 19,
  }
  const columns = !compact && data.categories.length > 1
  const end = columns ? pairedMenu(objects, data, { ...options, width: Math.floor((options.width - 34) / 2) }, width)
    : menuColumn(objects, data, data.categories, options)
  objects.push(imprint(width, end + 2, style.muted, { size: compact ? 11 : 12 }))
  return { width, height: end + 41, objects }
}

function collectionContinuationPages(items, appearance, offset) {
  return items.map((pageData, index) => renderCollectionContinuation(pageData, appearance,
    `coleccion-${index + offset + 1}`,
    `Carta · ${index + offset + 1}`,
  ))
}

export function renderCollectionContinuation(data, appearance, id, name) {
  return collectionPage(id, name, appearance.background, device => continuation(data, device, appearance))
}

export function collectionDocument(id, name, appearance, data, layout) {
  const [first, ...rest] = data.layoutSinglePage ? [data] : paginateCollection(data)
  const palette = { ...appearance, font: appearance.font || appearance.display || 'dm-sans', showPhotos: true, showDescriptions: true }
  return {
    version: 2, templateId: id, name, mode: 'free', appearance: palette, collectionPages: true,
    pages: [
      collectionPage('main-page', 'Carta', palette.background, (device) => layout(first, device)),
      ...collectionContinuationPages(rest, palette, 1),
    ],
  }
}

export function extendCollectionDocument(document, data) {
  if (!document.collectionPages || !Array.isArray(document.catalogSnapshot)) return document
  const represented = new Set(document.catalogSnapshot)
  const catalogues = new Set()
  for (const page of document.pages) {
    for (const board of [page, ...Object.values(page.variants || {})]) {
      for (const { binding, type, props, hidden } of board.objects) {
        if (binding?.kind === 'dish') represented.add(binding.id)
        if (type === 'catalog' && !hidden) catalogues.add(props?.categoryId || '')
      }
    }
  }
  if (catalogues.has('')) return document
  const dishes = data.dishes.filter(({ id, categoryId }) => !represented.has(id) && !catalogues.has(categoryId))
  if (!dishes.length) return document
  const categoryIds = new Set(dishes.map(({ categoryId }) => categoryId))
  const categories = data.categories.filter(({ id }) => categoryIds.has(id))
  if (!categories.length) return document
  const items = paginateCollection({ ...data, categories, dishes, catalogProducts: data.dishes })
  const offset = Math.max(document.pages.length, ...document.pages.map(({ id }) => Number(/^coleccion-(\d+)$/.exec(id)?.[1]) || 0))
  return {
    ...document,
    catalogSnapshot: [...represented, ...dishes.map(({ id }) => id)],
    pages: [...document.pages, ...collectionContinuationPages(items, document.appearance, offset)],
  }
}

