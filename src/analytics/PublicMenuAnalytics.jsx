import { createContext, useCallback, useContext, useEffect, useRef } from 'react'
import { QR_SOURCE_PARAM, recordAnalyticsEvent } from './events.js'

const AnalyticsContext = createContext(null)

export function PublicMenuAnalytics({ children }) {
  const visit = useRef(false)
  const menuPath = window.location.pathname.replace(/\/+$/, '')
  const enabled = window.parent === window && /^\/menu\/[a-z0-9-]+$/.test(menuPath)
  const track = useCallback((type, data) => recordAnalyticsEvent(type, data, menuPath), [menuPath])

  useEffect(() => {
    if (!enabled || visit.current) return
    visit.current = true
    const qr = new URLSearchParams(window.location.search).get(QR_SOURCE_PARAM) === 'qr'
    const source = qr ? 'qr' : 'direct'
    const opening = track('menu_open', { source })
    if (qr && opening) track('qr_open', { source, menuOpenId: opening.id })
  }, [enabled, track])

  return <AnalyticsContext.Provider value={enabled ? track : null}>{children}</AnalyticsContext.Provider>
}

export function useAnalytics() {
  return useContext(AnalyticsContext)
}

export function productEventDetails(product, category) {
  if (!product) return {}
  return {
    productId: product.id,
    productName: product.name,
    productType: product.type || 'simple',
    categoryId: product.categoryId,
    categoryName: category?.name,
  }
}

export function useCategoryAnalytics() {
  const track = useAnalytics()
  return (category) => {
    if (category) track?.('category_view', { categoryId: category.id, categoryName: category.name, viewMethod: 'navigation' })
  }
}

export function useVisibleCategories(host, categories) {
  const track = useAnalytics()
  const seen = useRef(new Set())

  useEffect(() => {
    const root = host.current
    if (!track || !root || !('IntersectionObserver' in window)) return
    const definitions = new Map(categories.map(category => [category.id, category.name]))
    const observed = new WeakSet()
    const pending = new Map()

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const target = entry.target
        clearTimeout(pending.get(target))
        pending.delete(target)
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue
        const id = target.dataset.analyticsCategory
        if (!definitions.has(id) || seen.current.has(id)) continue
        const timer = setTimeout(() => {
          pending.delete(target)
          if (!target.isConnected || seen.current.has(id) || document.visibilityState !== 'visible') return
          seen.current.add(id)
          observer.unobserve(target)
          track('category_view', { categoryId: id, categoryName: definitions.get(id), viewMethod: 'visibility' })
        }, 300)
        pending.set(target, timer)
      }
    }, { threshold: 0.5 })

    function scan() {
      root.querySelectorAll('[data-analytics-category]').forEach(target => {
        if (observed.has(target) || seen.current.has(target.dataset.analyticsCategory)) return
        observed.add(target)
        observer.observe(target)
      })
    }

    const mutations = new MutationObserver(scan)
    mutations.observe(root, { childList: true, subtree: true })
    scan()

    return () => {
      mutations.disconnect()
      observer.disconnect()
      for (const timer of pending.values()) clearTimeout(timer)
    }
  }, [track, host, categories])
}

export function useVideoAnalytics(details) {
  const track = useAnalytics()
  const nativePlayed = useRef(false)

  return {
    request(source) {
      if (source === 'embed' || source === 'link') {
        track?.('video_play', { ...details, playback: source === 'link' ? 'external' : 'embed' })
      }
    },
    playNative() {
      if (nativePlayed.current) return
      nativePlayed.current = true
      track?.('video_play', { ...details, playback: 'native' })
    },
    reset() {
      nativePlayed.current = false
    },
  }
}
