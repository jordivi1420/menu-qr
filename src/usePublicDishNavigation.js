import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

const stateKey = 'cartavivaDishView'

export function isPublicMenuPage() {
  return typeof window !== 'undefined' && window.top === window
    && /^\/menu\/[a-z0-9-]+(?:\/checkout)?\/?$/.test(window.location.pathname)
}

function readEntry(state) {
  const entry = state?.[stateKey]
  return entry?.path === window.location.pathname && typeof entry.id === 'string' ? entry : null
}

function detailHeading(element) {
  return element?.querySelector('[data-menu-detail-heading], .order-checkout h1')
}

export function menuScroller(element) {
  return element?.closest?.('.ge-preview-space, .graphic-preview__scroll') || null
}

export function scrollWithinMenu(element, { block = 'start', behavior = 'instant' } = {}) {
  if (!element) return
  const container = menuScroller(element)
  if (!container) {
    element.scrollIntoView({ behavior, block })
    return
  }
  const bounds = element.getBoundingClientRect()
  const viewport = container.getBoundingClientRect()
  const inset = 10
  const start = bounds.top - viewport.top - inset
  const end = bounds.bottom - viewport.bottom + inset
  const offset = block === 'nearest' && start >= 0 ? Math.max(0, end) : start
  if (offset) container.scrollBy({ top: offset, behavior })
}

function showDetail(element, reduced) {
  detailHeading(element)?.focus({ preventScroll: true })
  scrollWithinMenu(element, { behavior: reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}

export function usePublicDishNavigation(inline, dishes, reduced = false, checkoutOpen = false) {
  const useHistory = inline && isPublicMenuPage()
  const initial = useHistory ? readEntry(window.history.state) : null
  const [dishId, setDishId] = useState(() => initial?.id ?? null)
  const detailRef = useRef(null)
  const previous = useRef(initial ? { x: initial.x, y: initial.y, opener: null } : null)
  const restored = useRef(false)
  const shown = useRef(null)
  const wasCheckout = useRef(checkoutOpen)
  const pressedBack = useRef(false)
  const current = useRef(dishId)
  const dishExists = !dishId || dishes.some(({ id }) => id === dishId)

  const openDish = useCallback((id) => {
    if (!inline) {
      setDishId(id)
      return
    }
    if (current.current === id) return
    const priorEntry = useHistory ? readEntry(window.history.state) : null
    if (!priorEntry) {
      const opener = document.activeElement
      const scroller = menuScroller(opener)
      previous.current = { x: scroller?.scrollLeft ?? window.scrollX, y: scroller?.scrollTop ?? window.scrollY, opener, scroller }
    }
    restored.current = false
    const entry = { id, path: window.location.pathname, x: previous.current?.x ?? 0, y: previous.current?.y ?? 0 }
    if (useHistory) {
      try {
        const next = { ...window.history.state, [stateKey]: entry }
        if (priorEntry) window.history.replaceState(next, '')
        else window.history.pushState(next, '')
      } catch {
        // Browser restrictions on history should not prevent reading the dish.
      }
    }
    current.current = id
    setDishId(id)
  }, [inline, useHistory])

  const closeDish = useCallback(() => {
    if (!inline) {
      setDishId(null)
      return
    }
    if (pressedBack.current) return
    if (useHistory && readEntry(window.history.state)) {
      pressedBack.current = true
      window.history.back()
    } else {
      current.current = null
      restored.current = true
      setDishId(null)
    }
  }, [inline, useHistory])

  useEffect(() => {
    if (!useHistory) return
    const previousRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'

    function onPopState(event) {
      const entry = readEntry(event.state)
      pressedBack.current = false
      if (entry && !current.current && !previous.current) {
        previous.current = { x: entry.x, y: entry.y, opener: null }
      }
      restored.current = !entry && Boolean(current.current)
      current.current = entry?.id ?? null
      setDishId(current.current)
    }

    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.history.scrollRestoration = previousRestoration
    }
  }, [useHistory])

  useLayoutEffect(() => {
    if (!inline) return
    const returningFromCheckout = wasCheckout.current && !checkoutOpen
    wasCheckout.current = checkoutOpen
    if (checkoutOpen) {
      shown.current = null
      return
    }
    if (returningFromCheckout && useHistory && dishId && !readEntry(window.history.state)) {
      current.current = null
      restored.current = true
      setDishId(null)
      return
    }
    if (dishId && !dishExists) {
      if (useHistory) {
        const next = { ...window.history.state }
        delete next[stateKey]
        try { window.history.replaceState(next, '') } catch { /* Same fallback as opening a detail. */ }
      }
      current.current = null
      restored.current = true
      setDishId(null)
      return
    }
    if (dishId) {
      if (shown.current === dishId) return
      const frame = requestAnimationFrame(() => {
        if (!detailRef.current) return
        shown.current = dishId
        showDetail(detailRef.current, reduced)
      })
      return () => cancelAnimationFrame(frame)
    }
    shown.current = null
    if (restored.current && previous.current) {
      restored.current = false
      const { x, y, opener, scroller } = previous.current
      if (opener?.isConnected) opener.focus({ preventScroll: true })
      const viewport = scroller || window
      viewport.scrollTo({ left: x, top: y, behavior: 'instant' })
    }
  }, [checkoutOpen, dishExists, dishId, inline, reduced, useHistory])

  function handleCoverLink(event) {
    if (!inline || (!checkoutOpen && !current.current) || event.defaultPrevented) return
    const link = event.target.closest?.('a[href^="#"]')
    if (!link) return
    const anchor = document.getElementById(link.getAttribute('href').slice(1))
    if (!anchor?.closest('[data-menu-index][hidden]')) return
    event.preventDefault()
    showDetail(checkoutOpen ? event.currentTarget.querySelector('[data-menu-checkout]') : detailRef.current, reduced)
  }

  return { dishId, detailRef, openDish, closeDish, handleCoverLink }
}
