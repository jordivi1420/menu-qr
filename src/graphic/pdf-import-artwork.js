import { OPS } from 'pdfjs-dist'
import { object, shape } from './graphic-collection-kit.js'
import { pdfCanvas, pdfImageData, pdfImageUrl } from './pdf-import-images.js'

const imagePaints = new Set([OPS.paintImageXObject, OPS.paintInlineImageXObject,
  OPS.paintInlineImageXObjectGroup, OPS.paintImageXObjectRepeat])
const maskPaints = new Set([OPS.paintImageMaskXObject, OPS.paintImageMaskXObjectGroup,
  OPS.paintImageMaskXObjectRepeat, OPS.paintSolidColorImageMask])
const strokes = new Set([OPS.stroke, OPS.closeStroke])
const fills = new Set([OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke,
  OPS.closeFillStroke, OPS.closeEOFillStroke, OPS.rawFillPath])
const strokeColors = new Set([OPS.setStrokeColor, OPS.setStrokeColorSpace, OPS.setStrokeGray,
  OPS.setStrokeRGBColor, OPS.setStrokeCMYKColor, OPS.setStrokeTransparent])
const fillColors = new Set([OPS.setFillColor, OPS.setFillColorSpace, OPS.setFillGray,
  OPS.setFillRGBColor, OPS.setFillCMYKColor, OPS.setFillTransparent])

function artworkPaints({ fnArray, argsArray }) {
  const paints = []
  const masks = new Set()
  const stack = []
  let state = { mask: false, fill: false, stroke: false }

  for (const [index, op] of fnArray.entries()) {
    const args = argsArray[index]
    if (op === OPS.save || op === OPS.paintFormXObjectBegin || op === OPS.beginGroup) {
      stack.push(state)
      state = { ...state, mask: state.mask || op === OPS.beginGroup && Boolean(args?.[0]?.smask) }
      continue
    }
    if (op === OPS.restore || op === OPS.paintFormXObjectEnd || op === OPS.endGroup) {
      state = stack.pop() || state
      continue
    }
    if (op === OPS.setFillColorN || fillColors.has(op)) state.fill = op === OPS.setFillColorN && args?.[0] === 'Shading'
    if (op === OPS.setStrokeColorN || strokeColors.has(op)) state.stroke = op === OPS.setStrokeColorN && args?.[0] === 'Shading'

    // PDF.js folds the path and its painting instruction into one operation. A path
    // ending with endPath can apply a clip and must still run in every pass.
    const draw = op === OPS.constructPath ? args?.[0] : op
    const kind = imagePaints.has(op) ? 'photo'
      : op === OPS.shadingFill || (fills.has(draw) && state.fill) || (strokes.has(draw) && state.stroke) ? 'gradient'
        : strokes.has(draw) ? 'stroke'
          : fills.has(draw) || maskPaints.has(op) ? 'art' : null
    if (!kind) continue
    if (state.mask) masks.add(index)
    else paints.push({ index, kind })
  }
  return { paints, masks }
}

function paintSegments(paints) {
  if (paints.length <= 16) return paints.map(paint => [paint])
  // Keep the principal assets separate without re-rendering every path in a complex logo.
  const featured = new Set(paints.filter(paint => paint.kind === 'photo' || paint.kind === 'gradient').slice(0, 10))
  const segments = []
  let art = []
  for (const paint of paints) {
    if (!featured.has(paint)) art.push(paint)
    else {
      if (art.length) segments.push(art)
      segments.push([paint])
      art = []
    }
  }
  if (art.length) segments.push(art)
  return segments
}

const pixelColor = (data, offset) => `#${Array.from(data.subarray(offset, offset + 3), value => value.toString(16).padStart(2, '0')).join('')}`

function hasSolidInterior(pixels, rowWidth, left, top, right, bottom) {
  if (right - left < 8 || bottom - top < 8) return false
  const sample = pixels[(top + 1) * rowWidth + left + 1]
  for (let y = top + 1; y < bottom; y++) for (let x = left + 1; x < right; x++) {
    if (pixels[y * rowWidth + x] !== sample) return false
  }
  return true
}

function visibleBox({ data, width, height }) {
  let left = width
  let right = -1
  let top = height
  let bottom = -1
  let pixels = 0
  let solid = true
  let previous
  const packed = new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * width + x
    const alpha = data[offset * 4 + 3]
    if (!alpha) continue
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = y
    pixels++
    if (alpha < 255 || previous != null && previous !== packed[offset]) solid = false
    previous = packed[offset]
  }
  if (!pixels) return null
  const bounds = { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
  const center = (Math.floor((top + bottom) / 2) * width + Math.floor((left + right) / 2)) * 4
  const rectangle = pixels === bounds.width * bounds.height && (solid || data[center + 3] === 255
    && hasSolidInterior(packed, width, left, top, right, bottom))
  const fill = rectangle ? pixelColor(data, center) : null
  return { ...bounds, fill }
}

function horizontalLine(image, bounds) {
  const { x, y, width, height } = bounds
  if (height > 6 || width < 20 * height) return null
  const center = x + Math.floor(width / 2)
  let thickness = 0
  let weightedY = 0
  let strongest = -1
  let color
  for (let row = y; row < y + height; row++) {
    const offset = (row * image.width + center) * 4
    const alpha = image.data[offset + 3] / 255
    // Only replace the line if its coverage is uniform across the straight section.
    for (let column = x + 1; column < x + width - 1; column++) {
      const other = (row * image.width + column) * 4
      if (image.data[other + 3] !== image.data[offset + 3] || alpha && [0, 1, 2].some(channel => image.data[other + channel] !== image.data[offset + channel])) return null
    }
    thickness += alpha
    weightedY += (row + .5) * alpha
    if (alpha > strongest) {
      strongest = alpha
      color = pixelColor(image.data, offset)
    }
  }
  return thickness > 0 ? { x, y: weightedY / thickness - thickness / 2, width, height: thickness, color } : null
}

async function encodeLayer(image, bounds, kind) {
  const { x, y, width, height, fill } = bounds
  if (fill && kind === 'art') return { bounds, fill, kind }
  const line = kind === 'stroke' ? horizontalLine(image, bounds) : null
  if (line) return { bounds: line, line: line.color, kind }
  const { canvas, context } = pdfCanvas(width, height)
  context.putImageData(image, -x, -y)
  try {
    const src = await pdfImageUrl(canvas, kind === 'photo' ? 'image/webp' : 'image/png', .96)
    return { bounds, src, kind }
  } finally { canvas.width = 1 }
}

function remainingArtwork(reference, composition, withUnrecognizedText) {
  const { width, height, data } = reference
  const pixels = composition.data
  const textPixels = withUnrecognizedText.data
  let changed = 0
  let remaining = 0
  for (let index = 0; index < pixels.length; index += 4) {
    const distance = Math.abs(pixels[index] - data[index]) + Math.abs(pixels[index + 1] - data[index + 1])
      + Math.abs(pixels[index + 2] - data[index + 2])
    pixels[index + 3] = 0
    if (distance >= 9) changed++
    if (data[index] === textPixels[index] && data[index + 1] === textPixels[index + 1] && data[index + 2] === textPixels[index + 2]) continue
    pixels[index] = textPixels[index]
    pixels[index + 1] = textPixels[index + 1]
    pixels[index + 2] = textPixels[index + 2]
    pixels[index + 3] = 255
    remaining++
  }
  // A group that blends with another group's backdrop can depend on the original stack.
  // Use the full rendering when independent passes would noticeably change the design.
  if (changed > width * height * .012) return null
  return { image: composition, count: remaining }
}

export async function extractPdfArtwork(operators, reference, artwork, render, hideText, signal) {
  const { paints, masks } = artworkPaints(operators)
  if (!paints.length) return null
  const { canvas, context } = pdfCanvas(reference.width, reference.height)
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  const all = new Set(paints.map(paint => paint.index))
  const layers = []
  try {
    for (const segment of paintSegments(paints)) {
      signal.throwIfAborted()
      const wanted = new Set(segment.map(paint => paint.index))
      const rendering = await render(index => masks.has(index) || hideText(index) && (!all.has(index) || wanted.has(index)))
      try {
        context.drawImage(rendering.canvas, 0, 0)
        const raster = pdfImageData(rendering)
        const bounds = visibleBox(raster)
        if (bounds) layers.push(await encodeLayer(raster, bounds, segment.length === 1 ? segment[0].kind : 'art'))
      } finally { rendering.canvas.width = 1 }
    }
    const remaining = remainingArtwork(reference, pdfImageData({ canvas, context }), artwork)
    if (!remaining) return null
    if (remaining.count) layers.push(await encodeLayer(remaining.image, visibleBox(remaining.image), 'remaining'))
    return layers.length ? layers : null
  } finally { canvas.width = 1 }
}

export function pdfArtworkObjects(layers, width, height, scale) {
  const names = { photo: 'Imagen del PDF', gradient: 'Degradado del PDF', stroke: 'Trazo del PDF',
    art: 'Forma del PDF', remaining: 'Detalles gráficos del PDF' }
  const counts = new Map()
  const first = layers[0].bounds
  const coversPage = layers[0].fill && first.width * scale >= width && first.height * scale >= height
  const paper = coversPage ? [] : [shape('pdf-paper', 'Papel del PDF', 'rectangle', 0, 0, width, height, '#fff')]
  return [...paper, ...layers.map(({ bounds, kind, fill, line, src }, index) => {
    const number = (counts.get(kind) || 0) + 1
    counts.set(kind, number)
    const id = `pdf-art-${index + 1}`
    const name = coversPage && !index ? 'Fondo del PDF' : `${names[kind]}${kind === 'remaining' ? '' : ` ${number}`}`
    const box = [bounds.x * scale, bounds.y * scale, bounds.width * scale, bounds.height * scale]
    if (fill) return { ...shape(id, name, 'rectangle', ...box, fill), props: { shape: 'rectangle', pdfArt: kind } }
    if (line) return object(id, 'line', name, ...box, { color: line, borderColor: line, borderWidth: box[3] }, { pdfArt: kind })
    return object(id, 'image', name, ...box, {}, { src, fit: 'fill', alt: '', pdfArt: kind })
  })]
}
