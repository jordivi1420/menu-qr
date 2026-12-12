import { toast } from '../ui/toast-store.js'
import { useEffect, useId, useRef, useState } from 'react'
import {
  ArrowUpRight, BadgePercent, Bell, ChevronDown, ChevronRight, Layers3, LayoutDashboard, Maximize, Menu, Minimize,
  ClipboardList, LogOut, Moon, Palette, PanelsTopLeft, PenTool, QrCode, ReceiptText, Search, Settings2, Store, Sun, Utensils, X,
} from 'lucide-react'
import { DESIGN_EDITOR_PATH } from '../app-routes.js'
import { MENU_PATH } from '../menu-data.js'
import { BrandMark } from '../shared.jsx'
import { APP_NAME } from '../app-brand.js'
import BrandLogo from './BrandLogo.jsx'
import DataTable, { TableStatus } from './DataTable.jsx'
import './admin-shell.css'
import useAdminPreference from './useAdminPreference.js'
import { SidebarPreferenceContext } from './sidebar-preference.js'
import { useTenant } from '../saas/TenantContext.js'
import { canOpenSection } from '../saas/permissions.js'

const themeKey = 'cartaviva:admin:theme'
const readKey = 'cartaviva:admin:activity-read'
const activityTime = new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bogota' })

function readTheme() {
  try { return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light' }
  catch { return 'light' }
}

function readActivityIds() {
  try {
    const ids = JSON.parse(localStorage.getItem(readKey))
    return new Set(Array.isArray(ids) ? ids : [])
  } catch { return new Set() }
}

function savePreference(key, value) {
  try { localStorage.setItem(key, value) } catch { /* The preference still applies for this session. */ }
}

const navigation = [
  { name: 'General', items: [{ id: 'overview', title: 'Resumen', icon: LayoutDashboard }] },
  { name: 'Operación', items: [{ id: 'orders', title: 'Pedidos', icon: ClipboardList }] },
  { name: 'Catálogo', items: [
    { id: 'dishes', title: 'Productos', icon: Utensils },
    { id: 'categories', title: 'Categorías', icon: Layers3 },
    { id: 'campaigns', title: 'Combos y promociones', icon: BadgePercent },
  ] },
  { name: 'Diseño', items: [
    { id: 'designs', title: 'Diseños y plantillas', icon: PanelsTopLeft },
    { id: 'design-editor', title: 'Editor visual', icon: PenTool, href: DESIGN_EDITOR_PATH },
    { id: 'brand', title: 'Identidad de marca', icon: Palette },
  ] },
  { name: 'Restaurante', items: [
    { id: 'restaurant', title: 'Información del restaurante', icon: Store },
    { id: 'qr', title: 'Carta digital y QR', icon: QrCode },
    { id: 'settings', title: 'Configuración', icon: Settings2 },
    { id: 'subscription', title: 'Mi suscripción', icon: ReceiptText },
  ] },
]

export const panelSections = Object.fromEntries(navigation.flatMap(({ items }) => items.map((item) => [item.id, item])))

export function panelHref(section) {
  return section === 'overview' ? '/panel' : `/panel?section=${encodeURIComponent(section)}`
}

function HomeBrand({ iconOnly = false }) {
  return <a href="/panel" className="admin-brand" aria-label="CartaViva, resumen"><BrandLogo iconOnly={iconOnly} /></a>
}

function sectionClick(event, action) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  action()
}

function NavContents({ section, onNavigate, onTip, onScroll }) {
  const tenant = useTenant()
  const allowed = id => tenant ? id === 'design-editor' ? tenant.entitlements.modules.has('editor')
    : canOpenSection(id, tenant.entitlements.modules) : !['subscription', 'orders'].includes(id)
  function revealTip(event, title) {
    const { right, top, height } = event.currentTarget.getBoundingClientRect()
    onTip?.({ title, left: right + 11, top: top + height / 2 })
  }

  return <nav className="admin-nav" aria-label="Navegación del panel" onScroll={onScroll}>
    {navigation.map(({ name, items }) => ({ name, items: items.filter(({ id }) => allowed(id)) })).filter(({ items }) => items.length)
      .map(({ name, items }) => <div className="admin-nav-group" key={name} role="group" aria-label={name}>
      <span className="admin-nav-label" aria-hidden="true">{name}</span>
      {items.map(({ id, icon: Icon, title, href }) => <a key={id} className="admin-nav-link" href={href || panelHref(id)}
        aria-current={section === id ? 'page' : undefined} aria-label={title}
        onPointerEnter={onTip ? (event) => { if (event.pointerType === 'mouse') revealTip(event, title) } : undefined}
        onPointerLeave={onTip ? () => onTip(null) : undefined}
        onFocus={onTip ? (event) => revealTip(event, title) : undefined}
        onBlur={onTip ? () => onTip(null) : undefined}
        onKeyDown={onTip ? (event) => { if (event.key === 'Escape') onTip(null) } : undefined}
        onClick={href ? undefined : (event) => sectionClick(event, () => onNavigate(id))}>
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" /><span className="admin-nav-title">{title}</span>
      </a>)}
    </div>)}
  </nav>
}

function RestaurantMark({ restaurant }) {
  return <span className="admin-workspace-mark">
    {restaurant.logo ? <img src={restaurant.logo} alt="" /> : <BrandMark size={19} />}
  </span>
}

function RestaurantIdentity({ restaurant }) {
  return <div className="admin-workspace">
    <RestaurantMark restaurant={restaurant} />
    <div><strong>{restaurant.name}</strong><span>Restaurante activo</span></div>
  </div>
}

function SearchForm({ inputRef, query, onQueryChange, onSearch, compact }) {
  return <form role="search" aria-label="Búsqueda del catálogo" className={compact ? 'admin-compact-search' : 'admin-global-search'}
    onSubmit={(event) => { event.preventDefault(); onSearch() }}>
    <button type="submit" aria-label="Abrir búsqueda de productos"><Search size={18} aria-hidden="true" /></button>
    <input ref={inputRef} type="search" placeholder="Buscar productos" aria-label="Buscar productos" value={query}
      onChange={(event) => onQueryChange(event.target.value)} />
  </form>
}

function Notifications({ activity }) {
  const id = useId()
  const [read, setRead] = useState(readActivityIds)
  const unseen = activity.filter(({ id: itemId }) => !read.has(itemId)).length
  const unreadLabel = unseen ? `Notificaciones (${unseen} sin leer)` : 'Notificaciones'

  useEffect(() => {
    function sync(event) {
      if (event.key === readKey || event.key === null) setRead(readActivityIds())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function markRead() {
    const ids = [...new Set([...read, ...activity.map(({ id: itemId }) => itemId)])].slice(-100)
    setRead(new Set(ids))
    savePreference(readKey, JSON.stringify(ids))
  }

  const columns = [
    {
      id: 'message', header: 'Actividad', mobile: 'primary',
      cell: ({ message, createdAt }) => {
        const time = new Date(createdAt)
        return <div className="admin-activity-copy">
          <strong>{message}</strong>
          {createdAt != null && Number.isFinite(time.valueOf()) && <time dateTime={time.toISOString()}>{activityTime.format(time)}</time>}
        </div>
      },
    },
    { id: 'status', header: 'Estado', mobile: 'actions', cell: (row) => read.has(row.id)
      ? <TableStatus>Leída</TableStatus> : <TableStatus tone="success">Nueva</TableStatus> },
  ]

  return <>
    <button className="admin-top-icon admin-notification-trigger" type="button" popoverTarget={id} aria-label={unreadLabel} title={unreadLabel}>
      <Bell size={19} strokeWidth={1.85} aria-hidden="true" />
      {unseen > 0 && <span className="admin-unread-dot" aria-hidden="true" />}
    </button>
    <section className="admin-header-popover admin-notifications" id={id} popover="auto" aria-label="Notificaciones">
      <div className="admin-popover-heading">
        <h2>Notificaciones</h2>
        {unseen > 0 && <button type="button" onClick={markRead}>Marcar como leídas</button>}
      </div>
      {activity.length > 0 ? <div className="admin-activity-table">
        <DataTable label="Actividad del panel" rows={activity} columns={columns} defaultPageSize={5} pageSizes={[5, 10]}
          pagination={activity.length > 5} />
      </div> : <p className="admin-notifications-empty">Los cambios guardados aparecerán aquí.</p>}
    </section>
  </>
}

function FullscreenButton({ fullscreen, supported, onToggle, compact = false, workspace = false }) {
  const Icon = fullscreen ? Minimize : Maximize
  const label = fullscreen ? 'Salir de pantalla completa' : workspace ? 'Pantalla completa del panel' : 'Pantalla completa'
  const title = supported ? label : 'Pantalla completa no disponible en este navegador'
  return <button type="button" className={compact ? 'admin-profile-action' : 'admin-top-icon admin-desktop-tool'} disabled={!supported}
    aria-label={title} title={title} onClick={onToggle}>
    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
    {compact && <span>{supported ? label : 'Pantalla completa no disponible'}</span>}
  </button>
}

function ThemeButton({ theme, onToggle, compact = false }) {
  const isDark = theme === 'dark'
  const label = isDark ? 'Activar tema claro' : 'Activar tema oscuro'
  const Icon = isDark ? Sun : Moon
  return <button className={compact ? 'admin-profile-action' : 'admin-top-icon admin-desktop-tool'} type="button" aria-label={label} title={label} onClick={onToggle}>
    <Icon size={19} strokeWidth={1.8} aria-hidden="true" />{compact && <span>{label}</span>}
  </button>
}

function RestaurantProfile({ restaurant, theme, onTheme, fullscreen, supported, onFullscreen, onNavigate, workspace }) {
  const tenant = useTenant()
  const allowed = id => !tenant || canOpenSection(id, tenant.entitlements.modules)
  const id = useId()
  const popover = useRef(null)

  function choose(event, section) {
    sectionClick(event, () => {
      popover.current?.hidePopover()
      onNavigate(section)
    })
  }

  return <>
    <button className="admin-profile-trigger" type="button" popoverTarget={id} aria-label="Identidad del restaurante" title={restaurant.name}>
      <RestaurantMark restaurant={restaurant} /><span>{restaurant.name}</span><ChevronDown size={14} aria-hidden="true" />
    </button>
    <section className="admin-header-popover admin-profile" id={id} ref={popover} popover="auto" aria-label="Identidad del restaurante">
      <RestaurantIdentity restaurant={restaurant} />
      <div className="admin-profile-links">
        {allowed('restaurant') && <a className="admin-profile-action" href={panelHref('restaurant')} onClick={(event) => choose(event, 'restaurant')}><Store size={17} aria-hidden="true" />Información del restaurante</a>}
        {allowed('qr') && <a className="admin-profile-action" href={panelHref('qr')} onClick={(event) => choose(event, 'qr')}><QrCode size={17} aria-hidden="true" />Carta digital y QR</a>}
        {tenant && <button className="admin-profile-action" type="button" onClick={tenant.signOut}><LogOut size={17} aria-hidden="true" />Cerrar sesión</button>}
      </div>
      <div className="admin-profile-mobile-tools">
        <ThemeButton theme={theme} onToggle={onTheme} compact />
        <FullscreenButton fullscreen={fullscreen} supported={supported} onToggle={onFullscreen} workspace={workspace} compact />
        {allowed('settings') && <a className="admin-profile-action" href={panelHref('settings')} onClick={(event) => choose(event, 'settings')}><Settings2 size={17} aria-hidden="true" />Configuración</a>}
      </div>
    </section>
  </>
}

export default function AdminShell({ restaurant, section, editing, query, onQueryChange, onSearch, onNavigate, activity = [], workspace = false, children }) {
  const tenant = useTenant()
  const searchAllowed = !tenant || tenant.entitlements.modules.has('products')
  // Only the shell (and the settings consumer) subscribes to this preference.
  const [collapsed, setCollapsed] = useAdminPreference(
    workspace ? 'cartaviva:editor:sidebar-collapsed' : 'menuqr:sidebar:collapsed', workspace, [true, false],
  )
  const drawer = useRef(null)
  const trigger = useRef(null)
  const navigatedInDrawer = useRef(false)
  const compactSearch = useRef(null)
  const compactSearchInput = useRef(null)
  const searchTrigger = useRef(null)
  const searchInput = useRef(null)
  const searchNavigated = useRef(false)
  const [tip, setTip] = useState(null)
  const [theme, setTheme] = useState(readTheme)
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement))
  const fullscreenSupported = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen)
  const searchProps = { query, onQueryChange, onSearch }
  const ContentFrame = workspace ? 'div' : 'main'

  function openCompactSearch() {
    const dialog = compactSearch.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    compactSearchInput.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    document.title = `${panelSections[section].title} · ${APP_NAME}`
  }, [section])

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 901px)')
    const desktopSearch = window.matchMedia('(min-width: 1024px)')
    function resizeDrawer() {
      setTip(null)
      if (desktop.matches) drawer.current?.close()
    }
    function resizeSearch() {
      if (desktopSearch.matches) compactSearch.current?.close()
    }
    function changeFullscreen() { setFullscreen(Boolean(document.fullscreenElement)) }
    function syncTheme(event) {
      if (event.key === themeKey || event.key === null) setTheme(readTheme())
    }
    desktop.addEventListener('change', resizeDrawer)
    desktopSearch.addEventListener('change', resizeSearch)
    document.addEventListener('fullscreenchange', changeFullscreen)
    window.addEventListener('storage', syncTheme)
    return () => {
      desktop.removeEventListener('change', resizeDrawer)
      desktopSearch.removeEventListener('change', resizeSearch)
      document.removeEventListener('fullscreenchange', changeFullscreen)
      window.removeEventListener('storage', syncTheme)
    }
  }, [])

  useEffect(() => {
    if (editing || !searchAllowed) return
    function focusSearch(event) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' || drawer.current?.open || document.querySelector('dialog[open]:not(.admin-search-dialog)')) return
      event.preventDefault()
      if (window.matchMedia('(min-width: 1024px)').matches) searchInput.current?.focus()
      else openCompactSearch()
    }
    document.addEventListener('keydown', focusSearch)
    return () => document.removeEventListener('keydown', focusSearch)
  }, [editing, searchAllowed])

  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    savePreference(themeKey, nextTheme)
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { toast.error('El navegador no permitió cambiar a pantalla completa.') }
  }

  return <div className={`restaurant-panel admin-panel${collapsed ? ' admin-collapsed' : ''}${workspace ? ' admin-panel-workspace' : ''}`} data-theme={theme}>
    <a className="admin-skip" href="#panel-content">Saltar al contenido</a>
    <aside id="admin-sidebar" className="admin-sidebar">
      <div className="admin-sidebar-head"><HomeBrand iconOnly={collapsed} /></div>
      <NavContents section={section} onNavigate={(id) => { setTip(null); onNavigate(id) }} onTip={collapsed ? setTip : undefined} onScroll={() => setTip(null)} />
      <div className="admin-sidebar-footer">
        <RestaurantIdentity restaurant={restaurant} />
      </div>
    </aside>
    {collapsed && tip && <span className="admin-rail-tip" aria-hidden="true" style={{ top: tip.top, left: tip.left }}>{tip.title}</span>}
    <div className="admin-workarea">
      <header className="admin-topbar">
        <div className="admin-topbar-left">
          <button type="button" className="admin-top-icon admin-rail-toggle" title={collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
            aria-expanded={!collapsed} aria-controls="admin-sidebar" aria-label={collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
            onClick={() => { setTip(null); setCollapsed(!collapsed) }}>
            <Menu size={21} strokeWidth={1.85} aria-hidden="true" />
          </button>
          <button ref={trigger} type="button" className="admin-top-icon admin-menu-open" aria-label="Abrir menú" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
            <Menu size={21} strokeWidth={1.85} aria-hidden="true" />
          </button>
          <div className="admin-breadcrumb" aria-label="Ubicación en el panel">
            <span>{panelSections[section].title}</span>
            {editing && <><ChevronRight size={14} aria-hidden="true" /><span>Edición</span></>}
          </div>
          <span className="admin-mobile-brand"><HomeBrand /></span>
          {!editing && searchAllowed && <SearchForm inputRef={searchInput} {...searchProps} />}
        </div>
        <div className="admin-topbar-actions">
          {!editing && searchAllowed && <button ref={searchTrigger} className="admin-top-icon admin-search-open" type="button" aria-label="Buscar en el catálogo"
            title="Buscar en el catálogo" aria-haspopup="dialog" onClick={openCompactSearch}><Search size={19} strokeWidth={1.85} aria-hidden="true" /></button>}
          <a className="admin-top-icon admin-public-link" href={tenant?.menuPath || MENU_PATH} aria-label="Ver carta" title="Ver carta">
            <span className="admin-public-full-label">Ver carta</span><span className="admin-public-short-label">Carta</span><ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <ThemeButton theme={theme} onToggle={toggleTheme} />
          <FullscreenButton fullscreen={fullscreen} supported={fullscreenSupported} onToggle={toggleFullscreen} workspace={workspace} />
          {!tenant && <Notifications activity={activity} />}
          {(!tenant || tenant.entitlements.modules.size > 0) && <a className="admin-top-icon admin-desktop-tool" href={panelHref('settings')} aria-label="Configuración" title="Configuración"
            aria-current={section === 'settings' ? 'page' : undefined} onClick={(event) => sectionClick(event, () => onNavigate('settings'))}>
            <Settings2 size={19} strokeWidth={1.8} aria-hidden="true" />
          </a>}
          <span className="admin-toolbar-divider" aria-hidden="true" />
          <RestaurantProfile restaurant={restaurant} theme={theme} onTheme={toggleTheme} fullscreen={fullscreen}
            supported={fullscreenSupported} onFullscreen={toggleFullscreen} onNavigate={onNavigate} workspace={workspace} />
        </div>
      </header>
      <ContentFrame className="admin-main" id="panel-content" tabIndex={-1}><SidebarPreferenceContext.Provider value={{ collapsed, setCollapsed }}>{children}</SidebarPreferenceContext.Provider></ContentFrame>
    </div>
    <dialog ref={drawer} className="admin-mobile-drawer" aria-label="Menú del panel"
      onClose={() => {
        if (!navigatedInDrawer.current) requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }))
        navigatedInDrawer.current = false
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const { left, right } = event.currentTarget.getBoundingClientRect()
        if (event.clientX < left || event.clientX > right) drawer.current?.close()
      }}>
      <header className="admin-drawer-head">
        <HomeBrand />
        <button type="button" className="admin-top-icon" aria-label="Cerrar menú" onClick={() => drawer.current?.close()} autoFocus>
          <X size={21} aria-hidden="true" />
        </button>
      </header>
      <NavContents section={section} onNavigate={(id) => { navigatedInDrawer.current = id !== section; drawer.current?.close(); onNavigate(id) }} />
      <div className="admin-sidebar-footer"><RestaurantIdentity restaurant={restaurant} /></div>
    </dialog>
    {!editing && <dialog ref={compactSearch} className="admin-search-dialog" aria-label="Buscar en el catálogo"
      onClose={() => {
        if (!searchNavigated.current && !window.matchMedia('(min-width: 1024px)').matches) searchTrigger.current?.focus({ preventScroll: true })
        searchNavigated.current = false
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && event.clientY > event.currentTarget.getBoundingClientRect().bottom) compactSearch.current?.close()
      }}>
      <div className="admin-search-dialog-head"><h2>Buscar productos</h2><button className="admin-top-icon" type="button" aria-label="Cerrar búsqueda"
        onClick={() => compactSearch.current?.close()}><X size={19} aria-hidden="true" /></button></div>
      <SearchForm inputRef={compactSearchInput} {...searchProps} onSearch={() => {
        searchNavigated.current = section !== 'dishes'
        compactSearch.current?.close()
        onSearch()
      }} compact />
    </dialog>}
  </div>
}
