import { BLOCKS } from '../design/block-registry.js'
import { getProductPhoto, getProductPricing } from '../product-model.js'

function artboard(document, data, width) {
  const { appearance } = document
  const small = width < 600
  const gutter = small ? 20 : 52
  const usable = width - gutter * 2
  const bodyFont = appearance.secondaryFont || 'dm-sans'
  const paper = appearance.background || '#f7eee0'
  const ink = appearance.ink || '#28271e'
  const accent = appearance.primary || '#a44730'
  const objects = []
  let cursor = gutter

  const push = (id, type, name, x, y, w, h, props = {}, style = {}, binding = null) => {
    objects.push({ id, type, name, x, y, width: w, height: h, rotation: 0, locked: false, hidden: false, props, style, binding })
  }

  function productList(block, props, style) {
    const selected = props.categoryId ? data.categories.filter(({ id }) => id === props.categoryId) : data.categories
    const split = !small && ['columns', 'table', 'tiles', 'ledger'].includes(props.variant)
    const columns = split ? 2 : 1
    const span = (usable - (columns - 1) * 32) / columns
    const bottoms = Array(columns).fill(cursor)
    selected.forEach((category, index) => {
      const column = index % columns
      const left = gutter + column * (span + 32)
      let top = bottoms[column]
      const categoryID = `${block.id}-${category.id}`
      const bar = props.categoryStyle === 'bar'
      if (bar) push(`${categoryID}-bar`, 'shape', 'Banda de categoría', left, top, span, 35, { shape: 'rectangle' }, { fill: accent, radius: 4 })
      push(categoryID, 'text', category.name, left + (bar ? 9 : 0), top + 3, span - (bar ? 18 : 0), 32, {}, {
        ...style, font: style.font || appearance.font, size: small ? 22 : 27, color: bar ? paper : accent, weight: 700,
      }, { kind: 'category', id: category.id, field: 'name' })
      top += 44

      for (const dish of data.dishes.filter(({ categoryId }) => categoryId === category.id)) {
        const dishID = `${categoryID}-${dish.id}`
        const hasPhoto = appearance.showPhotos !== false && getProductPhoto(dish, getProductPricing(dish, data.dishes))
        const photoSize = hasPhoto ? (small ? 44 : 57) : 0
        const contentX = left + (photoSize ? photoSize + 10 : 0)
        const textWidth = span - (contentX - left)
        const priceWidth = small ? 77 : 98
        const description = appearance.showDescriptions !== false && dish.description
        const titleHeight = small ? 34 : 29
        const descriptionHeight = small ? 48 : 44
        if (hasPhoto) push(`${dishID}-photo`, 'image', `Foto de ${dish.name}`, left, top, photoSize, photoSize, { alt: dish.name }, { radius: 5 }, { kind: 'dish', id: dish.id, field: 'photo' })
        push(`${dishID}-name`, 'text', dish.name, contentX, top, textWidth - priceWidth - 5, titleHeight, {}, { font: bodyFont, size: small ? 15 : 16, color: ink, weight: 720 }, { kind: 'dish', id: dish.id, field: 'name' })
        push(`${dishID}-price`, 'text', `Precio de ${dish.name}`, left + span - priceWidth, top, priceWidth, 24, {}, { font: bodyFont, size: small ? 13 : 15, color: accent, weight: 750, align: 'right' }, { kind: 'dish', id: dish.id, field: 'price' })
        if (description) push(`${dishID}-description`, 'text', `Descripción de ${dish.name}`, contentX, top + titleHeight, textWidth, descriptionHeight, {}, { font: bodyFont, size: small ? 12 : 13, color: ink, lineHeight: 1.28 }, { kind: 'dish', id: dish.id, field: 'description' })
        push(`${dishID}-status`, 'text', `Disponibilidad de ${dish.name}`, left + span - priceWidth, top + 20, priceWidth, 16, { hideAvailable: true }, { size: 11, color: accent, align: 'right', weight: 700 }, { kind: 'dish', id: dish.id, field: 'available' })
        top += Math.max(photoSize, titleHeight + (description ? descriptionHeight : 0)) + 10
        push(`${dishID}-rule`, 'line', 'Divisor de plato', left, top - 5, span, 1, {}, { borderColor: accent, opacity: 0.28 })
      }
      bottoms[column] = top + 18
    })
    cursor = Math.max(...bottoms)
  }

  for (const block of document.blocks) {
    if (block.hidden || (small && block.responsive?.mobile?.hidden)) continue
    const props = { ...BLOCKS[block.type]?.defaults, ...block.props }
    const style = { ...block.style, ...(small ? block.responsive?.mobile : block.responsive?.desktop) }
    const font = style.font || appearance.font || 'fraunces'
    const color = style.color || ink
    const align = style.align || 'left'
    const background = style.background
    const id = block.id

    if (block.type === 'header') {
      const cover = props.showCover !== false && (props.cover || appearance.cover)
      const coverHeight = cover ? (small ? 158 : 250) : 0
      const split = cover && !small && ['split', 'panorama'].includes(props.variant)
      const overlay = cover && !small && props.variant === 'overlay'
      const contentWidth = split ? usable * 0.46 : usable - 32
      const baseHeight = small ? 147 : 192
      const height = split || overlay ? coverHeight : baseHeight + coverHeight
      const base = cursor
      if (background) push(`${id}-background`, 'shape', 'Fondo del encabezado', gutter, base, usable, height, { shape: 'rectangle' }, { fill: background, radius: style.radius })
      if (cover) {
        const left = split ? gutter + usable * 0.5 : gutter
        const y = split || overlay ? base : base + baseHeight
        push(`${id}-cover`, 'image', 'Fotografía de portada', left, y, split ? usable * 0.5 : usable, coverHeight, { src: cover }, { radius: style.radius, opacity: overlay ? 0.52 : 1 })
      }
      const centered = align === 'center' || ['centered', 'frame'].includes(props.variant)
      const logoX = centered && !split ? gutter + usable / 2 - 19 : gutter + 16
      if (props.showLogo !== false) push(`${id}-logo`, 'image', 'Logotipo del restaurante', logoX, base + 11, 38, 38, { src: appearance.logo, logo: true }, { color }, appearance.logo ? null : { kind: 'restaurant', field: 'logo' })
      const title = props.title?.trim()
      push(`${id}-title`, 'text', 'Nombre del restaurante', gutter + 16, base + 55, contentWidth, small ? 72 : 92, { text: title || '', semantic: 'heading' }, { font, size: small ? 33 : Math.min(68, style.textSize || 62), color, align: centered ? 'center' : align, weight: style.fontWeight || 650, lineHeight: 1 }, title ? null : { kind: 'restaurant', field: 'name' })
      if (props.subtitle) push(`${id}-subtitle`, 'text', 'Subtítulo', gutter + 16, base + baseHeight - 24, contentWidth, 22, { text: props.subtitle }, { font: bodyFont, size: 14, color, align: centered ? 'center' : align })
      cursor += height + 23
    } else if (block.type === 'products' || block.type === 'grid') {
      productList(block, props, style)
    } else if (block.type === 'categories') {
      const count = data.categories.length
      const columns = Math.min(small ? 2 : 4, Math.max(1, count))
      const w = usable / columns
      data.categories.forEach((category, index) => {
        push(`${id}-${category.id}`, 'text', category.name, gutter + index % columns * w, cursor + Math.floor(index / columns) * 32, w - 8, 27, {}, { font: bodyFont, size: 14, color: accent, weight: 700, align: 'center' }, { kind: 'category', id: category.id, field: 'name' })
      })
      cursor += Math.ceil(count / columns) * 32 + 10
    } else if (block.type === 'featured') {
      const dish = data.dishes.find((item) => item.id === props.dishId) || data.dishes.find(({ available }) => available)
      if (!dish) continue
      const w = Math.min(usable * 0.37, 230)
      if (dish.photo && appearance.showPhotos !== false) push(`${id}-photo`, 'image', `Foto de ${dish.name}`, gutter, cursor, w, 96, {}, {}, { kind: 'dish', id: dish.id, field: 'photo' })
      const left = dish.photo && appearance.showPhotos !== false ? gutter + w + 12 : gutter
      push(`${id}-name`, 'text', dish.name, left, cursor + 17, gutter + usable - left, 37, {}, { font, size: small ? 19 : 28, color: accent, weight: 700 }, { kind: 'dish', id: dish.id, field: 'name' })
      push(`${id}-price`, 'text', `Precio de ${dish.name}`, left, cursor + 59, gutter + usable - left, 26, {}, { color: ink, weight: 700, size: 16 }, { kind: 'dish', id: dish.id, field: 'price' })
      cursor += 120
    } else if (block.type === 'image' || block.type === 'video' || block.type === 'logo') {
      const src = (props.source === 'cover' && appearance.cover) || props.image || props.src
      const isLogo = block.type === 'logo'
      const height = isLogo ? 68 : Math.min(style.imageHeight || (small ? 150 : 275), small ? 235 : 395)
      if (!src && !isLogo && !props.url) continue
      push(id, block.type === 'video' ? 'video' : 'image', isLogo ? 'Logotipo' : 'Imagen de la carta', isLogo ? gutter + usable / 2 - 34 : gutter, cursor, isLogo ? 68 : usable, height, { src, url: props.url, alt: props.alt, logo: isLogo }, { radius: style.radius, objectFit: isLogo ? 'contain' : 'cover' }, isLogo && !src ? { kind: 'restaurant', field: 'logo' } : null)
      cursor += height + 18
    } else if (block.type === 'divider' || block.type === 'shape') {
      const decorative = block.type === 'shape'
      const height = decorative ? Math.min(props.size || 40, 86) : 2
      push(id, decorative ? 'ornament' : 'line', decorative ? 'Ornamento' : 'Divisor', gutter, cursor, usable, height, { variant: props.variant || 'rules' }, { color: style.color || accent, borderColor: style.color || accent, opacity: style.opacity || 0.8 })
      cursor += height + 17
    } else {
      const title = props.title || (block.type === 'footer' && props.showName !== false ? data.restaurant.name : '')
      const content = [props.text, props.phone, props.email, block.type === 'footer' && props.showCurrency !== false ? 'Precios en pesos colombianos (COP)' : ''].filter(Boolean).join('\n')
      const size = style.textSize || (block.type === 'title' ? 30 : 16)
      if (title) {
        push(`${id}-title`, 'text', title, gutter, cursor, usable, 34, { text: title }, { font, size: style.textSize || 22, color, align })
        cursor += 38
      }
      if (content) {
        const lines = content.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / Math.max(14, usable / (size * 0.58)))), 0)
        const height = lines * size * 1.35 + 8
        push(`${id}-text`, 'text', BLOCKS[block.type]?.label || 'Texto', gutter, cursor, usable, height, { text: content, url: props.url || props.ctaUrl }, { font: block.type === 'text' ? bodyFont : font, size, color, align, lineHeight: 1.35 })
        cursor += height + 9
      }
    }
  }

  return {
    width, height: Math.max(small ? 510 : 720, Math.ceil(cursor + gutter)),
    background: paper, backgroundImage: appearance.backgroundType === 'image' ? appearance.backgroundImage : null,
    backgroundGradient: appearance.backgroundType === 'gradient' ? appearance.gradientColor : null,
    texture: appearance.backgroundType === 'texture' ? appearance.texture : null,
    objects,
  }
}

export function migrateDesign(document, data, name = 'Carta del restaurante') {
  const desktop = artboard(document, data, 1000)
  return {
    version: 2,
    templateId: document.templateId,
    name,
    mode: 'free',
    appearance: { ...document.appearance },
    pages: [{
      id: 'page-original', name: 'Carta', ...desktop,
      variants: { mobile: artboard(document, data, 360) },
    }],
  }
}
