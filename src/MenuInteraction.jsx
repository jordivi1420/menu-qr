import { createContext, useContext, useEffect, useRef } from 'react'
import { ChevronRight, Play } from 'lucide-react'
import { productVideoSource } from './menu-data.js'
import './menu-interaction.css'

export const InlineMenuDetails = createContext(false)

export function dishMediaDescription(dish, photos = true, soldOut = false) {
  const details = [soldOut && 'Agotado', photos && dish.photo && 'Fotografía', productVideoSource(dish) && 'Video'].filter(Boolean)
  return details.join(' · ') || undefined
}

export function DishIndicators({ dish }) {
  const video = Boolean(productVideoSource(dish))
  return <span className="menu-dish-indicators" data-menu-indicator aria-hidden="true">
    {video && <Play data-menu-media="video" size={12} />}
    <ChevronRight className="menu-dish-indicators__arrow" size={15} />
  </span>
}

export function SoldOutStamp({ style, inkProps }) {
  return <span className="menu-sold-out-stamp" style={style} data-menu-sold-out="" aria-hidden="true">
    <span className="menu-sold-out-stamp__ink" {...inkProps}><span className="menu-sold-out-stamp__label">Agotado</span></span>
  </span>
}

export function DishAction({ dish, photos, soldOut, children, open, className, ...presentation }) {
  const inline = useContext(InlineMenuDetails)
  return <button {...presentation} type="button" className={className} data-menu-dish-action aria-haspopup={inline ? undefined : 'dialog'} aria-description={dishMediaDescription(dish, photos, soldOut)} onClick={(event) => {
    event.currentTarget.focus({ preventScroll: true })
    open(dish.id)
  }}>
    {children}<DishIndicators dish={dish} />
  </button>
}

export function openDishFromRow(event) {
  if (event.defaultPrevented || !event.target.closest || event.target.closest('button, a, input, select, textarea, video, iframe')) return
  const row = event.target.closest('[data-menu-dish]')
  const button = row?.querySelector('[data-menu-dish-action]')
  const selection = window.getSelection()
  if (button && (selection?.isCollapsed !== false || !selection.containsNode(event.target, true))) button.click()
}

export function MenuInteractionHint() {
  return <p className="menu-interaction-hint">
    <ChevronRight size={15} aria-hidden="true" /> Toca cualquier plato para descubrir más
  </p>
}

function soldOutDelay(target, page) {
  if (!page) return 120
  const layer = target.closest('[data-menu-reveal], [data-graphic-entrance-layer]')
  const entrances = [page, layer].flatMap(element => element?.getAnimations?.() || [])
  return entrances.reduce((delay, { effect, currentTime }) => {
    const end = effect?.getComputedTiming().endTime
    return Number.isFinite(end) && Number.isFinite(currentTime) ? Math.max(delay, Math.ceil(end - currentTime)) : delay
  }, 80)
}

export function useMenuEntrance(host, motion, layoutKey, enabled = true) {
  const coached = useRef(false)
  const revealed = useRef(new WeakSet())

  useEffect(() => {
    const root = host.current
    if (!root || !enabled || motion.preset === 'none' || motion.intensity === 0 || !('IntersectionObserver' in window)) return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let observer
    let mutations
    let tip
    let timeout
    const playing = new Set()
    const pendingImages = new Map()

    function scan() {
      if (!observer) return
      for (const node of playing) if (!root.contains(node)) playing.delete(node)
      const selector = '[data-menu-reveal], [data-menu-dish], [data-menu-sold-out]'
      root.querySelectorAll(selector).forEach((node) => {
        if (revealed.current.has(node)) return
        const pagePreset = node.closest('[data-graphic-page-motion]')?.dataset.graphicPageMotion
        const soldOut = node.hasAttribute('data-menu-sold-out')
        if (pagePreset === 'none' || (!soldOut && pagePreset && (coached.current || !node.hasAttribute('data-menu-dish')))) return
        observer.observe(node)
      })
    }

    function stop() {
      observer?.disconnect()
      observer = null
      mutations?.disconnect()
      clearTimeout(timeout)
      if (tip) delete tip.dataset.menuCoach
      for (const node of playing) {
        delete node.dataset.menuMotionPlay
        node.style.removeProperty('--menu-reveal-delay')
      }
      playing.clear()
      for (const [image, load] of pendingImages) image.removeEventListener('load', load)
      pendingImages.clear()
    }

    function reveal(target, role, delay) {
      const animate = () => {
        target.style.setProperty('--menu-reveal-delay', `${delay}ms`)
        target.dataset.menuMotionPlay = role
        playing.add(target)
      }
      const image = role === 'cover' && (target.matches('img') ? target : target.querySelector('img'))
      if (!image || image.complete) {
        animate()
        return
      }
      const load = () => {
        pendingImages.delete(image)
        const { top, bottom } = target.getBoundingClientRect()
        if (bottom > 0 && top < window.innerHeight) animate()
      }
      pendingImages.set(image, load)
      image.addEventListener('load', load, { once: true })
    }

    function start() {
      stop()
      if (preference.matches) return
      observer = new IntersectionObserver((entries) => {
        let categoryIndex = 0
        const visible = entries.filter((entry) => entry.isIntersecting && entry.intersectionRect.height > 0)
          .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top || left.boundingClientRect.left - right.boundingClientRect.left)
        for (const { target } of visible) {
          observer?.unobserve(target)
          revealed.current.add(target)
          const role = target.dataset.menuReveal
          const page = target.closest('[data-graphic-page-motion]')
          const pagePreset = page?.dataset.graphicPageMotion
          if (target.hasAttribute('data-menu-sold-out')) {
            if (pagePreset !== 'none') reveal(target, 'sold-out', soldOutDelay(target, page))
            continue
          }
          if (role && !pagePreset) {
            const delay = role === 'cover' ? 75 : role === 'category' ? Math.min(135, 45 * categoryIndex++) : 0
            reveal(target, role, delay)
          }
          if (!coached.current && pagePreset !== 'none' && target.hasAttribute('data-menu-dish')) {
            coached.current = true
            tip = target
            tip.dataset.menuCoach = ''
            timeout = setTimeout(() => { delete tip.dataset.menuCoach }, 1020)
          }
        }
      }, { threshold: 0.1 })
      mutations = new MutationObserver(scan)
      mutations.observe(root, { childList: true, subtree: true })
      scan()
    }

    function finish(event) {
      const node = event.animationName === 'menu-sold-out-stamp' ? event.target.closest('[data-menu-sold-out]') : event.target
      if (!playing.delete(node)) return
      delete node.dataset.menuMotionPlay
      node.style.removeProperty('--menu-reveal-delay')
    }

    start()
    root.addEventListener('animationend', finish)
    root.addEventListener('animationcancel', finish)
    preference.addEventListener('change', start)
    return () => {
      preference.removeEventListener('change', start)
      root.removeEventListener('animationend', finish)
      root.removeEventListener('animationcancel', finish)
      stop()
    }
  }, [host, enabled, layoutKey, motion.intensity, motion.preset])
}
