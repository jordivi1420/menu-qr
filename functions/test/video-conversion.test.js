import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'
import ffmpeg from 'ffmpeg-static'
import { inspectProductVideo, productVideoInputFormat } from '../contract/product-video.js'
import { prepareProductVideo } from '../video-conversion.js'

const run = promisify(execFile)

async function clip(t, format, { duration = 1, codec, rate = 10 }) {
  const directory = await mkdtemp(join(tmpdir(), 'cartaviva-video-test-'))
  const path = join(directory, `sample.${format}`)
  t.after(async () => {
    await unlink(path).catch(() => {})
    await rmdir(directory)
  })
  await run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=size=64x96:rate=${rate}`,
    '-t', String(duration), '-threads', '2', ...codec, path], { timeout: 15_000, windowsHide: true })
  return readFile(path)
}

test('el selector reconoce MP4, MOV y WebM aunque el sistema omita el tipo MIME', () => {
  assert.equal(productVideoInputFormat({ name: 'iPhone.MOV', type: 'application/octet-stream' }), 'mov')
  assert.equal(productVideoInputFormat({ name: 'producto.webm', type: '' }), 'webm')
  assert.equal(productVideoInputFormat({ name: 'producto.m4v', type: 'video/x-m4v' }), 'mp4')
  assert.equal(productVideoInputFormat({ name: 'foto.jpg', type: 'image/jpeg' }), undefined)
})

test('convierte HEVC en MOV y MP4, y VP9 en WebM, a un video público compatible', async t => {
  const hevc = ['-c:v', 'libx265', '-preset', 'ultrafast', '-x265-params', 'pools=1:frame-threads=1:log-level=error', '-tag:v', 'hvc1']
  const vp9 = ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8']
  for (const [format, codec] of [['mov', hevc], ['mp4', hevc], ['webm', vp9]]) {
    const source = await clip(t, format, { codec })
    const output = await prepareProductVideo(source, format)
    assert.equal(inspectProductVideo(output).durationSeconds, 1)
  }
})

test('publica un WebM de 60 segundos y rechaza uno de 61', async t => {
  const options = { rate: 2, codec: ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8'] }
  const limit = await clip(t, 'webm', { ...options, duration: 60 })
  assert.equal(inspectProductVideo(await prepareProductVideo(limit, 'webm')).durationSeconds, 60)
  const long = await clip(t, 'webm', { ...options, duration: 61 })
  await assert.rejects(prepareProductVideo(long, 'webm'), { code: 'duration' })
})
