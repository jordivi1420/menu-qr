const maxAnimatedLayers = 36
const easing = 'cubic-bezier(.16, 1, .3, 1)'

export function graphicEntranceLayer(object, page) {
  if (object.hidden || object.style?.opacity === 0 || object.type === 'pattern') return undefined
  const section = object.props?.section
  if (section === 'background' || section === 'catalog-frame'
      || object.width >= page.width * .9 && object.height >= page.height * .85) return undefined
  if (object.type === 'text') return 'text'
  if (object.type === 'image' || object.type === 'video' || object.type === 'icon') return 'art'
  if (object.type === 'catalog') return 'catalog'
  return 'decoration'
}

export function graphicEntranceGroup({ binding, groupId }) {
  if (groupId) return `group:${groupId}`
  return binding?.kind === 'dish' ? `dish:${binding.id}` : undefined
}

function offset(side, distance) {
  if (side === 'left') return `-${distance}px 0`
  if (side === 'right') return `${distance}px 0`
  if (side === 'up') return `0 -${distance}px`
  return `0 ${distance}px`
}

function wipe(side, amount) {
  if (side === 'left') return `inset(0 ${amount}% 0 0)`
  if (side === 'right') return `inset(0 0 0 ${amount}%)`
  if (side === 'up') return `inset(0 0 ${amount}% 0)`
  return `inset(${amount}% 0 0 0)`
}

function layerEffect(motion, target, beat, distance) {
  const strength = motion.intensity / 100
  const opacity = Math.max(0, 1 - strength * 2.4)
  const amount = Math.round(strength * 94)
  const range = Math.round(distance * strength)
  const direction = motion.direction
  const from = fallback => !direction || direction === 'auto' ? fallback : direction
  const translate = (fallback, pixels = range) => offset(from(fallback), pixels)
  const final = { opacity: 1 }
  const drift = (fallback, pixels) => [{ opacity, translate: translate(fallback, pixels) }, { ...final, translate: '0 0' }]
  const mask = (fallback, crop = amount * 2) => [
    { opacity, clipPath: wipe(from(fallback), Math.min(100, crop)) },
    { ...final, clipPath: 'inset(0)' },
  ]

  switch (motion.preset) {
    case 'layer-fade': return { frames: [{ opacity }, final] }
    case 'layer-rise': return {
      frames: target.kind === 'text'
        ? [
            { opacity, translate: translate('down', Math.round(range * .72)), clipPath: wipe(from('up'), amount) },
            { ...final, translate: '0 0', clipPath: 'inset(0)' },
          ]
        : drift('down', Math.round(range * .3)),
    }
    case 'layer-bounce': return {
      frames: target.kind === 'text' ? mask('left') : [
        { opacity, scale: 1 - strength * .7 },
        { ...final, scale: 1 + strength * .16, offset: .66 },
        { ...final, scale: 1 },
      ],
    }
    case 'layer-party': {
      const side = from(beat % 2 ? 'right' : 'left')
      const angle = strength * (beat % 2 ? 16 : -16)
      const opposite = { left: 'right', right: 'left', up: 'down', down: 'up' }[side]
      return { frames: [
        { opacity, translate: offset(side, range * 2), rotate: `${angle}deg`, scale: 1 - strength * .22 },
        { ...final, translate: offset(opposite, Math.round(range * .17)), rotate: `${-angle * .25}deg`, scale: 1.02, offset: .68 },
        { ...final, translate: '0 0', rotate: '0deg', scale: 1 },
      ] }
    }
    case 'layer-wipe': return { frames: mask('left') }
    case 'layer-drift': return { frames: drift('right', Math.round(range * 1.15)) }
    case 'layer-focus': return { frames: [
      { opacity, filter: `blur(${Math.round(strength * 12)}px)` },
      { ...final, filter: 'blur(0px)' },
    ] }
    case 'layer-zoom': return { frames: [
      { opacity, scale: 1 - strength * .68 },
      { ...final, scale: 1 },
    ] }
    case 'layer-type': return target.kind === 'text'
      ? { frames: mask('left', Math.max(90, Math.round(amount * 1.4))),
          easing: `steps(${Math.max(8, Math.min(32, target.element.textContent.trim().length))}, end)` }
      : { frames: [{ opacity }, final] }
    default: return { frames: [{ opacity }, final] }
  }
}

function entranceViewport(host) {
  const scrollport = host.closest('.gc-workspace, .ge-preview-space')?.getBoundingClientRect()
  return {
    left: Math.max(0, scrollport?.left ?? 0),
    top: Math.max(0, scrollport?.top ?? 0),
    right: Math.min(window.innerWidth, scrollport?.right ?? Infinity),
    bottom: Math.min(window.innerHeight, scrollport?.bottom ?? Infinity),
  }
}

export function graphicEntranceInViewport(host) {
  const bounds = entranceViewport(host)
  const rect = host.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
    && rect.right > bounds.left && rect.left < bounds.right
    && rect.bottom > bounds.top && rect.top < bounds.bottom
}

function visibleLayers(host) {
  const board = host.closest('.gc-artwork') || host.querySelector('.graph-artboard') || host
  const viewport = entranceViewport(host)
  const rowHeight = Math.max(12, board.getBoundingClientRect().width * .06)
  const layers = [...board.querySelectorAll('[data-graphic-entrance-layer]')].flatMap(element => {
    if (element.closest('[hidden]')) return []
    const kind = element.dataset.graphicEntranceLayer
    const group = element.dataset.graphicEntranceGroup
    if (kind === 'catalog') {
      const entries = [...element.querySelectorAll('.graph-catalog-category, .graph-catalog-row')]
      if (entries.length) return entries.map(entry => ({ element: entry, kind: 'text' }))
    }
    return [{ element, kind, group }]
  })
  const targets = layers.flatMap(target => {
    const rect = target.element.getBoundingClientRect()
    if (!rect.width || !rect.height || rect.bottom < viewport.top - rowHeight || rect.top > viewport.bottom + rowHeight
        || rect.right < viewport.left - rowHeight || rect.left > viewport.right + rowHeight) return []
    return [{ ...target, x: rect.left, y: Math.floor(rect.top / rowHeight) }]
  })
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .slice(0, maxAnimatedLayers)
  return { targets, distance: Math.round(Math.min(175, Math.max(50, board.offsetWidth * .17))) }
}

export function playGraphicLayerEntrance(host, motion) {
  const { targets, distance } = visibleLayers(host)
  const beats = new Map()
  const sequence = targets.map(target => {
    const group = target.group || target.element
    if (!beats.has(group)) beats.set(group, beats.size)
    return { target, beat: beats.get(group) }
  })
  const offsetTotal = beats.size > 1 ? Math.round(motion.duration * ((motion.stagger ?? 60) / 100) * .65) : 0
  const duration = motion.duration - offsetTotal
  return sequence.map(({ target, beat }) => {
    const effect = layerEffect(motion, target, beat, distance)
    return target.element.animate(effect.frames, {
      duration,
      delay: Math.round(offsetTotal * beat / Math.max(1, beats.size - 1)),
      easing: effect.easing || easing,
      fill: 'backwards',
    })
  })
}
