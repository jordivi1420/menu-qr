import { useLayoutEffect, useRef } from 'react'
import { menuMotionStyle } from '../menu-motion.js'
import { graphicEntranceInViewport, playGraphicLayerEntrance } from './graphic-page-entrance.js'

function entranceFrames(motion) {
  const { preset } = motion
  const variables = menuMotionStyle(motion)
  const opacity = variables['--menu-motion-opacity']

  if (preset === 'slide') return [
    { opacity, translate: `0 ${variables['--menu-motion-distance']}` },
    { opacity: 1, translate: '0 0' },
  ]
  if (preset === 'scale') return [
    { opacity, scale: variables['--menu-motion-scale'], transformOrigin: 'top center' },
    { opacity: 1, scale: '1', transformOrigin: 'top center' },
  ]
  if (preset === 'reveal') return [
    { opacity, clipPath: `inset(0 0 ${variables['--menu-motion-crop']} 0)` },
    { opacity: 1, clipPath: 'inset(0)' },
  ]
  return [{ opacity }, { opacity: 1 }]
}

export function useGraphicPageEntrance(host, motion, revision = 0, { autoplay = false, enabled = true } = {}) {
  const lastRevision = useRef(revision)
  const played = useRef(false)
  const { preset, duration, intensity, speed, direction, stagger } = motion || {}

  useLayoutEffect(() => {
    const element = host.current
    if (!enabled || !element?.animate || !preset || preset === 'none' || !duration || !intensity) return
    if (autoplay ? played.current : lastRevision.current === revision) return
    if (!autoplay) lastRevision.current = revision

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (preference.matches) return
    let observer
    let animations = []
    let frame
    let stopped = false
    const hasLayers = preset.startsWith('layer-')

    function play() {
      if (stopped || preference.matches || (hasLayers && !graphicEntranceInViewport(element))) return false
      if (autoplay) played.current = true
      const resolved = { preset, duration, intensity, speed, direction, stagger }
      animations = hasLayers ? playGraphicLayerEntrance(element, resolved) : [element.animate(entranceFrames(resolved), {
        duration,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
      })]
      return true
    }

    function stop() {
      stopped = true
      observer?.disconnect()
      for (const animation of animations) animation.cancel()
      if (frame !== undefined) cancelAnimationFrame(frame)
    }

    function reduceMotion() {
      if (preference.matches) stop()
    }

    function watch() {
      if (stopped || !('IntersectionObserver' in window)) return
      observer = new IntersectionObserver((entries) => {
        if (!entries.some(({ isIntersecting, intersectionRect }) => isIntersecting && intersectionRect.height > 0)) return
        if (play()) observer.disconnect()
      })
      observer.observe(element)
    }

    if (!autoplay || !('IntersectionObserver' in window)) {
      frame = requestAnimationFrame(play)
    } else if (hasLayers && graphicEntranceInViewport(element)) {
      // Enqueue the active first page before paint. Future pages still wait for their viewport entry.
      frame = requestAnimationFrame(() => {
        if (!play()) watch()
      })
    } else {
      watch()
    }
    preference.addEventListener('change', reduceMotion)
    if (hasLayers) {
      element.addEventListener('pointerdown', stop, { capture: true, passive: true })
      element.addEventListener('focusin', stop)
    }
    return () => {
      stop()
      preference.removeEventListener('change', reduceMotion)
      if (hasLayers) {
        element.removeEventListener('pointerdown', stop, true)
        element.removeEventListener('focusin', stop)
      }
    }
  }, [host, autoplay, enabled, preset, duration, intensity, speed, direction, stagger, revision])
}
