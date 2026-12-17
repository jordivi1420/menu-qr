import { BRAND_TYPE_ROLES, brandColorMap, brandHex, brandLogoForSurface, readableBrandColor } from '../design/brand-model.js'

const sizeDefaults = Object.fromEntries(BRAND_TYPE_ROLES.map(({ id, size }) => [id, size]))
const types = {
  restaurant: { name: 'heading' },
  category: { name: 'subtitle' },
  dish: { name: 'subtitle', description: 'description', price: 'price', variantPrice: 'price', promoPrice: 'price', available: 'body' },
}
const equal = (left, right) => left === right || JSON.stringify(left) === JSON.stringify(right)

function isInherited(value, original, previous) {
  return value === undefined || equal(value, original) || previous !== undefined && equal(value, previous)
}

function textRole({ binding, id, props }) {
  return types[binding?.kind]?.[binding.field] || (props?.semantic === 'heading' || id === 'menu-title' ? 'heading'
    : ['currency', 'note', 'menu-note'].includes(id) ? 'body' : null)
}

function textPatch(object, snapshot, surface, originalSurface) {
  const role = textRole(object)
  if (!role) return {}
  const style = object.style || {}
  const font = snapshot.typography[role]
  const size = style.size || style.textSize || sizeDefaults[role]
  const scaled = size * font.size / sizeDefaults[role]
  // Keep the type hierarchy and fit the existing box on each artboard.
  const heightLimit = Math.max(size / font.leading, object.height / font.leading)
  const patch = {
    font: font.font, weight: font.weight, lineHeight: font.leading,
    size: Math.round(Math.min(scaled, heightLimit) * 10) / 10,
  }
  const color = brandHex(style.color)
  // A light title on a dark image or band belongs to that surface.
  if (!color || readableBrandColor(color, originalSurface) === color) {
    const colors = snapshot.colors
    patch.color = readableBrandColor(role === 'price' ? colors.accent : role === 'subtitle' ? colors.secondary
      : role === 'heading' ? colors.primary : colors.text, surface)
  }
  return patch
}

function styleForObject(object, snapshot, surface, originalSurface) {
  if (object.type === 'text') return textPatch(object, snapshot, surface, originalSurface)
  if (object.type === 'line' && /^(dish|category)-/.test(object.id)) return {
    borderColor: readableBrandColor(snapshot.colors.secondary, surface),
    borderWidth: snapshot.components.borderWidth,
    opacity: snapshot.components.divider === 'none' ? 0 : object.style?.opacity ?? 1,
  }
  return {}
}

function brandBoard(board, reference, appearance, snapshot, previous) {
  const originalPaper = brandHex(reference?.background || appearance.background) || '#ffffff'
  const prevPaper = previous?.colors?.background
  const replacePaper = !board.backgroundImage && !board.backgroundGradient && isInherited(board.background, reference?.background ?? appearance.background, prevPaper)
  const background = replacePaper ? snapshot.colors.background : board.background
  const objects = new Map(reference?.objects.map(object => [object.id, object]))
  return {
    ...board,
    background,
    objects: board.objects.map(object => {
      if (object.locked) return object
      const original = objects.get(object.id)
      if (!original) return object
      const patch = styleForObject(original, snapshot, background, originalPaper)
      const previousSurface = replacePaper ? prevPaper || originalPaper : board.background
      const prior = previous ? styleForObject(original, previous, previousSurface, originalPaper) : {}
      const style = { ...object.style }
      for (const [key, value] of Object.entries(patch)) {
        if (object.type === 'text' && key === 'weight' && !isInherited(style.fontWeight, original.style?.fontWeight)) continue
        if (object.type === 'text' && key === 'size' && !isInherited(style.textSize, original.style?.textSize)) continue
        if (isInherited(style[key], original.style?.[key], prior[key])) style[key] = value
      }
      return equal(style, object.style) ? object : { ...object, style }
    }),
  }
}

function applySnapshot(document, snapshot, reference) {
  const appearance = document.appearance || {}
  const previous = appearance.brandStyles
  const referencePages = new Map(reference?.pages.map(page => [page.id, page]))
  const pages = document.pages.map(page => {
    const baseline = referencePages.get(page.id)
    return {
      ...brandBoard(page, baseline, appearance, snapshot, previous),
      ...(page.variants && { variants: Object.fromEntries(Object.entries(page.variants).map(([device, board]) => [
        device, brandBoard(board, baseline?.variants?.[device], appearance, snapshot, previous),
      ])) }),
    }
  })
  const { primary, secondary, text: ink, background } = snapshot.colors
  return { ...document, pages, appearance: {
    ...appearance, primary, secondary, ink, background,
    detailFont: snapshot.typography.heading.font, brandStyles: snapshot,
  } }
}

export function brandGraphic(document, brand, reference) {
  const { primary, secondary, accent, background, text } = brandColorMap(brand.palette)
  const styled = applySnapshot(document, {
    colors: { primary, secondary, accent, background, text },
    typography: brand.typography,
    components: brand.components,
  }, reference)
  styled.appearance.brandStyles.logo = brandLogoForSurface(brand.logos, styled.pages[0].background)?.src ?? null
  return styled
}

export function brandGraphicRecipe(document, snapshot) {
  return snapshot ? applySnapshot(document, snapshot, document) : document
}

export function graphicBrandData(document, data) {
  const brand = document.appearance?.brandStyles
  if (!brand) return data
  return {
    ...data,
    graphicBrand: brand,
    restaurant: { ...data.restaurant, logo: document.appearance.logo || brand.logo || data.restaurant.logo },
  }
}
