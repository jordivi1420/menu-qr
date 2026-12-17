import { getProductPricing, normalizeProduct } from './product-model.js'
import { productVideoPath } from '../functions/contract/product-video-reference.js'

export const MENU_PATH = '/menu/sabor-guajiro'
export const STORAGE_KEY = 'sabor-guajiro:carta:v1'

const SAMPLE_VIDEO = '/images/pargo.mp4'
const formatNumber = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })

export const seedMenu = {
  restaurant: { name: 'Sabor Guajiro', logo: null, color: '#a44730' },
  categories: [
    { id: 'entradas', name: 'Entradas' },
    { id: 'fuertes', name: 'Platos fuertes' },
    { id: 'bebidas', name: 'Bebidas' },
    { id: 'postres', name: 'Postres' },
  ],
  dishes: [
    {
      id: 'patacones', categoryId: 'entradas', name: 'Patacones con hogao',
      description: 'Plátano verde crocante con hogao de la casa y queso costeño.',
      price: 14000, photo: '/images/patacones.webp', video: '', available: true,
    },
    {
      id: 'empanadas', categoryId: 'entradas', name: 'Empanadas costeñas',
      description: 'Tres empanadas de maíz doradas, con carne guisada y ají de cilantro.',
      price: 16000, photo: '/images/empanadas.webp', video: '', available: true,
    },
    {
      id: 'pargo', categoryId: 'fuertes', name: 'Pargo frito caribeño',
      description: 'Pargo entero crujiente con arroz de coco, patacones y limón.',
      price: 49000, photo: '/images/pargo.webp', video: SAMPLE_VIDEO, available: true,
    },
    {
      id: 'chivo', categoryId: 'fuertes', name: 'Chivo guisado',
      description: 'Chivo cocido a fuego lento, con yuca y cebolla encurtida.',
      price: 42000, photo: '/images/chivo.webp', video: '', available: false,
    },
    {
      id: 'limonada', categoryId: 'bebidas', name: 'Limonada de coco',
      description: 'Leche de coco, limón fresco y hielo, batidos al momento.',
      price: 13000, photo: '/images/limonada.webp', video: '', available: true,
    },
    {
      id: 'jamaica', categoryId: 'bebidas', name: 'Agua de jamaica',
      description: 'Infusión fría de flor de jamaica con naranja y hielo.',
      price: 9000, photo: '/images/jamaica.webp', video: '', available: true,
    },
    {
      id: 'cocadas', categoryId: 'postres', name: 'Cocadas de la casa',
      description: 'Tres bocados dorados de coco rallado y panela.',
      price: 10000, photo: '/images/cocadas.webp', video: '', available: true,
    },
    {
      id: 'arroz', categoryId: 'postres', name: 'Arroz con leche',
      description: 'Arroz cremoso cocido con canela y un toque de vainilla.',
      price: 12000, photo: '/images/arroz.webp', video: '', available: true,
    },
  ].map(normalizeProduct),
}

export function readMenu() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (stored?.restaurant && Array.isArray(stored.categories) && Array.isArray(stored.dishes)) {
      return { ...stored, dishes: stored.dishes.filter(Boolean).map(normalizeProduct) }
    }
  } catch {
    // A missing, blocked or damaged store falls back to the demo menu.
  }
  return seedMenu
}

export function formatPrice(price) {
  return `$ ${formatNumber.format(price)}`
}

export function formatProductPrice(product, products, now) {
  const pricing = getProductPricing(product, products, now)
  if (!pricing.priceAvailable) return 'Consultar precio'
  return `${pricing.from ? 'Desde ' : ''}${formatPrice(pricing.price)}`
}

export function newId() {
  // getRandomValues also works when Vite is accessed over HTTP on a local network.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function parseVideoUrl(value) {
  try {
    const url = new URL(value.trim())
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url
  } catch {
    return null
  }
  return null
}

export function validVideoUrl(value) {
  const trimmed = value.trim()
  return !trimmed || trimmed === SAMPLE_VIDEO || Boolean(parseVideoUrl(trimmed))
}

export function videoSource(value) {
  if (!value) return null
  if (value === SAMPLE_VIDEO) return { type: 'video', url: SAMPLE_VIDEO }

  const url = parseVideoUrl(value)
  if (!url) return null
  const host = url.hostname.replace(/^www\./, '')
  const parts = url.pathname.split('/').filter(Boolean)

  if (['youtube.com', 'm.youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
    const id = host === 'youtu.be' ? parts[0] : (url.searchParams.get('v') || parts[1])
    if (/^[A-Za-z0-9_-]{11}$/.test(id || '')) {
      return { type: 'embed', url: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1` }
    }
  }

  if (['vimeo.com', 'player.vimeo.com'].includes(host)) {
    const id = parts[0] === 'video' ? parts[1] : parts[0]
    if (/^\d+$/.test(id || '')) {
      const embed = new URL(`https://player.vimeo.com/video/${id}?autoplay=1`)
      const privacyHash = url.searchParams.get('h') || (parts[0] === id ? parts[1] : null)
      if (privacyHash && /^[a-f0-9]+$/i.test(privacyHash)) embed.searchParams.set('h', privacyHash)
      return { type: 'embed', url: embed.href }
    }
  }

  return { type: /\.(mp4|webm|ogv|mov)$/i.test(url.pathname) ? 'video' : 'link', url: url.href }
}

export function productVideoSource(dish) {
  const upload = typeof dish?.videoUpload === 'string' ? dish.videoUpload : ''
  if (upload.startsWith('blob:')) return { type: 'video', url: upload }
  if (productVideoPath(upload)) return { type: 'upload', url: upload }
  return videoSource(dish?.video)
}

export async function readImage(file, { logo = false } = {}) {
  const { src } = await readImageAsset(file, { maximum: logo ? 360 : 960 })
  return src
}

export async function readImageAsset(file, { maximum = 960, thumbnailSize } = {}) {
  if (!file || !/^image\/(png|jpeg|webp|gif|bmp|avif)$/i.test(file.type)) {
    throw new Error('Elige una imagen JPG, PNG, WebP, GIF, BMP o AVIF.')
  }
  if (file.size > 12 * 1024 * 1024) throw new Error('Elige una imagen de 12 MB o menos.')

  const source = URL.createObjectURL(file)
  const image = new Image()
  try {
    image.src = source
    await image.decode()
    const { naturalWidth: width, naturalHeight: height } = image
    const canvas = document.createElement('canvas')
    function encode(limit, quality) {
      const scale = Math.min(1, limit / Math.max(width, height))
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/webp', quality)
    }
    return { src: encode(maximum, .82), ...(thumbnailSize && { thumbnail: encode(thumbnailSize, .73) }),
      width, height, bytes: file.size, format: file.type.split('/')[1].replace('jpeg', 'jpg').toUpperCase() }
  } catch {
    throw new Error('No se pudo abrir la imagen. Prueba con otro archivo.')
  } finally {
    URL.revokeObjectURL(source)
  }
}
