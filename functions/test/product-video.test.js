import assert from 'node:assert/strict'
import test from 'node:test'
import {
  inspectProductVideo, MAX_PRODUCT_VIDEO_BYTES, PRODUCT_VIDEO_MIME, ProductVideoValidationError,
} from '../contract/product-video.js'

function words(...values) {
  const bytes = Buffer.alloc(4 * values.length)
  values.forEach((value, index) => bytes.writeUInt32BE(value >>> 0, 4 * index))
  return bytes
}

function box(name, ...parts) {
  const body = Buffer.concat(parts)
  return Buffer.concat([words(body.length + 8), Buffer.from(name, 'ascii'), body])
}

function clip({
  ticks = 60000,
  declared = ticks,
  composition = 0,
  offset = 0,
  codec = 'avc1',
  role = 'vide',
  edit,
  fragment = false,
  external = false,
} = {}) {
  const brand = box('ftyp', Buffer.from('isom'), words(0), Buffer.from('mp42'))
  const media = box('mdat', Buffer.from([0, 0, 0, 2, 0x67, 0x80]))
  const entry = Buffer.alloc(78)
  entry.writeUInt16BE(1, 6)
  const decoderConfig = box('avcC', Buffer.from([1, 0x42, 0, 0x1e, 0xff, 0xe0, 0]))
  const samples = box('stbl',
    box('stsd', words(0, 1), box(codec, entry, decoderConfig)),
    box('stts', words(0, 1, 1, ticks)),
    ...(composition ? [box('ctts', words(0, 1, 1, composition))] : []),
    box('stsc', words(0, 1, 1, 1, 1)),
    box('stsz', words(0, 6, 1)),
    box('stco', words(0, 1, brand.length + 8 + offset)),
  )
  const info = box('minf', box('dinf', box('dref', words(0, 1), box('url ', words(external ? 0 : 1)))), samples)
  const track = box('trak', box('tkhd', words(3, 0, 0, 1, 0, declared)),
    ...(edit ? [box('edts', box('elst', words(0, 1, edit.duration, edit.start, 0x10000)))] : []),
    box('mdia', box('mdhd', words(0, 0, 0, 1000, declared)), box('hdlr', words(0, 0), Buffer.from(role)), info),
  )
  const movie = box('moov', box('mvhd', words(0, 0, 0, 1000, declared)), track)
  return Buffer.concat([brand, media, movie, ...(fragment ? [box('moof')] : [])])
}

function rejectsCode(file, code) {
  assert.throws(() => inspectProductVideo(file), error => error instanceof ProductVideoValidationError && error.code === code)
}

test('product clips accept a full minute and verify actual sample timing', () => {
  assert.deepEqual(inspectProductVideo(clip()), { durationSeconds: 60, contentType: PRODUCT_VIDEO_MIME })
  rejectsCode(clip({ ticks: 60001 }), 'duration')
  rejectsCode(clip({ ticks: 61000, declared: 5000 }), 'duration')
  rejectsCode(clip({ ticks: 59000, composition: 2000 }), 'duration')
})

test('product clips use a correctly bounded edit list for trimmed media', () => {
  const trimmed = clip({ ticks: 80000, declared: 60000, edit: { start: 1000, duration: 60000 } })
  assert.equal(inspectProductVideo(trimmed).durationSeconds, 60)
  rejectsCode(clip({ ticks: 60000, edit: { start: 4000, duration: 60000 } }), 'format')
  rejectsCode(clip({ ticks: 62000, declared: 4000, edit: { start: 0, duration: 61000 } }), 'duration')
})

test('product clips require supported video and internal media bytes', () => {
  rejectsCode(clip({ codec: 'vp09' }), 'format')
  rejectsCode(clip({ codec: 'mp4a', role: 'soun' }), 'format')
  rejectsCode(clip({ offset: 3 }), 'format')
  rejectsCode(clip({ external: true }), 'format')
  rejectsCode(clip({ fragment: true }), 'format')
  rejectsCode(clip().subarray(0, -3), 'format')
  rejectsCode(Buffer.from('folder-photo.jpg'), 'format')
  rejectsCode(Buffer.alloc(MAX_PRODUCT_VIDEO_BYTES + 1), 'size')
})
