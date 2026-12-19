const containerParts = new Set(['row', 'section'])
export const isCatalogueContainerPart = key => containerParts.has(key?.split(':', 1)[0])
export const pieceIdentity = part => JSON.stringify([part.objectId, part.key])

// A marquee selects the visible leaves, never both a catalogue container
// and its descendants. Native owner layers take precedence over their stamps.
export function combineCanvasSelection(ids, parts) {
  const uniqueIds = [...new Set(ids)]
  const owners = new Set(uniqueIds)
  const uniqueParts = new Map()
  const leafOwners = new Set(parts.filter(part => !isCatalogueContainerPart(part.key)).map(part => part.objectId))
  for (const part of parts) {
    if (!owners.has(part.objectId) && !(isCatalogueContainerPart(part.key) && leafOwners.has(part.objectId)))
      uniqueParts.set(pieceIdentity(part), part)
  }
  return { ids: uniqueIds, parts: [...uniqueParts.values()] }
}

export function marqueeCanvasHits(area, candidates) {
  return candidates.filter(({ frame, enclosed }) => enclosed ? containsCanvasRect(area, frame) :
    area.x < frame.x + frame.width && area.x + area.width > frame.x &&
    area.y < frame.y + frame.height && area.y + area.height > frame.y)
}

// A catalogue's row and section boxes can extend behind unrelated artwork.
// Prefer a concrete, unlocked piece before using one of these large boxes.
export function canvasHitPriority({ object, part }) {
  if (object.locked) return 4
  if (part) return isCatalogueContainerPart(part.key) ? 1 : 0
  if (object.type === 'catalog') return 2
  if (object.type === 'pattern' || object.props?.section === 'background' || object.props?.section === 'catalog-frame') return 3
  return 0
}

export function orderedCanvasHits(hits) {
  const seen = new Set()
  return hits.filter(({ object, part }) => {
    const key = JSON.stringify([object.id, part?.key])
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }).sort((a, b) => canvasHitPriority(a) - canvasHitPriority(b))
}

export function containsCanvasRect(area, rect) {
  return area.x <= rect.x && area.y <= rect.y
    && area.x + area.width >= rect.x + rect.width
    && area.y + area.height >= rect.y + rect.height
}
