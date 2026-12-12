const publicConfigurationFields = ['logo', 'cover', 'primary', 'secondary', 'font', 'textSize', 'showPhotos', 'showDescriptions', 'motion']
const urlFields = new Set(['alternatePhoto', 'backgroundImage', 'cover', 'coverImage', 'image', 'logo', 'photo', 'photos', 'poster', 'src', 'video', 'buttonUrl', 'ctaUrl', 'href', 'url'])
const privateAsset = /^cv-storage:restaurants\/[^/]+\/([a-z]+)\/([^/]+)$/
const publicAsset = /^cv-storage:menuPublic\/[^/]+\/\d+--([a-z]+)--([a-f\d]{12})--([^/]+)$/

function visibleBoard(board) {
  return { ...board, objects: board.objects.filter(object => object && !object.hidden) }
}

function visibleDesign(design) {
  const { templateId, graphicDocument, document } = design || {}
  const configuration = design?.configurations?.[templateId]
  return {
    templateId,
    ...(document && { document: { ...document, blocks: document.blocks.filter(block => block && !block.hidden) } }),
    ...(graphicDocument && { graphicDocument: {
      ...graphicDocument,
      catalogSnapshot: undefined,
      categoryIdsByProduct: undefined,
      pages: graphicDocument.pages.map(page => ({
        ...visibleBoard(page),
        variants: page.variants && Object.fromEntries(Object.entries(page.variants).map(([device, board]) => [device, visibleBoard(board)])),
      })),
    } }),
    ...(configuration && { configurations: { [templateId]: Object.fromEntries(publicConfigurationFields.map(key => [key, configuration[key]])) } }),
  }
}

async function fileHash(file) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([file])))
  return Array.from(new Uint8Array(digest).slice(0, 6), byte => byte.toString(16).padStart(2, '0')).join('')
}

function matchesCopiedAsset(draft, live, assetChecks) {
  if (!assetChecks || !draft.startsWith('cv-storage:restaurants/') || !live.startsWith('cv-storage:menuPublic/')) return false
  const from = privateAsset.exec(draft)
  const to = publicAsset.exec(live)
  if (!from || !to || from[1] !== to[1]) return false
  const [, area, file] = from
  const [, , hash, publicFile] = to
  if (file.slice(0, 125 - area.length - 16) !== publicFile) return false
  if (!globalThis.crypto?.subtle) return file === publicFile
  assetChecks.set(`${hash}/${file}`, { file, hash })
  return true
}

function comparableUrl(value) {
  if (!/^https?:\/\//i.test(value)) return value
  try { return new URL(value).href }
  catch { return value }
}

function equal(left, right, assetChecks, field) {
  if (left === right) return true
  if (typeof left === 'string' && typeof right === 'string') {
    return matchesCopiedAsset(left, right, assetChecks) || urlFields.has(field) && comparableUrl(left) === comparableUrl(right)
  }
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) return false
  if (Array.isArray(left)) return left.length === right.length && left.every((item, index) => equal(item, right[index], assetChecks, field))
  const keys = Object.keys(left).filter(key => left[key] !== undefined)
  return keys.length === Object.values(right).filter(value => value !== undefined).length
    && keys.every(key => Object.hasOwn(right, key) && equal(left[key], right[key], assetChecks, key))
}

export function samePublicDesign(left, right) {
  return equal(visibleDesign(left), visibleDesign(right))
}

export async function publicationHasChanges({ design, profile, name }, live) {
  if (!live) return true
  const assetChecks = new Map()
  if (design !== undefined && !equal(visibleDesign(design), visibleDesign(live.design), assetChecks)) return true
  if (profile !== undefined && !equal({ name: (profile?.name ?? name)?.trim(), logo: profile?.logo ?? null, color: profile?.color ?? '#a44730' },
    live.restaurant, assetChecks)) return true
  const assetsMatch = await Promise.all([...assetChecks.values()].map(async ({ file, hash }) => await fileHash(file) === hash))
  return assetsMatch.includes(false)
}

