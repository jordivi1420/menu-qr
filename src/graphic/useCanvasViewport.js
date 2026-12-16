import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const minScale = .1
const maxScale = 4
const gutter = 32

function clampScale(value) {
  return Math.max(minScale, Math.min(maxScale, value))
}

function centerIn(element) {
  const rect = element.getBoundingClientRect()
  return { x: rect.left + element.clientWidth / 2, y: rect.top + element.clientHeight / 2 }
}

export default function useCanvasViewport({
  workspace, board, pageWidth, pageHeight, designHeight = pageHeight, pageKey, zoom, fitMode, onZoomChange, onScaleChange, recenterKey,
}) {
  const [viewport, setViewport] = useState(null)
  const { width: viewportWidth, height: viewportHeight } = viewport || { width: 760, height: 680 }
  const [localZoom, setLocalZoom] = useState(null)
  const last = useRef(null)
  const pending = useRef(null)
  const liveScale = useRef(1)
  const controls = useRef(null)
  const deskInsetX = Math.max(gutter, viewportWidth * 2)
  const deskInsetY = Math.max(gutter, viewportHeight * 2)
  const fitWidth = Math.max(1, viewportWidth - gutter * 2) / pageWidth
  const fitHeight = Math.max(1, viewportHeight - 82) / (fitMode === 'design' ? designHeight : pageHeight)
  const fit = Math.min(1, fitWidth, fitMode === 'width' ? 1 : fitHeight)
  const resolvedZoom = !onZoomChange && localZoom?.source === zoom ? localZoom.value : zoom
  const scale = clampScale(Number.isFinite(resolvedZoom) ? resolvedZoom : fit)
  const scaledWidth = pageWidth * scale
  const scaledHeight = pageHeight * scale

  function documentPoint(client) {
    const rect = board.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return { x: (client.x - rect.left) / liveScale.current, y: (client.y - rect.top) / liveScale.current }
  }

  function scrollTo(left, top) {
    const view = workspace.current
    if (!view) return
    view.scrollLeft = left
    view.scrollTop = top
    if (last.current) {
      last.current.left = view.scrollLeft
      last.current.top = view.scrollTop
    }
  }

  function place(anchor, client, factor) {
    const view = workspace.current
    const rect = board.current?.getBoundingClientRect()
    if (!view || !rect) return
    scrollTo(view.scrollLeft + rect.left + anchor.x * factor - client.x, view.scrollTop + rect.top + anchor.y * factor - client.y)
  }

  function zoomAt(next, client, anchor = documentPoint(client)) {
    if (!board.current) return
    const factor = clampScale(next)
    if (factor === liveScale.current) {
      pending.current = null
      place(anchor, client, factor)
    } else pending.current = { factor, anchor, client }
    if (onZoomChange) onZoomChange(factor)
    else setLocalZoom({ source: zoom, value: factor })
  }

  useLayoutEffect(() => {
    const view = workspace.current
    if (!view) return
    const measure = () => {
      const width = view.clientWidth
      const height = view.clientHeight
      if (width && height) setViewport((previous) => previous?.width === width && previous.height === height ? previous : { width, height })
    }
    const trackPosition = () => {
      if (!last.current) return
      last.current.left = view.scrollLeft
      last.current.top = view.scrollTop
    }
    const observer = new ResizeObserver(measure)
    observer.observe(view)
    view.addEventListener('scroll', trackPosition, { passive: true })
    measure()
    return () => {
      observer.disconnect()
      view.removeEventListener('scroll', trackPosition)
    }
  }, [workspace])

  useLayoutEffect(() => {
    const view = workspace.current
    if (!viewport || !view || !board.current) return
    const previous = last.current
    const request = pending.current
    const reset = !previous || previous.pageKey !== pageKey || previous.recenterKey !== recenterKey || previous.fitMode !== fitMode
    liveScale.current = scale
    if (reset) {
      pending.current = null
      scrollTo(
        deskInsetX - Math.max(gutter, (view.clientWidth - scaledWidth) / 2),
        deskInsetY - Math.max(gutter, (view.clientHeight - scaledHeight) / 2),
      )
    } else if (request && Math.abs(request.factor - scale) < .00001) {
      pending.current = null
      place(request.anchor, request.client, scale)
    } else if (previous.scale !== scale || previous.width !== view.clientWidth || previous.height !== view.clientHeight
      || previous.insetX !== deskInsetX || previous.insetY !== deskInsetY) {
      const point = {
        x: (previous.left + previous.width / 2 - previous.insetX) / previous.scale,
        y: (previous.top + previous.height / 2 - previous.insetY) / previous.scale,
      }
      place(point, centerIn(view), scale)
    }
    last.current = {
      scale, pageKey, recenterKey, fitMode, left: view.scrollLeft, top: view.scrollTop,
      width: view.clientWidth, height: view.clientHeight, insetX: deskInsetX, insetY: deskInsetY,
    }
    if (!previous || previous.scale !== scale || previous.pageKey !== pageKey) onScaleChange?.(scale)
  }, [workspace, board, scale, pageKey, recenterKey, fitMode, viewport, scaledWidth, scaledHeight, deskInsetX, deskInsetY, onScaleChange])

  useLayoutEffect(() => {
    controls.current = { zoomAt, documentPoint }
  })

  useEffect(() => {
    const view = workspace.current
    if (!view) return
    let trackpadGesture = null

    function pointerPosition(event) {
      return Number.isFinite(event.clientX) && Number.isFinite(event.clientY)
        ? { x: event.clientX, y: event.clientY } : centerIn(view)
    }

    function wheel(event) {
      if ((!event.ctrlKey && !event.metaKey) || !board.current) return
      event.preventDefault()
      if (trackpadGesture) return
      const amount = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.clientHeight : 1)
      const next = (pending.current?.factor ?? liveScale.current) * Math.exp(-amount * .0025)
      controls.current.zoomAt(next, pointerPosition(event))
    }

    function gestureStart(event) {
      if (!board.current) return
      event.preventDefault()
      const client = pointerPosition(event)
      trackpadGesture = { base: liveScale.current, anchor: controls.current.documentPoint(client) }
    }

    function gestureChange(event) {
      if (!trackpadGesture) return
      event.preventDefault()
      if (Number.isFinite(event.scale) && event.scale > 0) {
        controls.current.zoomAt(trackpadGesture.base * event.scale, pointerPosition(event), trackpadGesture.anchor)
      }
    }

    function gestureEnd(event) {
      if (trackpadGesture) event.preventDefault()
      trackpadGesture = null
    }

    view.addEventListener('wheel', wheel, { passive: false })
    view.addEventListener('gesturestart', gestureStart, { passive: false })
    view.addEventListener('gesturechange', gestureChange, { passive: false })
    view.addEventListener('gestureend', gestureEnd, { passive: false })
    return () => {
      view.removeEventListener('wheel', wheel)
      view.removeEventListener('gesturestart', gestureStart)
      view.removeEventListener('gesturechange', gestureChange)
      view.removeEventListener('gestureend', gestureEnd)
    }
  }, [workspace, board])

  return {
    scale, documentPoint, zoomAt, scrollTo,
    desk: { width: Math.ceil(deskInsetX * 2 + scaledWidth), height: Math.ceil(deskInsetY * 2 + scaledHeight) },
    sheet: { left: deskInsetX, top: deskInsetY, width: scaledWidth, height: scaledHeight },
  }
}
