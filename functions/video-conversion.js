import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rmdir, stat, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { inspectProductVideo, MAX_PRODUCT_VIDEO_BYTES, MAX_PRODUCT_VIDEO_SECONDS, ProductVideoValidationError } from './contract/product-video.js'

const run = promisify(execFile)
const maxPixels = 9 * 1024 * 1024
const maxAllocation = 96 * 1024 * 1024
const fields = [
  'format=duration',
  'stream=index,codec_type,width,height,duration',
  'stream_disposition=attached_pic',
  'packet=stream_index,pts_time,dts_time,duration_time',
].join(':')

function seconds(value) {
  if (value == null || value === '') return null
  const time = Number(value)
  return Number.isFinite(time) ? time : null
}

function selectedTracks({ streams = [], format, packets = [] }) {
  const video = streams.find(stream => stream.codec_type === 'video' && !stream.disposition?.attached_pic)
  if (!video?.width || !video?.height || video.width * video.height > maxPixels) throw new ProductVideoValidationError('format')
  const audio = streams.find(stream => stream.codec_type === 'audio')
  let first = Infinity
  let last = -Infinity
  let hasVideoPackets = false
  for (const packet of packets) {
    if (packet.stream_index !== video.index && packet.stream_index !== audio?.index) continue
    const time = seconds(packet.pts_time) ?? seconds(packet.dts_time)
    if (time === null) continue
    first = Math.min(first, time)
    last = Math.max(last, time + Math.max(0, seconds(packet.duration_time) ?? 0))
    if (packet.stream_index === video.index) hasVideoPackets = true
  }
  // Audio encoders may have negative preroll outside the playable timeline.
  const duration = Math.max(last - Math.max(0, first), seconds(format?.duration) ?? 0,
    seconds(video.duration) ?? 0, seconds(audio?.duration) ?? 0)
  if (!hasVideoPackets || duration <= 0) throw new ProductVideoValidationError('format')
  if (duration > MAX_PRODUCT_VIDEO_SECONDS + 0.000001) throw new ProductVideoValidationError('duration')
  return { video, audio }
}

function inputOptions(format) {
  return [
    '-protocol_whitelist', 'file', '-max_streams', '12', '-max_pixels', String(maxPixels),
    '-threads', '2',
    ...(format === 'webm' ? ['-f', 'matroska'] : ['-f', 'mov', '-enable_drefs', '0', '-use_absolute_path', '0']),
  ]
}

async function useBinary(executable, args, timeout) {
  try {
    return await run(executable, args, {
      timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024,
      env: process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot } : {},
    })
  } catch (error) {
    if (error.killed && error.signal === 'SIGTERM') throw new ProductVideoValidationError('timeout')
    if (typeof error.code === 'number' || error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') throw new ProductVideoValidationError('format')
    throw error
  }
}

export async function prepareProductVideo(bytes, format) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) throw new ProductVideoValidationError('format')
  if (bytes.byteLength > MAX_PRODUCT_VIDEO_BYTES) throw new ProductVideoValidationError('size')
  if (format === 'mp4') {
    try {
      inspectProductVideo(bytes)
      return bytes
    } catch (error) {
      if (!(error instanceof ProductVideoValidationError) || error.code !== 'format') throw error
    }
  }
  if (!['mp4', 'mov', 'webm'].includes(format)) throw new ProductVideoValidationError('format')

  const [{ default: ffmpeg }, { default: ffprobe }] = await Promise.all([
    import('ffmpeg-static'), import('@derhuerst/ffprobe-static'),
  ])
  const directory = await mkdtemp(join(tmpdir(), 'cartaviva-video-'))
  const source = join(directory, `source.${format}`)
  const output = join(directory, 'video.mp4')
  try {
    await writeFile(source, bytes)
    const input = inputOptions(format)
    const limits = ['-loglevel', 'error', '-max_alloc', String(maxAllocation)]
    const { stdout } = await useBinary(ffprobe, [
      ...limits, ...input, '-show_packets', '-show_entries', fields, '-of', 'json', source,
    ], 18_000)
    const { video, audio } = selectedTracks(JSON.parse(stdout))
    await useBinary(ffmpeg, [
      '-hide_banner', '-nostdin', '-y', '-xerror', ...limits, ...input,
      '-i', source, '-map', `0:${video.index}`, ...(audio ? ['-map', `0:${audio.index}`] : []),
      '-map_metadata', '-1', '-map_chapters', '-1',
      '-vf', 'scale=min(1280\\,iw):min(1280\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1',
      '-fpsmax', '30', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-threads:v', '2', '-preset', 'veryfast',
      '-crf', '23', '-maxrate', '3M', '-bufsize', '6M', '-c:a', 'aac', '-ac', '2', '-ar', '48000', '-b:a', '128k',
      '-t', String(MAX_PRODUCT_VIDEO_SECONDS), '-fs', String(MAX_PRODUCT_VIDEO_BYTES), '-movflags', '+faststart', output,
    ], 120_000)
    if ((await stat(output)).size > MAX_PRODUCT_VIDEO_BYTES) throw new ProductVideoValidationError('size')
    const normalized = await readFile(output)
    inspectProductVideo(normalized)
    return normalized
  } finally {
    await Promise.allSettled([unlink(source), unlink(output)])
    await rmdir(directory).catch(() => {})
  }
}
