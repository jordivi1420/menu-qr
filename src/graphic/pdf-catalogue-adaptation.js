import { extendCollectionDocument, menuColumn } from './graphic-collection-kit.js'
import { pdfAmount } from './pdf-import-layout.js'

const genericTitle = /^(?:men[uú]|carta|nuestr[oa] (?:carta|men[uú]))$/iu
const footerText = /^(?:domicilios|reservas|s[ií]guenos|vis[ií]tanos|contacto|whatsapp|tel[eé]fono|precios en)\b/iu
const end = layer => layer.y + layer.height
const right = layer => layer.x + layer.width
const words = layer => (layer.props?.text || '').trim()
const unspace = value => /^(?:\p{Lu} ){3,}\p{Lu}$/u.test(value) ? value.replaceAll(' ', '') : value
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

function mix(foreground, background, strength) {
  return '#' + [1, 3, 5].map(index => Math.round(parseInt(foreground.slice(index, index + 2), 16) * strength
    + parseInt(background.slice(index, index + 2), 16) * (1 - strength)).toString(16).padStart(2, '0')).join('')
}

function groupRows(page, rows) {
  const byId = new Map(page.objects.map(layer => [layer.id, layer]))
  const priced = rows.flatMap(row => {
    const name = byId.get(row.nameId)
    const price = byId.get(row.priceId)
    return name && price ? [{ name, price }] : []
  }).sort((a, b) => a.name.x - b.name.x)
  const groups = []
  for (const pair of priced) {
    const column = groups.find(group => pair.name.x - group[0].name.x < page.width * .065)
    if (column) column.push(pair)
    else groups.push([pair])
  }
  return groups.map(group => group.sort((a, b) => a.name.y - b.name.y))
}

function pdfMenuColumn(page, group, index, next, appearance) {
  const { name, price } = group[0]
  const x = Math.min(...group.map(row => row.name.x))
  const nameSize = clamp(name.style.size, 13, 32)
  const pad = Math.max(5, nameSize * .48)
  const limit = Math.min(page.width - pad, (next?.[0].name.x ?? page.width) - pad)
  const width = Math.min(limit, Math.max(...group.map(row => right(row.price))) + 5) - x
  const starts = Math.min(...group.map(row => row.name.y))
  const ends = Math.max(...group.map(row => Math.max(end(row.name), end(row.price))))
  const inColumn = layer => layer.x >= x - pad && layer.x < x + width - pad
  const text = page.objects.filter(layer => layer.type === 'text' && words(layer) && inColumn(layer) && !layer.hidden)
  const heading = text.filter(layer => layer.y < starts && end(layer) <= starts + 2 && starts - end(layer) < nameSize * 4.3
    && layer.style.size >= nameSize * .78 && layer.style.size < nameSize * 2.5
    && !genericTitle.test(unspace(words(layer))) && !footerText.test(words(layer)) && !pdfAmount(words(layer)))
    .sort((a, b) => b.y - a.y)[0]
  const top = heading?.y ?? starts
  const footer = Math.min(page.height, ...page.objects.filter(layer => layer.y > ends && (
    layer.type === 'text' && footerText.test(words(layer))
    || layer.props?.pdfArt === 'art' && layer.width > page.width * .78 && layer.height < page.height * .3
  )).map(layer => layer.y))
  const bottom = Math.min(footer - pad, ends + nameSize * 3.8)
  if (width < 112 || bottom - top < 55) return null
  const ink = name.style.color || appearance.ink
  const categoryInk = heading?.style.color || ink
  const body = name.style.font || appearance.font
  const background = page.background || appearance.background
  const description = text.filter(layer => layer.y > end(name) - pad && layer.y < end(name) + nameSize * 2.1
    && layer.style.size < nameSize * .84 && !pdfAmount(words(layer))).sort((a, b) => a.y - b.y)[0]
  const spacedHeading = heading && words(heading) !== unspace(words(heading))
  const titleSize = clamp(heading?.style.size ?? nameSize * 1.12, 16, width * .102)
  const descriptionSize = clamp(description?.style.size ?? nameSize * .69, 12, 18)
  const priceSize = clamp(price.style.size, 12, width / 18)
  const style = {
    ink, accent: categoryInk, price: price.style.color || ink, onAccent: background,
    muted: description?.style.color || mix(ink, background, .81),
    rule: mix(categoryInk, background, .55), rowRule: mix(categoryInk, background, .29),
    display: heading?.style.font || body, heading: body, priceFont: price.style.font || body,
    body: description?.style.font || body, nameWeight: 590, categoryWeight: spacedHeading ? 750 : 650,
    categoryCase: 'uppercase', categoryTracking: spacedHeading ? titleSize * .1 : titleSize * .035,
  }
  const contains = layer => {
    if (layer.id === heading?.id) return true
    const center = layer.y + layer.height / 2
    if (center < top || center >= bottom) return false
    if (layer.type === 'text') return inColumn(layer) && !genericTitle.test(unspace(words(layer))) && !footerText.test(words(layer))
    return ['art', 'stroke'].includes(layer.props?.pdfArt) && layer.height < Math.max(4, nameSize * .2)
      && layer.x >= x - pad && right(layer) <= x + width + pad
  }
  return { index, contains, bottom, options: { x, y: top, width, style, titleSize, nameSize, priceSize, descriptionSize,
    gap: Math.max(11, nameSize * .74), rowMin: Math.max(35, nameSize * 2.2) } }
}

function replaceColumn(column, pending, data) {
  const layers = []
  let y = column.options.y
  while (pending.length) {
    const group = pending[0]
    let best = null
    for (let count = 1; count <= group.products.length; count++) {
      const attempt = []
      const end = menuColumn(attempt, { ...data, dishes: group.products.slice(0, count), catalogProducts: data.dishes },
        [group.category], { ...column.options, y })
      if (end - column.options.gap > column.bottom) break
      best = { attempt, count, end }
    }
    if (!best) break
    layers.push(...best.attempt)
    group.products.splice(0, best.count)
    if (!group.products.length) pending.shift()
    else break
    y = best.end
  }
  if (!layers.length) return layers
  const anchors = layers.filter(layer => layer.binding?.field === 'name')
  const spare = Math.max(0, column.bottom - Math.max(...layers.map(end)))
  const spacing = anchors.length > 1 ? Math.min(column.options.nameSize * .85, spare / (anchors.length - 1)) : 0
  return layers.map(layer => ({ ...layer, id: `pdf-catalog-${column.index}-${layer.id}`,
    y: layer.y + spacing * Math.max(0, anchors.findLastIndex(anchor => anchor.y <= layer.y)),
    props: { ...layer.props, section: 'catalog', ...(layer.type === 'text' && { fitText: true }) } }))
}

export function adaptPdfCatalogue(document, rows, data) {
  if (!data.dishes.length) throw new Error('Registra tus productos para adaptar esta carta.')
  const catalogue = new Map(data.categories.map(category => [category.id, { category, products: [] }]))
  for (const dish of data.dishes) catalogue.get(dish.categoryId)?.products.push(dish)
  const pending = [...catalogue.values()].filter(group => group.products.length)
  if (!pending.length) throw new Error('Asigna tus productos a una categoría para adaptar la carta.')
  let replaced = 0
  const pages = document.pages.map(page => {
    const groups = groupRows(page, rows.filter(row => row.pageId === page.id))
    const columns = groups.map((group, index) => pdfMenuColumn(page, group, index, groups[index + 1], document.appearance)).filter(Boolean)
    if (!columns.length) return page
    replaced += columns.length
    const objects = page.objects.filter(layer => !columns.some(column => column.contains(layer)))
    return { ...page, objects: [...objects, ...columns.flatMap(column => replaceColumn(column, pending, data))] }
  })
  if (!replaced) throw new Error('El PDF no tiene una zona de precios que podamos adaptar. Puedes vincular sus capas en el editor.')
  const expanded = extendCollectionDocument({ ...document, pages, collectionPages: true, catalogSnapshot: [] }, data)
  return { ...expanded, catalogSnapshot: data.dishes.filter(dish => catalogue.has(dish.categoryId)).map(dish => dish.id) }
}
