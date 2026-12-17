import { memo, useEffect, useRef, useState } from 'react'

export async function resolveBrandImage(src) {
  if (typeof src !== 'string' || !src.startsWith('cv-storage:')) return src
  const { resolveImageResource } = await import('../saas/media.js')
  return resolveImageResource(src)
}

export default memo(function BrandAssetImage({ src, fallback, loading = 'lazy', onError, ...imageProps }) {
  const node = useRef(null)
  const [resolved, setResolved] = useState(null)
  const needsResolution = src?.startsWith('cv-storage:')

  useEffect(() => {
    if (!needsResolution) return
    let active = true
    const load = () => resolveBrandImage(src).catch(() => resolveBrandImage(fallback)).then(
      url => { if (active) setResolved({ src, url }) },
      () => { if (active) setResolved({ src, url: '' }) },
    )
    let observer
    if (loading === 'lazy' && node.current && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return
        observer.disconnect()
        load()
      }, { rootMargin: '100px' })
      observer.observe(node.current)
    } else load()
    return () => {
      active = false
      observer?.disconnect()
    }
  }, [src, fallback, loading, needsResolution])

  function imageError(event) {
    if (fallback && !resolved?.usedFallback) {
      resolveBrandImage(fallback).then(url => setResolved({ src, url, usedFallback: true }), () => onError?.(event))
      return
    }
    onError?.(event)
  }

  const url = resolved?.src === src ? resolved.url : needsResolution ? undefined : src
  return <img ref={node} src={url || undefined} loading={loading} decoding="async" onError={imageError} {...imageProps} />
})
