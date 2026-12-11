import {
  collectionDocument, emptyMenu, estimatedLines, image, imprint, kindLabel, menuColumn,
  ornament, pairedMenu, restaurantTitle, rule, shape,
} from './graphic-collection-kit.js'

const palette = {
  background: '#f5e8d3', ink: '#251514', primary: '#771e32', secondary: '#d3a675',
  wine: '#481622', pale: '#fff2dc', accent: '#771e32', onAccent: '#fff2dc',
  muted: '#5d4238', rule: '#ab776a', rowRule: '#d8beaa',
  display: 'fraunces', heading: 'dm-sans', body: 'dm-sans', price: '#701c2e',
}

function layout(data, device) {
  const mobile = device === 'mobile'
  const tablet = device === 'tablet'
  const width = mobile ? 360 : tablet ? 768 : 1000
  const inset = mobile ? 26 : tablet ? 34 : 42
  const bannerHeight = mobile ? 177 : tablet ? 291 : 350
  const photoX = mobile ? 16 : Math.round(width * .49)
  const photoY = mobile ? bannerHeight - 10 : 0
  const photoHeight = mobile ? 204 : bannerHeight
  const photoWidth = mobile ? width - photoX * 2 : width - photoX
  const headlineY = mobile ? 50 : tablet ? 79 : 88
  const headlineHeight = mobile ? 52 : tablet ? 125 : 144
  const nameWidth = mobile ? 308 : photoX - inset - 28
  let nameSize = mobile ? 21 : tablet ? 24 : 28
  while (nameSize > 14 && estimatedLines(data.restaurant.name, nameWidth, nameSize, .57) > 2) nameSize -= 1
  const objects = [
    shape('vino', 'Banda granate', 'rectangle', 0, 0, width, bannerHeight, palette.wine),
    image('bodega-cover', 'Cazuela, aceitunas y pan', '/images/series-bodega.webp', photoX, photoY, photoWidth, photoHeight, {
      cropY: 55, alt: 'Gambas al ajillo, pan tostado y aceitunas en una mesa de tapas',
    }),
    ornament('bodega-mark', 'Filete de imprenta', 'deco', inset, mobile ? 22 : 43, mobile ? 86 : 110, 28, palette.secondary),
    kindLabel(mobile ? 'Carta de la casa' : 'Carta de\nla casa', inset, headlineY, mobile ? 305 : photoX - inset - 26, headlineHeight, {
      font: 'fraunces', size: mobile ? 37 : tablet ? 51 : 70, color: palette.pale, weight: 680, lineHeight: .98, letterSpacing: -.85,
    }),
    restaurantTitle(data, inset, headlineY + headlineHeight + (mobile ? 9 : 14), nameWidth,
      mobile ? 49 : 69, {
        font: 'fraunces', size: nameSize, color: palette.pale, weight: 440, lineHeight: 1.13,
      }),
  ]
  const menuY = photoY + photoHeight + (mobile ? 27 : 34)
  const twoColumns = !mobile && data.categories.length > 1
  const bodyWidth = width - inset * 2
  const columnGap = tablet ? 38 : 50
  const options = {
    style: palette, x: inset, y: menuY, width: twoColumns ? Math.floor((bodyWidth - columnGap) / 2) : bodyWidth,
    titleSize: mobile ? 25 : tablet ? 27 : 31, nameSize: mobile ? 17 : 19,
    descriptionSize: mobile ? 13 : 14, priceSize: mobile ? 14 : 16,
    rowMin: mobile ? 64 : 69, gap: mobile ? 18 : 25, photos: mobile ? false : 46,
  }
  const bottom = twoColumns ? pairedMenu(objects, data, options, width) : menuColumn(objects, data, data.categories, options)
  emptyMenu(objects, data, bottom + 2, width, palette)
  const footer = bottom + (data.categories.length ? 7 : 46)
  objects.push(
    rule('bodega-footer-rule', inset, footer, bodyWidth, palette.rule),
    imprint(width, footer + 13, palette.muted, { inset, size: mobile ? 11 : 12 }),
  )
  return { width, height: footer + 51, objects }
}

export const BODEGA_TEMPLATE = {
  id: 'bodega-espanola',
  name: 'Bodega Española',
  style: 'Editorial',
  cuisine: 'Española y tapas',
  color: palette.background,
  orientation: 'Horizontal',
  description: 'Granate de bodega, una mesa de tapas a sangre y una carta compuesta sobre papel crema.',
  create: (data) => collectionDocument('bodega-espanola', 'Bodega Española', palette, data, layout),
}
