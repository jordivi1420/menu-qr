import {
  collectionDocument, emptyMenu, estimatedLines, image, imprint, kindLabel, menuColumn, object,
  pairedMenu, restaurantLogo, restaurantTitle, rule, shape,
} from './graphic-collection-kit.js'

const art = {
  seoul: '/images/series-seoul.webp',
  diner: '/images/series-diner.webp',
  dinerPrint: '/images/series-diner-print.webp',
  bauhaus: '/images/series-bauhaus.webp',
}

const seoul = {
  background: '#171616', ink: '#faecd7', primary: '#ee5849', secondary: '#d5b9aa',
  accent: '#ee5849', onAccent: '#171616', muted: '#dfc5b5', rule: '#86564f', rowRule: '#543935',
  font: 'teko', display: 'teko', body: 'dm-sans', price: '#faecd7', categoryCase: 'uppercase', categoryTracking: .6,
}

const diner = {
  background: '#82d9d1', ink: '#342628', primary: '#a52339', secondary: '#225c59',
  accent: '#a52339', onAccent: '#fcf0d9', muted: '#5d4945', rule: '#a68372', price: '#a52339',
  font: 'dancing', display: 'barlow', heading: 'dm-sans', body: 'dm-sans', categoryCase: 'uppercase', categoryTracking: .5,
}

const bauhaus = {
  background: '#f1ebdd', ink: '#17191b', primary: '#2b40aa', secondary: '#b42d25',
  accent: '#17191b', onAccent: '#f1ebdd', muted: '#4d4b45', rule: '#8e8576', rowRule: '#a79f90',
  font: 'space-grotesk', display: 'space-grotesk', heading: 'space-grotesk', body: 'dm-sans',
  price: '#2739a3', categoryWeight: 700,
}

function headingSize(name, width, height, preferred, factor, lineHeight) {
  let size = preferred
  while (size > 18 && estimatedLines(name, width, size, factor) * size * lineHeight > height - 6) size -= 2
  return size
}

function typeScale(device, options) {
  if (device === 'mobile') return options[2]
  if (device === 'tablet') return options[1]
  return options[0]
}

function cityBars(objects, x, y, unit, color) {
  objects.push(
    shape('signal-roof', 'Trazo superior del rótulo', 'rectangle', x, y, unit * 3, unit / 4, color),
    shape('signal-left', 'Trazo izquierdo del rótulo', 'rectangle', x, y + unit / 2, unit / 4, unit, color),
    shape('signal-center', 'Cuadro del rótulo', 'rectangle', x + unit / 2, y + unit / 2, unit, unit, color),
    shape('signal-right', 'Trazo derecho del rótulo', 'rectangle', x + unit * 1.75, y + unit / 2, unit * 1.25, unit / 4, color),
    shape('signal-foot', 'Trazo inferior del rótulo', 'rectangle', x + unit * 1.75, y + unit * 1.25, unit * 1.25, unit / 4, color),
  )
}

const seoulLayouts = {
  desktop: { width: 1080, inset: 42, logo: 48, title: [42, 119, 500, 271, 144], cover: [570, 66, 468, 441], label: [103, 57, 97, 36], signal: [47, 419, 21], list: 563 },
  tablet: { width: 768, inset: 30, logo: 39, title: [29, 103, 331, 201, 99], cover: [388, 65, 350, 328], label: [82, 50, 80, 29], signal: [33, 331, 15], list: 439 },
  mobile: { width: 360, inset: 18, logo: 32, title: [18, 80, 312, 139, 89], cover: [18, 238, 324, 176], label: [270, 33, 70, 27], signal: [215, 422, 12], list: 467 },
}

function layoutSeoul(data, device) {
  const { width, inset, logo, title, cover, label, signal, list } = seoulLayouts[device]
  const [titleX, titleY, titleWidth, titleHeight, titlePreferred] = title
  const [photoX, photoY, photoWidth, photoHeight] = cover
  const [labelX, labelY, labelWidth, labelHeight] = label
  const titleSize = headingSize(data.restaurant.name, titleWidth, titleHeight, titlePreferred, .45, .88)
  const imageInset = device === 'mobile' ? 5 : 8
  const objects = [
    rule('top-rule', inset, typeScale(device, [31, 27, 17]), width - inset * 2, seoul.primary, 2),
    restaurantLogo(data, inset, typeScale(device, [54, 47, 32]), logo, seoul.ink),
    shape('menu-sign', 'Placa roja de carta', 'rectangle', labelX, labelY, labelWidth, labelHeight, seoul.primary),
    kindLabel('Carta', labelX + 2, labelY + 3, labelWidth - 4, labelHeight - 3, {
      font: 'teko', size: labelHeight * .9, color: seoul.onAccent, weight: 650, textCase: 'uppercase', align: 'center', lineHeight: .92,
    }),
    restaurantTitle(data, titleX, titleY, titleWidth, titleHeight, {
      font: seoul.font, size: titleSize, color: seoul.ink, weight: 700, textCase: 'uppercase', lineHeight: .88,
      letterSpacing: -titleSize * .016,
    }),
    shape('cover-outline', 'Marco rojo de la fotografía', 'rectangle', photoX, photoY, photoWidth, photoHeight, seoul.primary),
    image('cover', 'Fotografía de cocina callejera coreana', art.seoul, photoX + imageInset, photoY + imageInset,
      photoWidth - imageInset * 2, photoHeight - imageInset * 3, { alt: 'Cocina callejera coreana' }),
    rule('list-rule', inset, list - 17, width - inset * 2, seoul.primary),
  ]
  cityBars(objects, ...signal, seoul.primary)
  const options = {
    x: inset, y: list, width: device === 'mobile' ? width - inset * 2 : (width - inset * 2 - 28) / 2,
    style: seoul, heading: 'band', titleSize: typeScale(device, [30, 27, 23]), nameSize: device === 'desktop' ? 20 : 17,
    descriptionSize: device === 'desktop' ? 15 : 13, priceSize: device === 'desktop' ? 17 : 15, rowMin: 66, gap: 16,
  }
  const end = device === 'mobile' ? menuColumn(objects, data, data.categories, options) : pairedMenu(objects, data, options, width)
  emptyMenu(objects, data, end, width, seoul)
  const footerY = end + (data.categories.length ? 4 : 46)
  objects.push(rule('footer-rule', inset, footerY, width - inset * 2, seoul.rule), imprint(width, footerY + 15, seoul.muted))
  return { width, height: footerY + 46, objects }
}

function checker(objects, id, width, y, height) {
  objects.push(
    shape(`checker-paper-${id}`, 'Base de marfil del damero', 'rectangle', 0, y, width, height, diner.onAccent),
    object(`checker-tiles-${id}`, 'pattern', 'Damero negro y marfil', 0, y, width, height, { fill: '#1d2529' }, { variant: 'checker' }),
  )
}

const dinerLayouts = {
  desktop: { width: 1120, inset: 46, title: [213, 92, 694, 128, 100], sign: [206, 55, 708, 178], photo: [120, 225, 880, 350], list: 634 },
  tablet: { width: 768, inset: 30, title: [139, 89, 490, 86, 70], sign: [124, 55, 520, 133], photo: [75, 188, 618, 267], list: 510 },
  mobile: { width: 360, inset: 17, title: [32, 83, 296, 71, 55], sign: [18, 51, 324, 119], photo: [17, 175, 326, 184], list: 400 },
}

function layoutDiner(data, device) {
  const { width, inset, title, sign, photo, list } = dinerLayouts[device]
  const [tx, ty, tw, th, preferred] = title
  const [sx, sy, sw, sh] = sign
  const [px, py, pw, ph] = photo
  const logoSize = typeScale(device, [36, 32, 26])
  const stripe = device === 'mobile' ? 28 : 42
  const titleSize = headingSize(data.restaurant.name, tw, th, preferred, .53, 1.04)
  const labelWidth = typeScale(device, [115, 95, 78])
  const labelHeight = typeScale(device, [33, 29, 27])
  const labelY = py - labelHeight / 2
  const paper = diner.onAccent
  const photoGap = device === 'mobile' ? 4 : 8
  const artWidth = Math.round((pw - 20 - photoGap) * .54)
  const objects = [
    shape('sign-shadow', 'Canto rojo del rótulo', 'rectangle', sx + 3, sy + 5, sw, sh, diner.primary, { radius: 26 }),
    shape('sign-plate', 'Base de marfil del rótulo', 'rectangle', sx, sy, sw, sh, paper,
      { radius: 26, borderColor: diner.primary, borderWidth: 2 }),
    restaurantLogo(data, (width - logoSize) / 2, sy + 6, logoSize, diner.primary),
    restaurantTitle(data, tx, ty, tw, th, {
      font: diner.font, size: titleSize, color: diner.primary, weight: 700, align: 'center', lineHeight: 1.04,
    }),
    shape('illustration-outer', 'Canto turquesa de la ilustración', 'rectangle', px, py, pw, ph, '#285d5b', { radius: 27 }),
    shape('illustration-moulding', 'Moldura de marfil', 'rectangle', px + 2, py + 2, pw - 4, ph - 4, paper, { radius: 25 }),
    shape('illustration-inset', 'Marco de menta', 'rectangle', px + 6, py + 6, pw - 12, ph - 12, '#b3ddce', { radius: 22 }),
    shape('illustration-paper', 'Papel de la ilustración', 'rectangle', px + 10, py + 10, artWidth, ph - 20, '#f5e8cc', { radius: 17 }),
    image('cover', 'Ilustración de hamburguesa y malteada', art.dinerPrint, px + 10, py + 10, artWidth, ph - 20,
      { radius: 17, fit: 'contain', alt: 'Hamburguesa y malteada, ilustración de mostrador' }),
    image('diner-photo', 'Fotografía de hamburguesa y malteada', art.diner, px + 10 + artWidth + photoGap, py + 10,
      pw - 20 - artWidth - photoGap, ph - 20, { radius: 17, alt: 'Hamburguesa y malteada sobre fondo turquesa' }),
    shape('menu-badge', 'Rótulo rojo de carta', 'rectangle', (width - labelWidth) / 2, labelY, labelWidth, labelHeight, diner.primary, { radius: labelHeight / 2 }),
    kindLabel('Carta', (width - labelWidth) / 2, labelY + 4, labelWidth, labelHeight - 4, {
      font: 'barlow', size: labelHeight * .7, color: paper, weight: 700, align: 'center', textCase: 'uppercase', letterSpacing: 1,
    }),
  ]
  checker(objects, 'top', width, 0, stripe)
  if (device !== 'mobile') {
    const flourish = device === 'desktop' ? 33 : 22
    const midY = py - flourish - 18
    objects.push(
      shape('left-sign-flourish', 'Destello izquierdo del rótulo', 'diamond', inset + 9, midY, flourish, flourish, diner.primary),
      shape('right-sign-flourish', 'Destello derecho del rótulo', 'diamond', width - inset - flourish - 9, midY, flourish, flourish, diner.primary),
    )
  }
  const catalog = []
  const listingInset = inset + (device === 'mobile' ? 12 : 27)
  const options = {
    x: listingInset, y: list,
    width: device === 'mobile' ? width - listingInset * 2 - 10 : (width - listingInset * 2 - (device === 'tablet' ? 22 : 46)) / 2,
    style: diner, heading: 'rule', titleSize: typeScale(device, [31, 28, 24]), nameSize: device === 'desktop' ? 20 : 17,
    descriptionSize: device === 'desktop' ? 15 : 13, priceSize: device === 'desktop' ? 17 : 15, rowMin: 64, gap: 18,
  }
  const end = device === 'mobile' ? menuColumn(catalog, data, data.categories, options) : pairedMenu(catalog, data, options, width)
  emptyMenu(catalog, data, end, width, diner)
  const footerY = end + (data.categories.length ? 2 : 43)
  const frameY = list - 19
  objects.push(
    shape('list-paper', 'Papel marfil de la carta', 'rectangle', inset, frameY, width - inset * 2, footerY - frameY + 39,
      paper, { radius: 13, borderColor: diner.secondary, borderWidth: 1 }),
    ...catalog,
    imprint(width, footerY + 9, diner.muted),
  )
  checker(objects, 'bottom', width, footerY + 56, stripe)
  return { width, height: footerY + 56 + stripe, objects }
}

const bauhausLayouts = {
  desktop: { width: 1080, inset: 42, text: [42, 144, 530, 231, 112], symbol: [470, 43, 58], cover: [599, 83, 439, 405], list: 543 },
  tablet: { width: 768, inset: 28, text: [28, 126, 338, 175, 75], symbol: [300, 39, 47], cover: [390, 72, 350, 292], list: 418 },
  mobile: { width: 360, inset: 18, text: [18, 89, 234, 111, 54], symbol: [253, 47, 43], cover: [18, 214, 324, 186], list: 448 },
}

function colorModules(objects, x, y, unit) {
  objects.push(
    shape('module-circle', 'Círculo rojo', 'ellipse', x, y, unit, unit, bauhaus.secondary),
    shape('module-square', 'Cuadrado amarillo', 'rectangle', x + unit, y, unit, unit, '#edbe35'),
    shape('module-base', 'Rectángulo azul', 'rectangle', x, y + unit, unit * 2, unit * .64, bauhaus.primary),
  )
}

function indexSections(objects, data, categories, options) {
  const { x, width, y, titleSize } = options
  let top = y
  for (const [index, category] of categories.entries()) {
    const color = [bauhaus.secondary, bauhaus.primary, '#bf8e12'][index % 3]
    const unit = Math.round(titleSize * .6)
    objects.push(shape(`section-module-${category.id}`, 'Marca geométrica de la categoría',
      index % 3 === 1 ? 'ellipse' : 'rectangle', x, top + 4, unit, unit, color))
    top = menuColumn(objects, data, [category], {
      ...options, x: x + unit + 8, width: width - unit - 8, y: top, style: bauhaus, heading: 'rule',
    })
  }
  return top
}

function layoutBauhaus(data, device) {
  const { width, inset, text: title, symbol, cover, list } = bauhausLayouts[device]
  const [tx, ty, tw, th, preferred] = title
  const [px, py, pw, ph] = cover
  const isMobile = device === 'mobile'
  const titleSize = headingSize(data.restaurant.name, tw, th, preferred, .56, .95)
  const lineY = typeScale(device, [31, 26, 18])
  const markSize = typeScale(device, [42, 36, 28])
  const objects = [
    rule('datum', inset, lineY, width - inset * 2, bauhaus.ink, 2),
    restaurantLogo(data, inset, lineY + 16, markSize, bauhaus.ink),
    kindLabel('Carta', inset + markSize + 11, lineY + markSize * .49 + 12, 110, 24, {
      font: bauhaus.font, size: typeScale(device, [21, 18, 14]), color: bauhaus.ink, weight: 700,
    }),
    restaurantTitle(data, tx, ty, tw, th, {
      font: bauhaus.font, size: titleSize, color: bauhaus.ink, weight: 700, lineHeight: .95, letterSpacing: -titleSize * .036,
    }),
    shape('photo-carriage', 'Franja amarilla detrás de la fotografía', 'rectangle', px, py, pw, ph, '#edbe35'),
    image('cover', 'Composición culinaria geométrica', art.bauhaus, px, py, pw - (isMobile ? 11 : 18), ph,
      { alt: 'Plato presentado sobre una composición de color' }),
    rule('section-datum', inset, list - 25, width - inset * 2, bauhaus.ink, 2),
  ]
  colorModules(objects, ...symbol)
  if (!isMobile) {
    const stripWidth = px - inset - 58
    const stripY = py + ph - (device === 'desktop' ? 42 : 26)
    objects.push(
      shape('hero-index', 'Contrapeso azul del encabezado', 'rectangle', inset, stripY, stripWidth, device === 'desktop' ? 42 : 26, bauhaus.primary),
      shape('hero-index-end', 'Tope rojo del encabezado', 'rectangle', inset + stripWidth, stripY, 15, device === 'desktop' ? 42 : 26, bauhaus.secondary),
    )
  }
  const options = {
    x: inset, y: list, width: isMobile ? width - inset * 2 : (width - inset * 2 - 42) / 2,
    titleSize: typeScale(device, [29, 25, 21]), nameSize: device === 'desktop' ? 20 : 17,
    descriptionSize: device === 'desktop' ? 15 : 13, priceSize: device === 'desktop' ? 17 : 15, rowMin: 66, gap: 13,
  }
  const half = Math.ceil(data.categories.length / 2)
  const end = isMobile
    ? indexSections(objects, data, data.categories, options)
    : Math.max(
      indexSections(objects, data, data.categories.slice(0, half), options),
      indexSections(objects, data, data.categories.slice(half), { ...options, x: width - inset - options.width }),
    )
  emptyMenu(objects, data, end, width, bauhaus)
  const footerY = end + (data.categories.length ? 5 : 45)
  objects.push(rule('footer-datum', inset, footerY, width - inset * 2, bauhaus.ink, 2), imprint(width, footerY + 13, bauhaus.muted, { align: 'left', inset }))
  return { width, height: footerY + 47, objects }
}

export const STREET_COLLECTION = [
  {
    id: 'seoul-street', name: 'Seoul Street', style: 'Cartel', cuisine: 'Coreana', color: seoul.background, orientation: 'Horizontal',
    description: 'Afiche urbano coreano de tinta negra, letras condensadas en crema y una fotografía enmarcada en rojo.',
    create: (data) => collectionDocument('seoul-street', 'Seoul Street', seoul, data, layoutSeoul),
  },
  {
    id: 'retro-diner', name: 'Retro Diner', style: 'Vintage', cuisine: 'Estadounidense', color: diner.background, orientation: 'Vertical',
    description: 'Menú de mostrador de los cincuenta con campo turquesa, rótulo rojo, letras manuscritas, damero e ilustración de diner.',
    create: (data) => collectionDocument('retro-diner', 'Retro Diner', diner, data, layoutDiner),
  },
  {
    id: 'bauhaus-kitchen', name: 'Bauhaus Kitchen', style: 'Geométrico', cuisine: 'Contemporánea', color: bauhaus.background, orientation: 'Horizontal',
    description: 'Cartel tipográfico de retícula asimétrica, geometrías primarias y una fotografía enmarcada por una franja amarilla.',
    create: (data) => collectionDocument('bauhaus-kitchen', 'Bauhaus Kitchen', bauhaus, data, layoutBauhaus),
  },
]
