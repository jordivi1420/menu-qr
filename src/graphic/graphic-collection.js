import { bound, emptyMenu, image, imprint, kindLabel, menuColumn, object, ornament, pairedMenu, restaurantLogo, restaurantTitle, rule, shape, text, legacyCollectionDocument as document } from './graphic-collection-kit.js'
import { BODEGA_TEMPLATE } from './graphic-bodega.js'
import { HOUSE_COLLECTION } from './graphic-house-collection.js'
import { STREET_COLLECTION } from './graphic-street-collection.js'
import { TERROIR_COLLECTION } from './graphic-terroir-collection.js'
import { GRAPHIC_EDITIONS } from './graphic-editions.js'
import { MARGARITA_TEMPLATE } from './graphic-margarita.js'

const art = {
  sushi: '/images/graphic-japanese-noir.webp',
  koi: '/images/graphic-koi.webp',
  burger: '/images/graphic-urban-burger.webp',
  bistro: '/images/graphic-french-bistro.webp',
  herbs: '/images/graphic-bistro-herbs.webp',
  pizza: '/images/cover-pizza.webp',
  grill: '/images/cover-grill.webp',
  coast: '/images/hero.webp',
  latte: '/images/graphic-coffee-latte.webp',
  coldBrew: '/images/graphic-coffee-coldbrew.webp',
  cappuccino: '/images/graphic-coffee-cappuccino.webp',
  palm: '/images/graphic-tropical-palm.webp',
  hibiscus: '/images/jamaica.webp',
  limeade: '/images/limonada.webp',
  pastry: '/images/cover-pastry.webp',
  bonbon: '/images/cocadas.webp',
  cocktail: '/images/cover-cocktails.webp',
  editorial: '/images/portada-luxury.webp',
  tacos: '/images/cover-tacos.webp',
  paper: '/images/graphic-paper.webp',
}

const noir = {
  background: '#101212', ink: '#f8f0df', primary: '#e7b97b', secondary: '#ceba9d', accent: '#f08d78',
  onAccent: '#101212', muted: '#d4c5ad', rule: '#76604c', display: 'cinzel', categoryTracking: .5, categoryWeight: 650,
}

function japaneseNoir(data) {
  const emptySpace = data.categories.length ? 0 : 36
  const desktop = [
    shape('photo-edge', 'Panel bermellón', 'rectangle', 539, 48, 430, 476, '#8b2825'),
    image('cover', 'Fotografía editorial de sushi', art.sushi, 555, 66, 397, 476),
    ornament('cover-corners', 'Esquinas de cobre', 'frame', 540, 51, 425, 502, '#c28559'),
    shape('seal', 'Sello bermellón', 'ellipse', 65, 55, 48, 48, '#a43c36'),
    restaurantLogo(data, 71, 61, 36, '#ffdfb4'),
    restaurantTitle(data, 62, 129, 470, 166, { font: 'cinzel', size: 75, weight: 650, color: noir.ink, lineHeight: .96 }),
    kindLabel('Carta', 69, 328, 235, 37, { font: 'dm-sans', size: 21, weight: 600, color: noir.primary, textCase: 'uppercase', letterSpacing: 5 }),
    image('koi', 'Grabado japonés de una carpa koi', art.koi, 285, 315, 220, 210, { fit: 'contain', opacity: .91 }),
    ornament('wave-field', 'Ondas geométricas doradas', 'waves', 66, 432, 205, 74, '#b18b62', { opacity: .72 }),
    rule('menu-rule', 64, 580, 888, '#896851', 1),
  ]
  const end = pairedMenu(desktop, data, { x: 64, y: 616, width: 418, style: noir, heading: 'rule', titleSize: 28, nameSize: 20, descriptionSize: 15, rowMin: 74, gap: 25 }, 1016)
  emptyMenu(desktop, data, end, 1016, noir)
  desktop.push(imprint(1016, end + emptySpace + 18, noir.muted))

  const mobile = [
    shape('seal', 'Sello bermellón', 'ellipse', 292, 26, 40, 40, '#a43c36'),
    restaurantLogo(data, 297, 31, 30, '#ffdfb4'),
    restaurantTitle(data, 22, 34, 269, 104, { font: 'cinzel', size: 45, weight: 650, color: noir.ink, lineHeight: .96 }),
    kindLabel('Carta', 24, 135, 154, 22, { font: 'dm-sans', size: 14, weight: 650, color: noir.primary, textCase: 'uppercase', letterSpacing: 3 }),
    shape('photo-edge', 'Panel bermellón', 'rectangle', 22, 172, 314, 195, '#8b2825'),
    image('cover', 'Fotografía editorial de sushi', art.sushi, 27, 177, 306, 198),
    ornament('cover-corners', 'Esquinas de cobre', 'frame', 21, 171, 317, 211, '#c28559'),
    image('koi', 'Grabado japonés de una carpa koi', art.koi, 236, 305, 90, 92, { fit: 'contain', opacity: .92 }),
    ornament('wave-field', 'Ondas geométricas doradas', 'waves', 25, 391, 134, 39, '#b18b62', { opacity: .72 }),
    rule('menu-rule', 24, 436, 312, '#896851'),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 24, y: 457, width: 312, style: noir, heading: 'rule', titleSize: 22, nameSize: 17, descriptionSize: 13, priceSize: 15, rowMin: 63, gap: 19 })
  emptyMenu(mobile, data, mobileEnd, 360, noir)
  mobile.push(imprint(360, mobileEnd + emptySpace + 14, noir.muted))
  return document('japanese-noir', 'Japanese Noir', { ...noir, font: 'cinzel' },
    { width: 1016, height: end + emptySpace + 64, objects: desktop }, { width: 360, height: mobileEnd + emptySpace + 54, objects: mobile })
}

const urban = {
  background: '#ffbf29', ink: '#1c1e18', primary: '#942b13', secondary: '#46331d', accent: '#1b1e1a', onAccent: '#ffe16a',
  muted: '#4d3724', rule: '#815015', display: 'teko', heading: 'barlow', priceFont: 'barlow', price: '#6d250e',
  categoryWeight: 700, categoryTracking: .75, categoryCase: 'uppercase', rowRule: '#b88425',
}

function urbanBurger(data) {
  const emptySpace = data.categories.length ? 0 : 36
  const desktop = [
    shape('ink-panel', 'Plano diagonal de tinta', 'rectangle', 431, -26, 575, 532, '#25251e', { rotation: -8 }),
    shape('circle', 'Disco tipográfico rojo', 'ellipse', 757, 53, 153, 153, '#db4c26'),
    rule('line-top', 57, 60, 235, '#211e17', 6),
    restaurantLogo(data, 333, 36, 62),
    restaurantTitle(data, 52, 105, 382, 230, { font: 'teko', size: 107, weight: 700, color: urban.ink, lineHeight: .86, textCase: 'uppercase', letterSpacing: -1 }),
    kindLabel('Carta', 57, 356, 282, 60, { font: 'teko', size: 48, weight: 700, color: '#7c2a15', textCase: 'uppercase', letterSpacing: 2.5 }),
    image('cover', 'Hamburguesa recortada sobre la composición', art.burger, 395, 60, 577, 490, { fit: 'contain' }),
    rule('menu-rule', 55, 540, 901, '#28231b', 4),
  ]
  const end = pairedMenu(desktop, data, { x: 55, y: 565, width: 428, style: urban, heading: 'band', titleSize: 33, nameSize: 24, descriptionSize: 15, priceSize: 22, rowMin: 80, gap: 23 }, 1016)
  emptyMenu(desktop, data, end, 1016, urban)
  desktop.push(imprint(1016, end + emptySpace + 9, urban.ink, { align: 'left', inset: 55 }))

  const mobile = [
    shape('ink-panel', 'Plano diagonal de tinta', 'rectangle', -28, 137, 417, 208, '#25251e', { rotation: -6 }),
    shape('circle', 'Disco tipográfico rojo', 'ellipse', 245, 130, 88, 88, '#db4c26'),
    rule('line-top', 20, 27, 102, '#211e17', 4),
    restaurantLogo(data, 289, 21, 43),
    restaurantTitle(data, 18, 47, 324, 74, { font: 'teko', size: data.restaurant.name.length > 16 ? 39 : 50, weight: 700, color: urban.ink, lineHeight: .91, textCase: 'uppercase' }),
    image('cover', 'Hamburguesa recortada sobre la composición', art.burger, 37, 123, 287, 245, { fit: 'contain' }),
    kindLabel('Carta', 21, 363, 250, 42, { font: 'teko', size: 30, weight: 700, color: '#7c2a15', textCase: 'uppercase', letterSpacing: 2 }),
    rule('menu-rule', 20, 405, 320, '#28231b', 3),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 20, y: 421, width: 320, style: urban, heading: 'band', titleSize: 25, nameSize: 21, descriptionSize: 13, priceSize: 19, rowMin: 69, gap: 18 })
  emptyMenu(mobile, data, mobileEnd, 360, urban)
  mobile.push(imprint(360, mobileEnd + emptySpace + 12, urban.ink, { align: 'left', inset: 20 }))
  return document('urban-burger', 'Urban Burger', { ...urban, font: 'teko' },
    { width: 1016, height: end + emptySpace + 59, objects: desktop }, { width: 360, height: mobileEnd + emptySpace + 57, objects: mobile })
}

const bistro = {
  background: '#f4ead8', ink: '#34231f', primary: '#73343f', secondary: '#625145', accent: '#73343f',
  onAccent: '#fff6e9', muted: '#655449', rule: '#977e69', display: 'playfair', heading: 'playfair',
  body: 'dm-sans', priceFont: 'playfair', categoryWeight: 600, categoryTracking: .3,
}

function frenchBistro(data) {
  const desktop = [
    image('herbs', 'Grabado botánico de hierbas', art.herbs, 757, 57, 127, 108, { fit: 'contain', rotation: -13 }),
    restaurantLogo(data, 56, 61, 50),
    restaurantTitle(data, 86, 96, 744, 102, { font: 'playfair', size: 77, weight: 600, lineHeight: 1.05, color: bistro.primary, align: 'center' }),
    kindLabel('Carta', 280, 211, 356, 30, { font: 'cormorant', size: 25, italic: true, color: bistro.muted, align: 'center', letterSpacing: 2.5 }),
    rule('header-rule-left', 90, 272, 321, '#96725f'),
    rule('header-rule-right', 505, 272, 321, '#96725f'),
    ornament('header-rule', 'Filete editorial con rombo', 'rules', 415, 259, 86, 25, '#96725f'),
    shape('photo-mat', 'Paspartú marfil', 'rectangle', 555, 311, 283, 385, '#dfc8ac'),
    image('cover', 'Mesa de bistró con steak frites', art.bistro, 566, 322, 261, 362),
    rule('photo-filete', 566, 708, 261, '#a1846c'),
  ]
  const first = menuColumn(desktop, data, data.categories.slice(0, 2), { x: 83, y: 312, width: 440, style: bistro, titleSize: 27, nameSize: 20, descriptionSize: 14, rowMin: 67, gap: 21 })
  const footMenu = Math.max(first + 12, 751)
  const remaining = { ...data, categories: data.categories.slice(2) }
  const end = pairedMenu(desktop, remaining, { x: 83, y: footMenu, width: 342, style: bistro, titleSize: 25, nameSize: 18, descriptionSize: 14, rowMin: 62, gap: 21 }, 916)
  emptyMenu(desktop, data, 312, 916, bistro)
  desktop.unshift(
    image('paper', 'Papel de fibras suaves', art.paper, 0, 0, 916, end + 82, { opacity: .26 }),
    ornament('page-frame', 'Marco doble borgoña', 'frame', 29, 29, 858, end + 29, '#81555a'),
  )
  desktop.push(imprint(916, end + 14, bistro.muted))

  const mobile = [
    image('herbs', 'Grabado botánico de hierbas', art.herbs, 139, 26, 82, 57, { fit: 'contain', rotation: -12 }),
    restaurantLogo(data, 281, 28, 43),
    restaurantTitle(data, 23, 95, 314, 81, { font: 'playfair', size: 41, weight: 600, lineHeight: 1.03, color: bistro.primary, align: 'center' }),
    kindLabel('Carta', 23, 168, 314, 23, { font: 'cormorant', size: 20, italic: true, color: bistro.muted, align: 'center', letterSpacing: 1.6 }),
    rule('header-rule-left', 36, 204, 122, '#96725f'),
    rule('header-rule-right', 202, 204, 122, '#96725f'),
    ornament('header-rule', 'Filete editorial con rombo', 'rules', 160, 198, 40, 12, '#96725f'),
    shape('photo-mat', 'Paspartú marfil', 'rectangle', 34, 219, 292, 155, '#dfc8ac'),
    image('cover', 'Mesa de bistró con steak frites', art.bistro, 40, 225, 280, 143),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 30, y: 395, width: 300, style: bistro, titleSize: 23, nameSize: 17, descriptionSize: 13, priceSize: 15, rowMin: 63, gap: 20 })
  emptyMenu(mobile, data, 395, 360, bistro)
  mobile.unshift(
    image('paper', 'Papel de fibras suaves', art.paper, 0, 0, 360, mobileEnd + 61, { opacity: .25 }),
    ornament('page-frame', 'Marco doble borgoña', 'frame', 11, 11, 338, mobileEnd + 39, '#81555a'),
  )
  mobile.push(imprint(360, mobileEnd + 12, bistro.muted))
  return document('french-bistro', 'French Bistro', { ...bistro, font: 'playfair' },
    { width: 916, height: end + 82, objects: desktop }, { width: 360, height: mobileEnd + 61, objects: mobile })
}

function finish(id, name, palette, data, desktop, mobile, ends) {
  const [width, desktopEnd, mobileEnd] = ends
  const emptySpace = data.categories.length ? 0 : 36
  emptyMenu(desktop, data, desktopEnd, width, palette)
  emptyMenu(mobile, data, mobileEnd, 360, palette)
  desktop.push(imprint(width, desktopEnd + emptySpace + 15, palette.muted))
  mobile.push(imprint(360, mobileEnd + emptySpace + 13, palette.muted))
  return document(id, name, palette, { width, height: desktopEnd + emptySpace + 65, objects: desktop },
    { width: 360, height: mobileEnd + emptySpace + 55, objects: mobile })
}

const italian = {
  background: '#f2ead3', ink: '#28301d', primary: '#426138', secondary: '#843b34', muted: '#514c37',
  accent: '#7c352e', onAccent: '#fff8e9', rule: '#8a875d', display: 'cormorant', heading: 'playfair', font: 'cormorant',
}

function italianHeritage(data) {
  const desktop = [
    image('stock', 'Papel de la carta italiana', art.paper, 0, 0, 1260, 800, { opacity: .26 }),
    shape('book-spine', 'Lomo verde', 'rectangle', 0, 0, 41, 820, '#38512f'),
    shape('rubric', 'Banda terracota', 'rectangle', 40, 0, 7, 820, '#913f35'),
    restaurantLogo(data, 1075, 43, 64),
    restaurantTitle(data, 89, 87, 1035, 111, { font: 'cormorant', size: 92, weight: 650, color: italian.ink, lineHeight: 1 }),
    kindLabel('Carta', 97, 203, 253, 41, { font: 'cormorant', size: 31, italic: true, color: italian.accent, letterSpacing: 2 }),
    ornament('olive', 'Olivo grabado', 'botanical', 873, 178, 250, 75, '#566c42', { rotation: -7 }),
    rule('strada', 94, 258, 1090, '#877c53'),
    shape('photo-mat', 'Paspartú verde', 'rectangle', 94, 295, 390, 374, '#71805a'),
    image('cover', 'Pizza artesanal sobre piedra clara', art.pizza, 101, 302, 376, 360),
  ]
  const menu = { x: 524, y: 293, width: 306, style: italian, titleSize: 25, nameSize: 17, descriptionSize: 13, priceSize: 15, rowMin: 65, gap: 18 }
  const end = Math.max(697, menuColumn(desktop, data, data.categories.filter((_, i) => i % 2 === 0), menu),
    menuColumn(desktop, data, data.categories.filter((_, i) => i % 2 === 1), { ...menu, x: 872 }))
  desktop[0].height = end + 65
  const mobile = [
    shape('book-spine', 'Lomo verde', 'rectangle', 0, 0, 10, 340, '#38512f'),
    shape('rubric', 'Banda terracota', 'rectangle', 10, 0, 3, 340, '#913f35'),
    restaurantLogo(data, 284, 23, 40),
    restaurantTitle(data, 28, 48, 304, 99, { font: 'cormorant', size: 54, weight: 650, color: italian.ink, lineHeight: .93 }),
    kindLabel('Carta', 30, 139, 120, 36, { font: 'cormorant', size: 25, italic: true, color: italian.accent }),
    ornament('olive', 'Olivo grabado', 'botanical', 219, 133, 99, 39, '#566c42'),
    shape('photo-mat', 'Paspartú verde', 'rectangle', 26, 177, 308, 158, '#71805a'),
    image('cover', 'Pizza artesanal sobre piedra clara', art.pizza, 31, 182, 298, 148),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 27, y: 359, width: 306, style: italian, titleSize: 24, nameSize: 17, descriptionSize: 13, priceSize: 15, rowMin: 64, gap: 18 })
  return finish('italian-heritage', 'Italian Heritage', italian, data, desktop, mobile, [1260, end, mobileEnd])
}

const steakhouse = {
  background: '#201610', ink: '#fff5e4', primary: '#e3ae7e', secondary: '#d7b79e', muted: '#dcc6b3',
  accent: '#d9a574', onAccent: '#24180f', rule: '#8b6248', display: 'playfair', heading: 'cormorant', body: 'dm-sans', font: 'playfair',
}

function goldenSteakhouse(data) {
  const desktop = [
    image('cover', 'Corte de carne a la parrilla', art.grill, 0, 0, 1040, 472, { brightness: 74, cropY: 51 }),
    shape('hero-shadow', 'Plano de tinta sobre la foto', 'rectangle', 43, 233, 688, 201, '#241810', { opacity: .93 }),
    ornament('iron-edge', 'Borde de cobre', 'frame', 53, 243, 668, 181, '#c28e62'),
    restaurantLogo(data, 707, 41, 52, '#f5d3aa'),
    restaurantTitle(data, 79, 274, 610, 112, { font: 'playfair', size: 64, weight: 600, color: steakhouse.primary, lineHeight: 1.04 }),
    kindLabel('Carta', 80, 387, 341, 27, { font: 'dm-sans', size: 17, weight: 650, letterSpacing: 3.3, color: steakhouse.ink, textCase: 'uppercase' }),
    rule('copper-band', 0, 472, 1040, '#b87c51', 4),
  ]
  const end = pairedMenu(desktop, data, { x: 63, y: 508, width: 432, style: steakhouse, titleSize: 30, nameSize: 22, descriptionSize: 15, priceSize: 17, rowMin: 74, gap: 23, photos: 47 }, 1040)
  const mobile = [
    image('cover', 'Corte de carne a la parrilla', art.grill, 0, 0, 360, 243, { brightness: 82 }),
    shape('hero-shadow', 'Plano de tinta sobre la foto', 'rectangle', 18, 154, 324, 142, '#241810', { opacity: .97 }),
    ornament('iron-edge', 'Borde de cobre', 'frame', 23, 160, 314, 130, '#c28e62'),
    restaurantLogo(data, 279, 169, 36, '#f5d3aa'),
    restaurantTitle(data, 33, 188, 283, 69, { font: 'playfair', size: 37, weight: 600, color: steakhouse.primary, lineHeight: 1.04 }),
    kindLabel('Carta', 34, 260, 214, 19, { font: 'dm-sans', size: 12, weight: 700, letterSpacing: 2.5, color: steakhouse.ink, textCase: 'uppercase' }),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 23, y: 327, width: 314, style: steakhouse, titleSize: 23, nameSize: 19, descriptionSize: 13, priceSize: 15, rowMin: 68, gap: 19, photos: 40 })
  return finish('golden-steakhouse', 'Golden Steakhouse', steakhouse, data, desktop, mobile, [1040, end, mobileEnd])
}

const mediterranean = {
  background: '#f4edda', ink: '#133747', primary: '#1b5c74', secondary: '#52636a', muted: '#46565b',
  accent: '#25627a', onAccent: '#fffaf0', rule: '#66929b', display: 'fraunces', heading: 'fraunces', font: 'fraunces',
}

function mediterraneanCoast(data) {
  const desktop = [
    shape('sea-rail', 'Franja azul costera', 'rectangle', 0, 0, 416, 983, '#1a5a71'),
    image('cover', 'Pargo frito y limón sobre vajilla artesanal', art.coast, 28, 32, 358, 615, { cropX: 65, filter: 'cool' }),
    ornament('tide', 'Ondas en tinta arena', 'waves', 63, 687, 267, 83, '#d7c399'),
    restaurantLogo(data, 890, 38, 61),
    restaurantTitle(data, 465, 84, 502, 136, { font: 'fraunces', size: 66, weight: 630, color: mediterranean.ink, lineHeight: .99 }),
    kindLabel('Carta', 467, 224, 224, 27, { font: 'dm-sans', size: 17, weight: 650, letterSpacing: 3, color: mediterranean.accent, textCase: 'uppercase' }),
  ]
  const end = Math.max(760, menuColumn(desktop, data, data.categories, { x: 467, y: 281, width: 484, style: mediterranean, titleSize: 26, nameSize: 20, descriptionSize: 14, rowMin: 63, gap: 17 }))
  desktop[0].height = end + 65
  const mobile = [
    shape('sea-rail', 'Franja azul costera', 'rectangle', 0, 0, 360, 228, '#1a5a71'),
    image('cover', 'Pargo frito y limón sobre vajilla artesanal', art.coast, 13, 13, 334, 197, { cropX: 60, filter: 'cool' }),
    ornament('tide', 'Ondas en tinta arena', 'waves', 228, 187, 101, 46, '#f0d4a5'),
    restaurantLogo(data, 284, 246, 44),
    restaurantTitle(data, 24, 249, 251, 90, { font: 'fraunces', size: 43, weight: 630, color: mediterranean.ink, lineHeight: .99 }),
    kindLabel('Carta', 25, 340, 148, 19, { font: 'dm-sans', size: 13, weight: 650, letterSpacing: 2, color: mediterranean.accent, textCase: 'uppercase' }),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 24, y: 381, width: 312, style: mediterranean, titleSize: 23, nameSize: 17, descriptionSize: 13, priceSize: 15, rowMin: 62, gap: 17 })
  return finish('mediterranean-coast', 'Mediterranean Coast', mediterranean, data, desktop, mobile, [1010, end, mobileEnd])
}

const coffee = {
  background: '#efcfab', ink: '#3d2219', primary: '#764730', secondary: '#593829', muted: '#573829',
  accent: '#743a27', onAccent: '#fff5e4', rule: '#a57757', display: 'playfair', heading: 'dm-sans', body: 'dm-sans', font: 'dancing',
}

function coffeeHouse(data) {
  const desktop = [
    image('paper', 'Papel tostado', art.paper, 0, 0, 1260, 870, { opacity: .48, brightness: 88, filter: 'warm' }),
    restaurantLogo(data, 85, 50, 50),
    restaurantTitle(data, 76, 105, 405, 185, { font: 'dancing', size: 95, weight: 700, lineHeight: .83, color: coffee.ink }),
    kindLabel('Carta', 86, 273, 268, 40, { font: 'playfair', size: 28, weight: 600, textCase: 'uppercase', letterSpacing: 2, color: coffee.accent }),
    rule('short-rule', 86, 327, 168, '#82563a', 2),
  ]
  const opts = { x: 491, y: 68, width: 317, style: coffee, titleSize: 25, nameSize: 17, descriptionSize: 13, priceSize: 15, rowMin: 62, gap: 17 }
  const dishesEnd = Math.max(menuColumn(desktop, data, data.categories.filter((_, i) => i % 2 === 0), opts),
    menuColumn(desktop, data, data.categories.filter((_, i) => i % 2 === 1), { ...opts, x: 865 }))
  const stillLifeY = Math.max(374, dishesEnd - 15)
  desktop[0].height = stillLifeY + 344
  desktop.push(
    shape('shelf', 'Mostrador de papel crema', 'rectangle', 0, stillLifeY + 174, 1260, 142, '#f8e7c9'),
    image('latte', 'Latte helado recortado', art.latte, 106, stillLifeY + 18, 255, 249, { fit: 'contain' }),
    image('coldbrew', 'Café frío en vaso alto', art.coldBrew, 494, stillLifeY - 12, 240, 283, { fit: 'contain' }),
    image('cappuccino', 'Cappuccino con arte latte', art.cappuccino, 860, stillLifeY + 62, 306, 218, { fit: 'contain' }),
  )
  const mobile = [
    image('paper', 'Papel tostado', art.paper, 0, 0, 360, 338, { opacity: .45, brightness: 88, filter: 'warm' }),
    restaurantLogo(data, 274, 24, 45),
    restaurantTitle(data, 22, 48, 309, 76, { font: 'dancing', size: 54, weight: 700, color: coffee.ink, lineHeight: .94 }),
    kindLabel('Carta', 24, 125, 142, 25, { font: 'playfair', size: 17, weight: 650, textCase: 'uppercase', letterSpacing: 1.6, color: coffee.accent }),
    shape('shelf', 'Mostrador de papel crema', 'rectangle', 0, 244, 360, 76, '#f8e7c9'),
    image('latte', 'Latte helado recortado', art.latte, 9, 163, 112, 132, { fit: 'contain' }),
    image('coldbrew', 'Café frío en vaso alto', art.coldBrew, 112, 146, 128, 155, { fit: 'contain' }),
    image('cappuccino', 'Cappuccino con arte latte', art.cappuccino, 217, 202, 139, 102, { fit: 'contain' }),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 23, y: 344, width: 314, style: coffee, titleSize: 22, nameSize: 17, descriptionSize: 13, priceSize: 15, rowMin: 62, gap: 17 })
  return finish('coffee-house', 'Coffee House', coffee, data, desktop, mobile, [1260, stillLifeY + 279, mobileEnd])
}

const caribbean = {
  background: '#f2edce', ink: '#213c2d', primary: '#2d6045', secondary: '#773342', muted: '#4b5540',
  accent: '#8a3a44', onAccent: '#fff3dd', rule: '#879775', display: 'fraunces', heading: 'fraunces', font: 'fraunces',
}

function tropicalCaribbean(data) {
  const desktop = [
    shape('island', 'Plano de color de costa', 'rectangle', 0, 0, 1016, 381, '#204e38'),
    shape('sun-disc', 'Disco coral', 'ellipse', 734, 32, 219, 219, '#ce7652'),
    image('drink-hibiscus', 'Agua de jamaica con hielo y cítricos', art.hibiscus, 550, 119, 208, 278, { rotation: -7 }),
    image('drink-lime', 'Limonada de coco con lima', art.limeade, 766, 90, 206, 269, { rotation: 8 }),
    image('palm', 'Palmas tropicales recortadas', art.palm, 638, -18, 356, 187, { fit: 'contain', rotation: 10 }),
    restaurantLogo(data, 61, 45, 58, '#ffe2ab'),
    restaurantTitle(data, 55, 115, 502, 168, { font: 'fraunces', size: 80, weight: 650, color: '#fff2d1', lineHeight: .98 }),
    kindLabel('Carta', 61, 291, 219, 30, { font: 'dm-sans', size: 19, weight: 700, letterSpacing: 3, color: '#f3d297', textCase: 'uppercase' }),
  ]
  const end = pairedMenu(desktop, data, { x: 60, y: 445, width: 418, style: caribbean, heading: 'rule', titleSize: 29, nameSize: 19, descriptionSize: 14, rowMin: 72, gap: 23, photos: 46 }, 1016)
  const mobile = [
    shape('island', 'Plano de color de costa', 'rectangle', 0, 0, 360, 355, '#204e38'),
    shape('sun-disc', 'Disco coral', 'ellipse', 242, 132, 97, 97, '#ce7652'),
    restaurantLogo(data, 284, 25, 42, '#ffe2ab'),
    restaurantTitle(data, 24, 54, 278, 94, { font: 'fraunces', size: 44, weight: 650, color: '#fff2d1', lineHeight: .96 }),
    kindLabel('Carta', 26, 152, 139, 22, { font: 'dm-sans', size: 13, weight: 700, letterSpacing: 2, color: '#f3d297', textCase: 'uppercase' }),
    image('drink-hibiscus', 'Agua de jamaica con hielo y cítricos', art.hibiscus, 46, 197, 123, 155, { rotation: -7 }),
    image('drink-lime', 'Limonada de coco con lima', art.limeade, 174, 179, 131, 164, { rotation: 8 }),
    image('palm', 'Palmas tropicales recortadas', art.palm, 235, 117, 120, 75, { fit: 'contain', rotation: 9 }),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 24, y: 382, width: 312, style: caribbean, titleSize: 23, nameSize: 17, descriptionSize: 13, priceSize: 15, rowMin: 66, gap: 18, photos: 38 })
  return finish('tropical-caribbean', 'Tropical Caribbean', caribbean, data, desktop, mobile, [1016, end, mobileEnd])
}

const dessert = {
  background: '#f9e9ee', ink: '#492a40', primary: '#803c61', secondary: '#6f5262', muted: '#654655',
  accent: '#803c61', onAccent: '#fff5f6', rule: '#b3839f', display: 'playfair', heading: 'cormorant', font: 'playfair',
}

function dessertBoutique(data) {
  const desktop = [
    shape('pastry-paper', 'Paspartú rosa', 'rectangle', 64, 68, 368, 359, '#fff4f4', { rotation: -6 }),
    image('cover', 'Vitrina de repostería y fruta', art.pastry, 77, 83, 342, 329, { rotation: -6 }),
    shape('photo-overlap', 'Papel blanco sobre la fotografía', 'rectangle', 334, 250, 187, 199, '#fff3ef', { rotation: 8 }),
    image('small-photo', 'Cocadas doradas de la casa', art.bonbon, 344, 263, 167, 173, { rotation: 8 }),
    restaurantLogo(data, 821, 46, 46),
    restaurantTitle(data, 536, 111, 378, 163, { font: 'playfair', size: 66, weight: 600, color: dessert.ink, lineHeight: 1.07 }),
    kindLabel('Carta', 542, 294, 220, 29, { font: 'cormorant', size: 27, italic: true, color: dessert.accent, letterSpacing: 1.5 }),
    ornament('rose-rule', 'Rombo de repostería', 'rules', 535, 345, 180, 48, '#a77391'),
  ]
  const end = pairedMenu(desktop, data, { x: 62, y: 482, width: 385, style: dessert, titleSize: 28, nameSize: 22, descriptionSize: 14, rowMin: 68, gap: 20 }, 966)
  const mobile = [
    restaurantLogo(data, 283, 23, 46),
    restaurantTitle(data, 23, 48, 267, 96, { font: 'playfair', size: 43, weight: 600, color: dessert.ink, lineHeight: 1.03 }),
    kindLabel('Carta', 25, 147, 173, 29, { font: 'cormorant', size: 22, italic: true, color: dessert.accent }),
    shape('pastry-paper', 'Paspartú rosa', 'rectangle', 31, 186, 207, 173, '#fff4f4', { rotation: -6 }),
    image('cover', 'Vitrina de repostería y fruta', art.pastry, 38, 195, 193, 155, { rotation: -6 }),
    shape('photo-overlap', 'Papel blanco sobre la fotografía', 'rectangle', 214, 239, 107, 116, '#fff3ef', { rotation: 9 }),
    image('small-photo', 'Cocadas doradas de la casa', art.bonbon, 221, 247, 93, 100, { rotation: 9 }),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 26, y: 385, width: 308, style: dessert, titleSize: 23, nameSize: 19, descriptionSize: 13, priceSize: 15, rowMin: 64, gap: 19 })
  return finish('dessert-boutique', 'Dessert Boutique', dessert, data, desktop, mobile, [966, end, mobileEnd])
}

const deco = {
  background: '#112e29', ink: '#fff2d7', primary: '#e6c67e', secondary: '#c8c8a5', muted: '#d5d0b1',
  accent: '#e6c67e', onAccent: '#19332a', rule: '#9e8450', display: 'cinzel', heading: 'cormorant', font: 'cinzel',
}

function artDecoCocktail(data) {
  const desktop = [
    shape('arch', 'Cabecera esmeralda', 'rectangle', 57, 43, 866, 265, '#123f35'),
    ornament('arch-frame', 'Marco dorado de cabecera', 'frame', 66, 51, 848, 247, '#b69858'),
    restaurantLogo(data, 823, 80, 47, '#e8c975'),
    ornament('deco-top', 'Rombo Art Déco', 'deco', 356, 78, 268, 52, '#caad66'),
    restaurantTitle(data, 95, 137, 790, 98, { font: 'cinzel', size: 62, weight: 650, color: deco.ink, lineHeight: .98, align: 'center' }),
    kindLabel('Carta', 330, 222, 320, 27, { font: 'dm-sans', size: 16, weight: 650, color: deco.primary, letterSpacing: 5, align: 'center', textCase: 'uppercase' }),
    image('cover', 'Cocteles de cítricos en cristalería tallada', art.cocktail, 66, 329, 848, 188, { brightness: 89, cropY: 45 }),
    ornament('deco-menu', 'Remate geométrico Art Déco', 'deco', 352, 522, 276, 43, '#caad66'),
  ]
  const end = pairedMenu(desktop, data, { x: 66, y: 584, width: 386, style: deco, titleSize: 25, nameSize: 21, descriptionSize: 14, rowMin: 67, gap: 21, categoryAlign: 'center' }, 980)
  desktop.unshift(ornament('outer-frame', 'Marco dorado de la lámina', 'frame', 19, 19, 942, end + 30, '#9a814c'))
  const mobile = [
    shape('arch', 'Cabecera esmeralda', 'rectangle', 24, 23, 312, 174, '#123f35'),
    ornament('arch-frame', 'Marco dorado de cabecera', 'frame', 29, 28, 302, 164, '#b69858'),
    restaurantLogo(data, 287, 35, 37, '#e8c975'),
    ornament('deco-top', 'Rombo Art Déco', 'deco', 121, 40, 118, 33, '#caad66'),
    restaurantTitle(data, 39, 80, 282, 77, { font: 'cinzel', size: 34, weight: 650, color: deco.ink, lineHeight: 1.01, align: 'center' }),
    kindLabel('Carta', 61, 155, 238, 23, { font: 'dm-sans', size: 13, weight: 650, color: deco.primary, letterSpacing: 3, align: 'center', textCase: 'uppercase' }),
    image('cover', 'Cocteles de cítricos en cristalería tallada', art.cocktail, 25, 212, 310, 153, { brightness: 89, cropY: 45 }),
    ornament('deco-menu', 'Remate geométrico Art Déco', 'deco', 100, 370, 160, 30, '#caad66'),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 28, y: 419, width: 304, style: deco, titleSize: 21, nameSize: 19, descriptionSize: 13, priceSize: 15, rowMin: 64, gap: 18, categoryAlign: 'center' })
  mobile.unshift(ornament('outer-frame', 'Marco dorado de la lámina', 'frame', 10, 10, 340, mobileEnd + 33, '#9a814c'))
  return finish('art-deco-cocktail', 'Art Déco Cocktail', deco, data, desktop, mobile, [980, end, mobileEnd])
}

const editorial = {
  background: '#f8f6ef', ink: '#242622', primary: '#984230', secondary: '#555c54', muted: '#4f554c',
  accent: '#803426', onAccent: '#fff8ec', rule: '#a6a396', display: 'playfair', heading: 'dm-sans', font: 'playfair',
}

function minimalEditorial(data) {
  const desktop = [
    rule('press-line', 63, 64, 890, '#252821', 2),
    image('cover', 'Composición fotográfica de alta cocina', art.editorial, 720, 81, 233, 223, { filter: 'mono', cropX: 56 }),
    restaurantLogo(data, 635, 82, 50),
    restaurantTitle(data, 61, 104, 645, 172, { font: 'playfair', size: 98, weight: 570, color: editorial.ink, lineHeight: .9, letterSpacing: -2 }),
    kindLabel('Carta', 65, 276, 214, 29, { font: 'dm-sans', size: 17, weight: 700, color: editorial.accent, letterSpacing: 2.1, textCase: 'uppercase' }),
  ]
  const end = menuColumn(desktop, data, data.categories, { x: 65, y: 350, width: 888, style: editorial, titleSize: 33, nameSize: 20, descriptionSize: 15, rowMin: 62, gap: 21 })
  const mobile = [
    rule('press-line', 22, 29, 316, '#252821', 2),
    restaurantLogo(data, 286, 41, 43),
    restaurantTitle(data, 21, 81, 310, 116, { font: 'playfair', size: 54, weight: 570, color: editorial.ink, lineHeight: .96, letterSpacing: -1 }),
    kindLabel('Carta', 24, 201, 142, 20, { font: 'dm-sans', size: 13, weight: 700, color: editorial.accent, letterSpacing: 1.8, textCase: 'uppercase' }),
    image('cover', 'Composición fotográfica de alta cocina', art.editorial, 23, 230, 314, 126, { filter: 'mono', cropX: 56 }),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 23, y: 385, width: 314, style: editorial, titleSize: 25, nameSize: 17, descriptionSize: 13, priceSize: 15, rowMin: 65, gap: 19 })
  return finish('minimal-editorial', 'Minimal Editorial', editorial, data, desktop, mobile, [1016, end, mobileEnd])
}

const fiesta = {
  background: '#f8e9cb', ink: '#34231b', primary: '#a4314c', secondary: '#205a52', muted: '#5e4634',
  accent: '#a4314c', onAccent: '#fff5db', rule: '#ae775e', display: 'oswald', heading: 'oswald', font: 'oswald',
  categoryWeight: 700, categoryCase: 'uppercase', categoryTracking: .65,
}

function tileRow(x, y, count, step) {
  const paints = ['#efb740', '#a4314c', '#215a51', '#da7247']
  return Array.from({ length: count }, (_, i) => shape(`print-tile-${i + 1}`, 'Rombo de tinta estampada', 'diamond',
    x + step * i, y + (i % 2) * 4, step - 7, step - 7, paints[i % paints.length]))
}

function mexicanFiesta(data) {
  const desktop = [
    shape('ruby-banner', 'Color magenta de cartel', 'rectangle', 0, 0, 1024, 369, '#96304a'),
    shape('turquoise-frame', 'Marco turquesa de la foto', 'rectangle', 568, 45, 376, 358, '#1e655a', { rotation: 6 }),
    image('cover', 'Tacos de birria con cilantro y limón', art.tacos, 580, 56, 352, 337, { rotation: 6 }),
    ...tileRow(52, 41, 8, 30),
    restaurantLogo(data, 423, 38, 47, '#ffdfa2'),
    restaurantTitle(data, 52, 103, 488, 158, { font: 'oswald', size: 68, weight: 700, textCase: 'uppercase', color: '#fff2d6', lineHeight: .97 }),
    kindLabel('Carta', 56, 276, 245, 39, { font: 'oswald', size: 27, weight: 650, textCase: 'uppercase', letterSpacing: 2.4, color: '#ffdb88' }),
    rule('ink-rule', 55, 413, 911, '#96513c', 2),
  ]
  const end = pairedMenu(desktop, data, { x: 55, y: 443, width: 430, style: fiesta, heading: 'band', titleSize: 26, nameSize: 21, descriptionSize: 14, rowMin: 66, gap: 20 }, 1024)
  const mobile = [
    shape('ruby-banner', 'Color magenta de cartel', 'rectangle', 0, 0, 360, 306, '#96304a'),
    ...tileRow(21, 23, 7, 21),
    restaurantLogo(data, 291, 22, 39, '#ffdfa2'),
    restaurantTitle(data, 21, 65, 315, 68, { font: 'oswald', size: data.restaurant.name.length > 16 ? 33 : 42, weight: 700, textCase: 'uppercase', color: '#fff2d6', lineHeight: .97 }),
    kindLabel('Carta', 24, 136, 165, 28, { font: 'oswald', size: 19, weight: 650, textCase: 'uppercase', letterSpacing: 2, color: '#ffdb88' }),
    shape('turquoise-frame', 'Marco turquesa de la foto', 'rectangle', 41, 179, 281, 163, '#1e655a', { rotation: 5 }),
    image('cover', 'Tacos de birria con cilantro y limón', art.tacos, 48, 186, 267, 149, { rotation: 5 }),
    rule('ink-rule', 23, 363, 314, '#96513c', 2),
  ]
  const mobileEnd = menuColumn(mobile, data, data.categories, { x: 23, y: 379, width: 314, style: fiesta, heading: 'band', titleSize: 21, nameSize: 18, descriptionSize: 13, priceSize: 15, rowMin: 64, gap: 18 })
  return finish('mexican-fiesta', 'Mexican Fiesta', fiesta, data, desktop, mobile, [1024, end, mobileEnd])
}

export const GRAPHIC_COLLECTION = [
  MARGARITA_TEMPLATE,
  ...GRAPHIC_EDITIONS,
  ...STREET_COLLECTION,
  ...TERROIR_COLLECTION,
  ...HOUSE_COLLECTION,
  BODEGA_TEMPLATE,
  {
    id: 'japanese-noir', name: 'Japanese Noir', style: 'Editorial', cuisine: 'Japonesa', color: noir.background, orientation: 'Vertical',
    description: 'Tinta oscura, grabado de koi, fotografía lateral y dos columnas de precios con filetes de cobre.', create: japaneseNoir,
  },
  {
    id: 'urban-burger', name: 'Urban Burger', style: 'Cartel', cuisine: 'Hamburguesería', color: urban.background, orientation: 'Vertical',
    description: 'Un recorte fotográfico gigante, tinta en diagonal y tipografía condensada con acentos de mostaza.', create: urbanBurger,
  },
  {
    id: 'french-bistro', name: 'French Bistro', style: 'Clásico', cuisine: 'Francesa', color: bistro.background, orientation: 'Vertical',
    description: 'Marfil y borgoña, detalles botánicos y un menú de precios alineados que rodea una fotografía de bistró.', create: frenchBistro,
  },
  {
    id: 'italian-heritage', name: 'Italian Heritage', style: 'Clásico', cuisine: 'Italiana', color: italian.background, orientation: 'Horizontal',
    description: 'Una postal de trattoria en papel crema, con olivo ilustrado y precios compuestos frente a la fotografía.', create: italianHeritage,
  },
  {
    id: 'golden-steakhouse', name: 'Golden Steakhouse', style: 'Elegante', cuisine: 'Parrilla', color: steakhouse.background, orientation: 'Vertical',
    description: 'Una fotografía panorámica de parrilla, marco de cobre y dos columnas oscuras con fotografías de platos.', create: goldenSteakhouse,
  },
  {
    id: 'mediterranean-coast', name: 'Mediterranean Coast', style: 'Editorial', cuisine: 'Mediterránea', color: mediterranean.background, orientation: 'Vertical',
    description: 'Una fotografía vertical sobre azul de costa acompaña una carta de papel arena y filetes marinos.', create: mediterraneanCoast,
  },
  {
    id: 'coffee-house', name: 'Coffee House', style: 'Artesanal', cuisine: 'Cafetería', color: coffee.background, orientation: 'Horizontal',
    description: 'Letra caligráfica sobre papel tostado y una escena de cafetería construida con tres bebidas recortadas.', create: coffeeHouse,
  },
  {
    id: 'tropical-caribbean', name: 'Tropical Caribbean', style: 'Cartel', cuisine: 'Caribeña', color: caribbean.background, orientation: 'Vertical',
    description: 'Palmas recortadas, verde profundo y dos bebidas diagonales sobre una carta en tonos de costa.', create: tropicalCaribbean,
  },
  {
    id: 'dessert-boutique', name: 'Dessert Boutique', style: 'Editorial', cuisine: 'Repostería', color: dessert.background, orientation: 'Vertical',
    description: 'Una vitrina de fotografías superpuestas, papel rosa y serif delicada sobre una composición de dos columnas.', create: dessertBoutique,
  },
  {
    id: 'art-deco-cocktail', name: 'Art Déco Cocktail', style: 'Art Déco', cuisine: 'Bar y coctelería', color: deco.background, orientation: 'Vertical',
    description: 'Rombos dorados, geometría esmeralda y una franja fotográfica de cristalería entre listas simétricas.', create: artDecoCocktail,
  },
  {
    id: 'minimal-editorial', name: 'Minimal Editorial', style: 'Minimalista', cuisine: 'Restaurante', color: editorial.background, orientation: 'Vertical',
    description: 'Espacio blanco, título de gran formato y un recorte fotográfico en blanco y negro encima de un listado limpio.', create: minimalEditorial,
  },
  {
    id: 'mexican-fiesta', name: 'Mexican Fiesta', style: 'Cartel', cuisine: 'Mexicana', color: fiesta.background, orientation: 'Vertical',
    description: 'Una composición de magenta, azul verdoso y rombos estampados que enmarca una foto inclinada.', create: mexicanFiesta,
  },
]
