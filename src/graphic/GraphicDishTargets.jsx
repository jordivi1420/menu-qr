import { useContext } from 'react'
import { DishIndicators, InlineMenuDetails, SoldOutStamp, dishMediaDescription } from '../MenuInteraction.jsx'
import { productVideoSource, videoSource } from '../menu-data.js'
import { getProductPhoto, getProductPricing } from '../product-model.js'
import { graphicFont } from './graphic-fonts.js'
import { graphicBinding } from './graphic-model.js'

const dishFields = new Set(['name', 'price', 'description', 'photo', 'available', 'variantPrice', 'variants', 'variantPhoto', 'promoPrice', 'promoLabel', 'comboContent'])

function objectBounds(object) {
  const radians = (object.rotation || 0) * Math.PI / 180
  const cosine = Math.abs(Math.cos(radians))
  const sine = Math.abs(Math.sin(radians))
  const width = cosine * object.width + sine * object.height
  const height = sine * object.width + cosine * object.height
  return { x: object.x + (object.width - width) / 2, y: object.y + (object.height - height) / 2, width, height }
}

function union(left, right) {
  const x = Math.min(left.x, right.x)
  const y = Math.min(left.y, right.y)
  return {
    x, y,
    width: Math.max(left.x + left.width, right.x + right.width) - x,
    height: Math.max(left.y + left.height, right.y + right.height) - y,
  }
}

function clashes(rect, other) {
  return rect.x + 1 < other.x + other.width && rect.x + rect.width > other.x + 1
    && rect.y + 1 < other.y + other.height && rect.y + rect.height > other.y + 1
}

function fit(rect, page) {
  const x = Math.max(0, rect.x)
  const y = Math.max(0, rect.y)
  return { x, y, width: Math.max(0, Math.min(page.width, rect.x + rect.width) - x), height: Math.max(0, Math.min(page.height, rect.y + rect.height) - y) }
}

function localPosition(rect, anchor) {
  return { left: rect.x - anchor.x, top: rect.y - anchor.y, width: rect.width, height: rect.height }
}

function markPosition(row, page) {
  const right = row.x + row.width
  if (page.width - right >= 16) return { x: right + Math.min(4, page.width - right - 13), y: row.y + 2 }
  if (row.x >= 16) return { x: row.x - 16, y: row.y + 2 }
  return { x: Math.max(0, page.width - 16), y: Math.max(0, row.y + row.height - 16) }
}

export function GraphicDishTargets({ page, objects, data, scale, onDishOpen, photos }) {
  const inline = useContext(InlineMenuDetails)
  const groups = new Map()
  const reserved = []
  const byId = new Map(data.dishes.map((dish) => [dish.id, dish]))
  for (const object of objects) {
    const { binding, props, style, type } = object
    if (style?.opacity === 0) continue
    const rect = fit(objectBounds(object), page)
    if (rect.width < 1 || rect.height < 1) continue
    const boundVideo = binding?.kind === 'dish' && binding.field === 'video' && productVideoSource(byId.get(binding.id))
    if (type === 'catalog' || (type === 'video' && (boundVideo || videoSource(graphicBinding(object, data) || props?.url))) || binding?.kind === 'category') reserved.push(rect)
    if (binding?.kind !== 'dish' || !dishFields.has(binding.field) || !byId.has(binding.id) || props?.url) continue
    const value = graphicBinding(object, data)
    if (!value) continue
    const entries = groups.get(binding.id) || []
    entries.push({ rect, field: binding.field, ...(binding.field === 'name' && {
      title: String(value).trim().replace(/\s+/g, ' '), font: style?.font, ink: style?.color,
    }) })
    groups.set(binding.id, entries)
  }

  const ordered = [...groups].map(([id, parts]) => ({ id, parts, label: (parts.find(({ field }) => field === 'name') || parts[0]).rect }))
    .sort((left, right) => left.label.y - right.label.y || left.label.x - right.label.x)

  return ordered.map(({ id, parts, label }) => {
    const product = byId.get(id)
    const pricing = getProductPricing(product, data.dishes)
    const dish = { ...product, photo: getProductPhoto(product, pricing) }
    const { title, font, ink } = parts.find(part => part.title) || {}
    const accessibleName = title && title !== dish.name ? `Ver ${title} (${dish.name})` : `Ver ${dish.name}`
    const obstructions = [...reserved, ...ordered.filter((group) => group.id !== id).flatMap(({ parts: other }) => other.map(({ rect }) => rect))]
    let row = label
    const fragments = []
    for (const { rect } of parts) {
      if (rect === label) continue
      const combined = union(row, rect)
      if (combined.height <= Math.max(112, label.height * 2.4) && !obstructions.some((other) => clashes(combined, other))) row = combined
      else fragments.push(rect)
    }
    const height = Math.max(row.height, Math.min(70, 44 / scale))
    const width = Math.min(Math.max(row.width, 44 / scale), Math.max(row.width, 70))
    const generous = fit({ x: row.x - Math.max(3, (width - row.width) / 2), y: row.y - (height - row.height) / 2, width: width + 6, height }, page)
    const anchor = obstructions.some((other) => clashes(generous, other)) ? row : generous
    const price = parts.find(({ field }) => field === 'price')?.rect
    const marker = markPosition(price ? { ...row, x: price.x, width: price.width } : row, page)
    const accentLine = price || label
    const description = !pricing.available && parts.find(({ field }) => field === 'description')?.rect
    const fullRow = description ? union(row, description) : row
    const stampRow = description && obstructions.some(other => clashes(fullRow, other)) ? row : fullRow

    return <button key={id} className="graph-dish-target" type="button" data-menu-dish={id} data-menu-dish-action aria-label={accessibleName} aria-haspopup={inline ? undefined : 'dialog'} aria-description={dishMediaDescription(dish, photos, !pricing.available)}
      style={{ left: anchor.x, top: anchor.y, width: anchor.width, height: anchor.height }} onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true })
        onDishOpen(id)
      }}>
      <span aria-hidden="true" className="graph-dish-hit" style={{ inset: 0 }} />
      {fragments.map((rect, index) => <span aria-hidden="true" className="graph-dish-hit" key={index} style={localPosition(rect, anchor)} />)}
      <span aria-hidden="true" className="graph-dish-emphasis" style={{ left: accentLine.x - anchor.x, top: accentLine.y + accentLine.height - anchor.y - 2, width: accentLine.width }} />
      <span className="graph-dish-marker" style={{ left: marker.x - anchor.x, top: marker.y - anchor.y }}>
        <DishIndicators dish={dish} />
      </span>
      {!pricing.available && <SoldOutStamp style={{
        ...localPosition(stampRow, anchor), right: 'auto', bottom: 'auto',
        '--menu-sold-out-font': font ? graphicFont(font) : undefined, '--menu-sold-out-ink': ink,
      }} />}
    </button>
  })
}
