import { toast } from '../ui/toast-store.js'
import { lazy, Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  ArrowDownRight, ArrowUpRight, CalendarDays, ChevronDown, Download, Eye,
  Info, ListOrdered, Minus, MousePointer2, QrCode, UsersRound, Utensils,
} from 'lucide-react'
import { getAnalyticsEvents, subscribeAnalytics } from '../analytics/events.js'
import { ANALYTICS_PERIODS, buildAnalyticsReport, downloadAnalyticsCsv } from '../analytics/report.js'
import { MENU_PATH } from '../menu-data.js'
import { useTenant } from '../saas/TenantContext.js'
import DataTable, { TableStatus } from './DataTable.jsx'
import './analytics-overview.css'
import { ChartsSkeleton } from './LoadingSkeleton.jsx'

const AnalyticsChartGrid = lazy(() => import('./AnalyticsChartGrid.jsx'))

const number = new Intl.NumberFormat('es-CO')
const percentage = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 1 })
const changeFormat = new Intl.NumberFormat('es-CO', { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 1 })
const date = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' })

const indicators = [
  { key: 'visits', label: 'Visitas a la carta', icon: Eye },
  { key: 'products', label: 'Consultas de productos', icon: MousePointer2 },
  { key: 'qr', label: 'Accesos desde QR', icon: QrCode },
  { key: 'visitors', label: 'Visitantes únicos estimados', icon: UsersRound },
]

function SelectControl({ label, value, options, onChange, icon: Icon }) {
  return <label className="analytics-select">
    <span className="rp-sr-only">{label}</span>
    {Icon && <Icon size={16} className="analytics-select-leading" aria-hidden="true" />}
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
    </select>
    <ChevronDown size={14} className="analytics-select-arrow" aria-hidden="true" />
  </label>
}

function MetricComparison({ change }) {
  if (change == null) return <span>0 en el período anterior</span>

  const Direction = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus
  return <>
    <strong data-direction={change > 0 ? 'up' : change < 0 ? 'down' : 'same'}>
      <Direction size={14} aria-hidden="true" />{changeFormat.format(change / 100)}
    </strong>
    <span>respecto al período anterior</span>
  </>
}

function AnalyticsIndicators({ metrics }) {
  return <ul className="analytics-indicators" role="list" aria-label="Indicadores de la carta">
    {indicators.map(({ key, label, icon: Icon }) => <li className="analytics-indicator" key={key}>
      <div className="analytics-indicator-label">
        <Icon size={16} strokeWidth={1.8} data-series={key} aria-hidden="true" />
        <span>{label}</span>
      </div>
      <strong className="analytics-indicator-value">{number.format(metrics[key].value)}</strong>
      {metrics[key].previous != null && <div className="analytics-indicator-comparison">
        <MetricComparison change={metrics[key].change} />
      </div>}
    </li>)}
  </ul>
}

function rankingStatus(row) {
  if (row.removed) return 'Eliminado'
  return row.available ? 'Disponible' : 'Agotado'
}

function Ranking({ ranking }) {
  const categoryOptions = [...new Set(ranking.map(({ category }) => category))].sort((left, right) => left.localeCompare(right, 'es'))
  const columns = [
    {
      id: 'product', header: 'Producto', value: (row) => row.name, sort: true, mobile: 'primary', width: '34%',
      cell: (row) => <div className="analytics-table-product">
        <span>{row.photo ? <img src={row.photo} alt="" loading="lazy" /> : <Utensils size={16} aria-hidden="true" />}</span>
        <strong>{row.name}</strong>
      </div>,
    },
    {
      id: 'category', header: 'Categoría', value: (row) => row.category, sort: true,
      filter: categoryOptions.length ? { options: categoryOptions.map((name) => ({ value: name, label: name })) } : undefined,
    },
    {
      id: 'queries', header: 'Consultas', value: (row) => row.queries, sort: true, align: 'right',
      cell: (row) => <strong>{number.format(row.queries)}</strong>,
    },
    {
      id: 'share', header: 'Participación', value: (row) => row.share, sort: true, align: 'right',
      cell: (row) => percentage.format(row.share / 100),
    },
    {
      id: 'status', header: 'Disponibilidad', value: rankingStatus, sort: true,
      filter: ranking.length ? { options: ['Disponible', 'Agotado', 'Eliminado'].map((label) => ({ value: label, label })) } : undefined,
      cell: (row) => <TableStatus tone={row.removed ? 'neutral' : row.available ? 'success' : 'danger'}>{rankingStatus(row)}</TableStatus>,
    },
  ]

  return <section className="analytics-ranking" id="ranking-completo" tabIndex={-1} aria-labelledby="analytics-ranking-title">
    <header className="admin-table-heading"><h2 id="analytics-ranking-title">Ranking de productos</h2></header>
    <DataTable label="Ranking de productos" rows={ranking} columns={columns} recordLabel={['producto', 'productos']}
      defaultSort={{ id: 'queries', direction: 'desc' }}
      search={ranking.length > 0 ? { label: 'Buscar en el ranking', placeholder: 'Buscar en el ranking' } : false}
      pagination={ranking.length > 0} mobileSort={ranking.length > 0}
      emptyState={({ filtered }) => filtered ? <p>No hay productos que coincidan con los filtros.</p> : <>
        <ListOrdered size={19} aria-hidden="true" />
        <p>Sin consultas de productos en este período.</p>
      </>}
    />
  </section>
}

export default function AnalyticsOverview({ data, heading, children }) {
  const menuPath = useTenant()?.menuPath || MENU_PATH
  const [period, setPeriod] = useState('7d')
  const [clock, setClock] = useState(Date.now)
  const events = useSyncExternalStore(subscribeAnalytics, getAnalyticsEvents)
  const report = useMemo(() => buildAnalyticsReport(events, {
    period, now: new Date(Math.max(clock, Date.now())), restaurantId: menuPath, products: data.dishes, categories: data.categories,
  }), [events, period, clock, data.dishes, data.categories, menuPath])

  useEffect(() => {
    const id = window.setInterval(() => setClock(Date.now()), 60000)
    return () => window.clearInterval(id)
  }, [])

  return <div className="analytics-overview">
    <header className="admin-page-header analytics-page-header">
      <div>
        <h1 ref={heading} tabIndex={-1}>Resumen</h1>
        <p aria-live="polite" aria-atomic="true">{date.formatRange(report.range.start, report.range.end)}</p>
      </div>
      <div className="analytics-page-actions">
        <SelectControl label="Período del informe" icon={CalendarDays} value={period} options={ANALYTICS_PERIODS} onChange={setPeriod} />
        <button className="rp-button rp-primary" type="button" onClick={() => {
          try { downloadAnalyticsCsv(report); toast.success('Informe CSV exportado.') }
          catch { toast.error('No se pudo exportar el informe. Inténtalo de nuevo.') }
        }}><Download size={16} aria-hidden="true" /> Exportar CSV</button>
      </div>
    </header>
    <AnalyticsIndicators metrics={report.metrics} />
    <div className="analytics-scope">
      <span><Info size={14} aria-hidden="true" /> Estadísticas de este navegador</span>
      {!report.hasPrevious && <span>Sin datos para comparar con el período anterior</span>}
    </div>
    {!report.hasActivity && <aside className="analytics-first-visit">
      <p>Abre la carta en este navegador para registrar la primera visita.</p>
      <a href={menuPath} target="_blank" rel="noopener" aria-label="Abrir la carta en otra pestaña">Abrir carta <ArrowUpRight size={15} aria-hidden="true" /></a>
    </aside>}
    <Suspense fallback={<ChartsSkeleton />}>
      <AnalyticsChartGrid report={report} ranking={<Ranking ranking={report.ranking} />} />
    </Suspense>
    {children}
  </div>
}
