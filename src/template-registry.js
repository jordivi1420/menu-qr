import { DESIGN_PRESETS, LEGACY_RECIPES } from './design/design-presets.js'

export const DEFAULT_TEMPLATE_ID = 'gastronomic'

export const TEMPLATE_FONTS = {
  'dm-sans': { value: 'dm-sans', label: 'DM Sans', family: '"DM Sans Variable", sans-serif' },
  fraunces: { value: 'fraunces', label: 'Fraunces', family: '"Fraunces Variable", Georgia, serif' },
  cormorant: { value: 'cormorant', label: 'Cormorant Garamond', family: '"Cormorant Garamond Variable", Georgia, serif' },
  barlow: { value: 'barlow', label: 'Barlow Condensed', family: '"Barlow Condensed", "DM Sans Variable", sans-serif' },
}

const standardSettings = {
  logo: null,
  cover: null,
  showPhotos: true,
  showDescriptions: true,
  textSize: 'normal',
}

const definitions = [
  {
    id: 'classic-premium', name: 'Clásico Premium', style: 'Elegantes', layout: 'classic-premium',
    description: 'Marco dorado, títulos centrados y precios alineados al estilo de una carta de bar.',
    background: '#111c30', ink: '#f8f1df',
    primary: '#dec58b', secondary: '#b2c3d8', fonts: ['cormorant', 'fraunces'],
  },
  {
    id: 'minimalist', name: 'Minimalista', style: 'Contemporáneas', layout: 'minimalist',
    description: 'Una carta clara y compacta con líneas finas y navegación discreta.',
    background: '#f8f9f6', ink: '#1c2a23', coverImage: null,
    primary: '#255447', secondary: '#55665e', fonts: ['dm-sans', 'barlow'],
  },
  {
    id: 'gastronomic', name: 'Gastronómico Editorial', style: 'Contemporáneas', layout: 'gastronomic',
    description: 'Fotografía protagonista y una paleta crema, terracota y oliva.',
    background: '#f9f3e7', ink: '#2a3324',
    primary: '#a44730', secondary: '#2a3324', fonts: ['fraunces', 'cormorant', 'dm-sans'],
  },
  {
    id: 'fast-food', name: 'Comida Rápida', style: 'Casuales', layout: 'fast-food',
    description: 'Fotografías grandes, cuadrícula dinámica y precios de lectura rápida.',
    background: '#fff4e4', ink: '#271d19', coverImage: '/images/portada-rapida.webp',
    primary: '#ad291d', secondary: '#64411a', fonts: ['barlow', 'dm-sans'],
  },
  {
    id: 'rustic', name: 'Rústico Artesanal', style: 'Casuales', layout: 'rustic',
    description: 'Tonos tierra, tipografía cálida y una composición inspirada en cartas de oficio.',
    background: '#f4e8d5', ink: '#33281e',
    primary: '#844428', secondary: '#53603d', fonts: ['fraunces', 'cormorant'],
  },
  {
    id: 'luxury', name: 'Luxury', style: 'Elegantes', layout: 'luxury',
    description: 'Una portada fotográfica envolvente, acentos dorados y un ritmo de alta cocina.',
    background: '#181614', ink: '#fff2e4', coverImage: '/images/portada-luxury.webp',
    primary: '#d9b578', secondary: '#ecd7bd', fonts: ['cormorant', 'fraunces'],
  },
]

export const TEMPLATES = [...definitions, ...DESIGN_PRESETS].map(({ primary, secondary, fonts, ...template }) => ({
  coverImage: '/images/hero.webp',
  recipe: LEGACY_RECIPES[template.id],
  ...template,
  fonts: fonts.map((key) => TEMPLATE_FONTS[key]),
  defaults: {
    ...standardSettings,
    showPhotos: template.appearance?.showPhotos ?? standardSettings.showPhotos,
    showDescriptions: template.appearance?.showDescriptions ?? standardSettings.showDescriptions,
    primary, secondary, font: fonts[0],
  },
}))

const templatesById = Object.fromEntries(TEMPLATES.map((template) => [template.id, template]))

export function getTemplate(id) {
  return Object.hasOwn(templatesById, id) ? templatesById[id] : templatesById[DEFAULT_TEMPLATE_ID]
}

export function getActiveTemplate(data) {
  return getTemplate(data.design?.templateId)
}

function isHex(value) {
  return typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value)
}

function imageOrDefault(value) {
  return typeof value === 'string' && /^(data:image\/(webp|png|jpeg|gif|avif|bmp);base64,|\/images\/|blob:https?:\/\/)/.test(value)
    ? value
    : null
}

function normalizeSettings(template, settings, legacyColor) {
  const { defaults } = template
  return {
    logo: imageOrDefault(settings?.logo),
    cover: imageOrDefault(settings?.cover),
    primary: isHex(settings?.primary) ? settings.primary : (legacyColor || defaults.primary),
    secondary: isHex(settings?.secondary) ? settings.secondary : defaults.secondary,
    font: template.fonts.some(({ value }) => value === settings?.font) ? settings.font : defaults.font,
    textSize: ['compact', 'normal', 'large'].includes(settings?.textSize) ? settings.textSize : defaults.textSize,
    showPhotos: typeof settings?.showPhotos === 'boolean' ? settings.showPhotos : defaults.showPhotos,
    showDescriptions: typeof settings?.showDescriptions === 'boolean' ? settings.showDescriptions : defaults.showDescriptions,
  }
}

export function getTemplateSettings(data, id = getActiveTemplate(data).id) {
  const template = getTemplate(id)
  const color = data.restaurant.color
  const legacyColor = template.id === DEFAULT_TEMPLATE_ID && isHex(color) ? color : undefined
  return normalizeSettings(template, data.design?.configurations?.[template.id], legacyColor)
}

export function saveTemplateDesign(data, id, settings) {
  const template = getTemplate(id)
  return {
    ...data,
    design: {
      templateId: template.id,
      configurations: {
        ...data.design?.configurations,
        [template.id]: normalizeSettings(template, settings),
      },
    },
  }
}

const scales = { compact: 0.92, normal: 1, large: 1.12 }

function rgb(hex) {
  return hex.slice(1).match(/.{2}/g).map((channel) => parseInt(channel, 16))
}

function luminance(channels) {
  const [r, g, b] = channels.map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return r * 0.2126 + g * 0.7152 + b * 0.0722
}

function contrast(left, right) {
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05)
}

function readableColor(hex, background) {
  const channels = rgb(hex)
  const surface = luminance(rgb(background))
  const target = contrast(0, surface) >= contrast(1, surface) ? 0 : 255
  const minimum = surface < 0.1 ? 6 : 5.2
  for (let step = 0; step <= 20; step += 1) {
    const mixed = channels.map((channel) => Math.round(channel + (target - channel) * step / 20))
    if (contrast(luminance(mixed), surface) >= minimum) return mixed
  }
  return [target, target, target]
}

export function resolveMenuTheme(data, templateId, draft, appearance) {
  const template = getTemplate(templateId ?? getActiveTemplate(data).id)
  const templateFonts = appearance ? { ...template, fonts: Object.values(TEMPLATE_FONTS) } : template
  const settings = draft ? normalizeSettings(templateFonts, draft) : getTemplateSettings(data, template.id)
  const background = isHex(appearance?.background) ? appearance.background : template.background
  const defaultInk = isHex(appearance?.ink) ? appearance.ink : template.ink
  const ink = appearance ? `rgb(${readableColor(defaultInk, background).join(' ')})` : defaultInk
  const primary = readableColor(settings.primary, background)
  const secondary = readableColor(settings.secondary, background)
  const primaryLuminance = luminance(primary)

  return {
    template,
    settings,
    variables: {
      '--theme-primary': `rgb(${primary.join(' ')})`,
      '--theme-secondary': `rgb(${secondary.join(' ')})`,
      '--theme-primary-raw': settings.primary,
      '--theme-secondary-raw': settings.secondary,
      '--theme-on-primary': contrast(primaryLuminance, 0) > contrast(primaryLuminance, 1) ? '#000000' : '#ffffff',
      '--theme-font': TEMPLATE_FONTS[settings.font].family,
      '--theme-scale': scales[settings.textSize],
      '--theme-background': background,
      '--theme-ink': ink,
    },
  }
}
