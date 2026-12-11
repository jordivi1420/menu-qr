function choices(entries) {
  return Object.entries(entries).map(([value, label]) => ({ value, label }))
}

export const BLOCK_VARIANTS = {
  header: choices({
    centered: 'Centrado', left: 'Alineado a la izquierda', split: 'Dos columnas',
    overlay: 'Foto de fondo', inline: 'Cabecera compacta', frame: 'Enmarcado',
    panorama: 'Panorámico', stacked: 'Foto debajo del título',
  }),
  divider: choices({ line: 'Línea', double: 'Doble línea', dots: 'Puntos' }),
  shape: choices({ circle: 'Círculo', ribbon: 'Cinta', frame: 'Marco', checker: 'Cuadros', square: 'Cuadrado', waves: 'Ondas' }),
  featured: choices({ spotlight: 'Protagonista', band: 'Franja' }),
  categories: choices({ chips: 'Píldoras', underline: 'Subrayadas', tiles: 'Recuadros', stacked: 'Lista' }),
  products: choices({ rows: 'Filas', columns: 'Dos columnas', table: 'Lista con precios', compact: 'Filas compactas' }),
  grid: choices({ cards: 'Tarjetas', feature: 'Primera tarjeta amplia', tiles: 'Mosaico', ledger: 'Ficha editorial', masonry: 'Mosaico asimétrico' }),
  categoryHeading: choices({ plain: 'Simple', rule: 'Línea', bar: 'Franja', centered: 'Centrado' }),
  banner: choices({ band: 'Franja', framed: 'Enmarcado' }),
}

const field = (key, label, type = 'text', options) => ({ key, label, type, ...(options ? { options } : {}) })
const variant = (key, label = 'Distribución') => field('variant', label, 'select', BLOCK_VARIANTS[key])

const titleField = field('title', 'Título')
const textField = field('text', 'Texto', 'textarea')
const imageField = field('image', 'Imagen', 'image')
const linkFields = [
  field('ctaText', 'Texto del botón'),
  field('ctaUrl', 'Enlace del botón', 'url'),
  field('ctaIcon', 'Icono del botón', 'select', choices({ auto: 'Automático', arrow: 'Flecha', down: 'Flecha abajo', none: 'Sin icono' })),
]
const catalogFields = [
  titleField,
  field('categoryId', 'Categoría', 'category'),
  field('showCategoryTitles', 'Mostrar títulos de categorías', 'checkbox'),
  field('categoryStyle', 'Títulos de categorías', 'select', BLOCK_VARIANTS.categoryHeading),
  field('limit', 'Cantidad máxima por categoría', 'number'),
]

export const BLOCKS = {
  header: {
    label: 'Encabezado', description: 'Identidad del restaurante y portada.',
    defaults: { title: '', subtitle: '', image: '', showLogo: true, showCover: true, variant: 'split', ctaText: 'Ver carta', ctaUrl: '', ctaIcon: 'auto' },
    fields: [titleField, field('subtitle', 'Subtítulo'), imageField, field('showLogo', 'Mostrar logo', 'checkbox'), field('showCover', 'Mostrar portada', 'checkbox'), variant('header'), ...linkFields],
  },
  title: {
    label: 'Título', description: 'Un encabezado para abrir una sección.',
    defaults: { text: 'Nuevo título' }, fields: [textField],
  },
  subtitle: {
    label: 'Subtítulo', description: 'Una línea secundaria para introducir contenido.',
    defaults: { text: 'Nuevo subtítulo' }, fields: [textField],
  },
  text: {
    label: 'Texto', description: 'Un párrafo con información del restaurante.',
    defaults: { text: 'Escribe aquí tu texto.' }, fields: [textField],
  },
  image: {
    label: 'Imagen', description: 'Una foto con pie opcional.',
    defaults: { image: '', alt: '', caption: '' },
    fields: [imageField, field('alt', 'Descripción de la imagen'), field('caption', 'Pie de foto')],
  },
  video: {
    label: 'Video', description: 'Un video que el cliente activa al pulsar.',
    defaults: { title: 'Video', url: '', image: '' },
    fields: [titleField, field('url', 'Enlace del video', 'url'), field('image', 'Imagen previa', 'image')],
  },
  logo: {
    label: 'Logo', description: 'Identidad gráfica del restaurante.',
    defaults: { image: '', alt: '', size: 72 },
    fields: [field('image', 'Logotipo', 'image'), field('alt', 'Nombre accesible'), field('size', 'Tamaño en píxeles', 'number')],
  },
  divider: {
    label: 'Divisor', description: 'Una línea o puntos para separar bloques.',
    defaults: { variant: 'line' }, fields: [variant('divider', 'Tipo de divisor')],
  },
  shape: {
    label: 'Forma', description: 'Geometría decorativa.',
    defaults: { variant: 'circle', size: 72 },
    fields: [variant('shape', 'Forma'), field('size', 'Tamaño en píxeles', 'number')],
  },
  banner: {
    label: 'Banner', description: 'Una noticia o promoción con botón opcional.',
    defaults: { title: 'Destacado', text: '', variant: 'band', ctaText: '', ctaUrl: '', ctaIcon: 'auto' },
    fields: [titleField, textField, variant('banner'), ...linkFields],
  },
  featured: {
    label: 'Producto destacado', description: 'Una ficha vinculada a un plato real.',
    defaults: { title: '', dishId: '', variant: 'spotlight' },
    fields: [titleField, field('dishId', 'Producto', 'dish'), variant('featured')],
  },
  categories: {
    label: 'Categorías', description: 'Enlaces a las secciones del menú.',
    defaults: { title: '', variant: 'inherit' },
    fields: [titleField, field('variant', 'Estilo de navegación', 'select', [
      { value: 'inherit', label: 'De la carta' }, ...BLOCK_VARIANTS.categories,
    ])],
  },
  products: {
    label: 'Listado de productos', description: 'Productos sincronizados con la carta.',
    defaults: { title: '', variant: 'rows', categoryId: '', showCategoryTitles: true, categoryStyle: 'rule', limit: 0 },
    fields: [variant('products'), ...catalogFields],
  },
  grid: {
    label: 'Cuadrícula de productos', description: 'Fotos, precios y disponibilidad en cuadrícula.',
    defaults: { title: '', variant: 'cards', categoryId: '', showCategoryTitles: true, categoryStyle: 'rule', columns: 3, limit: 0 },
    fields: [variant('grid'), ...catalogFields, field('columns', 'Columnas en escritorio', 'number')],
  },
  hours: {
    label: 'Horarios', description: 'Días y horas de atención.',
    defaults: { title: 'Horarios', text: '' }, fields: [titleField, textField],
  },
  social: {
    label: 'Redes sociales', description: 'Enlaces a las redes de tu restaurante.',
    defaults: { title: 'Redes sociales', instagram: '', facebook: '', tiktok: '', website: '' },
    fields: [
      titleField, field('instagram', 'Instagram', 'url'), field('facebook', 'Facebook', 'url'),
      field('tiktok', 'TikTok', 'url'), field('website', 'Sitio web', 'url'),
    ],
  },
  contact: {
    label: 'Contacto', description: 'Teléfono, correo y WhatsApp.',
    defaults: { title: 'Contacto', text: '', phone: '', email: '', whatsapp: '' },
    fields: [titleField, textField, field('phone', 'Teléfono'), field('email', 'Correo electrónico'), field('whatsapp', 'WhatsApp con indicativo')],
  },
  location: {
    label: 'Ubicación', description: 'Dirección y enlace para llegar.',
    defaults: { title: 'Ubicación', text: '', url: '' },
    fields: [titleField, field('text', 'Dirección', 'textarea'), field('url', 'Enlace del mapa', 'url')],
  },
  footer: {
    label: 'Pie de página', description: 'Identidad y cierre de la carta.',
    defaults: { text: '', showName: true, showCurrency: true },
    fields: [textField, field('showName', 'Mostrar nombre', 'checkbox'), field('showCurrency', 'Indicar moneda', 'checkbox')],
  },
}

const safeRootPath = /^\/(?![\/\\])[^\\\u0000-\u001f]*$/
const safeAnchor = /^#[\w%-]+$/

function webUrl(value) {
  try {
    const url = new URL(value)
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : ''
  } catch {
    return ''
  }
}

export function publicImage(value) {
  if (typeof value !== 'string') return ''
  const url = value.trim()
  if (/^data:image\/(?:webp|png|jpe?g|gif|avif|bmp);base64,[a-z\d+/]+=*$/i.test(url)) return url
  return safeRootPath.test(url) ? url : webUrl(url)
}

export function publicLink(value) {
  if (typeof value !== 'string') return ''
  const url = value.trim()
  if (safeAnchor.test(url) || safeRootPath.test(url) || /^(mailto:[^\s@]+@[^\s@]+|tel:\+?[\d.-]{5,24})$/i.test(url)) return url
  return webUrl(url)
}
