import { useCallback, useLayoutEffect, useRef } from 'react'
import { menuMotionStyle } from '../menu-motion.js'
import { observeGraphicLayerEntrance, playGraphicLayerEntrance } from './graphic-page-entrance.js'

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

export function useGraphicPageEntrance(host, motion, revision = 0, { autoplay = false, enabled = true, layoutKey } = {}) {
  const lastRevision = useRef(revision)
  const played = useRef(false)
  const revealed = useRef(new WeakSet())
  const stopPreview = useRef(null)
  const cancelPreview = useCallback(() => stopPreview.current?.(), [])
  const { preset, duration, intensity, speed, direction, stagger } = motion || {}

  useLayoutEffect(() => {
    const element = host.current
    if (!enabled || !element?.animate || !preset || preset === 'none' || !duration || !intensity) return
    const hasLayers = preset.startsWith('layer-')
    if (autoplay ? !hasLayers && played.current : lastRevision.current === revision) return
    if (!autoplay) lastRevision.current = revision

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (preference.matches) return
    const resolved = { preset, duration, intensity, speed, direction, stagger }

    if (!autoplay) {
      let frame
      let controller
      let stopped = false

      function clearPlaying() {
        if (stopPreview.current !== stop) return
        delete element.dataset.graphicMotionPlaying
        stopPreview.current = null
      }

      function stop() {
        if (stopped) return
        stopped = true
        if (frame !== undefined) cancelAnimationFrame(frame)
        controller?.stop()
        clearPlaying()
      }

      function reduceMotion() {
        if (preference.matches) stop()
      }

      stopPreview.current = stop
      // Wait for layout (including catalogue growth and a mobile pane change),
      // then replay the complete page from its current authored positions.
      frame = requestAnimationFrame(() => {
        if (stopped || preference.matches) return
        if (hasLayers) controller = playGraphicLayerEntrance(element, resolved)
        else {
          const animation = element.animate(entranceFrames(resolved), {
            duration, easing: 'cubic-bezier(.16, 1, .3, 1)',
          })
          controller = { count: 1, finished: animation.finished, stop: () => animation.cancel() }
        }
        if (controller.count) element.dataset.graphicMotionPlaying = String(controller.count)
        controller.finished.then(clearPlaying, clearPlaying)
      })
      preference.addEventListener('change', reduceMotion)
      return () => {
        stop()
        preference.removeEventListener('change', reduceMotion)
      }
    }

    if (hasLayers) {
      const entrance = observeGraphicLayerEntrance(element, resolved, revealed.current)
      function reduceMotion() {
        if (preference.matches) entrance.stop()
      }

      preference.addEventListener('change', reduceMotion)
      // Public menus still reveal new rows on scroll. Focus changes alone
      // should not cancel their animation.
      element.addEventListener('pointerdown', entrance.cancelActive, { capture: true, passive: true })
      return () => {
        entrance.stop()
        preference.removeEventListener('change', reduceMotion)
        element.removeEventListener('pointerdown', entrance.cancelActive, true)
      }
    }

    let observer
    let animation
    let frame
    let stopped = false

    function play() {
      if (stopped || preference.matches) return false
      played.current = true
      animation = element.animate(entranceFrames(resolved), {
        duration,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
      })
      return true
    }

    function stop() {
      stopped = true
      observer?.disconnect()
      animation?.cancel()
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

    if (!('IntersectionObserver' in window)) {
      frame = requestAnimationFrame(play)
    } else {
      watch()
    }
    preference.addEventListener('change', reduceMotion)
    return () => {
      stop()
      preference.removeEventListener('change', reduceMotion)
    }
  }, [host, autoplay, enabled, preset, duration, intensity, speed, direction, stagger, revision, layoutKey])
  return cancelPreview
}
