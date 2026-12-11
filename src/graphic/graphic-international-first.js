import { formatProductPrice } from '../menu-data.js'
import { getProductPhoto, getProductPricing } from '../product-model.js'
import {
  bound, collectionDocument, emptyMenu, estimatedLines, image, imprint, kindLabel, menuColumn,
  ornament, pairedMenu, restaurantLogo, restaurantTitle, rule, shape, text,
} from './graphic-collection-kit.js'

const lima = {
  background: '#eef8ef', primary: '#a82e34', secondary: '#147465', ink: '#123832', muted: '#3c5d50',
  accent: '#a82e34', onAccent: '#fff2e4', rule: '#8bb9aa', rowRule: '#b1d2c5',
  font: 'fraunces', display: 'fraunces', heading: 'dm-sans', body: 'dm-sans', categoryWeight: 710,
}
const morocco = {
  background: '#152841', primary: '#f6d99c', secondary: '#dca576', ink: '#fff2d6', muted: '#ead5b5',
  accent: '#f6d99c', onAccent: '#152841', rule: '#9b7855', rowRule: '#5d6273',
  font: 'cinzel', display: 'cinzel', heading: 'dm-sans', body: 'dm-sans', price: '#f6d99c',
  categoryWeight: 670, categoryTracking: .5, continuationOrnament: 'deco',
}
const porteno = {
  background: '#fcf2dd', primary: '#25426d', secondary: '#625249', ink: '#233858', muted: '#594e44',
  accent: '#25426d', onAccent: '#fcf2dd', rule: '#8f95a5', rowRule: '#c6c1b8',
  font: 'playfair', display: 'oswald', heading: 'playfair', body: 'dm-sans', price: '#25426d',
  categoryWeight: 650, categoryTracking: 1.2, categoryCase: 'uppercase',
}
const levant = {
  background: '#eff0df', primary: '#39512d', secondary: '#843c2e', ink: '#253821', muted: '#52624b',
  accent: '#39512d', onAccent: '#f2f1dd', rule: '#9da684', rowRule: '#c3c6ae',
  font: 'fraunces', display: 'cormorant', heading: 'dm-sans', body: 'dm-sans', price: '#713d2c',
  categoryWeight: 760, nameFactor: .62, continuationOrnament: 'botanical',
}
const pacific = {
  background: '#fff5d9', primary: '#54284c', secondary: '#266157', ink: '#292034', muted: '#514157',
  accent: '#54284c', onAccent: '#fff5d9', rule: '#806c7a', rowRule: '#d1b6ba',
  font: 'space-grotesk', display: 'space-grotesk', heading: 'space-grotesk', body: 'dm-sans', price: '#54284c',
}

const art = (id) => `/images/editions-${id}.webp`
const cover = (id, description, box, options) => image('cover', description, art(id), ...box, { alt: description, ...options })

function fitTitle(data, [x, y, width, height], typography) {
  const factor = typography.font === 'oswald' ? .48 : .59
  const length = Math.max(1, data.restaurant.name.length)
  const single = typography.singleLine
  const minimum = single ? 10 : 21
  const size = Math.max(minimum, Math.min(typography.size, Math.floor(width * (single ? .97 : 1.55) / (length * factor))))
  return restaurantTitle(data, x, y, width, height, { lineHeight: .97, ...typography, size })
}

function closePage(objects, data, width, top, style, detailStart) {
  const empty = data.categories.length === 0 ? 38 : 0
  emptyMenu(objects, data, top + 1, width, style)
  objects.push(imprint(width, top + empty + 6, style.muted))
  return { width, height: top + empty + 43, detailStart, objects }
}

function citrus(id, x, y, size, fill, rind) {
  const cx = x + size / 2
  const cy = y + size / 2
  return [
    shape(`${id}-rind`, 'Borde de cítrico', 'ellipse', x, y, size, size, fill, { borderWidth: 2, borderColor: rind }),
    ...Array.from({ length: 6 }, (_, index) => {
      const angle = index * Math.PI / 3
      return shape(`${id}-segment-${index}`, 'Gajo de cítrico', 'rectangle',
        cx + size * .20 * Math.cos(angle) - size * .17, cy + size * .20 * Math.sin(angle) - 1,
        size * .34, 2, rind, { rotation: index * 60, radius: 2 })
    }),
  ]
}

function limaPage(data, device) {
  const mobile = device === 'mobile'
  const width = mobile ? 360 : device === 'tablet' ? 768 : 1016
  const inset = mobile ? 22 : device === 'tablet' ? 32 : 47
  const coverHeight = mobile ? 428 : device === 'tablet' ? 374 : 423
  const photoX = mobile ? 24 : Math.round(width * .49)
  const photoY = mobile ? 162 : 37
  const photoW = mobile ? 312 : width - photoX - inset
  const photoH = mobile ? 224 : coverHeight - 83
  const mint = '#c5e7db'
  const coral = '#ed8277'
  const objects = [
    shape('hero-panel', 'Plano turquesa', 'rectangle', 0, 0, width, coverHeight, mint),
    shape('hero-coral-sheet', 'Papel coral', 'rectangle', photoX + (mobile ? 3 : 8), photoY + 10,
      photoW + (mobile ? 4 : 9), photoH, coral, { radius: mobile ? 5 : 9, rotation: mobile ? 2 : 3 }),
    cover('lima-cevicheria', 'Ceviche peruano con choclo, camote y lima', [photoX, photoY, photoW, photoH], { radius: 5, cropY: 49 }),
    restaurantLogo(data, inset, mobile ? 24 : 43, mobile ? 34 : 46, lima.secondary),
    fitTitle(data, mobile ? [66, 24, 270, 112] : [inset - 3, 127, photoX - inset - 24, 178],
      { font: 'fraunces', color: lima.ink, size: mobile ? 49 : device === 'tablet' ? 74 : 92, weight: 720, letterSpacing: -.7 }),
    kindLabel('Carta', inset, mobile ? 132 : 314, mobile ? 130 : 166, 25,
      { font: 'dm-sans', size: mobile ? 13 : 17, color: lima.primary, weight: 760, letterSpacing: 2.5, textCase: 'uppercase' }),
    ...citrus('hero-lime', mobile ? 280 : photoX - 56, mobile ? 350 : coverHeight - 80, mobile ? 55 : 75, '#f4e9a5', '#257d63'),
    rule('hero-base', inset, coverHeight - 16, width - inset * 2, '#3d8b78', 2),
  ]
  let y = coverHeight + 20
  const contentWidth = width - inset * 2
  for (const category of data.categories) {
    const id = category.id
    const labelWidth = mobile ? contentWidth : Math.round(contentWidth * .34)
    const labelHeight = Math.max(mobile ? 35 : 40, (mobile ? 31 : 33) * estimatedLines(category.name, labelWidth - 28, mobile ? 25 : 28, .57))
    const bodyX = mobile ? inset + 5 : inset + labelWidth + 29
    const bodyWidth = mobile ? contentWidth - 10 : width - bodyX - inset
    const start = objects.length
    objects.push(text(`category-${id}`, 'Título de categoría', category.name, inset + 12, y + 9,
      labelWidth - 23, labelHeight, { font: 'fraunces', color: lima.ink, size: mobile ? 25 : 31, weight: 720, lineHeight: 1.05 },
      bound('category', id, 'name'), { semantic: 'heading' }))
    const columnsEnd = menuColumn(objects, data, [category], {
      x: bodyX, y: mobile ? y + labelHeight + 15 : y + 9, width: bodyWidth, style: lima,
      showCategoryHeading: false, gap: 1, titleSize: 25, nameSize: mobile ? 17 : 21,
      descriptionSize: mobile ? 13 : 15, priceSize: mobile ? 15 : 17, rowMin: mobile ? 66 : 69,
      photos: mobile ? 34 : 49,
    })
    const bottom = Math.max(columnsEnd, y + labelHeight + 21)
    const bandHeight = mobile ? labelHeight + 8 : bottom - y + 3
    objects.splice(start, 0, shape(`band-${id}`, 'Banda turquesa de categoría', 'rectangle', inset, y, labelWidth, bandHeight, '#d6ede3', { radius: 4 }))
    y = bottom + (mobile ? 18 : 13)
  }
  return closePage(objects, data, width, y, lima, coverHeight)
}

function zellige(id, x, y, size, color) {
  return [
    shape(`${id}-gold`, 'Rombo dorado', 'diamond', x, y, size, size, color),
    shape(`${id}-clay`, 'Rombo de barro', 'diamond', x + size * .22, y + size * .22, size * .56, size * .56, '#9b4838'),
    shape(`${id}-light`, 'Centro de mosaico', 'diamond', x + size * .36, y + size * .36, size * .28, size * .28, '#f6d99c'),
  ]
}

function marrakechPage(data, device) {
  const mobile = device === 'mobile'
  const width = mobile ? 360 : device === 'tablet' ? 768 : 980
  const inset = mobile ? 24 : device === 'tablet' ? 46 : 58
  const top = mobile ? 19 : 32
  const photoW = mobile ? 240 : device === 'tablet' ? 304 : 366
  const photoX = (width - photoW) / 2
  const logoSize = mobile ? 32 : 42
  const nameY = mobile ? 71 : 93
  const photoY = mobile ? 193 : 234
  const photoH = mobile ? 207 : 236
  const coverHeight = photoY + photoH + 47
  const ornaments = []
  for (const side of [0, 1]) {
    const start = side ? width - inset - (mobile ? 16 : 34) : inset
    const size = mobile ? 16 : 34
    for (let index = 0; index < 4; index++) {
      ornaments.push(...zellige(`hero-zellige-${side}-${index}`, start, photoY + 12 + index * (mobile ? 55 : 59), size, '#cd9b5d'))
    }
  }
  const objects = [
    ornament('hero-border', 'Filete de latón', 'frame', inset - 10, top - 6, width - (inset - 10) * 2, coverHeight - top - 3, '#a98154'),
    restaurantLogo(data, (width - logoSize) / 2, top + 14, logoSize, morocco.primary),
    fitTitle(data, [inset + 9, nameY, width - (inset + 9) * 2, mobile ? 103 : 108],
      { font: 'cinzel', color: morocco.ink, size: mobile ? 37 : 68, weight: 650, align: 'center', letterSpacing: .8 }),
    kindLabel('Carta', inset, mobile ? 151 : 191, width - inset * 2, 34,
      { font: 'dm-sans', color: morocco.primary, size: mobile ? 13 : 15, weight: 750, align: 'center', textCase: 'uppercase', letterSpacing: 3.3 }),
    shape('hero-clay-cadre', 'Marco terracota', 'rectangle', photoX - 6, photoY - 6, photoW + 12, photoH + 12,
      '#a95440', { radius: mobile ? '112px 112px 6px 6px' : '158px 158px 6px 6px' }),
    cover('marrakech', 'Tajín marroquí con albaricoques y almendras', [photoX, photoY, photoW, photoH],
      { radius: mobile ? '105px 105px 2px 2px' : '150px 150px 2px 2px', cropY: 57 }),
    ...ornaments,
    ornament('hero-lintel', 'Mosaico central en cobre', 'deco', (width - 104) / 2, coverHeight - 35, 104, 20, '#d1a467'),
  ]
  const colWidth = mobile ? width - inset * 2 : Math.floor((width - inset * 2 - 50) / 2)
  const options = {
    x: inset, y: coverHeight + 26, width: colWidth, style: morocco, categoryAlign: 'center',
    heading: 'plain', titleSize: mobile ? 20 : 25, nameSize: mobile ? 17 : 19, descriptionSize: mobile ? 13 : 14,
    priceSize: mobile ? 15 : 17, rowMin: mobile ? 64 : 72, gap: mobile ? 18 : 23,
  }
  const end = mobile ? menuColumn(objects, data, data.categories, options) : pairedMenu(objects, data, options, width)
  if (!mobile) objects.push({ ...shape('catalog-center-rule', 'Filete entre columnas', 'rectangle', width / 2 - .5,
    coverHeight + 23, 1, Math.max(10, end - coverHeight - 35), '#9b7855'), props: { shape: 'rectangle', section: 'catalog' } })
  return closePage(objects, data, width, end, morocco, coverHeight)
}

function buenosAiresPage(data, device) {
  const mobile = device === 'mobile'
  const width = mobile ? 360 : device === 'tablet' ? 768 : 952
  const inset = mobile ? 23 : device === 'tablet' ? 43 : 58
  const contentWidth = width - inset * 2
  const logoSize = mobile ? 34 : 47
  const banner = mobile ? 140 : 164
  const coverHeight = mobile ? 337 : 361
  const photoX = mobile ? inset : width - inset - Math.round(contentWidth * .48)
  const photoWidth = mobile ? contentWidth : width - inset - photoX
  const photoY = mobile ? 169 : 176
  const objects = [
    rule('hero-blue-rule', inset, mobile ? 17 : 22, contentWidth, porteno.primary, 4),
    rule('hero-masthead-rule', inset, mobile ? 26 : 33, contentWidth, porteno.primary),
    restaurantLogo(data, mobile ? (width - logoSize) / 2 : inset, mobile ? 38 : 64, logoSize, porteno.primary),
    fitTitle(data, mobile ? [inset, 83, contentWidth, 60] : [inset + 63, 55, contentWidth - 126, 86],
      { font: 'playfair', color: porteno.primary, size: mobile ? 42 : 70, weight: 730, align: 'center', singleLine: true }),
    shape('hero-masthead-bottom', 'Filete porteño', 'rectangle', inset, banner, contentWidth, mobile ? 3 : 5, porteno.primary),
    cover('buenos-aires', 'Empanadas argentinas sobre vajilla de café', [photoX, photoY, photoWidth, mobile ? 151 : 164],
      { cropY: 52 }),
  ]
  if (!mobile) {
    objects.push(
      ornament('hero-cafe-stamp', 'Sello editorial del café', 'deco', inset + 60, 194, 220, 32, '#25426d'),
      kindLabel('Carta', inset + 24, 224, photoX - inset - 44, 76,
        { font: 'playfair', color: porteno.primary, size: device === 'tablet' ? 50 : 61, italic: true, align: 'center' }),
      rule('hero-stamp-line', inset + 33, 302, Math.max(90, photoX - inset - 87), '#a59a82'),
    )
  } else objects.push(kindLabel('Carta', inset, 145, contentWidth, 26,
    { font: 'dm-sans', color: porteno.primary, size: 12, weight: 750, align: 'center', textCase: 'uppercase', letterSpacing: 2 }))

  let y = coverHeight + 10
  for (const category of data.categories) {
    const compact = mobile ? contentWidth : Math.floor(contentWidth * .77)
    const start = inset + (contentWidth - compact) / 2
    objects.push(shape(`band-${category.id}`, 'Regleta azul de la categoría', 'rectangle', inset, y, contentWidth, 2, porteno.primary))
    y = menuColumn(objects, data, [category], {
      x: start, y: y + 10, width: compact, style: porteno, heading: 'plain', categoryAlign: 'center',
      titleSize: mobile ? 19 : 23, nameSize: mobile ? 18 : 22, descriptionSize: mobile ? 13 : 14,
      priceSize: mobile ? 15 : 17, rowMin: mobile ? 58 : 62, gap: 14,
    })
  }
  return closePage(objects, data, width, y, porteno, coverHeight)
}

function levantPage(data, device) {
  const mobile = device === 'mobile'
  const width = mobile ? 360 : device === 'tablet' ? 768 : 1032
  const inset = mobile ? 20 : device === 'tablet' ? 34 : 50
  const coverHeight = mobile ? 396 : device === 'tablet' ? 373 : 421
  const photoX = mobile ? 0 : Math.round(width * .428)
  const photoY = mobile ? 153 : 0
  const photoHeight = coverHeight - photoY
  const titleWidth = mobile ? 270 : photoX - inset - 34
  const titleX = mobile ? 66 : inset - 4
  const objects = [
    shape('hero-olive-field', 'Plano oliva', 'rectangle', 0, 0, width, coverHeight, '#35462d'),
    cover('levant-table', 'Mezze con hummus, tabulé, falafel y pan de pita', [photoX, photoY, width - photoX, photoHeight], { cropX: 47, cropY: 57 }),
    restaurantLogo(data, inset, mobile ? 24 : 48, mobile ? 35 : 41, '#e7dcae'),
    fitTitle(data, [titleX, mobile ? 22 : 125, titleWidth, mobile ? 108 : 184],
      { font: 'fraunces', color: '#fff2d4', size: mobile ? 48 : device === 'tablet' ? 62 : 79, weight: 615, letterSpacing: -.4 }),
    kindLabel('Carta', inset, mobile ? 123 : coverHeight - 74, mobile ? 120 : 180, 34,
      { font: 'cormorant', color: '#f8dfb0', italic: true, size: mobile ? 22 : 31, letterSpacing: .9, weight: 650 }),
    ornament('hero-olive-symbol', 'Ramita de olivo', 'botanical', mobile ? 260 : photoX - 129,
      mobile ? 117 : coverHeight - 103, mobile ? 78 : 109, mobile ? 29 : 44, '#f8dfb0', { rotation: -12 }),
  ]
  const contentWidth = width - inset * 2
  const cardWidth = mobile ? contentWidth : (contentWidth - 22) / 2
  let y = coverHeight + 20
  const bands = ['#e2e6d0', '#f8efdc', '#e8e5d1', '#e6edda']
  for (let index = 0; index < data.categories.length; index += mobile ? 1 : 2) {
    const row = data.categories.slice(index, index + (mobile ? 1 : 2))
    let bottom = y
    for (const [column, category] of row.entries()) {
      const x = inset + column * (cardWidth + 22)
      const before = objects.length
      const end = menuColumn(objects, data, [category], {
        x: x + 15, y: y + 13, width: cardWidth - 30, style: levant, heading: 'rule',
        titleSize: mobile ? 28 : 34, nameSize: mobile ? 17 : 20, descriptionSize: mobile ? 13 : 15,
        priceSize: mobile ? 15 : 17, rowMin: mobile ? 64 : 70, gap: 0,
      })
      const plane = shape(`group-surface-${category.id}`, 'Papel de categoría', 'rectangle', x, y, cardWidth,
        end - y + 10, bands[(index + column) % bands.length], { radius: 4 })
      objects.splice(before, 0, { ...plane, props: { ...plane.props, section: 'catalog' } })
      bottom = Math.max(bottom, end + 10)
    }
    y = bottom + 17
  }
  return closePage(objects, data, width, y, levant, coverHeight)
}

function pacificTile(dish, data, x, y, width, mobile, index) {
  const id = `dish-${dish.id}`
  const catalog = data.catalogProducts || data.dishes
  const pricing = getProductPricing(dish, catalog)
  const photo = getProductPhoto(dish, pricing)
  const featured = photo ? (mobile ? 65 : 88) : 0
  const copyX = x + 12 + (featured ? featured + 11 : 0)
  const contentW = x + width - 12 - copyX
  const nameSize = mobile ? 17 : 21
  const descSize = mobile ? 13 : 15
  const nameHeight = Math.max(nameSize * 1.2, estimatedLines(dish.name, contentW, nameSize, .57) * nameSize * 1.2)
  const descriptionHeight = dish.description ? estimatedLines(dish.description, contentW, descSize, .53) * descSize * 1.3 + 2 : 0
  const priceY = y + 10 + nameHeight + 3
  const bodyY = priceY + 24
  const statusWidth = mobile ? 70 : 86
  const fill = ['#fae3bd', '#e4eaca', '#ead6e5', '#f7ddcf'][index % 4]
  const height = Math.max(featured + 22, bodyY + descriptionHeight + 12 - y)
  const frame = shape(`${id}-tile`, 'Fondo del producto', 'rectangle', x, y, width, height, fill, { radius: 6 })
  const layers = [
    { ...frame, props: { ...frame.props, section: 'catalog' }, binding: bound('dish', dish.id, 'tile') },
    text(`${id}-name`, 'Nombre del plato', dish.name, copyX, y + 10, contentW, nameHeight,
      { font: 'space-grotesk', color: pacific.ink, size: nameSize, weight: 720, lineHeight: 1.16 }, bound('dish', dish.id, 'name')),
    text(`${id}-price`, 'Precio del plato', formatProductPrice(dish, catalog), copyX, priceY, Math.max(104, contentW - statusWidth),
      25, { font: 'dm-sans', color: pacific.primary, size: mobile ? 15 : 17, weight: 780 }, bound('dish', dish.id, 'price')),
    text(`${id}-available`, 'Disponibilidad del plato', '', copyX + contentW - statusWidth, priceY + 1, statusWidth, 19,
      { font: 'dm-sans', color: pacific.primary, size: mobile ? 11 : 12, weight: 730, align: 'right' }, bound('dish', dish.id, 'available'), { hideAvailable: true }),
  ]
  if (photo) layers.push(image(`${id}-photo`, 'Foto del plato', photo, x + 10, y + 10, featured, featured, { radius: 5, binding: bound('dish', dish.id, 'photo') }))
  if (dish.description) layers.push(text(`${id}-description`, 'Descripción del plato', dish.description, copyX, bodyY, contentW,
    descriptionHeight, { font: 'dm-sans', color: pacific.muted, size: descSize, lineHeight: 1.26 }, bound('dish', dish.id, 'description')))
  return { layers, height }
}

function pacificPage(data, device) {
  const mobile = device === 'mobile'
  const width = mobile ? 360 : device === 'tablet' ? 768 : 1008
  const inset = mobile ? 18 : device === 'tablet' ? 29 : 42
  const coverHeight = mobile ? 444 : device === 'tablet' ? 397 : 462
  const bowl = mobile ? 252 : device === 'tablet' ? 327 : 404
  const bowlX = mobile ? (width - bowl) / 2 : width - bowl - inset - 10
  const bowlY = mobile ? 165 : 23
  const titleWidth = mobile ? width - inset * 2 : bowlX - inset + 16
  const array = [
    shape('hero-mango', 'Módulo mango', 'rectangle', 0, 0, width, coverHeight, '#f9cb74'),
    shape('hero-celadon', 'Módulo verde', 'rectangle', mobile ? 184 : bowlX + bowl * .42, 0, mobile ? 176 : width - bowlX - bowl * .42,
      coverHeight, '#b4d880'),
    shape('hero-coral', 'Módulo coral', 'rectangle', 0, coverHeight - (mobile ? 122 : 125), mobile ? 163 : Math.round(width * .34),
      mobile ? 122 : 125, '#f29486'),
    shape('hero-lilac', 'Plataforma del bowl', 'ellipse', bowlX + 9, bowlY + 9, bowl - 17, bowl - 17, '#b88ebd'),
    cover('pacific-bowl', 'Poke de salmón, aguacate, mango y verduras frescas', [bowlX, bowlY, bowl, bowl], { fit: 'contain' }),
    restaurantLogo(data, inset + 5, mobile ? 20 : 42, mobile ? 35 : 45, pacific.ink),
    fitTitle(data, [inset + 3, mobile ? 68 : 132, titleWidth - 9, mobile ? 98 : device === 'tablet' ? 181 : 192],
      { font: 'space-grotesk', color: pacific.ink, size: mobile ? 48 : device === 'tablet' ? 65 : 85, weight: 750, letterSpacing: -.6 }),
    kindLabel('Carta', inset + 9, mobile ? 401 : coverHeight - 79, mobile ? 120 : 176, 27,
      { font: 'dm-sans', color: pacific.ink, size: mobile ? 14 : 16, weight: 740, letterSpacing: 3, textCase: 'uppercase' }),
  ]
  const gap = mobile ? 9 : 16
  const contentWidth = width - inset * 2
  const columns = mobile ? 1 : 2
  const columnWidth = (contentWidth - (columns - 1) * gap) / columns
  let y = coverHeight + 20
  let number = 0
  for (const category of data.categories) {
    const titleSize = mobile ? 24 : 30
    const titleHeight = Math.max(32, estimatedLines(category.name, contentWidth - 28, titleSize, .6) * 1.14 * titleSize)
    array.push(
      shape(`band-${category.id}`, 'Pestaña de categoría', 'rectangle', inset, y, contentWidth, titleHeight + 11, '#54284c', { radius: 4 }),
      text(`category-${category.id}`, 'Título de categoría', category.name, inset + 11, y + 6, contentWidth - 22, titleHeight,
        { font: 'space-grotesk', color: pacific.onAccent, size: titleSize, weight: 730, lineHeight: 1.1 },
        bound('category', category.id, 'name'), { semantic: 'heading' }),
    )
    y += titleHeight + 19
    const products = data.dishes.filter((dish) => dish.categoryId === category.id)
    if (!products.length) {
      array.push(text(`empty-${category.id}`, 'Categoría sin productos', 'Todavía no hay platos en esta categoría.',
        inset + 3, y + 2, contentWidth - 6, 24, { size: 15, color: pacific.muted }))
      y += 29
    }
    for (let offset = 0; offset < products.length; offset += columns) {
      let rowHeight = 0
      products.slice(offset, offset + columns).forEach((dish, column) => {
        const tile = pacificTile(dish, data, inset + column * (columnWidth + gap), y, columnWidth, mobile, number++)
        array.push(...tile.layers)
        rowHeight = Math.max(rowHeight, tile.height)
      })
      y += rowHeight + gap
    }
    y += 11
  }
  return closePage(array, data, width, y, pacific, coverHeight)
}

function edition(id, name, style, restaurantType, gastronomy, description, palette, layout) {
  return {
    id, name, style, cuisine: gastronomy, restaurantType, gastronomy, color: palette.background, description,
    create: (data) => collectionDocument(id, name, palette, data, layout),
  }
}

export const INTERNATIONAL_FIRST = [
  edition('lima-cevicheria', 'Lima Cevichería', 'Editorial', 'Marisquería', 'Peruana',
    'Turquesa, coral y cítricos en una carta costera con fotografía de ceviche y encabezados de categoría laterales.', lima, limaPage),
  edition('marrakech', 'Marrakech', 'Ornamental', 'Restaurante', 'Marroquí',
    'Tajín enmarcado por un arco terracota, mosaicos geométricos y filetes dorados sobre azul profundo.', morocco, marrakechPage),
  edition('buenos-aires', 'Buenos Aires', 'Vintage', 'Cafetería', 'Argentina',
    'Marfil, tinta azul y una cabecera tipográfica inspirada en los cafés porteños y sus cartas impresas.', porteno, buenosAiresPage),
  edition('levant-table', 'Levant Table', 'Natural', 'Restaurante', 'Levantina',
    'Una mesa de mezze a sangre, tipografía serif y bloques de papel en tonos oliva y avena.', levant, levantPage),
  edition('pacific-bowl', 'Pacific Bowl', 'Geométrico', 'Comida rápida', 'Hawaiana',
    'Módulos de mango, lima y papaya alrededor de un poke recortado, con mosaico de productos y precios destacados.', pacific, pacificPage),
]
