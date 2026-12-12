import { useLayoutEffect, useRef, useState } from 'react'
import { MenuLoading } from './LoadingSkeleton.jsx'
import { ArrowRight, ArrowUpRight, BadgeCheck, BadgePercent, Boxes, Check, Copy, Download, Layers3, Package, PackageCheck, PackageX, PanelsTopLeft, PenTool, QrCode } from 'lucide-react'
import { DESIGN_EDITOR_PATH } from '../app-routes.js'
import { graphicTemplateMetadata } from '../graphic/template-metadata.js'
import { MENU_PATH } from '../menu-data.js'
import { getProductPricing } from '../product-model.js'
import { getActiveTemplate, getTemplate } from '../template-registry.js'
import { usePublicCatalog } from '../usePublicCatalog.js'
import { useTenant } from '../saas/TenantContext.js'
import { canOpenSection } from '../saas/permissions.js'

const count = new Intl.NumberFormat('es-CO')

function getPublication(data) {
  const graphic = data.design?.graphicDocument
  const activeID = graphic?.originId || graphic?.templateId
  const active = data.design?.document?.templateId ? getTemplate(data.design.document.templateId) : getActiveTemplate(data)
  const name = activeID ? graphicTemplateMetadata.find(({ id }) => id === activeID)?.name || graphic?.name || 'Diseño personalizado' : active.name
  const draft = data.designEditor?.graphicDraft
  const blockDraft = data.designEditor?.draft
  const pending = draft ? JSON.stringify(draft) !== JSON.stringify(graphic)
    : !graphic && blockDraft && JSON.stringify(blockDraft) !== JSON.stringify(data.design?.document)

  return { name, pending }
}

function PreviewFrame({ menuPath }) {
  const aperture = useRef(null)
  const [width, setWidth] = useState(226)
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    const node = aperture.current
    const measure = () => setWidth(node.clientWidth)
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    measure()
    return () => observer.disconnect()
  }, [])

  return <div className="admin-preview-frame" aria-hidden="true">
    <div ref={aperture} className="admin-preview-aperture">
      {!ready && <div className="admin-preview-loading"><MenuLoading compact label="Cargando vista previa" /></div>}
      <iframe src={menuPath} title="Vista móvil de la carta publicada" tabIndex={-1} loading="lazy" onLoad={() => setReady(true)}
        style={{ transform: `scale(${width / 360})`, visibility: ready ? 'visible' : 'hidden' }} />
    </div>
  </div>
}

function LiveStatus() {
  return <span className="admin-status admin-live"><span /><span>Publicada</span></span>
}

function MenuPreviewCard({ data, onNavigate }) {
  const tenant = useTenant()
  const menuPath = tenant?.menuPath || MENU_PATH
  const { name, pending } = getPublication(data)
  return <section className="admin-menu-card" aria-labelledby="admin-menu-title">
    <div className="admin-menu-card-copy">
      {!tenant && <LiveStatus />}
      <h2 id="admin-menu-title">Vista previa de la carta</h2>
      {!tenant && <dl><div><dt>Diseño publicado</dt><dd>{name}</dd></div></dl>}
      {pending && <p className="admin-pending">Hay cambios en el borrador.</p>}
      <div className="admin-menu-card-actions">
        {(!tenant || tenant.entitlements.modules.has('editor')) && <a href={DESIGN_EDITOR_PATH} className="rp-button rp-primary"><PenTool size={16} aria-hidden="true" /> Editar carta</a>}
        {(!tenant || tenant.entitlements.modules.has('designs')) && <button type="button" onClick={() => onNavigate('designs')} className="rp-button rp-secondary"><PanelsTopLeft size={16} aria-hidden="true" /> Cambiar plantilla</button>}
      </div>
    </div>
    <a href={menuPath} className="admin-menu-preview-link" aria-label="Abrir vista de la carta publicada">
      <PreviewFrame menuPath={menuPath} />
      <span className="admin-preview-open"><ArrowUpRight size={17} aria-hidden="true" /></span>
    </a>
  </section>
}

function QrCard({ qr, expanded = false }) {
  return <section className={`admin-qr-card${expanded ? ' admin-qr-card-expanded' : ''}`} aria-labelledby="admin-qr-title">
    <header>
      <div><h2 id="admin-qr-title">Código QR</h2><p>Escanéalo para abrir la carta.</p></div>
      <span className="admin-section-icon"><QrCode size={20} aria-hidden="true" /></span>
    </header>
    <div className="admin-qr-preview">
      {qr.image ? <img src={qr.image} width={768} height={768} alt="Código QR de la carta pública" /> :
        <span role="status">{qr.failed ? 'QR pendiente. Prueba descargarlo.' : 'Preparando el QR…'}</span>}
    </div>
    <div className="admin-qr-actions">
      <button className="rp-button rp-primary" type="button" onClick={qr.download} disabled={qr.downloading}>
        <Download size={17} aria-hidden="true" /> {qr.downloading ? 'Generando QR…' : 'Descargar QR'}
      </button>
      {expanded ? <button className="rp-button rp-secondary" type="button" onClick={qr.copy}>
        {qr.copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {qr.copied ? 'Enlace copiado' : 'Copiar enlace'}
      </button> : <button type="button" className="rp-button rp-text-button" onClick={qr.openSection}>Ver enlace <ArrowRight size={15} aria-hidden="true" /></button>}
    </div>
    {expanded && <label className="admin-url-label">
      <span>Dirección pública</span>
      <input type="url" value={qr.url} readOnly onFocus={(event) => event.target.select()} />
    </label>}
  </section>
}

function Metrics({ data, navigate }) {
  const tenant = useTenant()
  const { now } = usePublicCatalog(data)
  const entries = data.dishes.map((dish) => ({ dish, pricing: getProductPricing(dish, data.dishes, now) }))
  const metrics = [
    { name: 'Productos', value: data.dishes.length, icon: Package, target: 'dishes' },
    { name: 'Disponibles', value: entries.filter(({ pricing }) => pricing.active && pricing.available).length, icon: PackageCheck, target: 'dishes', hint: 'available', tone: 'success' },
    { name: 'Agotados', value: entries.filter(({ pricing }) => pricing.active && !pricing.available).length, icon: PackageX, target: 'dishes', hint: 'unavailable', tone: 'danger' },
    { name: 'Categorías activas', value: data.categories.length, icon: Layers3, target: 'categories' },
    { name: 'Combos activos', value: entries.filter(({ dish, pricing }) => dish.type === 'combo' && pricing.available).length, icon: Boxes, target: 'campaigns' },
    { name: 'Promociones vigentes', value: entries.filter(({ dish, pricing }) => dish.type === 'promotion' && pricing.active).length, icon: BadgePercent, target: 'campaigns' },
  ]

  return <section className="admin-metrics" aria-label="Resumen del catálogo">
    {metrics.filter(({ target }) => !tenant || canOpenSection(target, tenant.entitlements.modules)).map(({ name, value, icon: Icon, target, hint, tone }) => <button className="admin-metric" key={name} type="button" onClick={() => navigate(target, hint)}>
      <span className={`admin-metric-mark${tone ? ` admin-metric-${tone}` : ''}`}><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span>
      <strong>{count.format(value)}</strong>
      <span>{name}</span>
    </button>)}
  </section>
}

export function MenuOperations({ data, qr, onNavigate }) {
  const tenant = useTenant()
  return <section aria-labelledby="analytics-menu-management">
    <h2 id="analytics-menu-management" className="analytics-section-heading">Carta y catálogo</h2>
    <Metrics data={data} navigate={onNavigate} />
    <div className="admin-overview-grid">
      <MenuPreviewCard data={data} onNavigate={onNavigate} />
      {(!tenant || tenant.entitlements.modules.has('qr')) && <QrCard qr={qr} />}
    </div>
  </section>
}

export function AdminDigitalMenu({ data, qr, onNavigate }) {
  const tenant = useTenant()
  return <>
    <div className="admin-overview-grid admin-digital-grid">
      <QrCard qr={qr} expanded />
      <MenuPreviewCard data={data} onNavigate={onNavigate} />
    </div>
    <aside className="admin-share-note">
      <BadgeCheck size={20} aria-hidden="true" />
      <div><strong>Un enlace para tu carta</strong>
        <p>El QR abre la versión publicada aunque actualices el catálogo o el diseño.</p>
        <p>Los QR recién descargados identifican los accesos en Resumen. Los códigos anteriores siguen abriendo la carta.</p>
        {qr.local && <p>Para escanear desde otro celular, abre CartaViva desde una dirección accesible en ese dispositivo y descarga el QR desde allí.{!tenant && ' Los cambios de esta demo se guardan por navegador.'}</p>}
      </div>
    </aside>
  </>
}
