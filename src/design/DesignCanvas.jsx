import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { PREVIEW_EDITED, PREVIEW_PATH, PREVIEW_READY, PREVIEW_UPDATED } from '../MenuPreview.jsx'
import './design-canvas.css'

const heights = { 360: 730, 768: 820, 1280: 900 }

export default function DesignCanvas({ data, document, width, zoom, editing, selectedId, onSelect, onEditText, onMove }) {
  const host = useRef(null)
  const frame = useRef(null)
  const [available, setAvailable] = useState(width)
  const height = heights[width] ?? 820
  const scale = Math.min(1, Math.max(1, available) / width) * zoom
  const { restaurant, categories, dishes } = data
  const menuData = useMemo(() => ({ restaurant, categories, dishes }), [restaurant, categories, dishes])

  const send = useCallback(() => {
    frame.current?.contentWindow?.postMessage({
      type: PREVIEW_UPDATED,
      data: menuData,
      designDocument: document,
      editing,
      selectedId,
    }, window.location.origin)
  }, [menuData, document, editing, selectedId])

  useLayoutEffect(() => {
    const element = host.current
    const measure = () => setAvailable(element.clientWidth)
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return
      const { type, operation, args } = event.data || {}
      if (type === PREVIEW_READY) send()
      if (!editing || type !== PREVIEW_EDITED || !Array.isArray(args)) return
      if (operation === 'select') onSelect?.(args[0])
      if (operation === 'editText') onEditText?.(args[0], args[1], args[2])
      if (operation === 'move') onMove?.(args[0], args[1])
    }

    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [send, editing, onSelect, onEditText, onMove])

  useEffect(send, [send])

  return (
    <div className="design-canvas" ref={host}>
      <div className="design-canvas__track" style={{ minWidth: width * scale }}>
        <div className="design-canvas__frame" style={{ width: width * scale, height: height * scale }}>
          <iframe
            ref={frame}
            src={PREVIEW_PATH}
            onLoad={send}
            title={editing ? 'Lienzo editable de la carta' : 'Vista previa de la carta'}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            style={{ width, height, transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </div>
  )
}
