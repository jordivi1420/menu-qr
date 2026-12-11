import { formatProductPrice } from '../menu-data.js'
import { getProductPhoto, getProductPricing } from '../product-model.js'
import {
  bound, collectionDocument, emptyMenu, estimatedLines, image, imprint, kindLabel, menuColumn, object,
  ornament, restaurantLogo, restaurantTitle, rule, shape, text,
} from './graphic-collection-kit.js'

const pop = {
  background: '#fff3d3', primary: '#181719', secondary: '#ab283b', ink: '#181719', muted: '#494044',
  accent: '#181719', onAccent: '#fff3d3', rule: '#181719', display: 'barlow', font: 'barlow',
  heading: 'barlow', body: 'dm-sans', price: '#8e213a',
}
const nautical = {
  background: '#102939', primary: '#b9e0e1', secondary: '#e7cb91', ink: '#f1f0e8', muted: '#cad9dd',
  accent: '#e7cb91', onAccent: '#102939', rule: '#829da5', rowRule: '#546f7d',
  display: 'cinzel', font: 'cinzel', heading: 'dm-sans', body: 'dm-sans',
  categoryWeight: 690, price: '#ead4a6', continuationOrnament: 'waves',
}
const swiss = {
  background: '#f5f3ee', primary: '#191918', secondary: '#53534e', ink: '#171717', muted: '#46443f',
  accent: '#171717', onAccent: '#f5f3ee', rule: '#282825', rowRule: '#c1bdb5',
  display: 'space-grotesk', font: 'space-grotesk', heading: 'space-grotesk', body: 'dm-sans',
}
const gelato = {
  background: '#fff8f0', primary: '#623a68', secondary: '#456455', ink: '#372c3a', muted: '#594654',
  accent: '#623a68', onAccent: '#fff8f0', rule: '#b685a3', rowRule: '#c7a6b9',
  display: 'fraunces', font: 'fraunces', heading: 'fraunces', body: 'dm-sans', price: '#673a61',
}
const chalk = {
  background: '#242728', primary: '#fbefce', secondary: '#efb87e', ink: '#fbefce', muted: '#d9cfb9',
  accent: '#efb87e', onAccent: '#242728', rule: '#a79b83', rowRule: '#70665a',
  display: 'barlow', font: 'fraunces', heading: 'barlow', body: 'dm-sans', price: '#f5d795',
  continuationOrnament: 'botanical',
}

const deviceWidth = (device, desktop) => device === 'mobile' ? 360 : device === 'tablet' ? 768 : desktop
const ingredients = {
  nautical: '/images/editions-nautical-club.webp',
  gelato: '/images/editions-gelato-dream.webp',
}
const inkArt = (style, name) => `/images/editions-${style}-poster-${name}.webp`
const popPanels = ['#269cb2', '#edb936', '#d95345', '#bb518b']
const chalkDust = ['#81c9e3', '#f8a896', '#b1d18c', '#e2acda']

function catalogArt(object) {
  return { ...object, props: { ...object.props, section: 'catalog' } }
}

function placeTitle(data, x, y, width, height, style) {
  const { average = .57, lines = 2, ...appearance } = style
  const size = Math.max(16, Math.min(style.size, Math.floor(width * lines / (Math.max(1, data.restaurant.name.length) * average))))
  return restaurantTitle(data, x, y, width, height, { ...appearance, size })
}

function categoryTitle(category, x, y, width, size, style, extra) {
  const height = Math.max(size * 1.19, estimatedLines(category.name, width, size, .59) * size * 1.14)
  return text(`category-${category.id}`, 'Título de categoría', category.name, x, y, width, height, {
    font: style.display, size, weight: 730, lineHeight: 1.05, color: style.primary, ...extra,
  }, bound('category', category.id, 'name'), { semantic: 'heading' })
}

function field(dish, key, value, x, y, width, height, style, props) {
  const labels = { name: 'Nombre del plato', price: 'Precio del plato', description: 'Descripción del plato', available: 'Disponibilidad' }
  return text(`dish-${dish.id}-${key}`, labels[key], value, x, y, width, height, style, bound('dish', dish.id, key), props)
}

function rowText(dish, grow, textWidth, size, factor, lineHeight) {
  return Math.max(size * grow, estimatedLines(dish, textWidth, size, factor) * size * lineHeight + 2)
}

function status(dish, available, x, y, width, color, align = 'left') {
  return field(dish, 'available', available ? '' : 'Agotado', x, y, width, 16, {
    size: 11.5, font: 'dm-sans', color, weight: 750, lineHeight: 1.15, align,
  }, { hideAvailable: true })
}

function emptyCategory(objects, category, x, y, width, style, align = 'left') {
  objects.push(text(`empty-${category.id}`, 'Estado de la categoría', 'Esta categoría aún no tiene platos.', x, y, width, 28, {
    font: 'dm-sans', size: 14, color: style.muted, align,
  }))
  return y + 33
}

function finish(objects, data, start, end, width, style, inset) {
  const emptySpace = data.categories.length ? 0 : 33
  emptyMenu(objects, data, end, width, style)
  objects.push(imprint(width, end + emptySpace + 8, style.muted, { size: 12, inset }))
  return { width, height: end + emptySpace + 46, detailStart: start, objects }
}

function popPanel(objects, data, category, x, y, width, mobile, index) {
  const palette = popPanels[index % popPanels.length]
  const tile = ['burger', 'fries', 'shake', 'donut'][index % popPanels.length]
  const inset = mobile ? 12 : 16
  const gap = 8
  const inner = width - inset * 2
  const fullCatalog = data.catalogProducts || data.dishes
  const titleWidth = inner - (mobile ? 60 : 85)
  const title = categoryTitle(category, x + inset + 12, y + 17, titleWidth - 24, mobile ? 25 : 34, pop, {
    color: pop.ink, textCase: 'uppercase', letterSpacing: .25,
  })
  const header = Math.max(62, title.height + 34)
  const contents = [
    catalogArt(shape(`band-${category.id}`, 'Globo del título', 'rectangle', x + inset, y + 12, titleWidth, title.height + 12, '#fff7de', {
      borderColor: pop.ink, borderWidth: 2, radius: mobile ? 15 : 19,
    })),
    title,
    catalogArt(image(`panel-art-${category.id}`, 'Ilustración de la viñeta', inkArt('pop', tile), x + width - inset - (mobile ? 53 : 74), y + 5,
      mobile ? 52 : 70, mobile ? 54 : 67, { fit: 'contain', rotation: index % 2 ? 8 : -8 })),
  ]
  let top = y + header + 8
  const products = data.dishes.filter((dish) => dish.categoryId === category.id)
  if (!products.length) {
    contents.push(catalogArt(shape(`empty-panel-${category.id}`, 'Recuadro de categoría vacía', 'rectangle', x + inset, top, inner, 30, '#fff7de', {
      borderColor: pop.ink, borderWidth: 2,
    })))
    top = emptyCategory(contents, category, x + inset + 9, top + 6, inner - 20, pop)
  }
  const columnCount = products.some((dish) => dish.description?.length > 140) ? 1 : 2
  for (let first = 0; first < products.length; first += columnCount) {
      const row = products.slice(first, first + columnCount)
      const column = (inner - (row.length - 1) * gap) / row.length
      const cards = row.map((dish, index) => {
        const left = x + inset + (column + gap) * index
        const padding = mobile ? 9 : 12
        const inner = column - padding * 2
        const pricing = getProductPricing(dish, fullCatalog)
        const nameSize = mobile ? 20 : 26
        const copySize = mobile ? 13 : 14
        const titleHeight = rowText(dish.name, 1.1, inner, nameSize, .47, 1.09)
        const descriptionHeight = dish.description ? rowText(dish.description, 1.27, inner, copySize, .54, 1.23) : 0
        const priceTop = top + 13 + titleHeight + descriptionHeight + 13
        return { dish, left, inner, padding, pricing, nameSize, copySize, titleHeight, descriptionHeight, priceTop }
      })
      const priceTop = Math.max(...cards.map((card) => card.priceTop))
      const end = priceTop + (cards.some(({ pricing }) => !pricing.available) ? 50 : 34)
      for (const { dish, left, inner, padding, pricing, nameSize, copySize, titleHeight, descriptionHeight } of cards) {
        const content = left + padding
        contents.push(
          catalogArt(shape(`dish-${dish.id}-panel`, 'Viñeta de producto', 'rectangle', left, top, column, end - top, '#fff7de', { borderColor: pop.ink, borderWidth: 2 })),
          field(dish, 'name', dish.name, content, top + 13, inner, titleHeight, { font: 'barlow', size: nameSize, weight: 750, color: pop.ink, lineHeight: 1.06 }),
        )
        if (descriptionHeight) contents.push(field(dish, 'description', dish.description, content, top + 15 + titleHeight, inner, descriptionHeight,
          { font: 'dm-sans', size: copySize, color: pop.muted, lineHeight: 1.22 }))
        contents.push(
          field(dish, 'price', formatProductPrice(dish, fullCatalog), content, priceTop, inner - 7, 21, {
            font: 'dm-sans', size: 17, color: pop.price, weight: 800, lineHeight: 1.12,
          }),
          status(dish, pricing.available, content, priceTop + 22, inner, pop.muted),
        )
      }
      top = end + gap
  }
  const height = top - y + 6
  objects.push(
    catalogArt(shape(`panel-${category.id}`, 'Fondo de la viñeta de categoría', 'rectangle', x, y, width, height, palette, { borderColor: pop.ink, borderWidth: 3 })),
    catalogArt(object(`panel-dots-${category.id}`, 'Puntos de impresión', 'pattern', x + width * .54, y + 3, width * .45, header,
      { fill: '#331928', opacity: .22 }, { variant: 'dots' })),
    ...contents,
  )
  return y + height + (mobile ? 12 : 16)
}

function popCatalogue(objects, data, x, top, width, mobile) {
  const gap = 16
  const columns = mobile ? 1 : 2
  for (let first = 0; first < data.categories.length; first += columns) {
    const row = data.categories.slice(first, first + columns)
    const column = (width - (row.length - 1) * gap) / row.length
    top = Math.max(...row.map((category, index) => popPanel(objects, data, category, x + index * (column + gap), top, column, mobile, first + index)))
  }
  return top
}

function popPage(data, device) {
  const width = deviceWidth(device, 1040)
  const mobile = device === 'mobile'
  const inset = mobile ? 20 : 36
  const hero = mobile ? 368 : device === 'tablet' ? 348 : 393
  const panelY = mobile ? 118 : 135
  const panelWidth = width - inset * 2
  const panelHeight = hero - panelY - 12
  const big = Math.floor(panelWidth * .57)
  const second = panelWidth - big - 10
  const figure = [inset + 8, panelY + 7, big - 17, panelHeight - 15]
  const objects = [
    restaurantLogo(data, width - inset - (mobile ? 30 : 40), 23, mobile ? 28 : 39, pop.ink),
    placeTitle(data, inset, mobile ? 25 : 20, panelWidth - (mobile ? 44 : 58), mobile ? 82 : 106, {
      font: 'barlow', weight: 800, color: pop.ink, size: mobile ? 42 : device === 'tablet' ? 78 : 96, average: .54, lineHeight: .91, textCase: 'uppercase',
    }),
    shape('hero-comic-blue', 'Viñeta turquesa', 'rectangle', inset, panelY, big, panelHeight, popPanels[0], { borderColor: pop.ink, borderWidth: 3 }),
    object('hero-halftone', 'Semitono de portada', 'pattern', inset + 3, panelY + 3, big - 6, panelHeight - 6, { fill: '#213944', opacity: .48 }, { variant: 'dots' }),
    shape('hero-comic-ochre', 'Viñeta amarilla', 'rectangle', inset + big + 10, panelY, second, Math.floor(panelHeight * .49), popPanels[1], { borderColor: pop.ink, borderWidth: 3 }),
    shape('hero-comic-pink', 'Viñeta frambuesa', 'rectangle', inset + big + 10, panelY + Math.floor(panelHeight * .49) + 10, second,
      panelHeight - Math.floor(panelHeight * .49) - 10, popPanels[3], { borderColor: pop.ink, borderWidth: 3 }),
    image('hero-burger', 'Hamburguesa ilustrada en semitono', inkArt('pop', 'burger'), ...figure, { fit: 'contain', alt: 'Ilustración pop de una hamburguesa' }),
    image('hero-fries', 'Ilustración pop de papas fritas', inkArt('pop', 'fries'), inset + big + 18, panelY + 6, second - 13, Math.floor(panelHeight * .48) - 9, { fit: 'contain', rotation: -9 }),
    image('hero-lemon', 'Dos rodajas de limón en tinta pop', inkArt('pop', 'lemon'), inset + big + 16, panelY + Math.floor(panelHeight * .49) + 16,
      second - 14, panelHeight - Math.floor(panelHeight * .49) - 23, { fit: 'contain', rotation: 12 }),
    image('hero-burst', 'Estallido de tinta', inkArt('pop', 'burst'), inset + 7, hero - (mobile ? 85 : 100), mobile ? 81 : 125, mobile ? 68 : 79, { fit: 'contain', rotation: -8 }),
    kindLabel('Carta', inset + 13, hero - (mobile ? 62 : 76), mobile ? 70 : 113, mobile ? 31 : 38, {
      font: 'barlow', size: mobile ? 22 : 29, weight: 800, color: pop.ink, textCase: 'uppercase', align: 'center',
    }),
  ]
  const end = popCatalogue(objects, data, inset, hero + 8, width - inset * 2, mobile)
  return finish(objects, data, hero, end, width, pop, inset)
}

function nauticalPage(data, device) {
  const width = deviceWidth(device, 1080)
  const mobile = device === 'mobile'
  const inset = mobile ? 24 : 48
  const hero = mobile ? 349 : 348
  const half = mobile ? width - inset * 2 : Math.floor((width - inset * 2) * .52)
  const map = mobile ? [71, 11, 239, 176] : [width * .45, 12, width * .49, 290]
  const objects = [
    ornament('hero-chart-frame', 'Filetes de la carta náutica', 'frame', 13, 12, width - 26, hero - 26, '#789da5'),
    image('hero-chart', 'Carta marítima ilustrada', ingredients.nautical, ...map, { fit: 'contain', opacity: .87, alt: 'Grabado de un mapa marítimo con una brújula y un bote' }),
    restaurantLogo(data, mobile ? 28 : inset, mobile ? 27 : 42, mobile ? 32 : 43, nautical.primary),
    rule('hero-navigation-line', inset, mobile ? 295 : 289, mobile ? width - inset * 2 : half, '#99b8bd'),
    placeTitle(data, inset, mobile ? 185 : 117, half, mobile ? 90 : 147, {
      font: 'cinzel', weight: 700, size: mobile ? 38 : device === 'tablet' ? 50 : 69,
      color: '#f8f2dd', lineHeight: .99, align: mobile ? 'center' : 'left',
    }),
    kindLabel('Carta', inset, mobile ? 266 : 256, half, 34, {
      font: 'cinzel', size: mobile ? 15 : 19, color: nautical.secondary, align: mobile ? 'center' : 'left', letterSpacing: 1.7,
    }),
    ornament('hero-waves', 'Oleaje grabado', 'waves', mobile ? 137 : width - inset - 95, 301, mobile ? 86 : 95, 23, '#9fc0c3'),
  ]
  const layout = { x: inset, y: hero + 14, width: half, style: nautical, titleSize: mobile ? 21 : 25,
    nameSize: mobile ? 16.5 : 19, descriptionSize: mobile ? 13 : 14, priceSize: 15, rowMin: mobile ? 65 : 71, gap: 23 }
  let end = menuColumn(objects, data, mobile ? data.categories : data.categories.filter((_, index) => index % 2 === 0), layout)
  if (!mobile) {
    const shoulder = inset + half + (device === 'tablet' ? 34 : 58)
    const secondary = { ...layout, x: shoulder, y: hero + 39, width: width - inset - shoulder, titleSize: 23, rowMin: 70 }
    const starboard = menuColumn(objects, data, data.categories.filter((_, index) => index % 2 === 1), secondary)
    end = Math.max(end, starboard)
    objects.push(shape('catalog-divider', 'División vertical de columnas', 'rectangle', inset + half + 19, hero + 16, 1, end - hero - 21, '#547985'))
  }
  return finish(objects, data, hero, end, width, nautical, inset)
}

function swissPage(data, device) {
  const width = deviceWidth(device, 1010)
  const mobile = device === 'mobile'
  const inset = mobile ? 24 : 50
  const hero = mobile ? 194 : 278
  const contentWidth = width - inset * 2
  const labelWidth = mobile ? contentWidth : Math.round(contentWidth * .305)
  const menuX = mobile ? inset : inset + labelWidth + 24
  const menuWidth = width - inset - menuX
  const ink = swiss.ink
  const objects = [
    rule('hero-top-rule', inset, 19, contentWidth, ink, 4),
    restaurantLogo(data, inset + contentWidth - (mobile ? 30 : 45), mobile ? 36 : 40, mobile ? 30 : 45, ink),
    placeTitle(data, inset, mobile ? 49 : 77, mobile ? 262 : contentWidth - 117, mobile ? 106 : 161, {
      font: 'space-grotesk', size: mobile ? 49 : device === 'tablet' ? 82 : 104,
      weight: 700, lineHeight: .92, color: ink, letterSpacing: mobile ? -1.4 : -2.7,
    }),
    kindLabel('Carta', inset, mobile ? 151 : 230, contentWidth, 22, {
      font: 'space-grotesk', size: mobile ? 15 : 19, weight: 740, color: ink, textCase: 'uppercase', letterSpacing: 1.6,
    }),
    rule('hero-grid-rule', inset, hero - 14, contentWidth, ink, 2),
  ]
  const full = data.catalogProducts || data.dishes
  let y = hero + 5
  for (const category of data.categories) {
    const label = categoryTitle(category, inset, y + 6, labelWidth - 5, mobile ? 24 : 30, swiss, { color: ink, letterSpacing: -.55 })
    objects.push(label, rule(`category-filete-${category.id}`, inset, y, contentWidth, ink, 1))
    let rowY = mobile ? y + label.height + 18 : y + 12
    const entries = data.dishes.filter((dish) => dish.categoryId === category.id)
    if (!entries.length) rowY = emptyCategory(objects, category, menuX, rowY, menuWidth, swiss)
    for (const dish of entries) {
      const priceWidth = mobile ? 102 : 137
      const nameWidth = menuWidth - priceWidth - 17
      const nameSize = mobile ? 17 : 20
      const descSize = mobile ? 13 : 15
      const nameHeight = rowText(dish.name, 1.12, nameWidth, nameSize, .54, 1.08)
      const descriptionHeight = dish.description ? rowText(dish.description, 1.25, nameWidth, descSize, .54, 1.23) : 0
      const pricing = getProductPricing(dish, full)
      const bottom = rowY + Math.max(44, nameHeight + descriptionHeight + 14)
      objects.push(
        field(dish, 'name', dish.name, menuX, rowY, nameWidth, nameHeight, { font: 'space-grotesk', size: nameSize, weight: 700, color: ink, lineHeight: 1.08 }),
        field(dish, 'price', formatProductPrice(dish, full), menuX + menuWidth - priceWidth, rowY, priceWidth, 24, {
          font: 'space-grotesk', size: 16.5, color: ink, weight: 750, align: 'right',
        }),
        status(dish, pricing.available, menuX + menuWidth - priceWidth, rowY + 24, priceWidth, swiss.muted, 'right'),
        rule(`dish-${dish.id}-rule`, menuX, bottom - 5, menuWidth, '#c1bdb5'),
      )
      if (descriptionHeight) objects.push(field(dish, 'description', dish.description, menuX, rowY + nameHeight + 3, nameWidth, descriptionHeight, {
        font: 'dm-sans', size: descSize, color: swiss.muted, lineHeight: 1.23,
      }))
      rowY = bottom + 6
    }
    y = Math.max(y + label.height + 32, rowY + 10)
  }
  return finish(objects, data, hero, y, width, swiss, inset)
}

function gelatoRows(objects, data, x, y, width, categories) {
  const tones = ['#f3d8de', '#dfe6d4', '#e5dcf0', '#f7e1c7']
  const full = data.catalogProducts || data.dishes
  const compact = width < 360
  for (const category of categories) {
    const categoryIndex = data.categories.indexOf(category)
    const title = categoryTitle(category, x + 13, y + 9, width - 32, compact ? 24 : 30, gelato, { weight: 650 })
    objects.push(shape(`band-${category.id}`, 'Banda pastel de categoría', 'rectangle', x, y, width, title.height + 18, tones[categoryIndex % tones.length], { radius: 22 }), title)
    y += title.height + 29
    const entries = data.dishes.filter((dish) => dish.categoryId === category.id)
    if (!entries.length) y = emptyCategory(objects, category, x + 8, y, width - 16, gelato)
    for (const dish of entries) {
      const pricing = getProductPricing(dish, full)
      const photo = getProductPhoto(dish, pricing)
      const thumb = photo ? compact ? 53 : 68 : 0
      const amount = compact ? 91 : 105
      const inner = width - amount - thumb - (thumb ? 32 : 22)
      const left = x + (thumb ? thumb + 11 : 2)
      const titleSize = compact ? 17 : 20
      const descSize = compact ? 13 : 14
      const nameHeight = rowText(dish.name, 1.17, inner, titleSize, .57, 1.1)
      const descHeight = dish.description ? rowText(dish.description, 1.24, inner, descSize, .54, 1.23) : 0
      const rowHeight = Math.max(thumb + 9, 51, nameHeight + descHeight + 10)
      if (photo) objects.push(image(`dish-${dish.id}-photo`, 'Foto del plato', photo, x + 1, y + 1, thumb - 2, thumb - 2, {
        alt: dish.name, radius: compact ? 17 : 20, binding: bound('dish', dish.id, 'photo'),
      }))
      objects.push(
        field(dish, 'name', dish.name, left, y + 1, inner, nameHeight, { font: 'fraunces', size: titleSize, color: gelato.ink, weight: 700, lineHeight: 1.1 }),
        field(dish, 'price', formatProductPrice(dish, full), x + width - amount - 8, y + 4, amount - 2, 23, {
          font: 'dm-sans', size: 15.5, color: gelato.price, weight: 780, align: 'right',
        }),
        status(dish, pricing.available, x + width - amount - 8, y + 25, amount - 2, gelato.muted, 'right'),
      )
      if (descHeight) objects.push(field(dish, 'description', dish.description, left, y + nameHeight + 3, inner, descHeight, {
        font: 'dm-sans', size: descSize, color: gelato.muted, lineHeight: 1.22,
      }))
      y += rowHeight + 11
    }
    y += compact ? 14 : 18
  }
  return y
}

function gelatoPage(data, device) {
  const width = deviceWidth(device, 980)
  const mobile = device === 'mobile'
  const inset = mobile ? 23 : 51
  const hero = mobile ? 377 : device === 'tablet' ? 392 : 433
  const art = mobile ? [54, 147, 255, 219] : [width * .44, 26, width * .54, hero - 33]
  const objects = [
    shape('hero-lilac', 'Campo oval lila', 'ellipse', mobile ? 10 : width * .40, mobile ? 119 : 17, mobile ? 302 : width * .56, hero - (mobile ? 145 : 67), '#e7ddf1', { rotation: -10 }),
    shape('hero-mint', 'Acento verde de portada', 'ellipse', mobile ? 205 : width * .75, mobile ? 219 : hero * .50, mobile ? 128 : width * .22, mobile ? 130 : hero * .41, '#d8e5ce', { rotation: 13 }),
    image('hero-cones', 'Conos de helado de frambuesa y pistacho', ingredients.gelato, ...art, { fit: 'contain', alt: 'Conos de helado de frambuesa y pistacho' }),
    restaurantLogo(data, inset, 26, mobile ? 32 : 47, '#623a68'),
    placeTitle(data, inset, mobile ? 65 : 100, mobile ? 309 : width * .49, mobile ? 100 : 195, {
      font: 'fraunces', size: mobile ? 48 : device === 'tablet' ? 79 : 93, weight: 600, color: '#4f315b', lineHeight: .89, average: .57,
    }),
    kindLabel('Carta', inset + (mobile ? 42 : 1), mobile ? 33 : 305, 112, 24, {
      font: 'dm-sans', size: 16, weight: 740, color: '#623a68',
    }),
  ]
  const columns = mobile ? 1 : 2
  const space = device === 'tablet' ? 23 : 35
  const inner = width - inset * 2
  let sections = hero + 5
  for (let first = 0; first < data.categories.length; first += columns) {
    const group = data.categories.slice(first, first + columns)
    const column = (inner - space * (group.length - 1)) / group.length
    sections = Math.max(...group.map((category, index) =>
      gelatoRows(objects, data, inset + index * (column + space), sections, column, [category])))
  }
  return finish(objects, data, hero, sections, width, gelato, inset)
}

function chalkPage(data, device) {
  const width = deviceWidth(device, 960)
  const mobile = device === 'mobile'
  const inset = mobile ? 24 : 49
  const hero = mobile ? 340 : 362
  const inner = width - inset * 2
  const middle = width / 2
  const vignetteY = mobile ? 183 : 184
  const vignette = mobile ? 73 : 106
  const spread = mobile ? 85 : 144
  const topAssets = [
    ['croissant', 'Croissant a la tiza', -spread, 10, -8],
    ['coffee', 'Taza humeante a la tiza', 0, 2, 2],
    ['tart', 'Tarta de fresa a la tiza', spread, 16, 9],
  ]
  const objects = [
    object('hero-chalk-grain', 'Polvo de tiza', 'pattern', 0, 0, width, hero, { fill: '#ead2a2', opacity: .16 }, { variant: 'paper' }),
    ornament('hero-board-frame', 'Doble borde de pizarra', 'frame', 11, 11, width - 22, hero - 20, '#aa9683'),
    image('hero-lettering-left', 'Filete de tiza rosa, azul y ocre', inkArt('chalk', 'flourish'), inset + 2, 25,
      mobile ? 70 : 154, mobile ? 32 : 52, { fit: 'contain', rotation: -9 }),
    image('hero-lettering-right', 'Filete de tiza rosa, azul y ocre', inkArt('chalk', 'flourish'), width - inset - (mobile ? 72 : 156), 25,
      mobile ? 70 : 154, mobile ? 32 : 52, { fit: 'contain', rotation: 174 }),
    restaurantLogo(data, middle - (mobile ? 16 : 19), mobile ? 29 : 34, mobile ? 32 : 38, chalk.primary),
    placeTitle(data, inset + 6, mobile ? 77 : 85, inner - 12, mobile ? 100 : 107, {
      font: 'fraunces', size: mobile ? 47 : device === 'tablet' ? 74 : 87, average: .57, lineHeight: .94, weight: 720,
      color: chalk.ink, align: 'center', textCase: 'uppercase', letterSpacing: mobile ? -.35 : -.85,
      effect: 'shadow', effectColor: '#493a32', effectStrength: 1.4,
    }),
    image('hero-chalk-leaves-left', 'Rama de tiza azul y verde', inkArt('chalk', 'leaves'), inset - 7, mobile ? 270 : 223,
      mobile ? 62 : 120, mobile ? 54 : 111, { fit: 'contain', rotation: -14 }),
    image('hero-chalk-leaves-right', 'Rama de tiza azul y verde', inkArt('chalk', 'leaves'), width - inset - (mobile ? 54 : 109), mobile ? 269 : 214,
      mobile ? 62 : 119, mobile ? 54 : 111, { fit: 'contain', rotation: 76 }),
    ...topAssets.map(([key, name, x, y, rotation]) => image(`hero-chalk-${key}`, name, inkArt('chalk', key),
      middle + x - vignette / 2, vignetteY + y, vignette, vignette, { fit: 'contain', rotation })),
    kindLabel('Carta', middle - 58, mobile ? 287 : 300, 116, 41, {
      font: 'caveat', size: mobile ? 31 : 39, weight: 720, lineHeight: .9, color: chalk.secondary, align: 'center',
    }),
    ornament('hero-chalk-strokes', 'Trazos de tiza bajo el título', 'rules', middle - 68, mobile ? 318 : 339, 136, 11, '#d6ad88'),
  ]
  let y = hero + 20
  for (const [index, category] of data.categories.entries()) {
    const pigment = chalkDust[index % chalkDust.length]
    const tile = ['croissant', 'tart', 'coffee', 'macarons'][index % chalkDust.length]
    const name = category.name.toLocaleLowerCase('es')
    const artwork = /bebida|café|drink/.test(name) ? 'coffee' : /dulce|postre|dessert/.test(name) ? 'macarons' : tile
    const chalkImage = /fuerte|principal|main/.test(name) ? '/images/editions-chalk-and-soul.webp' : inkArt('chalk', artwork)
    const artWidth = mobile ? 53 : device === 'tablet' ? 123 : 142
    const titleInset = mobile ? 7 : artWidth + 12
    const labelWidth = mobile ? inner - artWidth - 17 : inner - titleInset * 2
    const label = categoryTitle(category, inset + titleInset, y + 4, labelWidth, mobile ? 29 : 43, chalk, {
      color: pigment, align: mobile ? 'left' : 'center', textCase: 'uppercase', letterSpacing: mobile ? .6 : 1.4,
    })
    const side = index % 2 ? width - inset - artWidth : inset
    const headingEnd = y + Math.max(mobile ? 55 : 54, label.height + (mobile ? 17 : 20))
    objects.push(
      label,
      catalogArt(image(`chalk-vignette-${category.id}`, 'Viñeta de tiza de la categoría', chalkImage,
        mobile ? width - inset - artWidth - 2 : side + 2, mobile ? y + 1 : y + 13,
        mobile ? artWidth : artWidth - 8, mobile ? 51 : 101, { fit: 'contain', rotation: index % 2 ? -8 : 9 })),
      catalogArt(image(`category-flourish-${category.id}`, 'Adorno de tiza de la categoría', inkArt('chalk', 'flourish'),
        mobile ? inset + 7 : index % 2 ? inset : width - inset - artWidth, mobile ? headingEnd - 15 : y + 3,
        mobile ? 61 : artWidth, mobile ? 12 : 49, { fit: 'contain', rotation: index % 2 ? 173 : -7 })),
    )
    const branch = mobile ? 0 : artWidth + 27
    y = menuColumn(objects, data, [category], {
      x: inset + (index % 2 ? 0 : branch), y: headingEnd + 8, width: inner - branch,
      style: { ...chalk, price: pigment, priceFont: 'barlow' }, showCategoryHeading: false,
      nameSize: mobile ? 22 : 27, descriptionSize: mobile ? 13 : 15, priceSize: mobile ? 18 : 22,
      rowMin: mobile ? 52 : 56, gap: mobile ? 16 : 22,
    })
  }
  return finish(objects, data, hero, y, width, chalk, inset)
}

export const CREATIVE_FIRST = [
  {
    id: 'pop-art-burger', name: 'Pop Art Burger', style: 'Cómic', cuisine: 'Estadounidense',
    restaurantType: 'Hamburguesería', gastronomy: 'Estadounidense', color: pop.background,
    description: 'Portada de cómic en turquesa, ocre y frambuesa, ilustraciones en semitono y categorías en viñetas.',
    create: (data) => collectionDocument('pop-art-burger', 'Pop Art Burger', pop, data, popPage),
  },
  {
    id: 'nautical-club', name: 'Nautical Club', style: 'Cartográfico', cuisine: 'Mariscos',
    restaurantType: 'Marisquería', gastronomy: 'Mariscos', color: nautical.background,
    description: 'Grabado náutico, azul de aguas profundas y un catálogo escalonado con filetes delgados.',
    create: (data) => collectionDocument('nautical-club', 'Nautical Club', nautical, data, nauticalPage),
  },
  {
    id: 'swiss-typography', name: 'Swiss Typography', style: 'Tipográfico', cuisine: 'Contemporánea',
    restaurantType: 'Restaurante', gastronomy: 'Contemporánea', color: swiss.background,
    description: 'Tipografía monumental en tinta negra, encabezados laterales y una retícula precisa para los precios.',
    create: (data) => collectionDocument('swiss-typography', 'Swiss Typography', swiss, data, swissPage),
  },
  {
    id: 'gelato-dream', name: 'Gelato Dream', style: 'Pastel', cuisine: 'Helados',
    restaurantType: 'Heladería', gastronomy: 'Helados y postres', color: gelato.background,
    description: 'Helados recortados sobre órbitas pastel y un listado con pequeñas fotografías del catálogo.',
    create: (data) => collectionDocument('gelato-dream', 'Gelato Dream', gelato, data, gelatoPage),
  },
  {
    id: 'chalk-and-soul', name: 'Chalk & Soul', style: 'Pizarra', cuisine: 'Tradicional',
    restaurantType: 'Restaurante', gastronomy: 'Tradicional', color: chalk.background,
    description: 'Pizarra con tipografía de cartel, viñetas de café dibujadas en tiza y precios coordinados por categoría.',
    create: (data) => collectionDocument('chalk-and-soul', 'Chalk & Soul', chalk, data, chalkPage),
  },
]
