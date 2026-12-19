const easing = 'cubic-bezier(.16, 1, .3, 1)'

export function graphicEntranceLayer(object, page) {
  if (object.hidden || object.style?.opacity === 0 || object.type === 'pattern') return undefined
  const section = object.props?.section
  if (section === 'background' || section === 'catalog-frame') return undefined
  // A flowing catalogue often grows taller than the authored page. Its
  // contents are still real layers, never a background based on its size.
  if (object.type === 'catalog') return 'catalog'
  if (object.type === 'text') return 'text'
  if (object.type === 'image' || object.type === 'video' || object.type === 'icon') return 'art'
  if (object.width >= page.width * .9 && object.height >= page.height * .85) return undefined
  return 'decoration'
}

export function graphicEntranceGroup({ id, binding, groupId }) {
  if (groupId) return `group:${groupId}`
  if (binding?.kind === 'dish' || binding?.kind === 'category') return `${binding.kind}:${binding.id}`
  if (id?.startsWith('dish-') && id.endsWith('-rule')) return `dish:${id.slice(5, -5)}`
  if (id?.startsWith('band-')) return `category:${id.slice(5)}`
}

function offset(side, distance) {
  if (side === 'left') return `translateX(-${distance}px)`
  if (side === 'right') return `translateX(${distance}px)`
  if (side === 'up') return `translateY(-${distance}px)`
  return `translateY(${distance}px)`
}

function wipe(side, amount) {
  if (side === 'left') return `inset(0 ${amount}% 0 0)`
  if (side === 'right') return `inset(0 0 0 ${amount}%)`
  if (side === 'up') return `inset(0 0 ${amount}% 0)`
  return `inset(${amount}% 0 0 0)`
}

function layerEffect(motion, target, beat, distance) {
  const strength = motion.intensity / 100
  const visual = target.visual || target.element
  const computed = visual.ownerDocument?.defaultView?.getComputedStyle(visual)
  const baseline = Number.isFinite(Number.parseFloat(computed?.opacity)) ? Number.parseFloat(computed.opacity) : 1
  const baseTransform = computed?.transform && computed.transform !== 'none' ? computed.transform : ''
  const transform = (...parts) => [baseTransform, ...parts].filter(Boolean).join(' ') || 'none'
  const opacity = baseline * Math.max(0, 1 - strength * 2.4)
  const amount = Math.round(strength * 94)
  const range = Math.round(distance * strength)
  const direction = motion.direction
  const from = fallback => !direction || direction === 'auto' ? fallback : direction
  const translate = (fallback, pixels = range) => offset(from(fallback), pixels)
  const final = { opacity: baseline }
  const restingTransform = transform()
  const drift = (fallback, pixels) => [{ opacity, transform: transform(translate(fallback, pixels)) }, { ...final, transform: restingTransform }]
  const mask = (fallback, crop = amount * 2) => [
    { opacity, clipPath: wipe(from(fallback), Math.min(100, crop)) },
    { ...final, clipPath: 'inset(0)' },
  ]

  switch (motion.preset) {
    case 'layer-fade': return { frames: [{ opacity }, final] }
    case 'layer-rise': return {
      frames: target.kind === 'text'
        ? [
            { opacity, transform: transform(translate('down', Math.round(range * .72))), clipPath: wipe(from('up'), amount) },
            { ...final, transform: restingTransform, clipPath: 'inset(0)' },
          ]
        : drift('down', Math.round(range * .3)),
    }
    case 'layer-bounce': return {
      frames: target.kind === 'text' ? mask('left') : [
        { opacity, transform: transform(`scale(${1 - strength * .7})`) },
        { ...final, transform: transform(`scale(${1 + strength * .16})`), offset: .66 },
        { ...final, transform: restingTransform },
      ],
    }
    case 'layer-party': {
      const side = from(beat % 2 ? 'right' : 'left')
      const angle = strength * (beat % 2 ? 16 : -16)
      const opposite = { left: 'right', right: 'left', up: 'down', down: 'up' }[side]
      return { frames: [
        { opacity, transform: transform(offset(side, range * 2), `rotate(${angle}deg)`, `scale(${1 - strength * .22})`) },
        { ...final, transform: transform(offset(opposite, Math.round(range * .17)), `rotate(${-angle * .25}deg)`, 'scale(1.02)'), offset: .68 },
        { ...final, transform: restingTransform },
      ] }
    }
    case 'layer-wipe': return { frames: mask('left') }
    case 'layer-drift': return { frames: drift('right', Math.round(range * 1.15)) }
    case 'layer-focus': return { frames: [
      { opacity, filter: `blur(${Math.round(strength * 12)}px)` },
      { ...final, filter: 'blur(0px)' },
    ] }
    case 'layer-zoom': return { frames: [
      { opacity, transform: transform(`scale(${1 - strength * .68})`) },
      { ...final, transform: restingTransform },
    ] }
    case 'layer-type': return target.kind === 'text'
      ? { frames: mask('left', Math.max(90, Math.round(amount * 1.4))),
          easing: `steps(${Math.max(8, Math.min(32, target.element.textContent.trim().length))}, end)` }
      : { frames: [{ opacity }, final] }
    default: return { frames: [{ opacity }, final] }
  }
}

function entranceLayers(board) {
  return [...board.querySelectorAll('[data-graphic-entrance-layer]')].flatMap(element => {
    if (element.closest('[hidden]')) return []
    const kind = element.dataset.graphicEntranceLayer
    const group = element.dataset.graphicEntranceGroup
    if (kind === 'catalog') {
      const entries = [...element.querySelectorAll('.graph-catalog-category, .graph-catalog-row, .graph-catalog-currency')]
      if (entries.length) return entries.map(entry => ({ element: entry, kind: 'text' }))
    }
    // Animate the visual child, not the interactive box used by the editor's
    // selection, rotation controls and snap guides. Catalog rows are already
    // their own visual units; use transform rather than replacing their saved
    // individual scale/rotation properties.
    const visual = element.querySelector?.(':scope > .gc-layer-content, :scope > .graph-element') || element
    return [{ element, visual, kind, group }]
  })
}

function playLayers(board, motion, targets) {
  const rowHeight = Math.max(12, board.getBoundingClientRect().width * .06)
  const distance = Math.round(Math.min(175, Math.max(50, board.offsetWidth * .17)))
  const ordered = targets.sort((a, b) => Math.floor(a.rect.top / rowHeight) - Math.floor(b.rect.top / rowHeight) || a.rect.left - b.rect.left)
  const beats = new Map()
  const sequence = ordered.map(target => {
    const group = target.group || target.element
    if (!beats.has(group)) beats.set(group, beats.size)
    return { target, beat: beats.get(group) }
  })
  const offsetTotal = beats.size > 1 ? Math.round(motion.duration * ((motion.stagger ?? 60) / 100) * .65) : 0
  const duration = motion.duration - offsetTotal
  return sequence.map(({ target, beat }) => {
    const effect = layerEffect(motion, target, beat, distance)
    return (target.visual || target.element).animate(effect.frames, {
      duration,
      delay: Math.round(offsetTotal * beat / Math.max(1, beats.size - 1)),
      easing: effect.easing || easing,
      fill: 'backwards',
    })
  })
}

// An explicit editor replay is a single complete page timeline. Unlike the
// public scroll entrance it does not depend on the current viewport or zoom.
export function playGraphicLayerEntrance(board, motion) {
  const targets = entranceLayers(board).flatMap(target => {
    const rect = target.element.getBoundingClientRect()
    return rect.width && rect.height ? [{ ...target, rect }] : []
  })
  const animations = playLayers(board, motion, targets)
  return {
    count: animations.length,
    finished: Promise.allSettled(animations.map(animation => animation.finished)),
    stop() { for (const animation of animations) animation.cancel() },
  }
}

export function observeGraphicLayerEntrance(host, motion, revealed = new WeakSet()) {
  const board = host.closest('.gc-artwork') || host.querySelector('.graph-artboard') || host
  const running = new Set()
  let pending = new Map()
  let groups = new Map()
  let stopped = false

  function enter(elements) {
    if (stopped) return
    const visibleGroups = new Set(elements.map(element => pending.get(element)).filter(Boolean))
    const targets = []
    for (const group of visibleGroups) {
      const remaining = []
      for (const target of groups.get(group) || []) {
        const { element } = target
        const rect = element.getBoundingClientRect()
        if (!rect.width || !rect.height) {
          remaining.push(target)
          continue
        }
        observer?.unobserve(element)
        pending.delete(element)
        revealed.add(element)
        targets.push({ ...target, rect })
      }
      if (remaining.length) groups.set(group, remaining)
      else groups.delete(group)
    }
    if (!targets.length) return
    for (const animation of playLayers(board, motion, targets)) {
      running.add(animation)
      animation.finished.then(() => running.delete(animation), () => running.delete(animation))
    }
  }

  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    enter(entries.filter(entry => entry.isIntersecting).map(entry => entry.target))
  })

  function scan() {
    if (stopped) return
    const previous = pending
    pending = new Map()
    groups = new Map()
    for (const target of entranceLayers(board)) {
      if (revealed.has(target.element)) continue
      const group = target.group || target.element
      pending.set(target.element, group)
      if (!groups.has(group)) groups.set(group, [])
      groups.get(group).push(target)
    }
    for (const element of previous.keys()) if (!pending.has(element)) observer?.unobserve(element)
    if (observer) {
      for (const element of pending.keys()) if (!previous.has(element)) observer.observe(element)
    } else {
      enter([...pending.keys()])
    }
  }

  const mutations = typeof MutationObserver === 'undefined' ? null : new MutationObserver(scan)
  mutations?.observe(board, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'data-graphic-entrance-layer', 'data-graphic-entrance-group'] })
  scan()

  function cancelActive() {
    for (const animation of running) animation.cancel()
    running.clear()
  }

  return {
    cancelActive,
    stop() {
      stopped = true
      observer?.disconnect()
      mutations?.disconnect()
      pending.clear()
      groups.clear()
      cancelActive()
    },
  }
}
