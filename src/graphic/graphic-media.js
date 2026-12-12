import { readImage } from '../menu-data.js'

const namespace = 'http://www.w3.org/2000/svg'
const svgElements = new Set('svg g path rect circle ellipse line polyline polygon defs linearGradient radialGradient stop clipPath mask title desc pattern symbol use'.split(' '))
const svgAttributes = new Set('viewBox preserveAspectRatio x y x1 x2 y1 y2 cx cy r rx ry width height d points transform opacity fill stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit fill-opacity fill-rule clip-rule clip-path clipPathUnits mask maskUnits maskContentUnits id gradientUnits gradientTransform spreadMethod offset stop-color stop-opacity fx fy fr patternUnits patternContentUnits patternTransform href'.split(' '))
const internalURL = /^url\(\s*#[\w.-]+\s*\)$/

export function safeGraphicImage(value) {
  if (typeof value !== 'string') return ''
  return /^data:image\/(?:jpeg|png|webp|avif|gif|bmp);base64,[A-Za-z0-9+/=]+$/i.test(value)
    || /^\/images\/(?:food-elements\/)?[\w.-]+$/i.test(value)
    || /^blob:https?:\/\/[\w.:[\]-]+\/[\da-f-]+$/i.test(value) ? value : ''
}

export function graphicPageStyle(page) {
  const image = safeGraphicImage(page.backgroundImage)
  const style = { backgroundColor: page.background }
  if (image) return { ...style, backgroundImage: `url("${image}")`, backgroundSize: 'cover' }
  if (page.backgroundGradient) return { ...style, backgroundImage: `linear-gradient(145deg, ${page.background}, ${page.backgroundGradient})` }
  if (page.texture === 'paper' || page.texture === 'grain') return {
    ...style,
    backgroundImage: 'radial-gradient(#583c2b26 .6px, transparent .8px), radial-gradient(#fff9e8aa .7px, transparent .9px)',
    backgroundSize: '7px 9px, 11px 8px',
  }
  if (page.texture === 'linen') return {
    ...style,
    backgroundImage: 'linear-gradient(115deg, #765d3512, transparent 60%), radial-gradient(#553a2d28 .5px, transparent .65px)',
    backgroundSize: 'cover, 4px 6px',
  }
  return style
}

function sanitizeSVG(source) {
  if (/<!doctype|<!entity/i.test(source)) throw new Error('El SVG contiene una declaración que no se puede usar.')
  const parsed = new DOMParser().parseFromString(source, 'image/svg+xml')
  const root = parsed.documentElement
  if (root.localName !== 'svg' || root.namespaceURI !== namespace || parsed.querySelector('parsererror')) {
    throw new Error('El archivo no es un SVG válido.')
  }

  const clean = document.implementation.createDocument(namespace, 'svg')
  function copyNode(input, output) {
    for (const attribute of input.attributes) {
      const name = attribute.localName
      const value = attribute.value.trim()
      if (!svgAttributes.has(name)) continue
      if (name === 'href' && !/^#[\w.-]+$/.test(value)) continue
      if (/url\s*\(/i.test(value) && !internalURL.test(value)) continue
      output.setAttribute(name, value)
    }
    for (const child of input.childNodes) {
      if (child.nodeType === 3 && ['title', 'desc'].includes(input.localName)) output.append(clean.createTextNode(child.textContent))
      if (child.nodeType !== 1 || child.namespaceURI !== namespace || !svgElements.has(child.localName)) continue
      const element = clean.createElementNS(namespace, child.localName)
      copyNode(child, element)
      output.append(element)
    }
  }
  copyNode(root, clean.documentElement)
  return new XMLSerializer().serializeToString(clean)
}

export async function readGraphicImage(file) {
  if (!file) throw new Error('Selecciona una imagen.')
  const isSVG = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)
  if (!isSVG) return readImage(file)
  if (file.size > 1024 * 1024) throw new Error('El SVG debe pesar menos de 1 MB.')

  const image = new Image()
  const source = URL.createObjectURL(new Blob([sanitizeSVG(await file.text())], { type: 'image/svg+xml' }))
  try {
    image.src = source
    await image.decode()
    const scale = Math.min(2.5, 1200 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', 0.88)
  } catch {
    throw new Error('No se pudo abrir el SVG como imagen.')
  } finally {
    URL.revokeObjectURL(source)
  }
}
