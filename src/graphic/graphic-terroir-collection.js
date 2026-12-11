import {
  bound, collectionDocument, emptyMenu, estimatedLines, image, imprint, kindLabel, menuColumn,
  ornament, pairedMenu, restaurantLogo, restaurantTitle, rule, shape, text,
} from './graphic-collection-kit.js'

const guajira = {
  background: '#f5e8cf', ink: '#302617', primary: '#873d25', secondary: '#ac6c2c', accent: '#873d25',
  onAccent: '#fff5e6', muted: '#5e493a', rule: '#b98555', rowRule: '#dac4a4',
  font: 'fraunces', display: 'fraunces', heading: 'dm-sans', body: 'dm-sans', categoryWeight: 690,
}

const botanical = {
  background: '#f2f4e9', ink: '#213b2c', primary: '#225b40', secondary: '#52704c', accent: '#225b40',
  onAccent: '#f9faf2', muted: '#455c4b', rule: '#a4ad91', rowRule: '#ced6c1',
  font: 'cormorant', display: 'cormorant', heading: 'dm-sans', body: 'dm-sans',
}

const masala = {
  background: '#281b32', ink: '#fff2d9', primary: '#efb867', secondary: '#e1c8ae', accent: '#efb867',
  onAccent: '#281b32', muted: '#ead4bf', rule: '#93654f',
  font: 'cinzel', display: 'cinzel', heading: 'dm-sans', body: 'dm-sans', categoryWeight: 700,
}

function titleHeight(name, width, size, leading, factor = .6) {
  return Math.ceil(Math.max(size * 1.19, estimatedLines(name, width, size, factor) * size * leading + size * .26))
}

function diamondRibbon(objects, width, height) {
  const size = height * .52
  const step = height * .89
  const count = Math.floor((width - 32) / step)
  const start = (width - ((count - 1) * step + size)) / 2

  objects.push(shape('ribbon-ground', 'Banda de terracota', 'rectangle', 0, 0, width, height, '#873d25'))
  objects.push(rule('ribbon-top', 0, 4, width, '#db9d64'), rule('ribbon-bottom', 0, height - 5, width, '#db9d64'))
  for (let index = 0; index < count; index++) {
    const x = start + index * step
    const y = (height - size) / 2
    const color = index % 2 ? '#f4d7a0' : '#e7b662'
    objects.push(
      shape(`ribbon-${index}`, 'Rombo geométrico', 'diamond', x, y, size, size, 'transparent', { borderColor: color, borderWidth: 1.6 }),
      shape(`ribbon-${index}-inset`, 'Rombo interior', 'diamond', x + size * .33, y + size * .33, size * .34, size * .34, color),
    )
  }
}

function guajiraLayout(data, device) {
  const mobile = device === 'mobile'
  const desktop = device === 'desktop'
  const width = desktop ? 872 : mobile ? 360 : 768
  const margin = mobile ? 22 : desktop ? 44 : 36
  const ribbon = mobile ? 34 : desktop ? 46 : 42
  const titleSize = mobile ? 39 : desktop ? 76 : 64
  const photoX = mobile ? margin : Math.round(width * .51)
  const imageWidth = width - photoX - (mobile ? margin : 0)
  const titleX = mobile ? margin + 49 : margin
  const titleWidth = mobile ? width - titleX - margin : photoX - titleX - 22
  const nameHeight = titleHeight(data.restaurant.name, titleWidth, titleSize, .97, mobile ? .51 : .6)
  const titleY = ribbon + (mobile ? 23 : 88)
  const photoY = mobile ? titleY + nameHeight + 32 : ribbon
  const photoHeight = mobile ? 185 : Math.max(desktop ? 348 : 304, titleY + nameHeight + 39 - photoY)
  const heroEnd = photoY + photoHeight
  const menuY = heroEnd + (mobile ? 27 : 32)
  const columnWidth = mobile ? width - margin * 2 : (width - margin * 2 - 30) / 2
  const objects = []

  diamondRibbon(objects, width, ribbon)
  objects.push(
    restaurantLogo(data, margin, ribbon + (mobile ? 24 : 25), mobile ? 34 : 46, guajira.accent),
    restaurantTitle(data, titleX, titleY, titleWidth, nameHeight, {
      font: guajira.font, color: guajira.ink, size: titleSize, weight: 710, lineHeight: .97, letterSpacing: -titleSize * .031,
    }),
    kindLabel('Carta', titleX, titleY + nameHeight + 3, titleWidth, 21, {
      font: 'dm-sans', size: mobile ? 12 : 14, color: guajira.accent, weight: 690, letterSpacing: 1.25, textCase: 'uppercase',
    }),
    image('regional-cover', 'Fotografía gastronómica regional', '/images/series-guajira.webp', photoX, photoY, imageWidth, photoHeight, {
      alt: 'Pescado asado con arroz de coco, plátanos y limón',
    }),
    rule('cover-rule', margin, heroEnd + (mobile ? 9 : 14), width - 2 * margin, guajira.rule, 1.5),
  )
  const options = {
    x: margin, y: menuY, width: columnWidth, style: guajira, heading: 'rule',
    titleSize: mobile ? 25 : 30, nameSize: mobile ? 17 : 19, descriptionSize: mobile ? 14 : 15,
    priceSize: mobile ? 15 : 17, rowMin: mobile ? 56 : 64, gap: mobile ? 17 : 21,
  }
  const end = mobile ? menuColumn(objects, data, data.categories, options) : pairedMenu(objects, data, options, width)
  emptyMenu(objects, data, menuY, width, guajira)
  const footerY = Math.max(menuY + 45, end)
  objects.push(imprint(width, footerY + 3, guajira.muted, { align: 'left', inset: margin, size: 12 }))
  return { width, height: footerY + 40, objects }
}

function botanicalLayout(data, device) {
  const mobile = device === 'mobile'
  const desktop = device === 'desktop'
  const width = desktop ? 884 : mobile ? 360 : 768
  const margin = mobile ? 22 : desktop ? 49 : 39
  const usable = width - margin * 2
  const objects = []
  const size = mobile ? 50 : desktop ? 87 : 71
  const photoX = margin + Math.round(usable * (mobile ? .23 : .49))
  const photoWidth = width - photoX - margin
  const titleWidth = mobile ? usable : photoX - margin - 10
  const titleY = mobile ? 69 : 101
  const titleBox = titleHeight(data.restaurant.name, titleWidth, size, .87, mobile ? .48 : .53)
  const photoY = mobile ? titleY + titleBox + 18 : Math.max(114, titleY + Math.round(titleBox * .35))
  const photoHeight = mobile ? 174 : desktop ? 266 : 233
  const heroEnd = Math.max(titleY + titleBox, photoY + photoHeight)
  const curve = mobile ? '48px 8px 44px 8px' : '94px 8px 76px 10px'

  objects.push(
    rule('mast-top', margin, 23, usable, botanical.rule),
    rule('mast-bottom', margin, 54, usable, botanical.rule),
    restaurantLogo(data, margin + 2, 27, 22, botanical.accent),
    imprint(width, 32, botanical.muted, { align: 'right', inset: margin, size: 12 }),
    shape('sage-matte', 'Respaldo salvia', 'rectangle', photoX + 7, photoY - 8, photoWidth - 1, photoHeight + 15, '#dce6d3', { radius: curve }),
    image('pantry-cover', 'Fotografía de ingredientes vegetales', '/images/series-botanical.webp', photoX, photoY, photoWidth, photoHeight, {
      radius: curve, alt: 'Ensalada de hojas frescas con rábanos y flores',
    }),
    restaurantTitle(data, margin, titleY, titleWidth, titleBox, {
      font: botanical.font, color: botanical.ink, size, weight: 630, lineHeight: .87, letterSpacing: -size * .026,
    }),
  )
  if (!mobile) {
    const branchY = Math.min(photoY + 160, Math.max(titleY + titleBox + 12, photoY + 90))
    objects.push(ornament('specimen-leaf', 'Rama botánica', 'botanical', margin + 19, branchY, Math.round(titleWidth * .62), 66, '#56764e', { rotation: -17 }))
  } else {
    objects.push(ornament('specimen-leaf', 'Rama botánica', 'botanical', margin - 1, photoY + 83, 64, 31, '#56764e', { rotation: -28 }))
  }

  const categorySize = mobile ? 27 : 32
  const rail = mobile ? 0 : desktop ? 177 : 148
  let y = heroEnd + 25
  emptyMenu(objects, data, y + 8, width, botanical)
  for (const category of data.categories) {
    const labelWidth = mobile ? usable : rail - 19
    const labelHeight = titleHeight(category.name, labelWidth, categorySize, 1.02, .55)
    const rowStart = y + 11 + (mobile ? labelHeight + 7 : 4)
    objects.push(
      rule(`separator-${category.id}`, margin, y, usable, botanical.rule),
      text(`category-${category.id}`, 'Título de categoría', category.name, margin, y + 9,
        labelWidth, labelHeight, {
          font: botanical.display, color: botanical.accent, size: categorySize, italic: true, weight: 690, lineHeight: 1.02,
        }, bound('category', category.id, 'name'), { semantic: 'heading' }),
    )
    const contentEnd = menuColumn(objects, data, [category], {
      x: margin + rail, y: rowStart, width: usable - rail, style: botanical, showCategoryHeading: false,
      nameSize: mobile ? 17 : 19, descriptionSize: mobile ? 14 : 15, priceSize: mobile ? 15 : 17,
      photos: mobile ? false : 49, rowMin: mobile ? 54 : 63, gap: 0,
    })
    y = Math.max(contentEnd + 6, y + labelHeight + 25)
  }
  const footerY = Math.max(heroEnd + 72, y + 6)
  objects.push(rule('end-rule', margin, footerY, usable, botanical.rule))
  return { width, height: footerY + 23, objects }
}

function masalaLayout(data, device) {
  const mobile = device === 'mobile'
  const desktop = device === 'desktop'
  const width = desktop ? 864 : mobile ? 360 : 768
  const margin = mobile ? 36 : desktop ? 55 : 47
  const usable = width - margin * 2
  const size = mobile ? 39 : desktop ? 71 : 62
  const nameWidth = width - (mobile ? 58 : 132)
  const nameHeight = titleHeight(data.restaurant.name, nameWidth, size, 1.04, mobile ? .58 : .63)
  const titleY = mobile ? 58 : 77
  const photoWidth = mobile ? 239 : desktop ? 412 : 355
  const photoHeight = mobile ? 187 : desktop ? 264 : 234
  const photoX = (width - photoWidth) / 2
  const photoY = titleY + nameHeight + (mobile ? 27 : 36)
  const menuY = photoY + photoHeight + (mobile ? 25 : 34)
  const curve = `${photoWidth / 2}px ${photoWidth / 2}px 8px 8px`
  const objects = [
    shape('wine-panel', 'Panel granate', 'rectangle', mobile ? 12 : 20, mobile ? 12 : 20,
      width - (mobile ? 24 : 40), photoY + Math.round(photoHeight * .48), '#633048'),
    restaurantLogo(data, (width - (mobile ? 28 : 34)) / 2, mobile ? 22 : 32, mobile ? 28 : 34, masala.accent),
    restaurantTitle(data, (width - nameWidth) / 2, titleY, nameWidth, nameHeight, {
      font: masala.font, color: masala.ink, size, weight: 700, align: 'center', lineHeight: 1.04, letterSpacing: -size * .021,
    }),
    kindLabel('Carta', margin, titleY + nameHeight + 2, usable, 22, {
      font: 'dm-sans', color: masala.accent, size: mobile ? 12 : 14, align: 'center',
      weight: 700, textCase: 'uppercase', letterSpacing: 1.3,
    }),
    shape('arch-filigree', 'Arco color azafrán', 'rectangle', photoX - 6, photoY - 6,
      photoWidth + 12, photoHeight + 11, masala.accent, { radius: curve }),
    shape('arch-inner', 'Filete interior oscuro', 'rectangle', photoX - 3, photoY - 3,
      photoWidth + 6, photoHeight + 5, masala.background, { radius: curve }),
    image('spice-cover', 'Fotografía de gastronomía india', '/images/series-masala.webp', photoX, photoY, photoWidth, photoHeight, {
      radius: curve, alt: 'Bandeja con curry, arroz, pollo, pan y especias',
    }),
  ]
  if (!mobile) {
    const orbit = photoY + photoHeight * .58
    const ornamentWidth = Math.min(108, photoX - margin - 22)
    objects.push(
      ornament('filigree-left', 'Florete ornamental', 'deco', margin + 4, orbit, ornamentWidth, 31, '#d4a577'),
      ornament('filigree-right', 'Florete ornamental', 'deco', width - margin - ornamentWidth - 4, orbit, ornamentWidth, 31, '#d4a577'),
    )
  }

  const options = {
    x: margin, y: menuY, width: mobile ? usable : (usable - 34) / 2, style: masala, heading: 'rule',
    titleSize: mobile ? 25 : 30, nameSize: mobile ? 17 : 19, descriptionSize: mobile ? 14 : 15,
    priceSize: mobile ? 15 : 17, rowMin: mobile ? 55 : 60, gap: mobile ? 17 : 23,
  }
  let end = menuY
  if (mobile) {
    end = menuColumn(objects, data, data.categories, options)
  } else {
    for (let index = 0; index < data.categories.length; index += 2) {
      const [left, right] = data.categories.slice(index, index + 2)
      const first = menuColumn(objects, data, [left], { ...options, y: end })
      const second = right ? menuColumn(objects, data, [right], { ...options, x: width - margin - options.width, y: end }) : first
      end = Math.max(first, second)
    }
  }
  emptyMenu(objects, data, menuY, width, masala)
  const footerY = Math.max(menuY + 47, end)
  const height = footerY + 58
  const frameInset = mobile ? 10 : 14
  objects.push(imprint(width, footerY + 4, masala.muted, { inset: margin, size: 12 }))
  objects.push(ornament('royal-frame', 'Marco doble de la carta', 'frame', frameInset, frameInset,
    width - frameInset * 2, height - frameInset * 2, '#bd895d', { borderWidth: 1.15 }))
  return { width, height, objects }
}

export const TERROIR_COLLECTION = [
  {
    id: 'guajira-ancestral', name: 'Guajira Ancestral', style: 'Editorial', cuisine: 'Colombiana',
    color: guajira.background, orientation: 'Vertical',
    description: 'Arena, terracota y ocre con una franja de rombos y fotografía de una mesa guajira.',
    create: data => collectionDocument('guajira-ancestral', 'Guajira Ancestral', guajira, data, guajiraLayout),
  },
  {
    id: 'botanical-atelier', name: 'Botanical Atelier', style: 'Botánica', cuisine: 'Vegetariano',
    color: botanical.background, orientation: 'Vertical',
    description: 'Marfil y salvia, hojas dibujadas y categorías que acompañan un listado de inspiración botánica.',
    create: data => collectionDocument('botanical-atelier', 'Botanical Atelier', botanical, data, botanicalLayout),
  },
  {
    id: 'royal-masala', name: 'Royal Masala', style: 'Ornamental', cuisine: 'India',
    color: masala.background, orientation: 'Vertical',
    description: 'Azafrán sobre granate y violeta, un arco fotográfico y filetes que enmarcan la carta.',
    create: data => collectionDocument('royal-masala', 'Royal Masala', masala, data, masalaLayout),
  },
]
