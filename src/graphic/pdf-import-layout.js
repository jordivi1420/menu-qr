import { graphicProductLink } from './product-bindings.js'

const money = /(?:(?:COP|US\$|\$|€)\s*)?\d+(?:[.,\u00a0 ]\d{2,3})*(?:\s*(?:COP|€))?$/iu
const priceMark = /\$|€|COP|\d[.,]\d{2,3}/iu

export function pdfAmount(value) {
  const content = String(value ?? '').trim().replace(/^(?:desde|a partir de)\s+/iu, '')
  return priceMark.test(content) && money.exec(content)?.[0] === content
}

function normalizeName(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

export function pdfInkAppearance(style) {
  return JSON.stringify(Object.entries(style || {}).sort(([left], [right]) => left.localeCompare(right)))
}

// Compose the PDF coordinate transform with the page's displayed viewport.
export function multiplyPdfTransforms(a, b) {
  return [
    a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
  ]
}

export function pdfSplitLine(value, estimate) {
  const text = value.trim().replace(/\s+/gu, ' ')
  if (!text || pdfAmount(text)) return [{ text, start: 0, end: 1 }]
  const match = /\s+(?:[.·…]+\s*)?((?:(?:desde|a partir de)\s+)?(?:(?:COP|US\$|\$|€)\s*)?\d+(?:[.,\u00a0 ]\d{2,3})*(?:\s*(?:COP|€))?)$/iu.exec(text)
  if (!match || !pdfAmount(match[1])) return [{ text, start: 0, end: 1 }]
  const name = text.slice(0, match.index).trimEnd()
  if (!name) return [{ text, start: 0, end: 1 }]
  const total = estimate(text) || text.length
  return [
    { text: name, start: 0, end: estimate(name) / total },
    { text: match[1], start: estimate(text.slice(0, -match[1].length)) / total, end: 1 },
  ]
}

export function nativePdfSlots(content, viewport, measure) {
  const runs = []
  for (const item of content.items) {
    if (!item.str?.trim() || !item.transform) continue
    const matrix = multiplyPdfTransforms(viewport.transform, item.transform)
    // Keep vertical and strongly rotated lettering in the page art.
    if (matrix[0] <= 0 || Math.abs(matrix[1]) > Math.abs(matrix[0]) * .075 || item.dir === 'ttb') continue
    const size = Math.hypot(matrix[2], matrix[3])
    const width = item.width * viewport.scale
    if (size < 4 || width < 2 || !Number.isFinite(size + width + matrix[4] + matrix[5])) continue
    const style = content.styles[item.fontName] || {}
    const family = style.fontFamily || 'sans-serif'
    const font = /(?:^|[, ])serif/i.test(family) ? 'playfair' : 'dm-sans'
    const previous = runs.at(-1)
    const x = matrix[4]
    const baseline = matrix[5]
    const str = item.str.trim()
    const space = previous ? x - previous.x - previous.width : Number.POSITIVE_INFINITY
    const joinsPrice = previous && /^(?:desde\s+)?(?:COP|US\$|\$|€)$/iu.test(previous.text)
    const currency = /^(?:COP|US\$|\$|€)$/iu.test(str)
    if (previous && !previous.endOfLine && Math.abs(previous.baseline - baseline) < size * .12
        && previous.fontName === item.fontName && Math.abs(previous.size - size) < .6
        && space >= -size * .21 && space < size * .48 && !currency && (joinsPrice || !pdfAmount(str))) {
      previous.text += `${space > size * .10 || previous.trailingSpace || /^\s/u.test(item.str) ? ' ' : ''}${str}`
      previous.width = x + width - previous.x
      previous.endOfLine = item.hasEOL
      previous.trailingSpace = /\s$/u.test(item.str)
      continue
    }
    runs.push({ x, baseline, width, size, font, fontName: item.fontName, family, text: str,
      ascent: Number.isFinite(style.ascent) ? Math.min(1.18, Math.max(.62, style.ascent)) : .88,
      descent: Number.isFinite(style.descent) ? Math.min(.45, Math.abs(style.descent)) : .27,
      endOfLine: item.hasEOL, trailingSpace: /\s$/u.test(item.str),
    })
  }

  return runs.flatMap(run => {
    const { x, baseline, width, size, ascent, descent, family, font } = run
    return pdfSplitLine(run.text, value => measure(value, size, family)).map(({ text, start, end }) => ({
      text, size, font, x: x + width * start, y: baseline - size * ascent,
      width: width * (end - start), height: size * (ascent + descent),
    }))
  })
}

export function pdfLinkRows(document, dishes) {
  const byName = new Map()
  for (const dish of dishes) {
    const key = normalizeName(dish.name)
    byName.set(key, byName.has(key) ? null : dish.id)
  }
  return document.pages.flatMap((page, index) => {
    const layers = page.objects.filter(layer => layer.type === 'text' && layer.props?.text?.trim())
    const prices = layers.filter(layer => pdfAmount(layer.props.text))
    const names = layers.filter(layer => !pdfAmount(layer.props.text) && /\p{L}/u.test(layer.props.text))
    const assigned = new Map()
    for (const price of prices) {
      const center = price.y + price.height / 2
      const neighbor = names.filter(name => !assigned.has(name.id) && name.x < price.x
        && Math.abs(name.y + name.height / 2 - center) < Math.max(price.height, name.height) * .57
        && name.x + name.width <= price.x + Math.min(price.width, 18))
        .sort((a, b) => (b.x + b.width) - (a.x + a.width))[0]
      if (neighbor) assigned.set(neighbor.id, price)
    }
    return names.flatMap(name => {
      const price = assigned.get(name.id)
      const suggested = byName.get(normalizeName(name.props.text)) || ''
      if (!price && !suggested) return []
      return [{ id: `${page.id}/${name.id}`, pageId: page.id, page: index + 1, nameId: name.id, priceId: price?.id,
        name: name.props.text, price: price?.props.text, suggested }]
    })
  })
}

export function linkPdfCatalogue(document, rows, selections, dishes) {
  const byId = new Map(dishes.map(dish => [dish.id, dish]))
  const bindings = new Map()
  for (const row of rows) {
    const dish = byId.get(selections[row.id])
    if (!dish) continue
    if (!bindings.has(row.pageId)) bindings.set(row.pageId, new Map())
    const page = bindings.get(row.pageId)
    page.set(row.nameId, graphicProductLink(dish, 'name'))
    if (row.priceId) page.set(row.priceId, graphicProductLink(dish, 'price'))
  }
  return {
    ...document,
    catalogSnapshot: dishes.map(({ id }) => id),
    pages: document.pages.map(page => {
      const found = bindings.get(page.id)
      if (!found) return page
      const objects = page.objects.map(layer => found.has(layer.id) ? { ...layer, binding: found.get(layer.id) } : layer)
      return { ...page, objects }
    }),
  }
}
