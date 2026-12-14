import { AnnotationMode, getDocument, GlobalWorkerOptions, OPS } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { object } from './graphic-collection-kit.js'
import { extractPdfArtwork, pdfArtworkObjects } from './pdf-import-artwork.js'
import { extractPdfInk, cleanScannedText, pdfCanvas, pdfImageData, pdfImageUrl, pdfTextBounds } from './pdf-import-images.js'
import { nativePdfSlots, pdfAmount, pdfInkAppearance } from './pdf-import-layout.js'

GlobalWorkerOptions.workerSrc = workerUrl

export const MAX_PDF_BYTES = 25 * 1024 * 1024
export const MAX_PDF_PAGES = 12
const rasterExtent = 2100
const hex = channels => `#${[...channels].map(channel => channel.toString(16).padStart(2, '0')).join('')}`
const hiddenText = new Set([OPS.showText, OPS.showSpacedText, OPS.nextLineShowText, OPS.nextLineSetSpacingShowText])

async function renderPage(page, viewport, signal, operationsFilter, background = '#ffffff') {
  signal.throwIfAborted()
  const { canvas, context } = pdfCanvas(viewport.width, viewport.height)
  const task = page.render({ canvas, canvasContext: context, viewport, annotationMode: AnnotationMode.DISABLE,
    background, operationsFilter })
  const cancel = () => task.cancel()
  signal.addEventListener('abort', cancel, { once: true })
  try { await task.promise }
  finally { signal.removeEventListener('abort', cancel) }
  signal.throwIfAborted()
  return { canvas, context }
}

function textObject(piece, index, scale, pageId) {
  const { bounds, text, font, size, color, ink } = piece
  const style = { font, color, size: Number((size * scale * .93).toFixed(2)), weight: 570, lineHeight: 1.05,
    align: pdfAmount(text) ? 'right' : 'left' }
  return object(`pdf-text-${index + 1}`, 'text', text.slice(0, 82), bounds.x * scale, bounds.y * scale, bounds.width * scale, bounds.height * scale,
    style, { text, pdfInk: { ...ink, pageId, text, appearance: pdfInkAppearance(style) } })
}

async function flatArtwork(artwork, width, height) {
  const { canvas, context } = pdfCanvas(artwork.width, artwork.height)
  context.putImageData(artwork, 0, 0)
  try {
    const src = await pdfImageUrl(canvas)
    return [object('pdf-paper', 'image', 'Arte de la página', 0, 0, width, height, {}, { src, fit: 'fill', alt: '' })]
  } finally { canvas.width = 1 }
}

async function renderImport(page, number, signal, getRecognition, progress) {
  const nominal = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: Math.min(4, rasterExtent / Math.max(nominal.width, nominal.height)) })
  const [rendered, content, operators] = await Promise.all([
    renderPage(page, viewport, signal), page.getTextContent(), page.getOperatorList({ annotationMode: AnnotationMode.DISABLE }),
  ])
  const original = pdfImageData(rendered)
  const hideText = index => !hiddenText.has(operators.fnArray[index])
  const measure = (value, size, family) => {
    rendered.context.font = `${size}px ${/\bserif\b/i.test(family) && !family.includes('sans-serif') ? 'serif' : 'sans-serif'}`
    return rendered.context.measureText(value).width
  }
  const slots = pdfTextBounds(nativePdfSlots(content, viewport, measure), original)
  let artwork = original
  let ink = null
  let scan = false
  let layers = null
  let reference = null
  if (slots.length) {
    const art = await renderPage(page, viewport, signal, hideText)
    reference = pdfImageData(art)
    artwork = new ImageData(new Uint8ClampedArray(reference.data), reference.width, reference.height)
    art.canvas.width = 1
    ink = extractPdfInk(original, artwork, slots)
  }

  if (!ink) {
    scan = true
    progress({ page: number, stage: 'ocr' })
    try {
      const reader = await getRecognition()
      const recognized = pdfTextBounds(await reader.read(rendered.canvas), original)
      if (recognized.length) {
        artwork = cleanScannedText(original, recognized)
        ink = extractPdfInk(original, artwork, recognized)
      }
    } catch (error) {
      signal.throwIfAborted()
      if (error?.name === 'AbortError') throw error
    }
  } else {
    progress({ page: number, stage: 'layers' })
    try {
      layers = await extractPdfArtwork(operators, reference, artwork,
        filter => renderPage(page, viewport, signal, filter, 'transparent'), hideText, signal)
    } catch (error) {
      signal.throwIfAborted()
      if (error?.name === 'AbortError') throw error
    }
  }

  const id = `pdf-page-${number}`
  const scale = Math.min(1, 960 / original.width)
  const width = original.width * scale
  const height = original.height * scale
  const background = hex(original.data.slice(0, 3))
  const [graphics, atlas] = await Promise.all([
    layers ? pdfArtworkObjects(layers, width, height, scale) : flatArtwork(artwork, width, height),
    ink ? pdfImageUrl(ink.canvas, 'image/png').then(src => ({ src, id, width: ink.canvas.width, height: ink.canvas.height })) : null,
  ])
  let thumbnail = null
  if (number === 1) {
    const previewScale = Math.min(1, 450 / original.width, 560 / original.height)
    const preview = pdfCanvas(original.width * previewScale, original.height * previewScale)
    preview.context.drawImage(rendered.canvas, 0, 0, preview.canvas.width, preview.canvas.height)
    thumbnail = { src: await pdfImageUrl(preview.canvas, 'image/webp', .83), width: preview.canvas.width, height: preview.canvas.height }
  }
  rendered.canvas.width = 1
  if (ink) ink.canvas.width = 1
  const objects = [...graphics, ...(ink?.pieces || []).map((piece, index) => textObject(piece, index, scale, id))]
  return { page: { id, name: `Página ${number}`, width, height, background, objects, ...(atlas && { pdfInk: atlas }) },
    thumbnail, scan, textCount: ink?.pieces.length || 0, artworkCount: layers?.length || 0,
    pictureCount: layers?.filter(layer => layer.kind === 'photo').length || 0,
    gradientCount: layers?.filter(layer => layer.kind === 'gradient').length || 0 }
}

export async function importMenuPdf(file, { signal, password, onProgress = () => {} }) {
  if (!file?.size || file.size > MAX_PDF_BYTES) throw new Error('El PDF debe pesar hasta 25 MB.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  signal.throwIfAborted()
  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes('%PDF-')) throw new Error('Elige un archivo PDF válido.')
  const task = getDocument({ data: bytes, password, isEvalSupported: false, enableXfa: false, verbosity: 0 })
  const cancel = () => { task.destroy().catch(() => {}) }
  signal.addEventListener('abort', cancel, { once: true })
  let recognition
  const getRecognition = () => {
    recognition ||= import('./pdf-import-ocr.js').then(({ openPdfRecognition }) => openPdfRecognition(signal))
    return recognition
  }
  try {
    const pdf = await task.promise
    if (!pdf.numPages || pdf.numPages > MAX_PDF_PAGES) throw new Error(`Importa un PDF de hasta ${MAX_PDF_PAGES} páginas.`)
    const pages = []
    const report = { textCount: 0, pictureCount: 0, gradientCount: 0, artworkCount: 0, scans: 0, withoutText: 0 }
    let thumbnail
    const progress = detail => onProgress({ ...detail, total: pdf.numPages })
    for (let number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted()
      progress({ page: number, stage: 'reading' })
      const sourcePage = await pdf.getPage(number)
      const result = await renderImport(sourcePage, number, signal, getRecognition, progress)
      sourcePage.cleanup()
      pages.push(result.page)
      if (result.thumbnail) thumbnail = result.thumbnail
      report.textCount += result.textCount
      report.pictureCount += result.pictureCount
      report.gradientCount += result.gradientCount
      report.artworkCount += result.artworkCount
      report.scans += Number(result.scan)
      report.withoutText += Number(!result.textCount)
    }
    const name = file.name.replace(/\.pdf$/i, '').trim().slice(0, 65) || 'Carta importada'
    const background = pages[0].background
    const dark = [1, 3, 5].reduce((value, offset, index) => value + parseInt(background.slice(offset, offset + 2), 16) * [.2126, .7152, .0722][index], 0) < 108
    const appearance = { background, ink: dark ? '#fff5e5' : '#201c18', primary: dark ? '#e6bd76' : '#81502e',
      secondary: dark ? '#ded0bd' : '#514039', font: 'dm-sans', showPhotos: true, showDescriptions: true }
    signal.throwIfAborted()
    return { document: { version: 2, templateId: 'pdf-import', name, mode: 'free', appearance, pages, importedPdf: true }, thumbnail, report }
  } finally {
    signal.removeEventListener('abort', cancel)
    await Promise.allSettled([task.destroy(), recognition?.then(reader => reader.close())])
  }
}
