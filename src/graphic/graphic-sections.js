const coverLayers = /^(?:cover|hero)(?:-|$)|-cover$|^(?:menu-title|photo-mat|photo-filete)$/
const coffeeStillLife = new Set(['latte', 'coldbrew', 'cappuccino', 'shelf'])

function bottom(object) {
  const angle = (object.rotation || 0) * Math.PI / 180
  return object.y + (object.height * (1 + Math.abs(Math.cos(angle))) + object.width * Math.abs(Math.sin(angle))) / 2
}

function isCoverLayer(object) {
  return object.props?.section === 'cover' || object.binding?.kind === 'restaurant' || object.props?.logo
    || coverLayers.test(object.id) || coffeeStillLife.has(object.id)
}

export function getGraphicCover(page) {
  const height = Math.max(0, page.height)
  const visible = page.objects.filter((object) => !object.hidden && object.style?.opacity !== 0 && Number.isFinite(object.y))
  const catalogIds = new Set()

  for (const object of visible) {
    if (object.props?.section !== 'catalog' && isCoverLayer(object)) continue
    const { kind, id } = object.binding || {}
    if (object.type === 'catalog' || object.props?.section === 'catalog' || kind === 'category' || kind === 'dish') {
      catalogIds.add(object.id)
    }
    if (kind === 'category') {
      catalogIds.add(`band-${id}`)
      catalogIds.add(`category-filete-${id}`)
      catalogIds.add(`empty-${id}`)
      catalogIds.add(`${object.id}-bar`)
    }
    if (kind === 'dish') catalogIds.add(`${object.id.replace(/-[^-]+$/, '')}-rule`)
  }

  if (Number.isFinite(page.detailStart)) {
    return { height: Math.max(0, Math.min(height, page.detailStart)), catalogIds }
  }

  const start = visible.reduce((y, object) => catalogIds.has(object.id) ? Math.min(y, object.y) : y, height)
  const end = visible.reduce((y, object) => {
    const leadImage = object.type === 'image' && !object.binding && object.y < start
      && !/paper|stock/.test(object.id) && object.height < height * .8
    return !catalogIds.has(object.id) && (isCoverLayer(object) || leadImage) ? Math.max(y, bottom(object)) : y
  }, start)
  return { height: Math.max(0, Math.min(height, Math.ceil(end))), catalogIds }
}

export function getGraphicCoverHeight(page) {
  return getGraphicCover(page).height
}
