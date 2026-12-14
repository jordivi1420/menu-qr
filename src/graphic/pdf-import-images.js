const clamp = (value, low, high) => Math.min(high, Math.max(low, value))

export function pdfCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(width))
  canvas.height = Math.max(1, Math.ceil(height))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('El navegador no pudo dibujar esta página.')
  return { canvas, context }
}

export function pdfImageData({ canvas, context }) {
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

export async function pdfImageUrl(canvas, type = 'image/webp', quality = .92) {
  let blob = await new Promise(resolve => canvas.toBlob(resolve, type, quality))
  if (blob?.size > 4500000) blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .88))
  if (!blob?.size || blob.size > 4500000) throw new Error('Una página supera el espacio disponible para recursos gráficos.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('No se pudo preparar una imagen del PDF.'))
    reader.readAsDataURL(blob)
  })
}

function region(slot, page, padding = 0) {
  const x = clamp(Math.floor(slot.x - padding), 0, page.width)
  const y = clamp(Math.floor(slot.y - padding), 0, page.height)
  const right = clamp(Math.ceil(slot.x + slot.width + padding), x, page.width)
  const bottom = clamp(Math.ceil(slot.y + slot.height + padding), y, page.height)
  return { x, y, width: right - x, height: bottom - y }
}

function distance(a, b, index) {
  return Math.abs(a[index] - b[index]) + Math.abs(a[index + 1] - b[index + 1]) + Math.abs(a[index + 2] - b[index + 2])
}

function colorAt(image, index) {
  return `#${Array.from(image.subarray(index, index + 3), channel => channel.toString(16).padStart(2, '0')).join('')}`
}

export function pdfTextBounds(slots, page) {
  return slots.map(slot => ({ ...slot, bounds: region(slot, page, Math.max(1.25, slot.size * .14)) }))
    .filter(({ bounds }) => bounds.width > 1 && bounds.height > 1)
}

export function cleanScannedText(source, slots) {
  const { data, width, height } = source
  const clean = new ImageData(new Uint8ClampedArray(data), width, height)
  for (const { bounds } of slots) {
    const top = Math.max(0, bounds.y - 2)
    const bottom = Math.min(height - 1, bounds.y + bounds.height + 1)
    for (let y = bounds.y; y < bounds.y + bounds.height; y++) {
      const ratio = (y - top) / Math.max(1, bottom - top)
      for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
        const pixel = (y * width + x) * 4
        const up = (top * width + x) * 4
        const down = (bottom * width + x) * 4
        for (let channel = 0; channel < 3; channel++) {
          clean.data[pixel + channel] = data[up + channel] * (1 - ratio) + data[down + channel] * ratio
        }
      }
    }
  }
  return clean
}

function extractRegion(source, base, bounds, used, color) {
  const { x, y, width, height } = bounds
  if (!width || !height) return null
  const crop = new ImageData(width, height)
  let pixels = 0
  let strongest = 0
  let sample = 0
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
    const index = (y + row) * source.width + x + column
    if (used[index]) continue
    const offset = index * 4
    const difference = distance(source.data, base.data, offset)
    if (difference <= 2) continue
    const destination = (row * width + column) * 4
    crop.data[destination] = source.data[offset]
    crop.data[destination + 1] = source.data[offset + 1]
    crop.data[destination + 2] = source.data[offset + 2]
    crop.data[destination + 3] = 255
    used[index] = 1
    pixels++
    if (difference > strongest) {
      strongest = difference
      sample = offset
    }
  }
  return pixels > 0 ? { crop, ...(color && { color: colorAt(source.data, sample) }) } : null
}

// Preserve source marks that did not belong to a detected text box.
function restoreUnclaimed(source, base, used) {
  for (let index = 0; index < used.length; index++) {
    if (used[index]) continue
    const offset = index * 4
    base.data[offset] = source.data[offset]
    base.data[offset + 1] = source.data[offset + 1]
    base.data[offset + 2] = source.data[offset + 2]
  }
}

export function extractPdfInk(source, base, slots) {
  const used = new Uint8Array(source.width * source.height)
  // A large title's font metrics can extend into the subtitle below it. Give the
  // smaller text first claim on its pixels and retain the document's layer order.
  const bySize = slots.map((slot, index) => ({ slot, index })).sort((a, b) => a.slot.size - b.slot.size)
  const pieces = []
  for (const { slot, index } of bySize) {
    const visible = extractRegion(source, base, slot.bounds, used, true)
    if (visible) pieces[index] = { ...slot, ...visible }
  }
  restoreUnclaimed(source, base, used)
  const recognized = pieces.filter(Boolean)
  if (!recognized.length) return null

  const rowWidth = Math.max(1024, ...recognized.map(({ crop }) => crop.width + 2))
  let x = 0
  let y = 0
  let rowHeight = 0
  for (const piece of recognized) {
    if (x + piece.crop.width > rowWidth) {
      y += rowHeight + 2
      x = 0
      rowHeight = 0
    }
    piece.ink = { x, y, width: piece.crop.width, height: piece.crop.height }
    x += piece.crop.width + 2
    rowHeight = Math.max(rowHeight, piece.crop.height)
  }
  const { canvas, context } = pdfCanvas(rowWidth, y + rowHeight)
  for (const piece of recognized) {
    context.putImageData(piece.crop, piece.ink.x, piece.ink.y)
    delete piece.crop
  }
  return { canvas, pieces: recognized }
}
