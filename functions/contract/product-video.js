export const PRODUCT_VIDEO_MIME = 'video/mp4'
export const MAX_PRODUCT_VIDEO_BYTES = 30 * 1024 * 1024
export const MAX_PRODUCT_VIDEO_SECONDS = 60
export const PRODUCT_VIDEO_INPUT_TYPES = Object.freeze({
  mp4: PRODUCT_VIDEO_MIME,
  mov: 'video/quicktime',
  webm: 'video/webm',
})
export const PRODUCT_VIDEO_ACCEPT = 'video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm'

export function productVideoInputFormat(file) {
  const extension = /\.(mp4|m4v|mov|webm)$/i.exec(file?.name || '')?.[1].toLowerCase()
  if (extension) return extension === 'm4v' ? 'mp4' : extension
  return Object.keys(PRODUCT_VIDEO_INPUT_TYPES).find(format => PRODUCT_VIDEO_INPUT_TYPES[format] === file?.type)
}

const maxTableEntries = 1_000_000
const mp4Brand = /^(?:iso[m2-9]|mp4[12]|avc1|M4V |MSNV|3gp[4-9])$/
const messages = {
  size: 'El video debe pesar como máximo 30 MB.',
  duration: 'El video debe durar 60 segundos o menos.',
  format: 'No pudimos leer el video. Selecciona un archivo MP4, MOV o WebM que se pueda reproducir.',
  timeout: 'El video tardó demasiado en procesarse. Intenta de nuevo.',
}

export class ProductVideoValidationError extends Error {
  constructor(code) {
    super(messages[code])
    this.name = 'ProductVideoValidationError'
    this.code = code
  }
}

function requireMedia(condition, code = 'format') {
  if (!condition) throw new ProductVideoValidationError(code)
}

function position(box, offset, length) {
  const at = box.start + offset
  requireMedia(offset >= 0 && at + length <= box.end)
  return at
}

const u8 = (view, box, offset) => view.getUint8(position(box, offset, 1))
const u16 = (view, box, offset) => view.getUint16(position(box, offset, 2))
const u32 = (view, box, offset) => view.getUint32(position(box, offset, 4))
const i32 = (view, box, offset) => view.getInt32(position(box, offset, 4))
function int64(view, box, offset, signed = false) {
  const at = position(box, offset, 8)
  const value = Number(signed ? view.getBigInt64(at) : view.getBigUint64(at))
  requireMedia(Number.isSafeInteger(value))
  return value
}

function fourcc(view, offset) {
  return String.fromCharCode(
    view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3),
  )
}

function boxes(view, start, end) {
  const entries = []
  const parent = { start, end }
  for (let cursor = start; cursor < end;) {
    requireMedia(entries.length < maxTableEntries && end - cursor >= 8)
    const type = fourcc(view, cursor + 4)
    const declared = view.getUint32(cursor)
    const header = declared === 1 ? 16 : 8
    const length = declared === 1 ? int64(view, parent, cursor - start + 8) : declared || end - cursor
    requireMedia(length >= header && length <= end - cursor)
    entries.push({ type, start: cursor + header, end: cursor + length })
    cursor += length
  }
  return entries
}

const children = (view, box, skip = 0) => boxes(view, position(box, skip, 0), box.end)

function single(entries, type, required = true) {
  const matching = entries.filter(entry => entry.type === type)
  requireMedia(matching.length === 1 || (!required && matching.length === 0))
  return matching[0]
}

function version(view, box, supports64 = false) {
  const value = u8(view, box, 0)
  requireMedia(value === 0 || (supports64 && value === 1))
  return value
}

function timingHeader(view, box) {
  const wide = version(view, box, true)
  const timescale = u32(view, box, wide ? 20 : 12)
  requireMedia(timescale > 0)
  return { timescale, ticks: wide ? int64(view, box, 24) : u32(view, box, 16) }
}

function seconds(ticks, timescale) {
  requireMedia(Number.isSafeInteger(ticks) && ticks >= 0)
  requireMedia(ticks <= timescale * MAX_PRODUCT_VIDEO_SECONDS, 'duration')
  return ticks / timescale
}

function countAt(view, box, offset) {
  const count = u32(view, box, offset)
  requireMedia(count > 0 && count <= maxTableEntries)
  return count
}

function table(view, box, rowSize, supports64 = false) {
  version(view, box, supports64)
  const count = countAt(view, box, 4)
  requireMedia(8 + count * rowSize === box.end - box.start)
  return count
}

function decodeTiming(view, entries) {
  const stts = single(entries, 'stts')
  const ctts = single(entries, 'ctts', false)
  const decodeRows = table(view, stts, 8)
  const compositionRows = ctts ? table(view, ctts, 8, true) : 0
  const signed = ctts && version(view, ctts, true)
  let decodeTime = 0
  let sampleCount = 0
  let earliest = Infinity
  let latest = -Infinity
  let compositionRow = 0
  let compositionLeft = 0
  let offset = 0
  for (let row = 0; row < decodeRows; row += 1) {
    let pending = countAt(view, stts, 8 + 8 * row)
    const delta = u32(view, stts, 12 + 8 * row)
    sampleCount += pending
    requireMedia(delta > 0 && sampleCount <= maxTableEntries)
    while (pending) {
      if (ctts && !compositionLeft) {
        requireMedia(compositionRow < compositionRows)
        compositionLeft = countAt(view, ctts, 8 + 8 * compositionRow)
        offset = (signed ? i32 : u32)(view, ctts, 12 + 8 * compositionRow)
        compositionRow += 1
      }
      const samples = ctts ? Math.min(pending, compositionLeft) : pending
      earliest = Math.min(earliest, decodeTime + offset)
      decodeTime += samples * delta
      latest = Math.max(latest, decodeTime + offset)
      pending -= samples
      compositionLeft -= ctts ? samples : 0
    }
  }
  requireMedia(compositionRow === compositionRows && !compositionLeft && Number.isSafeInteger(latest))
  return { decodeTime, earliest, latest, sampleCount }
}

function editedDuration(view, edits, movieTimescale, mediaTimescale, timing) {
  const wide = version(view, edits, true)
  const size = wide ? 20 : 12
  const count = table(view, edits, size, true)
  let total = 0
  let ranges = 0
  for (let row = 0; row < count; row += 1) {
    const at = 8 + size * row
    const ticks = wide ? int64(view, edits, at) : u32(view, edits, at)
    const source = wide ? int64(view, edits, at + 8, true) : i32(view, edits, at + 4)
    requireMedia(u32(view, edits, at + size - 4) === 0x10000)
    requireMedia(source >= -1)
    if (source !== -1 && ticks > 0) {
      const end = source + ticks / movieTimescale * mediaTimescale
      // MP4 rounds edit lengths to whole movie ticks.
      requireMedia(source < timing.latest && end <= timing.latest + mediaTimescale / movieTimescale + 1)
      ranges += 1
    }
    total += ticks
    seconds(total, movieTimescale)
  }
  requireMedia(ranges > 0)
  return total / movieTimescale
}

function containsChunk(mdats, offset, length) {
  let first = 0
  let last = mdats.length - 1
  while (first <= last) {
    const index = Math.floor((first + last) / 2)
    const { start, end } = mdats[index]
    if (offset < start) last = index - 1
    else if (offset >= end) first = index + 1
    else return length <= end - offset
  }
  return false
}

function requireSampleData(view, mediaInfo, entries, handler, mdats, sampleCount) {
  const stsd = single(entries, 'stsd')
  version(view, stsd)
  const descriptions = children(view, stsd, 8)
  requireMedia(descriptions.length === countAt(view, stsd, 4))

  const dataReferences = single(children(view, single(mediaInfo, 'dinf')), 'dref')
  version(view, dataReferences)
  const references = children(view, dataReferences, 8)
  requireMedia(references.length === countAt(view, dataReferences, 4))
  for (const description of descriptions) {
    const reference = references[u16(view, description, 6) - 1]
    requireMedia(reference?.type === 'url ' && u32(view, reference, 0) === 1)
    if (handler === 'vide') {
      requireMedia(['avc1', 'avc3'].includes(description.type))
      const codec = single(children(view, description, 78), 'avcC')
      requireMedia(codec.end - codec.start >= 7 && u8(view, codec, 0) === 1)
    } else {
      requireMedia(description.type === 'mp4a')
    }
  }

  const stsz = single(entries, 'stsz')
  version(view, stsz)
  const size = u32(view, stsz, 4)
  requireMedia(countAt(view, stsz, 8) === sampleCount)
  position(stsz, 12, size ? 0 : sampleCount * 4)

  const stsc = single(entries, 'stsc')
  const stco = single(entries, 'stco', false)
  const co64 = single(entries, 'co64', false)
  requireMedia(Boolean(stco) !== Boolean(co64))
  const chunkOffsets = stco || co64
  const chunkSize = stco ? 4 : 8
  const chunkCount = table(view, chunkOffsets, chunkSize)
  const mappingCount = table(view, stsc, 12)
  let mapping = 0
  let sample = 0
  requireMedia(u32(view, stsc, 8) === 1)
  for (let chunk = 1; chunk <= chunkCount; chunk += 1) {
    if (mapping + 1 < mappingCount && u32(view, stsc, 20 + 12 * mapping) === chunk) mapping += 1
    const samples = countAt(view, stsc, 12 + 12 * mapping)
    const descriptionIndex = u32(view, stsc, 16 + 12 * mapping)
    requireMedia(descriptionIndex > 0 && descriptionIndex <= descriptions.length && sample + samples <= sampleCount)
    let length = size * samples
    if (!size) {
      for (let index = sample; index < sample + samples; index += 1) {
        length += u32(view, stsz, 12 + 4 * index)
      }
    }
    const offset = (stco ? u32 : int64)(view, chunkOffsets, 8 + chunkSize * (chunk - 1))
    requireMedia(length > 0 && containsChunk(mdats, offset, length))
    sample += samples
  }
  requireMedia(mapping + 1 === mappingCount && sample === sampleCount)
}

// Only self-contained, non-fragmented MP4s have complete sample tables at upload.
export function inspectProductVideo(bytes) {
  requireMedia(bytes instanceof Uint8Array && bytes.byteLength > 0)
  requireMedia(bytes.byteLength <= MAX_PRODUCT_VIDEO_BYTES, 'size')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const entries = boxes(view, 0, view.byteLength)
  const brands = single(entries, 'ftyp')
  const brandLength = brands.end - brands.start
  requireMedia(brandLength >= 8 && brandLength % 4 === 0)
  let validBrand = mp4Brand.test(fourcc(view, brands.start))
  for (let offset = 8; !validBrand && offset < brandLength; offset += 4) {
    validBrand = mp4Brand.test(fourcc(view, brands.start + offset))
  }
  const mdats = entries.filter(entry => entry.type === 'mdat' && entry.end > entry.start)
  requireMedia(validBrand && mdats.length > 0 && !entries.some(entry => entry.type === 'moof'))
  const movie = children(view, single(entries, 'moov'))
  requireMedia(!movie.some(entry => entry.type === 'mvex'))
  const movieHeader = timingHeader(view, single(movie, 'mvhd'))
  let durationSeconds = seconds(movieHeader.ticks, movieHeader.timescale)
  let videoTracks = 0
  for (const entry of movie.filter(entry => entry.type === 'trak')) {
    const track = children(view, entry)
    const header = single(track, 'tkhd')
    const trackTicks = version(view, header, true) ? int64(view, header, 28) : u32(view, header, 20)
    durationSeconds = Math.max(durationSeconds, seconds(trackTicks, movieHeader.timescale))
    const media = children(view, single(track, 'mdia'))
    const handler = fourcc(view, position(single(media, 'hdlr'), 8, 4))
    if (!['vide', 'soun'].includes(handler)) continue
    const mediaHeader = timingHeader(view, single(media, 'mdhd'))
    const mediaInfo = children(view, single(media, 'minf'))
    const samples = children(view, single(mediaInfo, 'stbl'))
    const timing = decodeTiming(view, samples)
    const editBox = single(track, 'edts', false)
    const edits = editBox && single(children(view, editBox), 'elst')
    const actualSeconds = edits ? editedDuration(view, edits, movieHeader.timescale, mediaHeader.timescale, timing)
      : seconds(Math.max(mediaHeader.ticks, timing.decodeTime, timing.latest - Math.min(timing.earliest, 0)), mediaHeader.timescale)
    requireSampleData(view, mediaInfo, samples, handler, mdats, timing.sampleCount)
    durationSeconds = Math.max(durationSeconds, actualSeconds)
    if (handler === 'vide') videoTracks += 1
  }
  requireMedia(videoTracks > 0 && durationSeconds > 0)
  return { durationSeconds, contentType: PRODUCT_VIDEO_MIME }
}
