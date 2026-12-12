import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, CircleAlert, Info, TriangleAlert, X } from 'lucide-react'
import { toastStore } from './toast-store.js'
import './toasts.css'

const appearance = {
  success: { title: 'Operación exitosa', Icon: CheckCircle2 },
  error: { title: 'No se pudo completar', Icon: CircleAlert },
  warning: { title: 'Atención', Icon: TriangleAlert },
  info: { title: 'Información', Icon: Info },
}

function ToastCard({ item }) {
  const { title, Icon } = appearance[item.type]
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const remaining = useRef(item.duration)
  const paused = hovered || focused

  useEffect(() => {
    if (paused) return
    const start = performance.now()
    const timer = window.setTimeout(() => toastStore.dismiss(item.id), remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current = Math.max(0, remaining.current - (performance.now() - start))
    }
  }, [item.id, paused])

  return <article className="cv-toast" data-tone={item.type} data-paused={paused || undefined}
    style={{ '--toast-duration': item.duration + 'ms' }}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)} onBlurCapture={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
    }}>
    <div className="cv-toast-message" role={item.type === 'error' ? 'alert' : 'status'} aria-atomic="true">
      <span className="cv-toast-icon"><Icon size={20} strokeWidth={1.9} aria-hidden="true" /></span>
      <div><strong>{title}</strong><p>{item.text}</p></div>
    </div>
    <button className="cv-toast-close" type="button" onClick={() => toastStore.dismiss(item.id)} aria-label="Cerrar notificación"><X size={17} aria-hidden="true" /></button>
    <span className="cv-toast-progress" aria-hidden="true" />
  </article>
}

function activeHost() {
  // Native modal dialogs live above ordinary stacking contexts.
  let dialogs
  try { dialogs = document.querySelectorAll('dialog:modal') }
  catch { dialogs = document.querySelectorAll('dialog[open]') }
  return dialogs[dialogs.length - 1] || document.fullscreenElement || document.body
}

export default function ToastViewport() {
  const items = useSyncExternalStore(toastStore.subscribe, toastStore.getSnapshot)
  const [host, setHost] = useState(() => document.body)
  const hasItems = items.length > 0

  useLayoutEffect(() => {
    if (!hasItems) return
    const sync = () => setHost(activeHost())
    sync()
    const observer = new MutationObserver(sync)
    // Only observe dialog open/close changes while there is something to show.
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] })
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('close', sync, true)
    return () => {
      observer.disconnect()
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('close', sync, true)
    }
  }, [hasItems])

  if (!hasItems) return null
  return createPortal(
    <aside className="cv-toast-viewport" aria-label="Notificaciones del sistema">
      {items.map((item) => <ToastCard key={item.id} item={item} />)}
    </aside>, host,
  )
}
