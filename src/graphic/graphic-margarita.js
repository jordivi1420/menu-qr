import { formatProductPrice } from '../menu-data.js'
import { getProductPricing } from '../product-model.js'
import { bound, collectionDocument, emptyMenu, estimatedLines, image, imprint, kindLabel, restaurantTitle, rule, shape, text } from './graphic-collection-kit.js'

const id = 'margarita-donas'
const name = 'Margarita · Donas y café'
const rose = {
  background: '#ffedf3', ink: '#4d3042', primary: '#a92d61', secondary: '#78415a',
  accent: '#a92d61', onAccent: '#ffedf3', muted: '#66384f', rule: '#d96691',
  display: 'dancing', heading: 'dancing', body: 'barlow', priceFont: 'dancing',
  categoryWeight: 700, font: 'barlow', detailFont: 'dancing',
}
const berry = '#ed699e'
const blush = '#f5a6c5'
const handInk = '#c23b76'
const dimensions = { desktop: 840, tablet: 690, mobile: 360 }

function corner(id, width, height, { x, y, w, h, fill, rotation, radius }) {
  return shape(id, 'Mancha decorativa rosa', 'rectangle', x * width, y * width + height, w * width, h * width, fill, { rotation, radius })
}

function artboard(data, device) {
  const width = dimensions[device]
  const scale = width / dimensions.desktop
  const gutter = width * .125
  const lineWidth = width * .603
  const rightGutter = width - width * .068 - lineWidth
  const start = width * .326
  const large = 107 * scale
  const categorySize = Math.max(12, 24 * scale)
  const nameSize = 60 * scale
  const priceSize = 51 * scale
  const bodySize = Math.max(15, 31 * scale)
  const availabilitySize = Math.max(11, 19 * scale)
  const catalog = data.catalogProducts || data.dishes
  const title = restaurantTitle(data, width * .133, width * .137, width * .734, large * 1.37, {
    font: 'dancing', size: large, weight: 700, color: handInk, align: 'center', lineHeight: 1,
  })
  const objects = [
    kindLabel('Donas y café', width * .24, width * .088, width * .52, width * .059, {
      font: 'barlow', size: 37 * scale, weight: 700, align: 'center', color: rose.ink, textCase: 'uppercase', letterSpacing: .6 * scale,
    }),
    { ...title, props: { ...title.props, section: 'cover', fitText: true } },
    shape('cover-dot-start', 'Punto rosa izquierdo', 'ellipse', width * .123, width * .208, width * .013, width * .013, handInk),
    shape('cover-dot-end', 'Punto rosa derecho', 'ellipse', width * .864, width * .208, width * .013, width * .013, handInk),
  ]
  const catalogue = { section: 'catalog', fitText: true }
  let y = start
  let rows = 0
  let secondLane
  for (const category of data.categories) {
    const products = data.dishes.filter(dish => dish.categoryId === category.id)
    const x = rows < 2 ? gutter : rightGutter
    if (rows >= 2) secondLane ??= y
    const categoryHeight = Math.max(categorySize * 1.14, estimatedLines(category.name, lineWidth, categorySize, .55) * categorySize * 1.1)
    objects.push(text(`category-${category.id}`, 'Nombre de la categoría', category.name, x, y, lineWidth, categoryHeight, {
      font: 'barlow', size: categorySize, weight: 700, color: rose.secondary, textCase: 'uppercase', letterSpacing: .9 * scale, lineHeight: 1.05,
    }, bound('category', category.id, 'name'), { ...catalogue, semantic: 'heading' }))
    y += categoryHeight + 5 * scale

    for (const dish of products) {
      const left = rows < 2 ? gutter : rightGutter
      if (rows >= 2) secondLane ??= y
      const key = `dish-${dish.id}`
      const price = formatProductPrice(dish, catalog)
      const pricing = getProductPricing(dish, catalog)
      const priceWidth = Math.min(lineWidth * .48, Math.max(priceSize * 3.65, price.length * priceSize * .38))
      const copyWidth = lineWidth - priceWidth - 10 * scale
      const nameLines = estimatedLines(dish.name, copyWidth, nameSize, .46)
      const nameHeight = Math.max(nameSize * 1.12, nameLines * nameSize * 1.04)
      const priceHeight = priceSize * 1.24
      const priceX = left + lineWidth - priceWidth
      const rowHead = Math.max(nameHeight, priceHeight + (pricing.available ? 0 : availabilitySize * 1.45))
      const leadersStart = left + dish.name.length * nameSize * .45 + 12 * scale
      const leadersWidth = Math.min(priceX - leadersStart, width * .17)
      if (nameLines === 1 && leadersWidth > 18 * scale) {
        const leader = rule(`${key}-rule`, priceX - leadersWidth, y + nameSize * .81, leadersWidth, rose.rule, Math.max(1.5, 4 * scale))
        objects.push({ ...leader, name: 'Guía punteada del precio', props: { dotted: true, section: 'catalog' } })
      }
      objects.push(text(`${key}-name`, 'Nombre del producto', dish.name, left, y, copyWidth, nameHeight, {
        font: 'dancing', size: nameSize, weight: 700, color: rose.primary, lineHeight: 1.02,
      }, bound('dish', dish.id, 'name'), catalogue))
      objects.push(text(`${key}-price`, 'Precio del producto', price, priceX, y + 3 * scale, priceWidth, priceHeight, {
        font: 'dancing', size: priceSize, weight: 700, color: rose.primary, align: 'right', lineHeight: 1.06,
      }, bound('dish', dish.id, 'price'), catalogue))
      objects.push(text(`${key}-available`, 'Disponibilidad del producto', pricing.available ? '' : 'Agotado', priceX, y + priceHeight,
        priceWidth, availabilitySize * 1.25, {
          font: 'barlow', size: availabilitySize, weight: 700, color: rose.secondary, align: 'right', lineHeight: 1.1,
        }, bound('dish', dish.id, 'available'), { ...catalogue, hideAvailable: true }))
      const description = dish.description || ''
      const descriptionHeight = description ? estimatedLines(description, lineWidth, bodySize, .46) * bodySize * 1.2 : 0
      if (descriptionHeight) objects.push(text(`${key}-description`, 'Descripción del producto', description, left,
        y + rowHead + 2 * scale, lineWidth, descriptionHeight + 4 * scale, {
          font: 'barlow', size: bodySize, weight: 650, color: rose.ink, lineHeight: 1.16,
        }, bound('dish', dish.id, 'description'), catalogue))
      y += rowHead + descriptionHeight + 28 * scale
      rows++
    }
    y += 12 * scale
  }

  emptyMenu(objects, data, start + width * .13, width, rose)
  const height = Math.max(width * 1.41, y + width * .138)
  const upperY = start - width * .027
  const donutSize = width * .412
  const upperSize = secondLane == null ? donutSize : Math.min(donutSize, (secondLane - upperY) / 1.18)
  const upperDonut = image('dona-glaseada', 'Ilustración de dona glaseada', '/images/margarita-dona-glaseada.webp', width * .785,
    upperY, upperSize, upperSize, { fit: 'contain', rotation: 12 })
  const lowerDonut = image('dona-artesanal', 'Ilustración de dona artesanal', '/images/margarita-dona-artesanal.webp', -width * .16,
    Math.min((secondLane ?? start + width * .58) + width * .024, height - width * .43), width * .451, donutSize, { fit: 'contain', rotation: -10 })
  objects.unshift(
    corner('cover-corner-rose', width, 0, { x: -.172, y: -.186, w: .557, h: .34, fill: berry, rotation: -15, radius: '48% 46% 32% 57% / 38% 48% 55% 61%' }),
    corner('cover-corner-blush', width, 0, { x: .831, y: -.098, w: .242, h: .256, fill: blush, rotation: 23, radius: '52% 43% 34% 66% / 31% 47% 64% 69%' }),
    corner('foot-corner-blush', width, height, { x: -.109, y: -.192, w: .273, h: .192, fill: blush, rotation: -26, radius: '35% 49% 44% 56% / 37% 53% 52% 61%' }),
    corner('foot-corner-rose', width, height, { x: .625, y: -.16, w: .536, h: .16, fill: berry, rotation: -16, radius: '52% 38% 42% 47% / 58% 34% 52% 41%' }),
    { ...upperDonut, props: { ...upperDonut.props, section: 'catalog' } },
    { ...lowerDonut, props: { ...lowerDonut.props, section: 'catalog' } },
  )
  objects.push(imprint(width, height - width * .151, rose.secondary, { size: Math.max(11, 22 * scale) }))
  return { width, height, detailStart: start - 9 * scale, objects }
}

export const MARGARITA_TEMPLATE = {
  id, name, style: 'Pastel', cuisine: 'Cafetería', orientation: 'Vertical', color: berry,
  description: 'Donas ilustradas, caligrafía de color frambuesa y una carta rosa de composición escalonada.',
  create: data => collectionDocument(id, name, rose, data, artboard),
}
