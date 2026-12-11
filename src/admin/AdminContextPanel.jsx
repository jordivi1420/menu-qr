import { useLayoutEffect, useRef, useState } from 'react'
import { PanelRightClose, PanelRightOpen, X } from 'lucide-react'

const desktopQuery = '(min-width: 1180px)'

export default function AdminContextPanel({ title, collapsed, onCollapse, mobileOpen, onMobileClose, children }) {
  const [desktop, setDesktop] = useState(() => window.matchMedia(desktopQuery).matches)
  const dialog = useRef(null)

  useLayoutEffect(() => {
    const media = window.matchMedia(desktopQuery)
    const update = () => setDesktop(media.matches)
    media.addEventListener('change', update)
    update()
    return () => media.removeEventListener('change', update)
  }, [])

  useLayoutEffect(() => {
    if (desktop && mobileOpen) {
      onMobileClose()
      return
    }
    const element = dialog.current
    if (!element) return
    if (mobileOpen && !element.open) element.showModal()
    else if (!mobileOpen && element.open) element.close()
  }, [desktop, mobileOpen, onMobileClose])

  if (desktop) {
    return <aside className={`admin-context${collapsed ? ' admin-context-collapsed' : ''}`} aria-label={title}>
      <div className="admin-context-head">
        {!collapsed && <h2>{title}</h2>}
        <button type="button" className="rp-icon-button" aria-label={collapsed ? 'Expandir panel contextual' : 'Contraer panel contextual'}
          title={collapsed ? 'Expandir panel contextual' : 'Contraer panel contextual'} aria-expanded={!collapsed} aria-controls="admin-context-content" onClick={onCollapse}>
          {collapsed ? <PanelRightOpen size={18} aria-hidden="true" /> : <PanelRightClose size={18} aria-hidden="true" />}
        </button>
      </div>
      <div className="admin-context-body" id="admin-context-content" hidden={collapsed}>{children}</div>
    </aside>
  }

  return <dialog ref={dialog} className="admin-context-drawer" aria-label={title} onClose={onMobileClose}
    onClick={(event) => {
      if (event.target === event.currentTarget && event.clientY < event.currentTarget.getBoundingClientRect().top) event.currentTarget.close()
    }}>
    <div className="admin-context-head">
      <h2>{title}</h2>
      <button type="button" className="rp-icon-button" aria-label="Cerrar panel contextual" onClick={() => dialog.current?.close()} autoFocus><X size={20} aria-hidden="true" /></button>
    </div>
    <div className="admin-context-body">{children}</div>
  </dialog>
}
