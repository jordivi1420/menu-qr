import { image, object, ornament, rule, shape, text } from '../../../src/graphic/graphic-collection-kit.js'

export const versionId = 'afiches-v1'

const cover = (src, alt, x, y, width, height, options) => image('cover-photo', 'Fotografía de portada', src, x, y, width, height, { alt, ...options })
const rectangle = (id, label, x, y, width, height, fill, options) => shape(`cover-${id}`, label, 'rectangle', x, y, width, height, fill, options)
const ellipse = (id, label, x, y, width, height, fill, options) => shape(`cover-${id}`, label, 'ellipse', x, y, width, height, fill, options)
const line = (id, x, y, width, color, weight) => rule(`cover-${id}`, x, y, width, color, weight)

function title(x, y, width, height, font, size, color, options) {
  return text('restaurant-name', 'Nombre del restaurante', 'Nombre del restaurante', x, y, width, height, {
    font, size, color, weight: 780, lineHeight: .99, textCase: 'uppercase', ...options,
  }, { kind: 'restaurant', field: 'name' }, { semantic: 'heading', section: 'cover' })
}

const layouts = [
  {
    id: 'doble-smash', name: 'Doble Smash', cuisine: 'Hamburguesería', gastronomy: 'Estadounidense',
    description: 'Hamburguesa recortada sobre rojo tomate, nombre monumental y franjas de carbón.',
    background: '#f3c34e', ink: '#221c16', primary: '#79231b', secondary: '#221c16', font: 'barlow', effect: 'smash-bands',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const end = mobile ? 307 : tablet ? 291 : 354
      const artX = mobile ? 56 : w * .526
      const artY = mobile ? 147 : 41
      return { end, objects: [
        line('top', g, 16, w - 2 * g, '#221c16', 4),
        rectangle('tomato', 'Plano rojo inclinado', artX + 9, artY + 14, mobile ? 248 : w * .403, mobile ? 118 : end - 100, '#ab3023', { rotation: -8 }),
        cover(src, 'Hamburguesa doble smash con queso y pepinillos', artX, artY - 15, mobile ? 249 : w * .422, mobile ? 163 : end - 53, { fit: 'contain' }),
        title(g, mobile ? 30 : 59, mobile ? w - 2 * g : w * .434, mobile ? 99 : end - 112, 'barlow', mobile ? 55 : tablet ? 77 : 98, '#221c16', { lineHeight: .91 }),
        line('bottom', g, end - 12, w - 2 * g, '#221c16', 3),
      ] }
    },
  },
  {
    id: 'pizza-de-barrio', name: 'Pizza de Barrio', cuisine: 'Pizzería', gastronomy: 'Italiana',
    description: 'Pizza de horno desde la esquina, letras crema y una columna de precios bien marcada.',
    background: '#f9edd4', ink: '#27211a', primary: '#922c22', secondary: '#5e221b', font: 'oswald', effect: 'pizza-ledger',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const end = mobile ? 208 : tablet ? 276 : 332
      const pizzaSize = mobile ? 215 : w * .52
      return { end, objects: [
        rectangle('oven', 'Fondo rojo horno', 0, 0, w, end - 18, '#912a22'),
        rectangle('inside', 'Filete de menú', g, end - 38, mobile ? 109 : w * .42, 3, '#f9edd4'),
        cover(src, 'Pizza de pepperoni, albahaca y mozzarella', mobile ? 203 : w * .575, mobile ? -65 : -pizzaSize * .36, pizzaSize, pizzaSize, { fit: 'contain' }),
        title(g, mobile ? 27 : 44, mobile ? 177 : w * .438, mobile ? 128 : end - 123, 'oswald', mobile ? 49 : tablet ? 69 : 91, '#fff3cf', { weight: 700, lineHeight: .98 }),
        line('bottom', 0, end - 12, w, '#27211a', 3),
      ] }
    },
  },
  {
    id: 'brasa-guajira', name: 'Brasa Guajira', cuisine: 'Parrilla', gastronomy: 'Colombiana',
    description: 'Parrilla panorámica y categorías amplias, sobre arena, con filetes finos de terracota.',
    background: '#f2e3c9', ink: '#30251d', primary: '#823a26', secondary: '#462c21', font: 'fraunces', effect: 'grill-columns',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const y = mobile ? 111 : tablet ? 136 : 151
      const h = mobile ? 155 : tablet ? 220 : 255
      const end = y + h + 29
      return { end, objects: [
        line('top', g, 14, w - 2 * g, '#823a26', 2),
        title(g, mobile ? 25 : 37, w - 2 * g, y - (mobile ? 32 : 44), 'fraunces', mobile ? 43 : tablet ? 61 : 77, '#30251d', { textCase: 'none', align: 'center', weight: 735 }),
        cover(src, 'Cortes, mazorca y chorizo a la brasa', g, y, w - 2 * g, h),
        line('mat', g, y + h + 8, w - 2 * g, '#a65b43', 3),
      ] }
    },
  },
  {
    id: 'perro-de-esquina', name: 'Perro de Esquina', cuisine: 'Comida rápida', gastronomy: 'Colombiana',
    description: 'Una banda azul eléctrica cruzada por un perro caliente y bloques de categorías alternos.',
    background: '#f5f7ff', ink: '#101d45', primary: '#193abe', secondary: '#f7d244', font: 'space-grotesk', effect: 'street-blocks',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const y = mobile ? 112 : tablet ? 128 : 149
      const h = mobile ? 120 : tablet ? 146 : 157
      const end = y + h + 34
      return { end, objects: [
        title(g, mobile ? 22 : 28, w - 2 * g, y - 37, 'space-grotesk', mobile ? 40 : tablet ? 63 : 77, '#1839b8', { letterSpacing: mobile ? -1 : -2, align: 'center', lineHeight: .97 }),
        rectangle('band', 'Banda azul eléctrica', 0, y, w, h, '#193abe'),
        rectangle('yellow', 'Diagonal amarilla', w * .24, y + h * .45, w * .47, mobile ? 29 : 41, '#f7d244', { rotation: -11 }),
        rectangle('white', 'Banda blanca', w * .09, y + h * .75, w * .17, mobile ? 3 : 4, '#f5f7ff'),
        rectangle('white-right', 'Banda blanca derecha', w * .75, y + h * .21, w * .16, mobile ? 3 : 4, '#f5f7ff'),
        cover(src, 'Perro caliente con papitas crujientes y salsas', mobile ? 63 : w * .326, y - (mobile ? 27 : 41), mobile ? 233 : w * .35, h + (mobile ? 62 : 87), { fit: 'contain', rotation: -8 }),
      ] }
    },
  },
  {
    id: 'costa-crujiente', name: 'Costa Crujiente', cuisine: 'Marisquería', gastronomy: 'Caribeña',
    description: 'Pargo frito al lado del nombre, marfil, azul profundo y una entrada coral a la primera categoría.',
    background: '#fff6e4', ink: '#18384b', primary: '#9d392b', secondary: '#18384b', font: 'playfair', effect: 'coast-spaced',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const x = mobile ? g : w * .632
      const y = mobile ? 206 : 37
      const titleHeight = mobile ? 94 : tablet ? 148 : 182
      const photoWidth = mobile ? w - 2 * g : w * .522
      const photoHeight = mobile ? 164 : tablet ? 231 : 279
      const end = mobile ? 365 : photoHeight + 57
      return { end, objects: [
        rectangle('coral', 'Marco coral de la foto', g - 6, 35, photoWidth, photoHeight, '#c95a43'),
        cover(src, 'Pargo frito con patacones, limón y arroz de coco', g, 27, photoWidth, photoHeight),
        title(x, y, w - x - g, titleHeight, 'playfair', mobile ? 47 : tablet ? 59 : 73, '#18384b', { textCase: 'none', weight: 760 }),
        line('coral-rule', x, y + titleHeight + 3, w - x - g, '#9d392b', 2),
        object('cover-category', 'catalog', 'Primera categoría de la carta', x, y + titleHeight + 14, w - x - g, 42,
          { effect: 'category-label', color: '#9d392b', font: 'dm-sans', size: 14, weight: 760, textCase: 'uppercase', letterSpacing: 1 },
          { section: 'cover', showPhotos: false, showDescriptions: false }),
      ] }
    },
  },
  {
    id: 'taco-de-medianoche', name: 'Taco de Medianoche', cuisine: 'Taquería', gastronomy: 'Mexicana',
    description: 'Lima sobre negro, tacos recortados y una lista de precios con separadores punteados.',
    background: '#191b16', ink: '#fff2d6', primary: '#d5ef76', secondary: '#c8e967', font: 'teko', effect: 'night-dots',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const start = mobile ? 112 : tablet ? 115 : 137
      const diameter = mobile ? 146 : tablet ? 180 : 207
      const end = start + diameter + 25
      return { end, objects: [
        line('top', g, 13, w - 2 * g, '#d5ef76', 2),
        title(g, mobile ? 25 : 29, w - 2 * g, start - 36, 'teko', mobile ? 51 : tablet ? 68 : 88, '#fff2d6', { align: 'center', weight: 650, lineHeight: .9 }),
        line('left-wing', g, start + diameter * .53, (w - diameter) / 2 - g - 5, '#a2b259'),
        line('right-wing', (w + diameter) / 2 + 5, start + diameter * .53, (w - diameter) / 2 - g - 5, '#a2b259'),
        ellipse('lime', 'Círculo verde lima', (w - diameter) / 2, start, diameter, diameter, '#c6e468'),
        cover(src, 'Tacos de maíz con cerdo al pastor, cebolla y cilantro', w * .15, start - 1, w * .7, diameter + 3, { fit: 'contain', rotation: 8 }),
        line('bottom', g, end - 7, w - 2 * g, '#a2b259'),
      ] }
    },
  },
  {
    id: 'pollo-candela', name: 'Pollo Candela', cuisine: 'Comida rápida', gastronomy: 'Pollo frito',
    description: 'Fotografía vertical de pollo crujiente, nombre apilado y bandas color vino.',
    background: '#fff0d5', ink: '#381b21', primary: '#741f35', secondary: '#741f35', font: 'barlow', effect: 'candela-bands',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const end = mobile ? 271 : tablet ? 328 : 399
      const x = mobile ? 198 : w * .594
      return { end, objects: [
        rectangle('orange', 'Bloque naranja', 0, 0, w, end - 22, '#f7a343'),
        rectangle('photo-backing', 'Soporte vino de la foto', x - 7, 20, w - x - g + 8, end - 49, '#741f35'),
        cover(src, 'Piezas de pollo crujiente y ají sobre fondo vino', x, 9, w - x - g, end - 46),
        title(g, mobile ? 32 : 58, x - g - 17, mobile ? 186 : end - 136, 'barlow', mobile ? 57 : tablet ? 87 : 108, '#601a2c', { lineHeight: .85 }),
        line('left-line', g, end - 57, x - g - 17, '#601a2c', 3),
      ] }
    },
  },
  {
    id: 'arepa-de-la-casa', name: 'Arepa de la Casa', cuisine: 'Arepería', gastronomy: 'Colombiana',
    description: 'Arepa abierta sobre verde hoja, maíz cálido y rótulos de arepera para las categorías.',
    background: '#ffefbf', ink: '#382a1e', primary: '#285238', secondary: '#663f1f', font: 'fraunces', effect: 'arepera-signs',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const y = mobile ? 124 : tablet ? 135 : 147
      const h = mobile ? 113 : tablet ? 153 : 183
      const end = y + h + 47
      return { end, objects: [
        line('edge', g, 14, w - 2 * g, '#285238', 3),
        title(g, mobile ? 29 : 31, w - 2 * g, y - 39, 'fraunces', mobile ? 45 : tablet ? 64 : 80, '#382a1e', { align: 'center', textCase: 'none', weight: 770 }),
        ellipse('leaf', 'Óvalo verde hoja', w * .155, y + 17, w * .69, h, '#42674a'),
        cover(src, 'Arepa de maíz rellena de carne mechada y queso fresco', w * .19, y - 14, w * .62, h + 42, { fit: 'contain', rotation: -5 }),
        ornament('cover-seal', 'Filete de arepera', 'deco', w / 2 - 36, end - 16, 72, 16, '#663f1f'),
      ] }
    },
  },
  {
    id: 'patacon-monumental', name: 'Patacón Monumental', cuisine: 'Comida rápida', gastronomy: 'Colombiana',
    description: 'Patacón en marco desplazado y carta asimétrica con una columna lateral de acompañamientos.',
    background: '#f4eaaf', ink: '#25281b', primary: '#405222', secondary: '#77863e', font: 'space-grotesk', effect: 'plantain-split',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const artHeight = mobile ? 145 : tablet ? 204 : 247
      const artWidth = mobile ? w - 2 * g - 32 : w * .47
      const artY = mobile ? 31 : 43
      const end = mobile ? 333 : artY + artHeight + 49
      const textX = mobile ? g : w * .548
      return { end, objects: [
        rectangle('green', 'Plano verde plátano', g + 15, artY - 12, artWidth, artHeight, '#a8b453'),
        rectangle('frame', 'Marco desplazado', g, artY + 4, artWidth, artHeight, 'transparent', { borderWidth: 2, borderColor: '#25281b' }),
        cover(src, 'Patacón relleno de carne, tomate y queso costeño', g + 8, artY - 8, artWidth, artHeight + 18, { fit: 'contain', rotation: -7 }),
        title(textX, mobile ? 209 : 71, w - textX - g, mobile ? 104 : end - 115, 'space-grotesk', mobile ? 48 : tablet ? 60 : 76, '#25281b', { weight: 790, letterSpacing: mobile ? -1.4 : -2.3 }),
        line('bottom', g, end - 8, w - 2 * g, '#405222', 4),
      ] }
    },
  },
  {
    id: 'sandwich-club', name: 'Sandwich Club', cuisine: 'Sandwichería', gastronomy: 'Deli',
    description: 'Un sándwich de perfil en una franja central, tipografía compacta y filetes dobles de deli.',
    background: '#f6ead5', ink: '#22354a', primary: '#722b39', secondary: '#22354a', font: 'oswald', effect: 'deli-rules',
    render({ width: w, inset: g, mobile, tablet, src }) {
      const y = mobile ? 114 : tablet ? 131 : 142
      const h = mobile ? 141 : tablet ? 183 : 222
      const end = y + h + 36
      return { end, objects: [
        line('top', g, 13, w - 2 * g, '#22354a', 2),
        line('top-second', g, 19, w - 2 * g, '#22354a'),
        title(g, 30, w - 2 * g, y - 37, 'oswald', mobile ? 43 : tablet ? 58 : 71, '#22354a', { align: 'center', weight: 680, letterSpacing: mobile ? .5 : 1 }),
        rectangle('deli-strip', 'Franja borgoña', 0, y - 6, w, h + 12, '#722b39'),
        cover(src, 'Sándwich tostado de pavo, tocineta, lechuga y tomate', g, y, w - 2 * g, h),
        line('bottom', g, y + h + 13, w - 2 * g, '#22354a'),
        line('bottom-second', g, y + h + 18, w - 2 * g, '#22354a', 2),
      ] }
    },
  },
]

function board(template, src, width) {
  const mobile = width === 360
  const tablet = width === 700
  const inset = mobile ? 19 : tablet ? 32 : 46
  const { objects, end } = template.render({ width, inset, mobile, tablet, src })
  const height = mobile ? 222 : 242
  objects.push(object('catalog', 'catalog', 'Categorías y productos', inset, end, width - 2 * inset, height, {
    font: template.font, size: mobile ? 16 : 17, color: template.ink, effectColor: template.primary,
    fill: template.secondary, background: template.background, borderColor: template.primary, effect: template.effect,
  }, { section: 'catalog', showPhotos: false, showDescriptions: true }))
  return { width, height: end + height + inset, detailStart: end, background: template.background, objects }
}

export const afiches = layouts.map(({ id, name, cuisine, gastronomy, description, background }) => ({
  id, metadata: { name, description, style: 'Afiche gastronómico', cuisine, restaurantType: cuisine, gastronomy, orientation: 'Vertical', color: background },
}))

export function aficheDefinition(id, src) {
  const layout = layouts.find(template => template.id === id)
  if (!layout) throw new Error(`El diseño ${id} no pertenece a esta colección.`)
  const { name, font, primary, secondary, ink, background } = layout
  return {
    version: 2, templateId: id, name, mode: 'free',
    appearance: { primary, secondary, ink, background, font, detailFont: font, showPhotos: true, showDescriptions: true },
    pages: [{ id: 'main-page', name: 'Carta', ...board(layout, src, 940),
      variants: { tablet: board(layout, src, 700), mobile: board(layout, src, 360) } }],
  }
}
