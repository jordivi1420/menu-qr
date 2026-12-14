import { createWorker, PSM } from 'tesseract.js'
import workerPath from 'tesseract.js/dist/worker.min.js?url'
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url'
import languagePath from '@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz?url'
import { pdfSplitLine } from './pdf-import-layout.js'

function lineSlots(line) {
  const { bbox, text, words } = line
  if (!text?.trim() || !bbox || line.confidence < 52) return []
  const width = bbox.x1 - bbox.x0
  const height = bbox.y1 - bbox.y0
  if (width < 5 || height < 5) return []
  const wordsWithBounds = (words || []).filter(word => word.text?.trim() && word.bbox)
  const lineText = wordsWithBounds.map(word => word.text.trim()).join(' ') || text.trim()
  const prefixWidth = prefix => {
    if (!wordsWithBounds.length) return prefix.length
    let position = 0
    for (const word of wordsWithBounds) {
      const end = position + word.text.trim().length
      if (prefix.length <= end) {
        const fraction = Math.max(0, (prefix.length - position) / Math.max(1, end - position))
        return word.bbox.x0 + (word.bbox.x1 - word.bbox.x0) * fraction - bbox.x0
      }
      position = end + 1
    }
    return width
  }
  return pdfSplitLine(lineText, prefixWidth).map(({ text: copy, start, end }) => ({
    text: copy, x: bbox.x0 + width * start, y: bbox.y0, width: width * (end - start), height,
    size: height * 1.15, font: 'dm-sans',
  }))
}

export async function openPdfRecognition(signal) {
  signal.throwIfAborted()
  const langPath = new URL('.', new URL(languagePath, window.location.href)).href
  const worker = await createWorker('spa', 1, {
    workerPath, corePath, langPath, workerBlobURL: false, cacheMethod: 'none',
    errorHandler: () => {}, // The worker also rejects the associated job, which the importer handles.
  })
  let stopped
  const stop = () => { stopped ||= worker.terminate().catch(() => {}) }
  signal.addEventListener('abort', stop, { once: true })
  try {
    signal.throwIfAborted()
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO, user_defined_dpi: '185' })
  } catch (error) {
    stop()
    throw error
  }
  return {
    async read(canvas) {
      signal.throwIfAborted()
      const result = await new Promise((resolve, reject) => {
        const cancel = () => reject(signal.reason)
        signal.addEventListener('abort', cancel, { once: true })
        worker.recognize(canvas, {}, { blocks: true }).then(resolve, reject)
          .finally(() => signal.removeEventListener('abort', cancel))
      })
      return (result.data.blocks || []).flatMap(block => (block.paragraphs || []).flatMap(paragraph => (paragraph.lines || []).flatMap(lineSlots)))
    },
    async close() {
      signal.removeEventListener('abort', stop)
      stop()
      await stopped
    },
  }
}
