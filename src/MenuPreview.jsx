import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import ThemeRenderer from './ThemeRenderer.jsx'
import { APP_NAME } from './app-brand.js'
import { PREVIEW_PATH } from './app-routes.js'
import { getTemplate } from './template-registry.js'
import './menu-preview.css'

export { PREVIEW_PATH }
export const PREVIEW_READY = 'menuqr:preview-ready'
export const PREVIEW_UPDATED = 'menuqr:preview-data'
export const PREVIEW_EDITED = 'menuqr:preview-edit'
const previewHeights = { 360: 710, 768: 800, 1280: 820 }

export default function MenuPreview({ data, templateId, settings, designDocument, width }) {
  const host = useRef(null)
  const frame = useRef(null)
  const [availableWidth, setAvailableWidth] = useState(width)
  const frameHeight = previewHeights[width]
  const scale = Math.min(1, availableWidth / width)
  const previewName = getTemplate(templateId ?? designDocument?.templateId ?? data.design?.document?.templateId ?? data.design?.templateId).name

  const send = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: PREVIEW_UPDATED, data, templateId, settings, designDocument }, window.location.origin)
  }, [data, templateId, settings, designDocument])

  useLayoutEffect(() => {
    const element = host.current
    function measure() { setAvailableWidth(element.clientWidth) }
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    function onReady(event) {
      if (event.origin === window.location.origin && event.source === frame.current?.contentWindow && event.data?.type === PREVIEW_READY) {
        send()
      }
    }
    window.addEventListener('message', onReady)
    send()
    return () => window.removeEventListener('message', onReady)
  }, [send])

  return (
    <div className="menu-preview-host" ref={host}>
      <div className="menu-preview-frame" style={{ width: width * scale, height: frameHeight * scale }}>
        <iframe
          ref={frame}
          src={PREVIEW_PATH}
          onLoad={send}
          title={`Vista previa de ${previewName}`}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          style={{ width, height: frameHeight, transform: `scale(${scale})` }}
        />
      </div>
    </div>
  )
}

export function MenuPreviewPage() {
  const [preview, setPreview] = useState(null)
  const isEmbedded = window.parent !== window

  useEffect(() => {
    if (!isEmbedded) return
    document.title = `Vista previa de la carta · ${APP_NAME}`

    function receive(event) {
      if (event.source !== window.parent || event.origin !== window.location.origin || event.data?.type !== PREVIEW_UPDATED) return
      const { data, templateId, settings, designDocument, editing, selectedId } = event.data
      if (!data?.restaurant || !Array.isArray(data.dishes) || !Array.isArray(data.categories)) return
      setPreview({ data, templateId, settings, designDocument, editing, selectedId })
    }

    window.addEventListener('message', receive)
    window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin)
    return () => window.removeEventListener('message', receive)
  }, [isEmbedded])

  if (preview) {
    const send = (operation, ...args) => window.parent.postMessage({ type: PREVIEW_EDITED, operation, args }, window.location.origin)
    const editor = preview.editing && preview.designDocument ? {
      selectedId: preview.selectedId,
      select: (id) => send('select', id),
      editText: (id, field, value) => send('editText', id, field, value),
      move: (source, target) => send('move', source, target),
    } : null
    return <ThemeRenderer {...preview} editor={editor} />
  }

  return (
    <main className="menu-preview-placeholder">
      {isEmbedded ? <p role="status">Cargando vista previa…</p> : <a href="/panel">Abrir el panel del restaurante</a>}
    </main>
  )
}
