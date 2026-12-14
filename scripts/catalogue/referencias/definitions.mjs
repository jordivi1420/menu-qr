import { image, object, rule, shape, text } from '../../../src/graphic/graphic-collection-kit.js'

export const versionId = 'cartas-de-autor-v1'

const paper = (id, name, x, y, w, h, color, style) => shape(id, name, 'rectangle', x, y, w, h, color, style)
const patch = (id, name, x, y, w, h, color, style) => shape(id, name, 'ellipse', x, y, w, h, color, style)
const line = (id, x, y, w, color, weight) => rule(`cover-${id}`, x, y, w, color, weight)
const photo = (id, name, src, x, y, w, h, style) => image(id, name, src, x, y, w, h, { alt: name, ...style })
const art = (id, name, src, x, y, w, h, style) => image(id, name, src, x, y, w, h, { fit: 'contain', alt: '', ...style })
const section = (item, value) => ({ ...item, props: { ...item.props, section: value } })

function heading(x, y, w, h, style, rotation = 0) {
  const item = text('restaurant-name', 'Nombre del restaurante', 'Nombre del restaurante', x, y, w, h, {
    lineHeight: .98, weight: 780, ...style,
  }, { kind: 'restaurant', field: 'name' }, { semantic: 'heading', section: 'cover' })
  return { ...item, rotation }
}

const menus = [
  {
    id: 'snack-ilustrado', name: 'Snack Ilustrado', cuisine: 'Comida rápida', gastronomy: 'Internacional',
    description: 'Papel crema, siluetas amarillas y cuatro ilustraciones de una barra de snacks.',
    background: '#fff8e9', ink: '#2b2116', primary: '#70421e', secondary: '#e9b748', font: 'fraunces', effect: 'illustrated-snack',
    assets: ['soda', 'sandwich', 'burger', 'fries'],
    draw({ w, mobile, assets }) {
      const yellow = '#ffdfa0'
      const title = { font: 'fraunces', size: mobile ? 49 : 84, color: '#201812', weight: 860, align: 'center', textCase: 'uppercase', letterSpacing: -1 }
      const positions = mobile ? [
        ['soda', 'Lata de naranja', 26, 100, 54, 75, -8], ['sandwich', 'Sándwich ilustrado', 97, 111, 75, 58, -7],
        ['burger', 'Hamburguesa ilustrada', 185, 103, 72, 65, 6], ['fries', 'Papas ilustradas', 276, 98, 58, 73, 9],
      ] : [
        ['soda', 'Lata de naranja', 24, 49, w * .16, 154, -8], ['sandwich', 'Sándwich ilustrado', w * .782, 232, w * .184, 126, -8],
        ['burger', 'Hamburguesa ilustrada', 16, 294, w * .181, 148, 4], ['fries', 'Papas ilustradas', w * .80, 401, w * .16, 144, 8],
      ]
      const float = (id, layer) => !mobile && ['burger', 'fries'].includes(id) ? section(layer, 'catalog-foot') : layer
      const objects = [
        patch('cover-yellow-nw', 'Mancha amarilla superior', -w * .11, -72, w * .40, 156, yellow, { rotation: -17 }),
        patch('cover-yellow-ne', 'Mancha amarilla de esquina', w * .81, -36, w * .26, 106, yellow, { rotation: 22 }),
        ...positions.map(([id, name, x, y, width, height, rotation]) => float(id, patch(`patch-${id}`, `Mancha detrás de ${name.toLowerCase()}`,
          x - 10, y - 12, width + 20, height + 21, '#ffedbd', { rotation: rotation * 2 }))),
        ...positions.map(([id, name, x, y, width, height, rotation]) => float(id, art(id === 'soda' ? 'cover-soda' : `illustration-${id}`, name, assets[id], x, y, width, height, { rotation }))),
        heading(mobile ? 21 : w * .21, mobile ? 21 : 39, mobile ? w - 42 : w * .62, mobile ? 74 : 106, title),
      ]
      return { objects, start: mobile ? 193 : 169, x: mobile ? 22 : w * .205, width: mobile ? w - 44 : w * .565, body: mobile ? 229 : 402 }
    },
  },
  {
    id: 'vitrina-de-pasteleria', name: 'Vitrina de Pastelería', cuisine: 'Pastelería', gastronomy: 'Panadería y pastelería',
    description: 'Vitrina de tortas, marco de latón y composición editorial sobre marfil.',
    background: '#fffdf8', ink: '#30251e', primary: '#815438', secondary: '#b58b66', font: 'playfair', effect: 'pastry-frame',
    assets: ['cacao', 'almendra'],
    draw({ w, mobile, assets }) {
      const frameX = mobile ? 14 : w * .435
      const inset = mobile ? 32 : w * .481
      const frameW = w - frameX - (mobile ? 14 : 25)
      const start = mobile ? 280 : 216
      const body = mobile ? 230 : 310
      const depth = start + body + 16
      const outer = section(paper('cover-frame', 'Marco de latón', frameX, 15, frameW, depth - 15, 'transparent', {
        borderColor: '#a67a56', borderWidth: 1.5, radius: 6,
      }), 'catalog-frame')
      const inner = section(paper('cover-inset-frame', 'Filete interior', frameX + 5, 20, frameW - 10, depth - 25, 'transparent', {
        borderColor: '#b58b66', borderWidth: 1, radius: 3,
      }), 'catalog-frame')
      const gallery = mobile ? [
        photo('cover-cacao', 'Torta de chocolate sobre cerámica marfil', assets.cacao, 27, 30, 147, 122),
        photo('cover-almendra', 'Cheesecake de almendras', assets.almendra, 185, 30, 148, 122),
      ] : [
        photo('cover-cacao', 'Torta de chocolate sobre cerámica marfil', assets.cacao, 17, 22, w * .375, 224),
        section(photo('showcase-almendra', 'Cheesecake de almendras', assets.almendra, 17, 329, w * .375, 215), 'catalog-foot'),
      ]
      const width = w - inset - (mobile ? 32 : 56)
      return { start, x: inset, width, body, gutter: mobile ? 30 : 36, objects: [
        outer, inner, ...gallery,
        heading(inset, mobile ? 177 : 61, width, mobile ? 83 : 123, { font: 'playfair', size: mobile ? 43 : 64, color: '#241c17', weight: 710, letterSpacing: 1, textCase: 'uppercase', align: 'center' }),
        line('rule', inset, start - 12, width, '#b58b66', 1),
      ] }
    },
  },
  {
    id: 'brasa-urbana', name: 'Brasa Urbana', cuisine: 'Comida rápida', gastronomy: 'Estadounidense',
    description: 'Negro ahumado, amarillo encendido y medallones de hamburguesa, perro caliente y pizza.',
    background: '#151412', ink: '#fff5de', primary: '#ffc441', secondary: '#603617', font: 'barlow', effect: 'smoke-medallions',
    assets: ['burger', 'perro', 'pizza'],
    draw({ w, mobile, assets }) {
      const x = mobile ? 17 : w * .07
      const start = mobile ? 143 : 182
      const d = mobile ? 82 : w * .205
      const photoX = mobile ? 263 : w * .753
      const photoY = mobile ? 38 : 19
      const medallions = [
        { id: 'cover-burger', role: 'burger', label: 'Hamburguesa a la parrilla', y: photoY, frame: '#855021' },
        { id: 'medallion-perro', role: 'perro', label: 'Perro caliente con salsas', y: mobile ? 211 : 237, frame: '#594228' },
        { id: 'medallion-pizza', role: 'pizza', label: 'Pizza de pepperoni', y: mobile ? 341 : 422, frame: '#674a31' },
      ]
      const body = mobile ? 312 : 437
      const titleWidth = photoX - x - (mobile ? 16 : 30)
      const ink = section(paper('smoke-paper', 'Fondo carbón', 0, 0, w, start + body + 25, '#121211', { gradientColor: '#31291e' }), 'catalog-frame')
      return { start, x, width: photoX - x - (mobile ? 11 : 32), body, objects: [
        ink,
        paper('cover-gold-mark', 'Franja de mostaza', x, mobile ? 124 : 146, titleWidth * .78, mobile ? 6 : 11, '#d18113', { rotation: -2 }),
        ...medallions.flatMap(({ id, role, label, y, frame }) => [
          patch(`${id}-plate`, 'Fondo de medallón', photoX - 3, y - 3, d + 6, d + 6, frame, { borderColor: '#ffc441', borderWidth: 1 }),
          photo(id, label, assets[role], photoX, y, d, d, { radius: 1000, fit: role === 'burger' ? 'cover' : 'contain' }),
        ]),
        heading(x, mobile ? 22 : 44, titleWidth, mobile ? 101 : 112, { font: 'barlow', size: mobile ? 51 : 90,
          weight: 850, color: '#fff0d2', textCase: 'uppercase', lineHeight: .88 }),
        line('bottom', x, start - 5, titleWidth, '#ffc441', 1),
      ] }
    },
  },
  {
    id: 'cafe-trazado', name: 'Café Trazado', cuisine: 'Cafetería', gastronomy: 'Café y postres',
    description: 'Tinta azul, ilustraciones a mano y filetes de cuaderno sobre papel crema.',
    background: '#fff2e5', ink: '#123b73', primary: '#06438b', secondary: '#2461a9', font: 'caveat', effect: 'ink-cafe',
    assets: ['taza', 'copa'],
    draw({ w, mobile, assets }) {
      const x = mobile ? 23 : 42
      const start = mobile ? 153 : 207
      const body = mobile ? 244 : 257
      const cup = mobile ? 108 : 176
      const width = w - x * 2
      const titleX = x + cup + (mobile ? 9 : 36)
      return { start, x, width, body, gutter: mobile ? 122 : 158, objects: [
        art('cover-taza', 'Taza de café dibujada a tinta', assets.taza, x, mobile ? 21 : 19, cup, mobile ? 103 : 155, { rotation: -8 }),
        heading(titleX, mobile ? 22 : 43, w - titleX - x, mobile ? 104 : 145, { font: 'caveat', size: mobile ? 53 : 91,
          color: '#06438b', weight: 700, lineHeight: .85 }, -4),
        line('ink', x, start - 12, width, '#2461a9', 2),
        section(art('sketch-copa', 'Copa de helado dibujada a tinta', assets.copa, w - x - (mobile ? 144 : 201), start + body + 12,
          mobile ? 140 : 190, mobile ? 96 : 128, { rotation: 7 }), 'catalog-foot'),
      ] }
    },
  },
  {
    id: 'cholado-tropical', name: 'Cholado Tropical', cuisine: 'Jugos y helados', gastronomy: 'Colombiana',
    description: 'Frutas en dos tintas, verde lima y títulos inclinados de inspiración tropical.',
    background: '#eff5aa', ink: '#313720', primary: '#714222', secondary: '#c15c36', font: 'barlow', effect: 'fruit-press',
    assets: ['pina', 'frutas'],
    draw({ w, mobile, assets }) {
      const start = mobile ? 235 : 263
      const x = mobile ? 22 : w * .074
      const body = mobile ? 244 : 262
      const width = w - 2 * x
      return { start, x, width, body, objects: [
        patch('cover-mango-shape', 'Plano de color mango', mobile ? -46 : -w * .106, mobile ? 99 : 30, w * .48, mobile ? 105 : 195, '#edca61', { rotation: -12 }),
        art('cover-pina', 'Piña y sandía en tinta coral', assets.pina, mobile ? -9 : -21, mobile ? 98 : 19, w * .44, mobile ? 122 : 229, { rotation: -9 }),
        art('cover-frutas', 'Mango, papaya y uvas en tinta coral', assets.frutas, mobile ? w * .52 : w * .698, mobile ? 118 : 121, w * .40,
          mobile ? 109 : 134, { rotation: 10 }),
        heading(mobile ? 27 : w * .355, mobile ? 26 : 31, mobile ? w - 54 : w * .57, mobile ? 83 : 152, {
          font: 'barlow', size: mobile ? 52 : 87, color: '#343721', weight: 850, textCase: 'uppercase', align: mobile ? 'center' : 'left',
          lineHeight: .91, letterSpacing: .3,
        }, -5),
        line('fruit-divider', x, start - 8, width, '#a86f36', 1),
      ] }
    },
  },
  {
    id: 'mesa-dorada', name: 'Mesa Dorada', cuisine: 'Restaurante', gastronomy: 'Internacional',
    description: 'Composición ocre con platos recortados, bloques café y secciones editoriales.',
    background: '#e2aa40', ink: '#351b12', primary: '#492b17', secondary: '#69441e', font: 'oswald', effect: 'golden-tables',
    assets: ['pollo', 'maracuya', 'tarta'],
    draw({ w, mobile, assets }) {
      const start = mobile ? 231 : 255
      const x = mobile ? 18 : w * .065
      const body = mobile ? 248 : 320
      const stripe = mobile ? 19 : w * .144
      const width = mobile ? w - 2 * x - stripe : w * .745
      const titleX = mobile ? x : w * .308
      const titleW = w * (mobile ? .60 : .34)
      const d = mobile ? 117 : w * .24
      const plate = (role, name, px, py, size) => photo(`cover-${role}`, name, assets[role], px, py, size, size, { radius: 1000, borderWidth: 2, borderColor: '#fff0c1' })
      return { start, x, width, body, objects: [
        section(paper('cover-cafe-rail', 'Franja lateral café', w - stripe, 0, stripe, start + body + 22, '#402111'), 'catalog-frame'),
        paper('cover-cafe-block', 'Bloque café de la fotografía', 0, mobile ? 109 : 0, mobile ? 69 : w * .25, mobile ? 88 : 151, '#402111', { radius: 10 }),
        plate('pollo', 'Pollo a la parrilla con pasta y albahaca', mobile ? 13 : 28, mobile ? 106 : 35, d),
        plate('maracuya', 'Crema de maracuyá con menta', mobile ? 247 : w * .797, mobile ? -34 : -w * .08, mobile ? 128 : w * .25),
        plate('tarta', 'Tarta de frutos rojos con trenzado', mobile ? 174 : w * .668, mobile ? 121 : 119, mobile ? 101 : w * .151),
        heading(titleX, mobile ? 20 : 47, titleW, mobile ? 79 : 157, { font: 'oswald', size: mobile ? 43 : 76, color: '#371b10',
          weight: 710, textCase: 'uppercase', letterSpacing: .4, lineHeight: .99 }),
        line('golden-divider', x, start - 7, width, '#69441e', 2),
      ] }
    },
  },
]

function board(menu, assets, w) {
  const mobile = w === 360
  const { objects, start, x, width, body, gutter = mobile ? 24 : 34 } = menu.draw({ w, mobile, assets })
  objects.push(object('catalog', 'catalog', 'Categorías y productos', x, start, width, body, {
    font: menu.font, size: mobile ? 16 : 17, color: menu.ink, effectColor: menu.primary,
    fill: menu.secondary, borderColor: menu.primary, effect: menu.effect,
  }, { section: 'catalog', showPhotos: false, showDescriptions: true }))
  return { width: w, height: start + body + gutter, detailStart: start, background: menu.background, objects }
}

export const referencias = menus.map(({ id, name, cuisine, gastronomy, description, background, assets }) => ({
  id, assets, metadata: { name, description, style: 'Cartas de autor', cuisine, restaurantType: cuisine, gastronomy, orientation: 'Vertical', color: background },
}))

export function referenciaDefinition(id, assets) {
  const menu = menus.find(item => item.id === id)
  if (!menu) throw new Error(`El diseño ${id} no pertenece a Cartas de autor.`)
  const { name, font, primary, secondary, ink, background } = menu
  return {
    version: 2, templateId: id, name, mode: 'free',
    appearance: { primary, secondary, ink, background, font, showPhotos: true, showDescriptions: true },
    pages: [{ id: 'main-page', name: 'Carta', ...board(menu, assets, 840),
      variants: { tablet: board(menu, assets, 672), mobile: board(menu, assets, 360) } }],
  }
}
