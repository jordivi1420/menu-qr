export const BRAND_LOGOS = [
  { id: 'primary', label: 'Principal' },
  { id: 'alternate', label: 'Alternativo' },
  { id: 'light', label: 'Para fondos claros' },
  { id: 'dark', label: 'Para fondos oscuros' },
]

const colorRoles = [
  ['primary', 'Principal', '#a44730'],
  ['secondary', 'Secundario', '#2a3324'],
  ['accent', 'Acento', '#9a3b27'],
  ['background', 'Fondo', '#f9f3e7'],
  ['text', 'Texto', '#28231d'],
]

export const BRAND_TYPE_ROLES = [
  { id: 'heading', label: 'Títulos principales', font: 'fraunces', size: 38, weight: 650, leading: 1.08 },
  { id: 'subtitle', label: 'Subtítulos', font: 'fraunces', size: 24, weight: 650, leading: 1.16 },
  { id: 'description', label: 'Descripciones', font: 'dm-sans', size: 15, weight: 400, leading: 1.56 },
  { id: 'price', label: 'Precios', font: 'dm-sans', size: 20, weight: 700, leading: 1.15 },
  { id: 'body', label: 'Textos generales', font: 'dm-sans', size: 14, weight: 500, leading: 1.42 },
]

export const BRAND_COMPONENTS = {
  button: 'solid', borderWidth: 1, radius: 12, label: 'tint',
  availability: 'dot', card: 'filled', divider: 'solid', price: 'plain',
}

export function brandHex(input) {
  if (typeof input !== 'string') return null
  const hex = input.trim().replace(/^#/, '')
  if (/^[a-f\d]{6}$/i.test(hex)) return '#' + hex.toLowerCase()
  if (/^[a-f\d]{3}$/i.test(hex)) return '#' + [...hex.toLowerCase()].map(char => char + char).join('')
  return null
}

export function brandRgb(hex) {
  return (brandHex(hex) || '#000000').slice(1).match(/.{2}/g).map(value => parseInt(value, 16))
}

export function rgbBrandHex(rgb) {
  return '#' + rgb.map(channel => channel.toString(16).padStart(2, '0')).join('')
}

function luminance(rgb) {
  return rgb.map(channel => channel / 255).reduce((sum, channel, index) => {
    const linear = channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
    return sum + linear * [.2126, .7152, .0722][index]
  }, 0)
}

export function brandOnColor(hex) {
  return luminance(brandRgb(hex)) > .179 ? '#000000' : '#ffffff'
}

export function readableBrandColor(hex, surface) {
  const background = luminance(brandRgb(surface))
  const target = brandRgb(brandOnColor(surface))[0]
  const original = brandRgb(hex)
  for (let step = 0; step <= 20; step++) {
    const adjusted = original.map(channel => Math.round(channel + (target - channel) * step / 20))
    const ink = luminance(adjusted)
    if ((Math.max(ink, background) + .05) / (Math.min(ink, background) + .05) >= 4.5) return rgbBrandHex(adjusted)
  }
  return brandOnColor(surface)
}

export function brandColorMap(palette) {
  return Object.fromEntries(palette.map(({ id, color }) => [id, color]))
}

export function brandLogoForSurface(logos, surface) {
  return (brandOnColor(surface) === '#ffffff' ? logos.dark : logos.light) || logos.primary || logos.alternate
}

function imageFormat(src, name = '') {
  const extension = /^data:image\/([\w+-]+)/i.exec(src)?.[1] || /\.([a-z\d]+)(?:[?#]|$)/i.exec(src)?.[1] || name.split('.').at(-1)
  if (/^jpe?g$/i.test(extension)) return 'JPG'
  return /^(png|webp|avif|gif|bmp|svg)$/i.test(extension) ? extension.toUpperCase() : ''
}

function imageAsset(value, id, name) {
  if (typeof value === 'string' && value) return { id, name, src: value, format: imageFormat(value, name) }
  if (!value?.src) return null
  return { ...value, id: value.id || id, name: value.name || name, format: value.format || imageFormat(value.src, value.name) }
}

function brandPalette(stored, color) {
  const roles = new Map(colorRoles.map(([id, name, fallback], index) => [id, {
    id, name, color: brandHex(index < 3 ? stored.colors?.[index] : null) || (index === 0 && brandHex(color)) || fallback,
  }]))
  const order = Array.isArray(stored.palette) ? stored.palette : (Array.isArray(stored.colors) ? stored.colors.slice(3).map((value, index) => ({
    id: `legacy-${index}`, name: `Color adicional ${index + 1}`, color: value,
  })) : [])
  const palette = new Map()
  for (const swatch of order) {
    if (!swatch?.id || palette.has(swatch.id)) continue
    const role = roles.get(swatch.id)
    const hex = brandHex(swatch.color)
    if (hex || role) palette.set(swatch.id, { id: swatch.id, name: role?.name || swatch.name || 'Color adicional', color: hex || role.color })
  }
  // Keep the inherited order where a user has already reorganized the palette.
  const missing = [...roles].filter(([id]) => !palette.has(id)).map(([, value]) => value)
  return [...missing, ...palette.values()]
}

export function readBrandIdentity(stored, restaurant = {}) {
  const source = stored || {}
  const legacyLogo = Object.hasOwn(source, 'logo') ? source.logo : restaurant.logo
  const logos = Object.fromEntries(BRAND_LOGOS.map(({ id, label }) => [id,
    imageAsset(source.logos ? source.logos[id] : id === 'primary' ? legacyLogo : null, `logo-${id}`, label),
  ]))
  const typography = Object.fromEntries(BRAND_TYPE_ROLES.map(({ id, label, ...defaults }, index) => [id, {
    ...defaults,
    font: (index < 2 ? source.primaryFont : source.secondaryFont) || defaults.font,
    ...source.typography?.[id],
  }]))
  return {
    logos,
    palette: brandPalette(source, restaurant.color),
    typography,
    components: { ...BRAND_COMPONENTS, button: source.buttonStyle || BRAND_COMPONENTS.button, ...source.components },
    images: (Array.isArray(source.images) ? source.images : []).map((value, index) => imageAsset(value, `asset-${index}`, 'Imagen de marca')).filter(Boolean),
  }
}

export function brandIdentity(data) {
  return readBrandIdentity(data.designEditor?.brand, data.restaurant)
}

export function reorderBrandPalette(palette, movedId, targetId) {
  const from = palette.findIndex(({ id }) => id === movedId)
  const to = palette.findIndex(({ id }) => id === targetId)
  if (from < 0 || to < 0 || from === to) return palette
  const next = [...palette]
  const [swatch] = next.splice(from, 1)
  next.splice(to, 0, swatch)
  return next
}
