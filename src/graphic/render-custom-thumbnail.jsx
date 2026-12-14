import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { CanvasElement } from './CanvasElement.jsx'
import { graphicPageStyle, safeGraphicImage } from './graphic-media.js'
import elementStyles from './canvas-element.css?inline'

const svgNamespace = 'http://www.w3.org/2000/svg'
const urlPattern = /url\(\s*(['"]?)(.*?)\1\s*\)/g
const layoutStyles = `
  * { box-sizing: border-box }
  h1, h2, h3, p { margin: 0 }
  h1, h2, h3 { font: inherit }
  img, svg, video { display: block; vertical-align: middle }
  img, video { max-width: 100%; height: auto }
  .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0 }
  .graph-thumbnail-surface { position: relative; isolation: isolate; overflow: hidden;
    background-position: center; font: 16px/1.5 'DM Sans Variable', sans-serif; color: #2a3324 }
  .graph-thumbnail-layer { position: absolute; transform-origin: center }
`

function ThumbnailSurface({ board, data }) {
  const ink = safeGraphicImage(board.pdfInk?.src)
  const pdfInk = ink ? { ...board.pdfInk, shared: true } : undefined
  return <div className="graph-thumbnail-surface" style={{ ...graphicPageStyle(board), width: board.width, height: board.height,
    ...(ink && { '--graphic-pdf-ink': `url(${JSON.stringify(ink)})` }) }}>
    {board.objects.filter(({ hidden }) => !hidden).map((object) => (
      <div className="graph-thumbnail-layer" key={object.id} style={{
        left: object.x, top: object.y, width: object.width, height: object.height,
        transform: `rotate(${object.rotation || 0}deg)`,
      }}>
        <CanvasElement data={data} object={object} thumbnail pdfInk={pdfInk} />
      </div>
    ))}
  </div>
}

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function inlineResource(cache, source, type, base = location.href) {
  const allowed = type === 'font' ? /^(?:font\/|application\/(?:font-|octet-stream))/ : /^image\/(?:png|jpeg|webp|avif|gif|bmp)\b/
  if (source.startsWith('data:')) return Promise.resolve(allowed.test(source.slice(5)) ? source : '')
  let url
  try {
    url = new URL(source, base)
  } catch {
    return Promise.resolve('')
  }
  if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol)) return Promise.resolve('')
  if (!cache.has(url.href)) cache.set(url.href, (async () => {
    try {
      const response = await fetch(url, { credentials: 'same-origin' })
      if (!response.ok) return ''
      const blob = await response.blob()
      return allowed.test(blob.type) ? await dataUrl(blob) : ''
    } catch {
      return ''
    }
  })())
  return cache.get(url.href)
}

async function inlineCSSImages(node, cache) {
  const style = node.getAttribute('style')
  if (!style?.includes('url(')) return
  const matches = [...style.matchAll(urlPattern)].filter(([, , source]) => !source.startsWith('#'))
  const images = await Promise.all(matches.map(([, , source]) => inlineResource(cache, source, 'image')))
  let next = style
  for (const [index, [token]] of matches.entries()) {
    next = next.replace(token, images[index] ? `url("${images[index]}")` : 'none')
  }
  node.setAttribute('style', next)
}

function fontRules(sheet) {
  try {
    return Array.from(sheet.cssRules).flatMap((rule) => rule.type === CSSRule.FONT_FACE_RULE
      ? [{ style: rule.style, base: sheet.href || location.href }]
      : rule.styleSheet ? fontRules(rule.styleSheet) : [])
  } catch {
    return []
  }
}

const fontName = (value) => value.split(',')[0].trim().replace(/^['"]|['"]$/g, '')

function includesGlyph(range, characters) {
  if (!range) return true
  return range.split(',').some((part) => {
    const [start, end = start] = part.trim().slice(2).split('-')
    const first = parseInt(start.replaceAll('?', '0'), 16)
    const last = parseInt(end.replaceAll('?', 'f'), 16)
    return characters.some(character => character >= first && character <= last)
  })
}

async function inlineFonts(node, cache) {
  const families = new Map([['DM Sans Variable', new Set(['normal'])]])
  for (const element of node.querySelectorAll('[style]')) {
    const family = fontName(element.style?.fontFamily || '')
    if (!family) continue
    if (!families.has(family)) families.set(family, new Set())
    families.get(family).add(element.style.fontStyle || 'normal')
  }
  const characters = [...new Set(node.textContent)].map(character => character.codePointAt(0))
  const available = Array.from(document.styleSheets).flatMap(fontRules)
  const faces = await Promise.all(available.map(async ({ style, base }) => {
    const family = fontName(style.getPropertyValue('font-family'))
    const mode = style.getPropertyValue('font-style') || 'normal'
    if (!families.get(family)?.has(mode) || !includesGlyph(style.getPropertyValue('unicode-range'), characters)) return ''
    const src = [...style.getPropertyValue('src').matchAll(urlPattern)][0]?.[2]
    const contents = src && await inlineResource(cache, src, 'font', base)
    if (!contents) return ''
    const declarations = style.cssText.replace(style.getPropertyValue('src'), `url("${contents}")`)
    return `@font-face { ${declarations} }`
  }))
  return faces.join('\n')
}

async function embedResources(node) {
  const cache = new Map()
  const replaceImage = async (image) => {
    const source = await inlineResource(cache, image.getAttribute('src'), 'image')
    if (!source) image.remove()
    else {
      image.setAttribute('src', source)
      image.removeAttribute('loading')
      image.removeAttribute('decoding')
    }
  }
  const [fonts] = await Promise.all([
    inlineFonts(node, cache),
    Promise.all([...node.querySelectorAll('img[src]')].map(replaceImage)),
    Promise.all([node, ...node.querySelectorAll('[style]')].map(element => inlineCSSImages(element, cache))),
  ])

  const style = document.createElement('style')
  style.textContent = fonts + layoutStyles + elementStyles
  node.prepend(style)
}

function thumbnailSize(board) {
  const scale = Math.min(1, 540 / board.width, 670 / board.height)
  return { width: Math.max(1, Math.round(board.width * scale)), height: Math.max(1, Math.round(board.height * scale)) }
}

export async function renderCustomThumbnail(graphicDocument, data) {
  const board = graphicDocument.pages[0]
  const { width, height } = thumbnailSize(board)
  const container = document.createElement('div')
  const root = createRoot(container)
  let surface
  try {
    flushSync(() => root.render(<ThumbnailSurface board={board} data={data} />))
    surface = container.firstElementChild.cloneNode(true)
  } finally {
    root.unmount()
  }
  await embedResources(surface)

  const svg = document.createElementNS(svgNamespace, 'svg')
  svg.setAttribute('width', width)
  svg.setAttribute('height', height)
  svg.setAttribute('viewBox', `0 0 ${board.width} ${board.height}`)
  const frame = document.createElementNS(svgNamespace, 'foreignObject')
  frame.setAttribute('width', board.width)
  frame.setAttribute('height', board.height)
  frame.append(surface)
  svg.append(frame)
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
  await image.decode()

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(image, 0, 0)
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No se pudo crear la miniatura.')), 'image/webp', .82)
  })
}

export async function renderCustomThumbnailRecord(graphicDocument, data) {
  const blob = await renderCustomThumbnail(graphicDocument, data)
  return { src: await dataUrl(blob), ...thumbnailSize(graphicDocument.pages[0]) }
}
