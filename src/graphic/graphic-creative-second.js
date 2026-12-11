import {
  bound, collectionDocument, emptyMenu, estimatedLines, image, imprint, kindLabel, menuColumn,
  ornament, pairedMenu, restaurantLogo, restaurantTitle, rule, shape, text,
} from './graphic-collection-kit.js'

const rose = {
  background: '#fcf4e9', primary: '#793e4b', secondary: '#925b44', ink: '#442f31', muted: '#704c53',
  accent: '#793e4b', onAccent: '#fff3e9', rule: '#aa766b', rowRule: '#d9b9ac',
  font: 'cormorant', display: 'cormorant', heading: 'cormorant', body: 'dm-sans', priceFont: 'cormorant',
  categoryWeight: 690, continuationOrnament: 'botanical',
}
const match = {
  background: '#245539', primary: '#fff1c4', secondary: '#d5e8cf', ink: '#fffbea', muted: '#d7ead4',
  accent: '#e7efd4', onAccent: '#1e4029', rule: '#8cb592', rowRule: '#718c65',
  font: 'barlow', display: 'barlow', heading: 'dm-sans', body: 'dm-sans', price: '#fff5cf',
  categoryCase: 'uppercase', categoryTracking: .45, nameWeight: 700,
}
const matchPaper = {
  ...match, ink: '#272518', muted: '#673e30', accent: '#67402b', price: '#36281d',
  rule: '#b48769', rowRule: '#d8be9e', nameFactor: .59,
}
const sunrise = {
  background: '#fff0d5', primary: '#8c321e', secondary: '#4b552d', ink: '#492818', muted: '#6a4b35',
  accent: '#a53d23', onAccent: '#fff5e2', rule: '#be7954', rowRule: '#d9ad86',
  font: 'fraunces', display: 'fraunces', heading: 'dm-sans', body: 'dm-sans', price: '#78361d', nameFactor: .63,
}
const brutal = {
  background: '#edf2d8', primary: '#191c12', secondary: '#50591e', ink: '#171a11', muted: '#444b32',
  accent: '#191c12', onAccent: '#edf2d8', rule: '#272e19', rowRule: '#afb994',
  font: 'space-grotesk', display: 'space-grotesk', heading: 'space-grotesk', body: 'dm-sans', priceFont: 'space-grotesk',
  categoryCase: 'uppercase', categoryWeight: 700, nameFactor: .59,
}
const chrome = {
  background: '#101421', primary: '#b5efdc', secondary: '#adc2f5', ink: '#eef2f8', muted: '#c0c7de',
  accent: '#b5efdc', onAccent: '#16202a', rule: '#526281', rowRule: '#52617f',
  font: 'orbitron', display: 'space-grotesk', heading: 'space-grotesk', body: 'dm-sans', price: '#c6f9e8',
  categoryCase: 'uppercase', categoryTracking: .6,
}

function photo(id, label, box, options) {
  return image('cover', label, `/images/editions-${id}.webp`, ...box, options)
}

function title(data, box, palette, options) {
  const { size, ...style } = options
  const name = data.restaurant.name
  const [, , width, height] = box
  const spacing = style.letterSpacing || 0
  const factor = style.font === 'teko' || style.font === 'barlow' ? .47 : style.font === 'orbitron' ? .72 : .57
  let fitted = size
  while (fitted > 18 && estimatedLines(name, width - Math.max(0, spacing) * 9, fitted, factor) * fitted * (style.lineHeight || 1) > height * .93) fitted -= 2
  return restaurantTitle(data, ...box, { font: palette.font, size: fitted, weight: 680, lineHeight: .98, color: palette.ink, ...style })
}

function footer(objects, data, width, end, color, detailStart) {
  const bottom = end + (data.categories.length ? 0 : 36)
  objects.push(imprint(width, bottom + 7, color, { size: width === 360 ? 11 : 12 }))
  return { width, height: bottom + 43, detailStart, objects }
}

function rosePage(data, device) {
  const small = device === 'mobile'
  const width = small ? 360 : device === 'tablet' ? 768 : 940
  const inset = small ? 28 : 60
  const inner = width - 2 * inset
  const photoWidth = small ? 234 : width * .45
  const start = small ? 388 : 511
  const objects = [
    ornament('cover-edge', 'Filete de invitación', 'frame-double', inset - 13, 18, inner + 26, start - 36, '#a8796d'),
    ornament('cover-branch-left', 'Rama botánica izquierda', 'botanical', inset - 2, 31, small ? 50 : 123, small ? 29 : 60, '#a07567', { rotation: -13 }),
    ornament('cover-branch-right', 'Rama botánica derecha', 'botanical', width - inset - (small ? 48 : 121), 31, small ? 50 : 123, small ? 29 : 60, '#a07567', { rotation: 13 }),
    restaurantLogo(data, width / 2 - (small ? 16 : 21), 37, small ? 32 : 42, '#8b4c52'),
    title(data, [inset + 6, small ? 79 : 95, inner - 12, small ? 81 : 110], rose,
      { font: 'dancing', size: small ? 53 : 83, color: '#71394a', align: 'center', lineHeight: .91, weight: 700 }),
    kindLabel('Carta', width / 2 - 64, small ? 164 : 206, 128, 23,
      { font: 'cormorant', size: small ? 18 : 22, weight: 700, textCase: 'uppercase', letterSpacing: 2.2, color: '#744d48', align: 'center' }),
    photo('rose-gold-events', 'Pastel de rosas con porcelana marfil',
      [(width - photoWidth) / 2, small ? 194 : 249, photoWidth, small ? 148 : 211], { borderWidth: 1, borderColor: '#b48075' }),
    ornament('cover-signature', 'Filete floral inferior', 'rules', width / 2 - 49, small ? 346 : 468, 98, 14, '#a37369'),
  ]
  const opts = { x: inset, y: start + 12, width: small ? inner : (inner - 33) / 2, style: rose,
    categoryAlign: 'center', titleSize: small ? 26 : 30, heading: 'rule', nameSize: small ? 19 : 24,
    descriptionSize: small ? 13 : 14, priceSize: small ? 17 : 20, rowMin: 54, gap: 24 }
  const end = small ? menuColumn(objects, data, data.categories, opts) : pairedMenu(objects, data, opts, width)
  emptyMenu(objects, data, end, width, rose)
  return footer(objects, data, width, end, rose.muted, start)
}

function pitchChalk(width, phone) {
  const cream = '#fff5d2'
  const flank = phone ? 25 : 56
  const stroke = (id, x1, y1, x2, y2) => {
    const length = Math.hypot(x2 - x1, y2 - y1)
    const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI
    return shape(id, 'Trazo de tiza', 'rectangle', (x1 + x2 - length) / 2, (y1 + y2) / 2, length, 2, cream,
      { rotation: angle, opacity: .82 })
  }
  const cross = (id, x, y, size) => [
    stroke(`${id}-first`, x, y, x + size, y + size),
    stroke(`${id}-second`, x, y + size, x + size, y),
  ]
  const route = (id, x1, y1, x2, y2) => {
    const angle = Math.atan2(y2 - y1, x2 - x1)
    return [
      stroke(id, x1, y1, x2, y2),
      ...[-.55, .55].map((turn, index) => stroke(`${id}-arrow-${index}`, x2, y2,
        x2 - (phone ? 11 : 16) * Math.cos(angle + turn), y2 - (phone ? 11 : 16) * Math.sin(angle + turn))),
    ]
  }
  const marker = (id, x, y, diameter) =>
    shape(id, 'Círculo de la jugada', 'ellipse', x, y, diameter, diameter, 'transparent',
      { borderColor: cream, borderWidth: 2, opacity: .86 })
  const westY = phone ? 328 : 233
  const eastY = phone ? 333 : 293
  return [
    ...cross('cover-chalk-x', flank, 24, phone ? 14 : 20),
    ...route('cover-chalk-route-west', flank + 12, westY + 1, flank + (phone ? 61 : 91), westY - (phone ? 34 : 51)),
    marker('cover-chalk-origin-west', flank - 4, westY, phone ? 18 : 25),
    marker('cover-chalk-origin-east', width - flank - (phone ? 12 : 20), 54, phone ? 15 : 23),
    ...route('cover-chalk-route-east', width - flank - 13, eastY - 3,
      width - flank - (phone ? 62 : 89), eastY - (phone ? 44 : 53)),
    ...cross('cover-chalk-lower-x', width - flank - 14, eastY - 2, phone ? 14 : 21),
  ]
}

function pitchPennant(id, x, y, size, direction) {
  return [
    shape(`cover-flag-pole-${id}`, 'Asta del banderín', 'rectangle', x + size * .08, y + size * .32, size * .13, size * .75,
      '#dfab7b', { rotation: 28 * direction, radius: 2 }),
    shape(`cover-flag-cloth-${id}`, 'Banderín del campo', 'triangle', x + size * .12, y, size * .65, size * .57,
      '#bc3541', { rotation: direction * 94 }),
  ]
}

function matchPage(data, device) {
  const phone = device === 'mobile'
  const width = phone ? 360 : device === 'tablet' ? 768 : 1080
  const inset = phone ? 24 : 62
  const inner = width - inset * 2
  const start = phone ? 433 : 403
  const logoSize = phone ? 38 : 47
  const crestWidth = phone ? 66 : 78
  const bannerY = phone ? 365 : 325
  const flagSize = phone ? 56 : 100
  const objects = [
    ...pitchChalk(width, phone),
    ...pitchPennant('left', phone ? 43 : 102, phone ? 77 : 68, flagSize, 1),
    ...pitchPennant('right', width - (phone ? 90 : 182), phone ? 77 : 65, flagSize, -1),
    shape('cover-crest', 'Medallón del equipo', 'ellipse', (width - crestWidth) / 2, 32, crestWidth, crestWidth,
      '#fff6dd', { borderColor: '#dae6bf', borderWidth: 2 }),
    restaurantLogo(data, (width - logoSize) / 2, 32 + (crestWidth - logoSize) / 2, logoSize, '#28543a'),
    title(data, [phone ? 35 : 145, phone ? 146 : 137, width - (phone ? 70 : 290), phone ? 171 : 182], match,
      { font: 'barlow', size: phone ? 73 : width > 800 ? 114 : 96, color: '#fff7de', align: 'center',
        textCase: 'uppercase', lineHeight: .83, weight: 800 }),
    shape('cover-cream-banner', 'Banda de la carta', 'rectangle', phone ? 14 : 25, bannerY, width - (phone ? 28 : 50), 51, '#fff0d1'),
    kindLabel('Carta', inset, bannerY + 7, inner, 38,
      { size: phone ? 26 : 33, font: 'barlow', textCase: 'uppercase', letterSpacing: 2.4, color: '#382b1e', weight: 750, align: 'center' }),
  ]
  const columns = !phone && data.categories.length > 1
  const gap = phone ? 0 : 54
  const options = { x: inset + (phone ? 5 : 18), y: start + 32, width: columns ? (inner - 36 - gap) / 2 : inner - (phone ? 10 : 36),
    style: matchPaper, heading: 'rule', titleSize: phone ? 25 : 31, nameSize: phone ? 17 : 20, descriptionSize: phone ? 13 : 15,
    priceSize: phone ? 16 : 18, rowMin: 65, gap: 21 }
  const end = columns ? pairedMenu(objects, data, options, width) : menuColumn(objects, data, data.categories, options)
  emptyMenu(objects, data, end, width, matchPaper)
  const bottom = end + (data.categories.length ? 22 : 65)
  objects.unshift(
    image('cover-turf', 'Textura fotográfica de césped', '/images/editions-match-day-turf.webp', 0, 0, width, bottom + 54),
    shape('cover-turf-shade', 'Tinta verde sobre césped', 'rectangle', 0, 0, width, bottom + 54, '#174831', { opacity: .52 }),
    shape('pitch-paper-sheet', 'Hoja marfil del listado', 'rectangle', phone ? 14 : 34, start + 7, width - (phone ? 28 : 68),
      bottom - start - 3, '#fff0d9', { borderColor: '#c68f69', borderWidth: 1 }),
  )
  return footer(objects, data, width, bottom, '#e1edcb', start)
}

function sunrisePage(data, device) {
  const phone = device === 'mobile'
  const width = phone ? 360 : device === 'tablet' ? 768 : 1020
  const inset = phone ? 22 : 49
  const inner = width - inset * 2
  const photoTop = phone ? 203 : 232
  const photoHeight = phone ? 160 : 235
  const start = phone ? 391 : 502
  const sun = phone ? 136 : 253
  const objects = [
    shape('cover-sky', 'Trama naranja del amanecer', 'rectangle', 0, 0, width, photoTop + photoHeight / 2, '#ffc86f', { gradientColor: '#f19850' }),
    shape('cover-sun', 'Sol naciente', 'ellipse', width - sun - inset, phone ? 46 : 25, sun, sun, '#ffe2a0'),
    ...Array.from({ length: 4 }, (_, index) => rule(`cover-horizon-${index}`, 0, photoTop - 36 + index * 8, width, '#d97e4c', 2)),
    restaurantLogo(data, inset + 2, phone ? 25 : 41, phone ? 35 : 44, '#7f3926'),
    title(data, [inset, phone ? 65 : 85, width - inset * 2, phone ? 111 : 116], sunrise,
      { size: phone ? 53 : 91, color: '#682f1b', lineHeight: .9, weight: 720 }),
    photo('sunrise-breakfast', 'Desayuno de huevos y pan tostado con naranjas', [inset, photoTop, inner, photoHeight], { cropY: 54, radius: phone ? 3 : 5 }),
    kindLabel('Carta', inset, phone ? 369 : 471, inner, 22, { font: 'dm-sans', size: 12, color: '#7c351f', textCase: 'uppercase', letterSpacing: 2, weight: 760 }),
  ]
  const opts = { x: inset, y: start + 14, width: inner, style: sunrise, heading: 'plain', categoryAlign: 'left',
    titleSize: phone ? 29 : 34, nameSize: phone ? 17 : 19, descriptionSize: phone ? 13 : 14,
    priceSize: 16, gap: 22, rowMin: 65 }
  let end
  if (phone || data.categories.length < 2) end = menuColumn(objects, data, data.categories, opts)
  else {
    const firstW = Math.round(inner * .55)
    const first = menuColumn(objects, data, data.categories.filter((_, index) => index % 2 === 0),
      { ...opts, width: firstW - 15, photos: 42, titleSize: 34, nameSize: 20 })
    const right = menuColumn(objects, data, data.categories.filter((_, index) => index % 2 !== 0),
      { ...opts, x: inset + firstW + 20, y: opts.y + 33, width: inner - firstW - 20, titleSize: 27 })
    end = Math.max(first, right)
    objects.unshift(shape('sunrise-menu-rule', 'Separador de las columnas de la carta', 'rectangle', inset + firstW + 2, opts.y, 1, end - opts.y - 12, '#bf8a61'))
  }
  emptyMenu(objects, data, end, width, sunrise)
  return footer(objects, data, width, end, sunrise.muted, start)
}

function kitchenMark(x, y, size) {
  const black = brutal.ink
  return [
    shape('cover-plate-rim', 'Silueta del plato', 'ellipse', x, y + size * .18, size * .62, size * .62, black),
    shape('cover-plate-center', 'Centro del plato', 'ellipse', x + size * .11, y + size * .29, size * .4, size * .4, brutal.background),
    shape('cover-utensil-handle', 'Mango del tenedor', 'rectangle', x + size * .64, y + size * .3,
      size * .075, size * .52, black, { radius: 3, rotation: 31 }),
    shape('cover-utensil-bridge', 'Base del tenedor', 'rectangle', x + size * .7, y + size * .31,
      size * .21, size * .11, black, { rotation: 31 }),
    ...[0, 1, 2].map(index => shape(`cover-utensil-tine-${index}`, 'Diente del tenedor', 'rectangle',
      x + size * (.92 - index * .072), y + size * (.20 - index * .04), size * .043, size * .18, black,
      { rotation: 31, radius: 2 })),
    shape('cover-mark-cut', 'Corte diagonal del plato', 'rectangle', x + size * .15, y + size * .53,
      size * .44, size * .063, black, { rotation: -32 }),
  ]
}

function brutalLane(objects, data, categories, x, y, width, phone) {
  let top = y
  for (const category of categories) {
    const size = phone ? 33 : 40
    const height = Math.max(42, estimatedLines(category.name, width - 12, size, .65) * size * 1.03 + 7)
    const categoryRule = rule(`category-line-${category.id}`, x, top + height + 3, width, brutal.rule, 2)
    categoryRule.props.section = 'catalog'
    objects.push(
      text(`category-${category.id}`, 'Título de categoría', '', x, top, width, height,
        { font: 'space-grotesk', size, color: brutal.ink, lineHeight: .98, weight: 700, textCase: 'uppercase', letterSpacing: -.63 },
        bound('category', category.id, 'name'), { semantic: 'heading' }),
      categoryRule,
    )
    top = menuColumn(objects, data, [category], {
      x, y: top + height + 16, width, style: brutal, showCategoryHeading: false,
      nameSize: phone ? 17 : 19, descriptionSize: phone ? 13 : 14, priceSize: phone ? 16 : 18, gap: 28, rowMin: 62,
    })
  }
  return top
}

function brutalPage(data, device) {
  const phone = device === 'mobile'
  const width = phone ? 360 : device === 'tablet' ? 768 : 1000
  const inset = phone ? 22 : 48
  const inner = width - inset * 2
  const start = phone ? 444 : 442
  const markSize = phone ? 122 : width > 800 ? 220 : 173
  const markX = phone ? 22 : width - inset - markSize - (width > 800 ? 19 : 3)
  const markY = phone ? 278 : 100
  const labelX = phone ? 176 : markX + 4
  const labelWidth = width - labelX - inset
  const labelY = phone ? 324 : 320
  const objects = [
    rule('cover-upper-rule', inset, 27, inner, '#222516', phone ? 2 : 3),
    restaurantLogo(data, width - inset - 34, 45, 34, '#333923'),
    title(data, [inset - 1, phone ? 75 : 84, phone ? inner : markX - inset - 16, phone ? 201 : 291], brutal,
      { size: phone ? 70 : width > 800 ? 138 : 102, font: 'space-grotesk', color: '#181b11', lineHeight: .9,
        textCase: 'uppercase', letterSpacing: phone ? -2.5 : -3.5, weight: 700 }),
    ...kitchenMark(markX, markY, markSize),
    shape('cover-acid-label', 'Rótulo verde ácido', 'rectangle', labelX, labelY, labelWidth, phone ? 42 : 58, '#c9da62'),
    kindLabel('Carta', labelX + (phone ? 9 : 15), labelY + (phone ? 8 : 9), labelWidth - (phone ? 18 : 30), phone ? 31 : 48,
      { font: 'space-grotesk', size: phone ? 23 : 35, lineHeight: 1.04, textCase: 'uppercase', color: '#181b11',
        letterSpacing: .2, weight: 700 }),
    rule('cover-lower-rule', inset, start - 25, inner, '#222516', 2),
  ]
  const twoLanes = !phone && data.categories.length > 1
  const leftWidth = Math.floor(inner * .432)
  const laneGap = width > 800 ? 78 : 54
  const end = twoLanes ? Math.max(
    brutalLane(objects, data, data.categories.filter((_, index) => index % 2 === 0), inset, start + 65, leftWidth, phone),
    brutalLane(objects, data, data.categories.filter((_, index) => index % 2 !== 0), inset + leftWidth + laneGap,
      start + 11, inner - leftWidth - laneGap, phone),
  ) : brutalLane(objects, data, data.categories, inset, start + 7, inner, phone)
  emptyMenu(objects, data, end, width, brutal)
  return footer(objects, data, width, end, brutal.muted, start)
}

function chromePage(data, device) {
  const phone = device === 'mobile'
  const width = phone ? 360 : device === 'tablet' ? 768 : 1060
  const inset = phone ? 22 : 52
  const inner = width - inset * 2
  const start = phone ? 468 : 452
  const photoW = phone ? 248 : Math.round(inner * .53)
  const photoX = phone ? inset + 41 : width - inset - photoW
  const photoY = phone ? 203 : 54
  const photoH = phone ? 199 : 301
  const objects = [
    shape('cover-tonal-field', 'Plano nocturno degradado', 'rectangle', 0, 0, width, start, '#172945', { gradientColor: '#121427' }),
    ornament('cover-rim', 'Contorno plateado', 'frame', inset - 9, 14, inner + 18, start - 33, '#5e7197'),
    photo('liquid-chrome', 'Cóctel futurista con reflejos metálicos', [photoX, photoY, photoW, photoH], { cropY: 51, radius: phone ? 22 : 32, borderWidth: 1, borderColor: '#889dbb' }),
    image('cover-chrome-ribbon', 'Cinta metálica líquida', '/images/editions-chrome-ribbon.webp',
      phone ? 8 : Math.round(width * .26), phone ? 313 : 268, phone ? 145 : 235, phone ? 121 : 164, { fit: 'contain', rotation: -8 }),
    restaurantLogo(data, inset + 6, phone ? 37 : 51, phone ? 34 : 48, '#cfe4ff'),
    title(data, [inset + 4, phone ? 87 : 129, phone ? inner - 8 : photoX - inset - 23, phone ? 108 : 139], chrome,
      { size: phone ? 41 : width > 850 ? 67 : 48, font: 'orbitron', color: '#e9f3ff', weight: 710, lineHeight: .99 }),
    kindLabel('Carta', phone ? width - inset - 80 : photoX + 5, phone ? 427 : 382, 75, 27,
      { font: 'space-grotesk', size: 14, color: '#c9f9e6', textCase: 'uppercase', letterSpacing: 2.4, align: 'right' }),
  ]
  const options = {
    style: chrome, heading: 'rule', titleSize: phone ? 21 : 23, nameSize: phone ? 17 : 19,
    descriptionSize: phone ? 13 : 14, priceSize: phone ? 15 : 16, gap: 8, rowMin: 67,
  }
  function module(category, x, top, panelWidth, index) {
    const pad = phone ? 13 : 18
    const end = menuColumn(objects, data, [category], { ...options, x: x + pad, y: top + pad, width: panelWidth - pad * 2, photos: index === 0 ? 35 : false })
    const height = end - top + pad - 4
    const surface = shape(`chrome-panel-${category.id}`, 'Fondo del módulo de categoría', 'rectangle', x, top, panelWidth, height,
      index % 2 ? '#1c263e' : '#192536', { borderWidth: 1, borderColor: '#596e90', radius: phone ? 14 : 23 })
    surface.props.section = 'catalog'
    objects.unshift(surface)
    return top + height + (phone ? 12 : 17)
  }
  let end = start + 7
  if (phone || data.categories.length < 2) {
    for (const [index, category] of data.categories.entries()) end = module(category, inset, end, inner, index)
  } else {
    const first = data.categories[0]
    end = module(first, inset, end, inner, 0)
    const rightW = Math.round(inner * .44)
    const leftW = inner - rightW - 16
    let left = end
    let right = end + 12
    for (const [index, category] of data.categories.slice(1).entries()) {
      if (index % 2 === 0) left = module(category, inset, left, leftW, index + 1)
      else right = module(category, width - inset - rightW, right, rightW, index + 1)
    }
    end = Math.max(left, right)
  }
  emptyMenu(objects, data, end, width, chrome)
  return footer(objects, data, width, end, chrome.muted, start)
}

function edition(id, name, style, restaurantType, gastronomy, description, appearance, layout) {
  return {
    id, name, style, cuisine: gastronomy, restaurantType, gastronomy, description, color: appearance.background,
    create: (data) => collectionDocument(id, name, appearance, data, layout),
  }
}

export const CREATIVE_SECOND = [
  edition('rose-gold-events', 'Rose Gold Events', 'Caligráfico', 'Eventos', 'Catering y banquetes',
    'Una invitación de papel marfil con caligrafía, filigranas botánicas y fotografía de pastelería.', rose, rosePage),
  edition('match-day', 'Match Day', 'Deportivo', 'Bar deportivo', 'Comida de estadio',
    'Césped fotográfico, jugadas dibujadas con tiza y una hoja marfil con nombres y precios bien separados.', match, matchPage),
  edition('sunrise-breakfast', 'Sunrise Breakfast', 'Editorial', 'Cafetería', 'Desayunos y brunch',
    'Un amanecer ilustrado en naranja y miel, fotografía panorámica y una retícula editorial asimétrica.', sunrise, sunrisePage),
  edition('brutalist-food', 'Brutalist Food', 'Brutalista', 'Restaurante', 'Contemporánea',
    'Tipografía negra monumental, un emblema geométrico y columnas escalonadas sobre papel verde ácido suave.', brutal, brutalPage),
  edition('liquid-chrome', 'Liquid Chrome', 'Futurista', 'Bar', 'Cócteles',
    'Una cinta metálica en relieve, luz cinematográfica y módulos de catálogo con acentos de menta.', chrome, chromePage),
]
