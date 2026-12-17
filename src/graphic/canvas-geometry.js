export function rotate({ x, y }, degrees) {
  const angle = degrees * Math.PI / 180
  const sine = Math.sin(angle)
  const cosine = Math.cos(angle)
  return { x: x * cosine - y * sine, y: x * sine + y * cosine }
}

export function center(box) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

export function anchor(box, corner) {
  const midpoint = center(box)
  const offset = rotate({ x: corner.x * box.width / 2, y: corner.y * box.height / 2 }, box.rotation || 0)
  return { x: midpoint.x + offset.x, y: midpoint.y + offset.y }
}

export function resizeFrame(frame, handle, delta, { proportional, minimumSize = 12, minFactor = 0, maxFactor = Infinity }) {
  const rotation = frame.rotation || 0
  const fixed = anchor(frame, { x: -handle.x, y: -handle.y })
  const initial = anchor(frame, handle)
  const local = rotate({ x: initial.x + delta.x - fixed.x, y: initial.y + delta.y - fixed.y }, -rotation)
  const minWidth = Math.min(minimumSize, frame.width)
  const minHeight = Math.min(minimumSize, frame.height)
  let width = Math.max(minWidth, local.x * handle.x)
  let height = Math.max(minHeight, local.y * handle.y)
  if (proportional) {
    const projected = (width * frame.width + height * frame.height) / (frame.width ** 2 + frame.height ** 2)
    const factor = Math.max(minFactor, minWidth / frame.width, minHeight / frame.height, Math.min(maxFactor, projected))
    width = frame.width * factor
    height = frame.height * factor
  }
  const offset = rotate({ x: handle.x * width / 2, y: handle.y * height / 2 }, rotation)
  return { x: fixed.x + offset.x - width / 2, y: fixed.y + offset.y - height / 2, width, height, rotation }
}

function elementAxes(style) {
  const transform = style.transform === 'none' ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(style.transform)
  const [sx, sy = sx] = style.scale.split(' ').map(Number)
  return new DOMMatrixReadOnly().rotate(Number.parseFloat(style.rotate) || 0).scale(sx || 1, sy || 1)
    .multiply(new DOMMatrixReadOnly([transform.a, transform.b, transform.c, transform.d, 0, 0]))
}

export function measureCatalogueFrame(target, board, scale) {
  if (!target?.offsetWidth || !target.offsetHeight) return null
  const rect = target.getBoundingClientRect()
  const origin = board.getBoundingClientRect()
  const scroller = target.closest('.graph-element__catalog')
  if (scroller && getComputedStyle(scroller).overflow !== 'visible') {
    const clip = scroller.getBoundingClientRect()
    if (rect.bottom <= clip.top || rect.top >= clip.bottom || rect.right <= clip.left || rect.left >= clip.right) return null
  }

  // Remove the canvas zoom but keep the axes of rotated or scaled parent pieces.
  let parentAxes = new DOMMatrixReadOnly()
  for (let parent = target.parentElement; parent && parent !== board; parent = parent.parentElement) {
    parentAxes = elementAxes(getComputedStyle(parent)).multiply(parentAxes)
  }
  const axes = parentAxes.multiply(elementAxes(getComputedStyle(target)))
  const width = target.offsetWidth * Math.hypot(axes.a, axes.b)
  const height = target.offsetHeight * Math.hypot(axes.c, axes.d)
  if (!width || !height) return null
  return {
    frame: {
      x: (rect.left + rect.width / 2 - origin.left) / scale - width / 2,
      y: (rect.top + rect.height / 2 - origin.top) / scale - height / 2,
      width, height, rotation: Math.atan2(axes.b, axes.a) * 180 / Math.PI,
    },
    parentInverse: parentAxes.inverse(),
  }
}
