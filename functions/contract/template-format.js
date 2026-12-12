const identifier = /^[a-z0-9][a-z0-9_-]{0,79}$/i
const kinds = new Set(['text', 'image', 'video', 'shape', 'line', 'icon', 'ornament', 'pattern', 'catalog'])
const colors = /^#[\da-f]{3,8}$/i
const typography = /^[a-z0-9-]{1,32}$/i
const fields = {
  text: ['text', 'semantic', 'section'],
  image: ['src', 'alt', 'fit', 'logo', 'section'],
  video: ['url', 'poster', 'title', 'section'],
  shape: ['shape', 'variant', 'section'],
  line: ['section'], icon: ['icon', 'section'], ornament: ['variant', 'section'], pattern: ['variant', 'section'],
  catalog: ['showPhotos', 'showDescriptions', 'section'],
}

function fail(message) { throw new Error(message) }
function record(value) { return value && typeof value === 'object' && !Array.isArray(value) }
function name(value, max = 100) { return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : '' }
function number(value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max) fail('Una medida de la plantilla está fuera de rango.')
  return value
}

export function isTemplateAsset(value) {
  return typeof value === 'string' && (
    /^\/images\/[\w/-]+\.(?:png|jpe?g|webp|avif)$/i.test(value)
    || /^cv-storage:(?:templateDrafts\/[a-z0-9_-]+|templatePublic\/[a-z0-9_-]+\/[a-z0-9_-]+)\/[a-z0-9_.-]+$/i.test(value)
  )
}

function settings(value, keys, max = 1600) {
  return Object.fromEntries(keys.filter(key => value?.[key] !== undefined).map(key => {
    const entry = value[key]
    if (['src', 'poster', 'cover', 'backgroundImage'].includes(key)) {
      if (entry !== null && !isTemplateAsset(entry)) fail('La imagen debe estar en la biblioteca de CartaViva o en los recursos de esta plantilla.')
    } else if (key === 'url') {
      if (entry && (typeof entry !== 'string' || !/^https:\/\/[\w.-]+(?:[/?#]|$)/i.test(entry))) fail('El video debe usar un enlace HTTPS.')
    } else if (['color', 'fill', 'background', 'borderColor', 'primary', 'secondary', 'ink', 'effectColor', 'gradientColor'].includes(key)) {
      if (entry !== 'transparent' && (typeof entry !== 'string' || !colors.test(entry))) fail('Usa colores hexadecimales en la plantilla.')
    } else if (['font', 'display', 'detailFont'].includes(key)) {
      if (typeof entry !== 'string' || !typography.test(entry)) fail('La tipografía de la plantilla no es válida.')
    } else if (typeof entry === 'number') {
      number(entry, -16000, 16000)
    } else if (typeof entry !== 'boolean' && (typeof entry !== 'string' || entry.length > max)) {
      fail('Hay una propiedad no admitida o demasiado extensa.')
    }
    return [key, entry]
  }))
}

function graphicObject(source) {
  if (!record(source) || !identifier.test(source.id || '') || !kinds.has(source.type)) fail('Hay un objeto con identificador o tipo no admitido.')
  if (source.binding && (!['name', 'logo', 'color'].includes(source.binding.field) || source.binding.kind !== 'restaurant')) {
    fail('Usa un grupo de productos para vincular el catálogo de cualquier restaurante.')
  }
  return {
    id: source.id, type: source.type, name: name(source.name) || source.type,
    x: number(source.x, -4000, 8000), y: number(source.y, -4000, 16000),
    width: number(source.width, 1, 8000), height: number(source.height, 1, 16000),
    rotation: number(source.rotation ?? 0, -360, 360),
    props: settings(source.props, fields[source.type]),
    style: settings(source.style, ['color', 'fill', 'background', 'borderColor', 'effectColor', 'gradientColor', 'font',
      'size', 'weight', 'lineHeight', 'letterSpacing', 'align', 'italic', 'underline', 'textCase',
      'opacity', 'radius', 'borderWidth', 'objectFit', 'effect', 'effectStrength']),
    binding: source.binding ? { kind: 'restaurant', field: source.binding.field } : null,
  }
}

function page(source, variantsAllowed = true) {
  if (!record(source) || !identifier.test(source.id || '') || !Array.isArray(source.objects) || source.objects.length > 180) fail('Una página no es válida o contiene demasiados objetos.')
  const objects = source.objects.map(graphicObject)
  if (new Set(objects.map(({ id }) => id)).size !== objects.length) fail('Cada objeto de una página necesita un identificador distinto.')
  const options = settings(source, ['background', 'backgroundImage'])
  return {
    id: source.id, name: name(source.name) || 'Carta',
    width: number(source.width, 300, 2400), height: number(source.height, 200, 16000),
    background: '#fffaf0', ...options, objects,
    ...(source.detailStart !== undefined && { detailStart: number(source.detailStart, 0, source.height) }),
    ...(variantsAllowed && record(source.variants) && { variants: Object.fromEntries(['tablet', 'mobile']
      .filter(device => source.variants[device]).map(device => [device, page({ id: source.id, ...source.variants[device] }, false)])) }),
  }
}

export function validateTemplateDefinition(input) {
  if (input?.document && input.schemaVersion !== 1) fail('El archivo debe usar schemaVersion 1.')
  const source = input?.document ?? input
  if (!record(source) || source.version !== 2 || !Array.isArray(source.pages) || !source.pages.length || source.pages.length > 12) {
    fail('Importa un documento gráfico de versión 2 con entre 1 y 12 páginas.')
  }
  const pages = source.pages.map(item => page(item))
  if (new Set(pages.map(item => item.id)).size !== pages.length) fail('Las páginas necesitan identificadores distintos.')
  if (!pages.some(item => item.objects.some(object => object.type === 'catalog'))) fail('La plantilla debe incluir un grupo de productos vinculado.')
  if (JSON.stringify(pages).length > 280_000) fail('La definición es demasiado grande.')
  return {
    version: 2, name: name(source.name) || 'Carta', templateId: 'remote', mode: source.mode === 'free' ? 'free' : 'adaptive',
    appearance: { primary: '#914631', secondary: '#3e5744', ink: '#25251d', background: '#fffaf0', font: 'dm-sans',
      ...settings(source.appearance, ['primary', 'secondary', 'ink', 'background', 'font', 'display', 'detailFont', 'showPhotos', 'showDescriptions']) },
    pages,
  }
}
