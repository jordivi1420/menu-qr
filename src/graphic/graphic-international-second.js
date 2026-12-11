import {
  bound, collectionDocument, emptyMenu, estimatedLines, image, imprint, kindLabel,
  menuColumn, object, ornament, restaurantLogo, restaurantTitle, rule, shape, text,
} from './graphic-collection-kit.js'

const artwork = (id) => `/images/editions-${id}.webp`

function title(data, x, y, width, height, style, lines = 2, average = .58) {
  const length = Math.max(1, data.restaurant.name.trim().length)
  const lineBox = Math.max(style.lineHeight || 1.08, 1) + .1
  const size = Math.floor(Math.min(style.size, width * lines / (length * average), height / (lines * lineBox)))
  return restaurantTitle(data, x, y, width, height, { ...style, size })
}

function footer(objects, data, width, bottom, palette, inset = 26) {
  const gap = data.categories.length ? 0 : 36
  emptyMenu(objects, data, bottom, width, palette)
  objects.push(imprint(width, bottom + gap + 10, palette.muted, { align: 'left', inset, size: width < 400 ? 11 : 12 }))
  return Math.ceil(bottom + gap + 48)
}

function catalogLayer(object) {
  return { ...object, props: { ...object.props, section: 'catalog' } }
}

function categoryHead(category, x, y, width, palette, size, style = {}) {
  const height = Math.max(size * 1.2, estimatedLines(category.name, width, size, .58) * size * 1.1)
  return text(`category-${category.id}`, 'Título de categoría', category.name, x, y, width, height, {
    font: palette.display, color: palette.accent, weight: 700, size, lineHeight: 1.1, ...style,
  }, bound('category', category.id, 'name'), { semantic: 'heading' })
}

const louisiana = {
  background: '#f7e7c8', primary: '#a22627', secondary: '#582725', accent: '#a22627', onAccent: '#fff2d5',
  ink: '#301b17', muted: '#704034', rule: '#ae7565', rowRule: '#d0a58b',
  display: 'barlow', font: 'barlow', heading: 'barlow', body: 'dm-sans', priceFont: 'barlow',
  nameFactor: .47, categoryCase: 'uppercase', categoryTracking: .3,
}

function louisianaPage(data, device) {
  const mobile = device === 'mobile'
  const width = mobile ? 360 : device === 'tablet' ? 768 : 1056
  const inset = mobile ? 24 : 39
  const hero = mobile ? 386 : device === 'tablet' ? 331 : 378
  const textWidth = mobile ? 300 : Math.round(width * .38)
  const photo = mobile ? [20, 173, 320, 193] : [width - (width * .55), 23, width * .55 - 27, hero - 48]
  const objects = [
    shape('cover-red-stock', 'Cartulina roja del mostrador', 'rectangle', 0, 0, width, hero, '#a22627'),
    object('cover-checks', 'pattern', 'Trama de cuadros crema', 0, 0, width, 13,
      { fill: '#f9dbaa', opacity: .85, size: 14 }, { variant: 'checker' }),
    restaurantLogo(data, inset, 26, mobile ? 30 : 40, '#ffe5ac'),
    title(data, inset, mobile ? 65 : 75, textWidth, mobile ? 106 : device === 'tablet' ? 173 : 228, {
      font: 'barlow', color: '#fff0c8', size: mobile ? 65 : 120, weight: 800, lineHeight: .9, textCase: 'uppercase',
    }, 2, .52),
    shape('cover-snapshot-mat', 'Marco crema de la fotografía', 'rectangle', photo[0] - 3, photo[1] - 3, photo[2] + 6, photo[3] + 6, '#ffdb9d'),
    image('cover-chicken', 'Pollo crujiente estilo Louisiana', artwork('louisiana-crispy'), ...photo, { cropX: 47, cropY: 46 }),
    rule('cover-underlining', inset, hero - 10, width - inset * 2, '#e9b25b', 2),
  ]
  if (!mobile) {
    objects.push(kindLabel('Carta', inset, hero - 73, 145, 48, {
      font: 'caveat', size: 42, weight: 700, color: '#ffe6ab', lineHeight: .95,
    }))
  }
  const detailStart = hero + 11
  const gap = mobile ? 0 : 43
  const columns = mobile ? 1 : 2
  const column = (width - 2 * inset - gap) / columns
  const bottoms = Array(columns).fill(detailStart + 11)
  for (const [index, category] of data.categories.entries()) {
    const lane = index % columns
    const x = inset + lane * (column + gap)
    const y = bottoms[lane]
    const start = menuColumn(objects, data, [category], {
      x, y, width: column, style: louisiana, heading: 'band', titleSize: mobile ? 26 : 32,
      nameSize: mobile ? 21 : 25, descriptionSize: mobile ? 13 : 15,
      priceSize: mobile ? 19 : 23, rowMin: 69, gap: 19, photos: device === 'desktop' ? 49 : false,
    })
    bottoms[lane] = start + (mobile ? 4 : 11)
  }
  return { width, detailStart, objects, height: footer(objects, data, width, Math.max(...bottoms), louisiana, inset) }
}

const nordic = {
  background: '#f0f0e9', primary: '#365b55', secondary: '#52756a', accent: '#365b55', onAccent: '#f4f5ef',
  ink: '#243733', muted: '#53645c', rule: '#8a9a90', rowRule: '#b9c6bb',
  font: 'cormorant', display: 'cormorant', heading: 'dm-sans', body: 'dm-sans', priceFont: 'dm-sans',
  categoryWeight: 700, continuationOrnament: 'botanical',
}

function nordicPage(data, device) {
  const mobile = device === 'mobile'
  const width = mobile ? 360 : device === 'tablet' ? 768 : 1008
  const inset = mobile ? 26 : width === 768 ? 44 : 60
  const coverHeight = mobile ? 357 : 347
  const photo = mobile ? [26, 144, 308, 185] : [Math.round(width * .47), 39, Math.floor(width * .53) - inset, 267]
  const objects = [
    rule('cover-first-rule', inset, 24, width - 2 * inset, '#83978c'),
    restaurantLogo(data, inset, 42, mobile ? 31 : 36, '#355e50'),
    title(data, inset, mobile ? 82 : 99, mobile ? 309 : Math.floor(width * .40) - inset, mobile ? 57 : 164, {
      font: 'cormorant', size: mobile ? 49 : 91, color: '#243733', weight: 630, lineHeight: .94,
    }, mobile ? 1 : 2, .53),
    image('cover-nordic-table', 'Mesa nórdica con pescado, eneldo y hortalizas', artwork('nordic-table'), ...photo, { cropX: 51, cropY: 48 }),
    rule('cover-photo-rule', inset, coverHeight - 12, width - inset * 2, '#90a89b'),
    ornament('cover-botanical', 'Rama grabada de la portada', 'botanical', inset + (mobile ? 193 : 0), mobile ? 46 : 272,
      mobile ? 109 : 142, mobile ? 37 : 50, '#52756a'),
  ]
  const lane = mobile ? 0 : width === 768 ? 183 : 220
  const listInset = inset + lane
  let top = coverHeight + 16
  for (const category of data.categories) {
    const heading = categoryHead(category, inset, top, mobile ? width - inset * 2 : lane - 30, nordic, mobile ? 28 : 33)
    objects.push(heading)
    if (mobile) top += heading.height + 9
    const bottom = menuColumn(objects, data, [category], {
      x: listInset, y: top + (mobile ? 0 : 4), width: width - listInset - inset,
      style: nordic, showCategoryHeading: false, photos: mobile ? false : 58,
      nameSize: mobile ? 17 : 21, descriptionSize: mobile ? 13 : 15, priceSize: mobile ? 16 : 18,
      rowMin: 66, gap: 0,
    })
    if (!mobile) objects.push(catalogLayer(rule(`nordic-section-${category.id}`, inset, bottom + 2, width - inset * 2, '#a9b7ac')))
    top = Math.max(bottom, heading.y + heading.height) + (mobile ? 23 : 27)
  }
  return { width, detailStart: coverHeight, objects, height: footer(objects, data, width, top, nordic, inset) }
}

const manga = {
  background: '#f8edda', primary: '#a52827', secondary: '#3c3631', accent: '#201e1b', onAccent: '#f8edda',
  ink: '#181614', muted: '#59423a', rule: '#322920', rowRule: '#a58a72', price: '#a52827',
  font: 'oswald', display: 'oswald', heading: 'dm-sans', body: 'dm-sans', priceFont: 'oswald', categoryCase: 'uppercase', nameFactor: .62,
}

function graphicPanel(id, label, x, y, width, height, src, options) {
  return [
    shape(`${id}-frame`, 'Marco de tinta', 'rectangle', x, y, width, height, '#1a1816'),
    image(id, label, src, x + 3, y + 3, width - 6, height - 6, options),
  ]
}

function mangaPage(data, device) {
  const mobile = device === 'mobile'
  const width = mobile ? 360 : device === 'tablet' ? 768 : 1032
  const inset = mobile ? 20 : 36
  const detailStart = mobile ? 405 : device === 'tablet' ? 422 : 483
  const start = mobile ? 137 : 142
  const usable = width - inset * 2
  const big = Math.round(usable * (mobile ? .67 : .64))
  const small = usable - big - 10
  const objects = [
    shape('cover-red-strip', 'Tira bermellón', 'rectangle', 0, 0, width, 11, '#ad302b'),
    restaurantLogo(data, width - inset - (mobile ? 28 : 39), mobile ? 26 : 36, mobile ? 28 : 39, '#a52925'),
    title(data, inset + 2, 28, usable - (mobile ? 41 : 62), mobile ? 103 : 112, {
      font: 'oswald', size: mobile ? 58 : 88, color: '#1a1715', weight: 770, lineHeight: .98, textCase: 'uppercase',
    }, mobile ? 2 : 1, .53),
    ...graphicPanel('cover-ramen-panel', 'Viñeta de un tazón de ramen dibujado', inset, start, big, detailStart - start - 21,
      artwork('manga-ramen'), { cropY: 54 }),
    ...graphicPanel('cover-cook-panel', 'Viñeta de palillos y fideos al vapor', inset + big + 10, start, small, mobile ? 174 : detailStart - start - 72,
      artwork('manga-ramen-cook'), { cropX: 53, cropY: 53 }),
    shape('cover-panel-ink', 'Cartela roja de la viñeta', 'rectangle', inset + big + 10, mobile ? 323 : detailStart - 63,
      small, mobile ? 61 : 42, '#a52827'),
    text('cover-cartouche', 'Rótulo Carta', 'Carta', inset + big + 10, mobile ? 338 : detailStart - 53, small, 31, {
      font: 'oswald', size: mobile ? 22 : 25, color: '#fff0dd', weight: 700, align: 'center', lineHeight: 1.1, textCase: 'uppercase',
    }),
  ]
  const columns = mobile ? 1 : 2
  const gutter = mobile ? 0 : 17
  const laneWidth = (usable - gutter) / columns
  const bottoms = Array(columns).fill(detailStart + 2)
  for (const [index, category] of data.categories.entries()) {
    const lane = index % columns
    const x = inset + lane * (laneWidth + gutter)
    const y = bottoms[lane]
    const layers = []
    const end = menuColumn(layers, data, [category], {
      x: x + 12, y: y + 10, width: laneWidth - 34, style: manga, heading: 'band', titleSize: mobile ? 23 : 28,
      nameSize: mobile ? 16 : device === 'tablet' ? 17 : 19, descriptionSize: mobile ? 13 : 14, priceSize: mobile ? 16 : 19,
      rowMin: mobile ? 65 : 69, gap: 0,
    })
    objects.push(catalogLayer(shape(`manga-border-${category.id}`, 'Viñeta de categoría', 'rectangle', x, y, laneWidth, end - y + 9,
      index % 2 ? '#fff3df' : '#f1ddc4', { borderColor: '#1a1816', borderWidth: 2 })), ...layers)
    bottoms[lane] = end + 24
  }
  return { width, detailStart, objects, height: footer(objects, data, width, Math.max(...bottoms), manga, inset) }
}

const acai = {
  background: '#831653', primary: '#ffd077', secondary: '#fff0d4', accent: '#ffd077', onAccent: '#5c2045',
  ink: '#fff6ed', muted: '#f5d3e7', rule: '#e896b7', rowRule: '#cf80a9',
  font: 'barlow', display: 'barlow', heading: 'space-grotesk', body: 'dm-sans', priceFont: 'space-grotesk',
  categoryCase: 'uppercase', categoryTracking: .35, nameFactor: .66,
}

function acaiColumn(objects, data, categories, x, y, width, mobile) {
  let top = y
  const compact = width < 365
  for (const category of categories) {
    const heading = categoryHead(category, x, top, width, acai, mobile ? 29 : 34,
      { color: '#fff0d4', weight: 800, textCase: 'uppercase', letterSpacing: .5 })
    objects.push(heading, catalogLayer(rule(`category-stroke-${category.id}`, x, top + heading.height + 4, 38, '#ff9e4b', 4)))
    top = menuColumn(objects, data, [category], {
      x, y: top + heading.height + 21, width, style: acai, showCategoryHeading: false,
      nameSize: compact ? 17 : 18, descriptionSize: compact ? 13 : 14, priceSize: compact ? 16 : 17,
      photos: compact ? 38 : 44, rowMin: compact ? 62 : 66, gap: 25,
    })
  }
  return top
}

function acaiPage(data, device) {
  const mobile = device === 'mobile'
  const tablet = device === 'tablet'
  const width = mobile ? 360 : tablet ? 768 : 1000
  const inset = mobile ? 23 : 48
  const canopy = mobile ? 208 : tablet ? 239 : 259
  const frameWidth = mobile ? 232 : tablet ? 282 : 322
  const frameHeight = mobile ? 155 : tablet ? 191 : 216
  const frameX = (width - frameWidth) / 2
  const frameY = canopy - 32
  const hero = frameY + frameHeight + (mobile ? 28 : 35)
  const palm = '/images/graphic-tropical-palm.webp'
  const palmWidth = mobile ? 104 : tablet ? 182 : 224
  const palmHeight = mobile ? 104 : tablet ? 177 : 199
  const logoSize = mobile ? 29 : 42
  const titleWidth = mobile ? 224 : tablet ? 472 : 548
  const titleHeight = mobile ? 91 : 122
  const objects = [
    shape('cover-cream-canopy', 'Papel crema de la portada', 'rectangle', 0, 0, width, canopy, '#fff1cf'),
    object('cover-paper-flecks', 'Trama suave de papel tropical', 'pattern', 0, 0, width, canopy,
      { color: '#b4703b', opacity: .15 }, { variant: 'dots' }),
    shape('cover-berry-ribbon', 'Franja magenta de la portada', 'rectangle', 0, canopy - 4, width, hero - canopy + 4,
      '#b92478', { gradientColor: acai.background }),
    shape('cover-brush-left', 'Trazo frambuesa izquierdo', 'rectangle', inset, canopy - 12, frameX - inset + 17, 24,
      '#b92478', { rotation: 5, radius: 11 }),
    shape('cover-brush-right', 'Trazo frambuesa derecho', 'rectangle', width - frameX - 17, canopy - 13,
      frameX - inset + 17, 24, '#9e1a63', { rotation: -5, radius: 11 }),
    image('cover-palm-left', 'Palma de la esquina izquierda', palm, 4, 8, palmWidth, palmHeight,
      { fit: 'contain', rotation: 25, opacity: .86 }),
    image('cover-palm-right', 'Palma de la esquina derecha', palm, width - palmWidth - 4, 5, palmWidth, palmHeight,
      { fit: 'contain', flipX: true, rotation: -26, opacity: .86 }),
    shape('cover-orange-ring', 'Aro de naranja', 'ellipse', width - (mobile ? 46 : 97), mobile ? 127 : 135,
      mobile ? 24 : 46, mobile ? 24 : 46, '#e88b2022', { borderColor: '#c45217', borderWidth: mobile ? 2 : 4 }),
    restaurantLogo(data, (width - logoSize) / 2, mobile ? 24 : 25, logoSize, '#9b421d'),
    title(data, (width - titleWidth) / 2, mobile ? 57 : 72, titleWidth, titleHeight, {
      font: 'barlow', color: '#a74013', size: mobile ? 52 : 98, weight: 850, lineHeight: .88,
      textCase: 'uppercase', align: 'center', letterSpacing: mobile ? .1 : .45,
    }, mobile || data.restaurant.name.trim().length > 18 ? 2 : 1, .52),
    kindLabel('Carta', width / 2 - 65, mobile ? 147 : tablet ? 177 : 189, 130, 24,
      { font: 'space-grotesk', size: 15, weight: 760, color: '#733459', align: 'center' }),
    shape('cover-acai-photo-mat', 'Marco crema del cuenco', 'rectangle', frameX - 5, frameY - 5,
      frameWidth + 10, frameHeight + 10, '#ffdb8d', { radius: 12 }),
    image('cover-acai-bowl', 'Cuenco brasileño de açaí con fruta fresca', artwork('brasil-acai'),
      frameX, frameY, frameWidth, frameHeight, { radius: 8, cropY: 49, alt: 'Cuenco de açaí con frutas y granola' }),
    image('cover-acai-fruit', 'Frutas tropicales recortadas', artwork('brasil-acai-fruit'),
      mobile ? 6 : frameX - 113, hero - (mobile ? 83 : 105), mobile ? 104 : 172, mobile ? 65 : 94,
      { fit: 'contain', rotation: -12 }),
    shape('cover-berry-ring', 'Aro rosa de la franja tropical', 'ellipse', width - (mobile ? 47 : 143), hero - (mobile ? 76 : 127),
      mobile ? 23 : 59, mobile ? 23 : 59, '#ff87bf22', { borderColor: '#fa9ac9', borderWidth: mobile ? 2 : 5 }),
  ]
  const gutter = tablet ? 27 : 42
  const usable = width - inset * 2
  const sectionWidth = mobile ? usable : (usable - gutter) / 2
  const categories = mobile ? [data.categories] : [
    data.categories.filter((_, index) => index % 2 === 0),
    data.categories.filter((_, index) => index % 2 === 1),
  ]
  const end = Math.max(...categories.map((list, index) =>
    acaiColumn(objects, data, list, inset + index * (sectionWidth + gutter), hero + 10, sectionWidth, mobile)))
  return { width, detailStart: hero, objects, height: footer(objects, data, width, end, acai, inset) }
}

const journal = {
  background: '#f7efdf', primary: '#27231e', secondary: '#763a30', accent: '#27231e', onAccent: '#f8f0df',
  ink: '#2b2824', muted: '#635043', rule: '#796a59', rowRule: '#b4a18a',
  font: 'playfair', display: 'playfair', heading: 'playfair', body: 'dm-sans', priceFont: 'playfair',
  categoryCase: 'uppercase', categoryWeight: 780, categoryTracking: .25,
}

function journalPage(data, device) {
  const mobile = device === 'mobile'
  const width = mobile ? 360 : device === 'tablet' ? 768 : 1104
  const inset = mobile ? 24 : 48
  const body = width - 2 * inset
  const hero = mobile ? 368 : device === 'tablet' ? 370 : 409
  const picture = mobile ? [inset, 188, body, 151] : [inset + 1, 170, Math.floor(body * .57), hero - 211]
  const markX = mobile ? 102 : picture[0] + picture[2] + 29
  const markW = mobile ? 156 : width - markX - inset
  const objects = [
    rule('cover-masthead-rule', inset, mobile ? 46 : 44, body, '#29251e', 2),
    rule('cover-masthead-rule-inner', inset, mobile ? 51 : 49, body, '#29251e'),
    restaurantLogo(data, (width - (mobile ? 23 : 29)) / 2, mobile ? 13 : 10, mobile ? 23 : 29, '#763a30'),
    title(data, inset, 59, body, mobile ? 76 : 105, {
      font: 'playfair', color: '#29251e', size: mobile ? 42 : 86, weight: 750, align: 'center',
      lineHeight: .96, letterSpacing: mobile ? -.65 : -1.45,
    }, mobile ? 2 : 1, .54),
    image('cover-gravure', 'Fotografía en blanco y negro de un plato de bistró', artwork('le-journal'), ...picture, {
      filter: 'mono', cropY: 43, contrast: 110,
    }),
    kindLabel('Carta', markX, mobile ? 143 : 208, markW, mobile ? 34 : 83, {
      font: 'cormorant', color: '#763a30', lineHeight: 1.03, italic: true, align: 'center', size: mobile ? 29 : 71, weight: 670,
    }),
    ornament('cover-edition-mark', 'Remate de imprenta', 'deco',
      mobile ? 154 : markX + (markW - 112) / 2, mobile ? 347 : 288, mobile ? 52 : 112, mobile ? 13 : 29, '#763a30'),
    rule('cover-end-double-a', inset, hero - 5, body, '#322822', 2),
    rule('cover-end-double-b', inset, hero - 1, body, '#6b5848'),
  ]
  const fractions = mobile ? [1] : width === 768 ? [.56, .44] : [.36, .34, .30]
  const gaps = mobile ? 0 : 28
  const available = body - gaps * (fractions.length - 1)
  const positions = fractions.map((fraction, index) => ({
    x: inset + index * gaps + available * fractions.slice(0, index).reduce((sum, current) => sum + current, 0),
    width: available * fraction,
  }))
  const bottoms = positions.map(({ x, width: column }, index) => menuColumn(objects, data,
    data.categories.filter((_, categoryIndex) => categoryIndex % positions.length === index), {
      x, y: hero + 23, width: column, style: journal, titleSize: mobile ? 23 : 24,
      nameSize: mobile ? 16 : 17, descriptionSize: mobile ? 13 : 14, priceSize: mobile ? 15 : 16,
      rowMin: 61, categoryAlign: mobile ? 'center' : 'left', gap: 18,
    }))
  const end = Math.max(...bottoms)
  for (const lane of positions.slice(1)) {
    objects.splice(0, 0, catalogLayer(shape(`journal-column-${lane.x}`, 'Filete vertical entre columnas', 'rectangle',
      lane.x - gaps / 2, hero + 20, 1, Math.max(1, end - hero - 21), '#ad9a82')))
  }
  return { width, detailStart: hero, objects, height: footer(objects, data, width, end, journal, inset) }
}

function edition(id, name, style, restaurantType, gastronomy, description, appearance, layout) {
  return {
    id, name, style, cuisine: gastronomy, restaurantType, gastronomy, color: appearance.background, description,
    create: (data) => collectionDocument(id, name, appearance, data, layout),
  }
}

export const INTERNATIONAL_SECOND = [
  edition('louisiana-crispy', 'Louisiana Crispy', 'Vintage', 'Comida rápida', 'Estadounidense',
    'Rótulo de mostrador en rojo, papel crema y fotografía de pollo sureño. El catálogo se divide en columnas de sección con bandas rotuladas.',
    louisiana, louisianaPage),
  edition('nordic-table', 'Nordic Table', 'Minimalista', 'Restaurante', 'Escandinava',
    'Papel de piedra, tipografía serif y una fotografía de luz natural. Las categorías se ordenan en un margen editorial.',
    nordic, nordicPage),
  edition('manga-ramen', 'Manga Ramen', 'Cómic', 'Restaurante', 'Japonesa',
    'Viñetas originales de cocina japonesa con tinta negra, papel marfil y cartelas bermellón. Cada sección ocupa un marco de cómic.',
    manga, mangaPage),
  edition('brasil-acai', 'Brasil Açaí', 'Pop', 'Cafetería', 'Brasileña',
    'Palmas sobre papel crema, naranja tostado y una franja magenta con açaí y fruta. El catálogo usa filas claras con precios dorados.',
    acai, acaiPage),
  edition('le-journal', 'Le Journal', 'Editorial', 'Restaurante', 'Francesa',
    'Masthead de imprenta, fotografía en blanco y negro y columnas estrechas inspiradas en la prensa gastronómica.',
    journal, journalPage),
]

