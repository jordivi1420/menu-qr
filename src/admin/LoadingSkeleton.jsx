import './loading-skeleton.css'
import './admin-tokens.css'

export function Skeleton({ width, height, className = '' }) {
  return <span aria-hidden="true" className={`sk-shape ${className}`} style={{ width, height }} />
}

function LoadingRegion({ label, className = '', children }) {
  return <div className={`sk-region ${className}`} role="status" aria-label={label} aria-busy="true">
    <div aria-hidden="true" className="sk-content">{children}</div>
  </div>
}

function ChartLayout() {
  return <>
    <div className="sk-chart-grid">
      <div className="sk-card sk-chart">
        <div className="sk-row"><Skeleton width={30} height={30} /><Skeleton width={145} height={16} /></div>
        <div className="sk-row"><Skeleton width={48} height={11} /><Skeleton width={120} height={11} /></div>
        <div className="sk-chart-body">{[34, 56, 42, 72, 48, 86, 65].map((height, i) =>
          <Skeleton key={i} height={`${height}%`} />)}</div>
        <div className="sk-row"><Skeleton width={60} height={11} /></div>
      </div>
      <div className="sk-card sk-chart sk-top-products">
        <Skeleton width={168} height={16} />
        <div className="sk-top-rows">{[100, 75, 62, 47, 32].map((width, i) => <div className="sk-row" key={i}>
          <Skeleton width={22} height={22} />
          <div className="sk-stack"><Skeleton width="72%" height={12} /><Skeleton width={`${width}%`} height={5} /></div>
          <Skeleton width={20} height={14} />
        </div>)}</div>
        <Skeleton width={122} height={12} />
      </div>
    </div>
    <div className="sk-card sk-table">
      <Skeleton width={175} height={18} />
      {Array.from({ length: 4 }, (_, i) => <div className="sk-row" key={i}><Skeleton width={36} height={32} /><Skeleton width="48%" height={14} /><Skeleton width="16%" height={14} /></div>)}
    </div>
  </>
}

export function ChartsSkeleton() {
  return <LoadingRegion label="Cargando gráficos" className="sk-dashboard"><ChartLayout /></LoadingRegion>
}

export function OverviewSkeleton() {
  return <LoadingRegion label="Cargando resumen" className="sk-dashboard">
    <div className="sk-heading"><div><Skeleton width={146} height={30} /><Skeleton width={170} height={13} /></div><div className="sk-heading-actions"><Skeleton width={160} height={44} /><Skeleton width={134} height={44} /></div></div>
    <div className="sk-card sk-metrics">{Array.from({ length: 4 }, (_, i) => <div className="sk-metric" key={i}>
      <div className="sk-row"><Skeleton width={16} height={16} /><Skeleton width="68%" height={12} /></div>
      <Skeleton width={48} height={30} />
      <Skeleton width="58%" height={11} />
    </div>)}</div>
    <Skeleton width={184} height={13} />
    <ChartLayout />
  </LoadingRegion>
}

export function GallerySkeleton() {
  return <LoadingRegion label="Cargando diseños y plantillas" className="sk-gallery">
    <div className="sk-card sk-filters"><Skeleton width={230} height={38} />{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} width={90} height={35} />)}</div>
    <Skeleton width={80} height={14} />
    <div className="sk-gallery-grid">{Array.from({ length: 12 }, (_, i) => <div className="sk-card sk-template" key={i}>
      <div className="sk-template-visual"><Skeleton className="sk-paper" /></div>
      <div className="sk-template-copy"><Skeleton width={i % 2 ? '82%' : '62%'} height={15} /></div>
    </div>)}</div>
  </LoadingRegion>
}

export function SectionSkeleton({ label = 'Cargando sección' }) {
  return <LoadingRegion label={label} className="sk-section">
    <div className="sk-card sk-form"><Skeleton width="42%" height={22} /><Skeleton width="76%" height={14} />
      <div className="sk-form-grid">{Array.from({ length: 6 }, (_, i) => <div className="sk-stack" key={i}><Skeleton width="38%" height={13} /><Skeleton width="100%" height={42} /></div>)}</div>
    </div>
  </LoadingRegion>
}

function preference(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

export function PanelLoading({ editor = false }) {
  const collapsed = preference(editor ? 'cartaviva:editor:sidebar-collapsed' : 'menuqr:sidebar:collapsed', editor) === true
  let dark = false
  try { dark = localStorage.getItem('cartaviva:admin:theme') === 'dark' } catch {}
  const section = new URLSearchParams(window.location.search).get('section')
  const gallery = section === 'designs'
  const overview = !section || section === 'overview'
  return <div className={`admin-panel sk-shell${collapsed ? ' sk-shell-collapsed' : ''}`} data-theme={dark ? 'dark' : 'light'}>
    <aside className="sk-rail" aria-hidden="true">
      <div className="sk-rail-head"><img src="/cartaviva.svg" alt="" width={36} height={36} /><strong>Carta<span>Viva</span></strong></div>
      {[1, 3, 3, 3].map((count, i) => <div className="sk-rail-group" key={i}><Skeleton className="sk-rail-label" width={65} height={10} />
        {Array.from({ length: count }, (_, j) => <div className="sk-row" key={j}><Skeleton width={18} height={18} /><Skeleton className="sk-rail-text" width="65%" height={14} /></div>)}
      </div>)}
    </aside>
    <div className="sk-workspace"><header className="sk-top" aria-hidden="true">
      <div className="sk-row"><Skeleton width={22} height={20} /><Skeleton width={100} height={15} /><Skeleton className="sk-top-search" width={230} height={36} /></div>
      <div className="sk-row"><Skeleton width={34} height={34} /><Skeleton width={34} height={34} /></div>
    </header>
    <main className="sk-main">
      {editor ? <SectionSkeleton label="Cargando editor" /> : gallery ? <><div aria-hidden="true" className="sk-page-title"><Skeleton width={230} height={30} /><Skeleton width="min(340px, 85%)" height={15} /></div><GallerySkeleton /></> : overview ? <OverviewSkeleton /> : <SectionSkeleton />}
    </main></div>
  </div>
}

export function MenuLoading({ label = 'Cargando carta', compact = false }) {
  return <div className={`sk-menu-loading${compact ? ' sk-menu-loading-compact' : ''}`} role="status" aria-label={label} aria-busy="true">
    <img src="/cartaviva.svg" alt="" width={44} height={44} />
    <span className="sk-progress" aria-hidden="true" />
    <span>{label}</span>
  </div>
}
