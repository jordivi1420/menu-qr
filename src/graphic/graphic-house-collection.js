import {
  collectionDocument, emptyMenu, image, imprint, kindLabel, menuColumn,
  pairedMenu, restaurantLogo, restaurantTitle, rule, shape,
} from './graphic-collection-kit.js'

const brunch = {
  background: '#fff1cc', primary: '#862f42', secondary: '#5c482d', ink: '#35271f', muted: '#634c39',
  accent: '#862f42', onAccent: '#fff1cc', rule: '#b98e71', rowRule: '#d7b89a',
  font: 'fraunces', display: 'fraunces', heading: 'dm-sans', body: 'dm-sans',
  price: '#752c3e', categoryWeight: 690, categoryTracking: -.15,
}

const bakery = {
  background: '#f8efdc', primary: '#654026', secondary: '#745539', ink: '#382719', muted: '#604735',
  accent: '#654026', onAccent: '#f8efdc', rule: '#a68767', rowRule: '#cbb493',
  font: 'cormorant', display: 'cormorant', heading: 'cormorant', body: 'dm-sans',
  price: '#654026', categoryWeight: 720, categoryTracking: .5, nameFactor: .49, continuationOrnament: 'botanical',
}

const jazz = {
  background: '#101219', primary: '#acbdff', secondary: '#c4cbd8', ink: '#eef1fa', muted: '#b9c3d7',
  accent: '#a8bcff', onAccent: '#101219', rule: '#5f6e90', rowRule: '#333e55',
  font: 'cormorant', display: 'space-grotesk', heading: 'dm-sans', body: 'dm-sans',
  price: '#b4c5ff', categoryWeight: 670, categoryTracking: .65, categoryCase: 'uppercase',
}

const brunchLayout = {
  desktop: {
    width: 1040, inset: 54, column: 444, menuTop: 456,
    logo: [57, 51, 46], title: [50, 115, 460, 186], size: 86,
    cover: [525, 41, 472, 344], crop: [57, 47],
    insetPhoto: [433, 256, 206, 144], insetMat: [425, 248, 222, 161],
    mark: [62, 321, 250, 38], coverRule: [55, 425, 932],
  },
  tablet: {
    width: 768, inset: 35, column: 329, menuTop: 374,
    logo: [39, 36, 42], title: [34, 92, 330, 147], size: 63,
    cover: [376, 35, 356, 267], crop: [54, 48],
    insetPhoto: [311, 220, 161, 110], insetMat: [305, 214, 173, 122],
    mark: [40, 264, 225, 32], coverRule: [35, 348, 698],
  },
  mobile: {
    width: 360, inset: 22, column: 316, menuTop: 412,
    logo: [289, 23, 38], title: [20, 65, 320, 104], size: 53,
    cover: [21, 183, 266, 170], crop: [55, 47],
    insetPhoto: [224, 261, 113, 116], insetMat: [219, 256, 123, 126],
    mark: [24, 359, 177, 28], coverRule: [22, 394, 316],
  },
}

const bakeryLayout = {
  desktop: {
    width: 1024, inset: 64, column: 420, menuTop: 408,
    logo: [489, 40, 46], title: [116, 101, 792, 93], size: 71,
    plate: [347, 195, 330, 154], photo: [775, 213, 178, 107],
    mark: [100, 249, 205, 35], ruleTop: 24, ruleBottom: 376,
  },
  tablet: {
    width: 768, inset: 42, column: 317, menuTop: 368,
    logo: [364, 34, 40], title: [72, 86, 624, 82], size: 59,
    plate: [260, 180, 249, 129], photo: [580, 192, 138, 94],
    mark: [56, 222, 170, 33], ruleTop: 21, ruleBottom: 343,
  },
  mobile: {
    width: 360, inset: 23, column: 314, menuTop: 425,
    logo: [162, 34, 36], title: [17, 82, 326, 83], size: 47,
    plate: [46, 183, 268, 119], photo: [77, 312, 206, 74],
    mark: [40, 160, 280, 26], ruleTop: 21, ruleBottom: 405,
  },
}

const jazzLayout = {
  desktop: {
    width: 1056, inset: 62, column: 442, menuTop: 533,
    logo: [68, 74, 44], title: [92, 362, 872, 91], size: 88,
    photo: [58, 60, 940, 311], crop: [52, 10],
    mark: [355, 447, 346, 22], frame: [46, 48, 964, 426],
    markSize: 42, ruleTop: 506,
  },
  tablet: {
    width: 768, inset: 37, column: 324, menuTop: 457,
    logo: [49, 55, 42], title: [66, 316, 636, 71], size: 66,
    photo: [35, 40, 698, 281], crop: [53, 11],
    mark: [242, 386, 284, 20], frame: [26, 31, 716, 384],
    markSize: 32, ruleTop: 433,
  },
  mobile: {
    width: 360, inset: 22, column: 316, menuTop: 397,
    logo: [163, 44, 34], title: [26, 220, 308, 92], size: 56,
    photo: [24, 29, 312, 310], crop: [54, 46],
    mark: [70, 316, 220, 18], frame: [15, 20, 330, 328],
    markSize: 23, ruleTop: 373,
  },
}

function fitName(name, size, width, average, lines) {
  return Math.min(size, Math.floor(width * lines / (Math.max(name.trim().length, 1) * average)))
}

function completeMenu(objects, data, device, layout, appearance, typography) {
  const { width, inset, column, menuTop } = layout
  const mobile = device === 'mobile'
  const options = { x: inset, y: menuTop, width: column, style: appearance, ...typography[device] }
  const end = mobile ? menuColumn(objects, data, data.categories, options) : pairedMenu(objects, data, options, width)
  const emptyHeight = data.categories.length ? 0 : 36
  emptyMenu(objects, data, end, width, appearance)
  objects.push(imprint(width, end + emptyHeight + 10, appearance.muted, { size: mobile ? 11 : 13, inset }))
  return { width, height: end + emptyHeight + (mobile ? 48 : 56), objects }
}

function brunchPage(data, device) {
  const layout = brunchLayout[device]
  const mobile = device === 'mobile'
  const titleSize = fitName(data.restaurant.name, layout.size, layout.title[2], .59, 2)
  const objects = [
    shape('photo-backing', 'Papel tostado detrás de la portada', 'rectangle',
      layout.cover[0] - 6, layout.cover[1] + 6, layout.cover[2], layout.cover[3], '#d39467'),
    image('cover', 'Fotografía editorial de brunch', '/images/series-brunch.webp', ...layout.cover, {
      cropX: layout.crop[0], cropY: layout.crop[1], alt: 'Mesa de brunch en una escena iluminada por el sol',
    }),
    shape('inset-print', 'Paspartú de la fotografía de café', 'rectangle', ...layout.insetMat, '#fff9e5'),
    image('brunch-inset', 'Fotografía secundaria del café', '/images/graphic-coffee-cappuccino.webp', ...layout.insetPhoto, {
      fit: 'contain', alt: 'Una taza de capuchino',
    }),
    restaurantLogo(data, ...layout.logo, brunch.primary),
    restaurantTitle(data, ...layout.title, {
      font: brunch.font, size: titleSize, weight: 730, color: brunch.primary, lineHeight: .92,
      letterSpacing: mobile ? -1.35 : -2.1,
    }),
    kindLabel('Carta de brunch', ...layout.mark, {
      font: 'dm-sans', size: mobile ? 13 : 16, weight: 760, color: brunch.primary,
      lineHeight: 1.19, letterSpacing: mobile ? .7 : 1.2, textCase: 'uppercase',
    }),
    rule('magazine-rule', ...layout.coverRule, brunch.primary, mobile ? 2 : 3),
  ]

  return completeMenu(objects, data, device, layout, brunch, {
    desktop: { titleSize: 31, nameSize: 20, priceSize: 19, descriptionSize: 15, rowMin: 65, gap: 22 },
    tablet: { titleSize: 28, nameSize: 19, priceSize: 17, descriptionSize: 14, rowMin: 64, gap: 18 },
    mobile: { titleSize: 25, nameSize: 18, priceSize: 16, descriptionSize: 13, rowMin: 65, gap: 18 },
  })
}

function bakeryPage(data, device) {
  const layout = bakeryLayout[device]
  const mobile = device === 'mobile'
  const { width, inset, ruleTop, ruleBottom } = layout
  const titleSize = fitName(data.restaurant.name, layout.size, layout.title[2], .6, mobile ? 1.6 : 1)
  const lineWidth = width - inset * 2
  const objects = [
    image('press-paper', 'Papel de algodón de la cabecera', '/images/graphic-paper.webp',
      0, 0, width, ruleBottom - 2, { opacity: .33, alt: '' }),
    rule('press-rule-top', inset, ruleTop, lineWidth, bakery.rule, 1),
    rule('press-rule-top-inner', inset, ruleTop + 4, lineWidth, bakery.accent, 1),
    restaurantLogo(data, ...layout.logo, bakery.primary),
    restaurantTitle(data, ...layout.title, {
      font: bakery.font, size: titleSize, weight: 700, color: bakery.ink,
      align: 'center', lineHeight: .96, letterSpacing: mobile ? .25 : .7,
    }),
    kindLabel('Carta', ...layout.mark, {
      font: 'dm-sans', size: mobile ? 13 : 15, weight: 720, color: bakery.primary,
      align: 'center', letterSpacing: mobile ? 2.4 : 3.3, textCase: 'uppercase',
    }),
    image('bread-print', 'Grabado original de panes', '/images/series-bakery-ink.webp', ...layout.plate, {
      fit: 'contain', alt: 'Grabado de hogazas y espigas',
    }),
    image('cover', 'Fotografía de pan artesanal', '/images/series-bakery.webp', ...layout.photo, {
      cropX: 45, cropY: 43, alt: 'Pan artesanal sobre una mesa de trabajo',
    }),
    rule('press-rule-bottom', inset, ruleBottom, lineWidth, bakery.accent, 1),
    rule('press-rule-bottom-inner', inset, ruleBottom + 4, lineWidth, bakery.rule, 1),
  ]

  return completeMenu(objects, data, device, layout, bakery, {
    desktop: { titleSize: 32, nameSize: 26, priceSize: 17, descriptionSize: 15, rowMin: 65, gap: 25 },
    tablet: { titleSize: 28, nameSize: 23, priceSize: 16, descriptionSize: 14, rowMin: 64, gap: 22 },
    mobile: { titleSize: 27, nameSize: 22, priceSize: 15, descriptionSize: 13, rowMin: 62, gap: 19 },
  })
}

function jazzCorners(frame, size) {
  const [x, y, width, height] = frame
  const corners = [[0, 0], [1, 1]]

  return corners.flatMap(([reverse, bottom]) => Array.from({ length: 3 }, (_, i) => {
    const offset = i * Math.round(size / 5)
    const length = size - offset
    const left = reverse ? x + width - length - offset : x + offset
    const top = bottom ? y + height - length - offset : y + offset
    const horizontalY = bottom ? top + length - 1 : top
    const verticalX = reverse ? left + length - 1 : left
    const color = i === 1 ? '#9ba7c2' : '#728efc'
    return [
      shape(`frame-h-${reverse}-${i}`, 'Filete horizontal escalonado', 'rectangle', left, horizontalY, length, 1.5, color),
      shape(`frame-v-${reverse}-${i}`, 'Filete vertical escalonado', 'rectangle', verticalX, top, 1.5, length, color),
    ]
  }).flat())
}

function jazzPage(data, device) {
  const layout = jazzLayout[device]
  const mobile = device === 'mobile'
  const titleSize = fitName(data.restaurant.name, layout.size, layout.title[2], .55, mobile ? 1.7 : 1)
  const objects = [
    image('cover', 'Fotografía nocturna del cóctel', '/images/series-jazz.webp', ...layout.photo, {
      cropX: layout.crop[0], cropY: layout.crop[1], opacity: .62, alt: 'Cóctel en una barra con luz nocturna azul',
    }),
    shape('silver-frame', 'Marco fino de estaño', 'rectangle', ...layout.frame, 'transparent', {
      borderColor: jazz.rule, borderWidth: 1,
    }),
    ...jazzCorners(layout.frame, layout.markSize),
    restaurantLogo(data, ...layout.logo, '#e3e9fb'),
    restaurantTitle(data, ...layout.title, {
      font: jazz.font, size: titleSize, weight: 660, italic: true, color: jazz.ink,
      align: 'center', letterSpacing: mobile ? -.7 : -1.7, lineHeight: .89,
    }),
    kindLabel('Carta', ...layout.mark, {
      font: 'space-grotesk', size: mobile ? 13 : 15, weight: 670, color: jazz.ink, align: 'center',
      textCase: 'uppercase', letterSpacing: mobile ? 3.45 : 5,
    }),
    rule('blue-divider', layout.inset, layout.ruleTop, layout.width - layout.inset * 2, '#728efc', 1.5),
  ]

  return completeMenu(objects, data, device, layout, jazz, {
    desktop: { titleSize: 26, nameSize: 20, priceSize: 18, descriptionSize: 15, rowMin: 68, gap: 23 },
    tablet: { titleSize: 23, nameSize: 18, priceSize: 17, descriptionSize: 14, rowMin: 66, gap: 19 },
    mobile: { titleSize: 22, nameSize: 17, priceSize: 15, descriptionSize: 13, rowMin: 63, gap: 17 },
  })
}

export const HOUSE_COLLECTION = [
  {
    id: 'sunday-brunch', name: 'Sunday Brunch', style: 'Editorial', cuisine: 'Brunch', color: brunch.background, orientation: 'Horizontal',
    description: 'Una portada de revista con fotografía luminosa, café enmarcado y tipografía de color frambuesa.',
    create: (data) => collectionDocument('sunday-brunch', 'Sunday Brunch', brunch, data, brunchPage),
  },
  {
    id: 'artisan-bakery', name: 'Artisan Bakery', style: 'Artesanal', cuisine: 'Panadería', color: bakery.background, orientation: 'Horizontal',
    description: 'Una carta de imprenta con grabado de panes, papel cálido y precios separados por filetes de tinta sepia.',
    create: (data) => collectionDocument('artisan-bakery', 'Artisan Bakery', bakery, data, bakeryPage),
  },
  {
    id: 'midnight-jazz', name: 'Midnight Jazz', style: 'Art Déco', cuisine: 'Bar y coctelería', color: jazz.background, orientation: 'Horizontal',
    description: 'Una escena nocturna en azul eléctrico, como una carátula de jazz enmarcada en estaño.',
    create: (data) => collectionDocument('midnight-jazz', 'Midnight Jazz', jazz, data, jazzPage),
  },
]
