import { useState } from 'react'
import { ArrowDown, ChevronDown } from 'lucide-react'
import { CampaignsChart, CategoriesChart, HoursChart, TrafficChart, WeekdaysChart } from '../analytics/AnalyticsCharts.jsx'

const number = new Intl.NumberFormat('es-CO')
const percent = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 1 })

function TopProducts({ ranking }) {
  const leaders = ranking.slice(0, 5)
  const max = leaders[0]?.queries || 1

  return <section className="analytics-top-products" aria-labelledby="analytics-top-title">
    <h2 id="analytics-top-title">Platos más consultados</h2>
    {leaders.length ? <>
      <div className="analytics-top-count-label" aria-hidden="true">Consultas</div>
      <ol className="analytics-top-list" role="list">
        {leaders.map(({ id, name, queries }, index) => <li key={id}>
          <span className="analytics-top-position" aria-hidden="true">{index + 1}</span>
          <span className="analytics-top-name">{name}</span>
          <strong>{number.format(queries)}<span className="rp-sr-only"> consultas</span></strong>
          <span className="analytics-bar-track" aria-hidden="true"><span style={{ inlineSize: `${queries / max * 100}%` }} /></span>
        </li>)}
      </ol>
    </> : <p className="analytics-top-empty">Los platos aparecerán aquí cuando alguien abra su detalle.</p>}
    <a href="#ranking-completo" className="analytics-ranking-link">Ver ranking completo <ArrowDown size={15} aria-hidden="true" /></a>
  </section>
}

function VisitBreakdown({ title, rows }) {
  return <div className="analytics-breakdown-group">
    <h3>{title}</h3>
    <ul className="analytics-breakdown-list" role="list">{rows.map(({ id, label, value, share }) => <li key={id}>
      <div className="analytics-breakdown-label">
        <span>{label}</span>
        <span><strong>{number.format(value)}</strong><span className="rp-sr-only"> visitas </span> {percent.format(share / 100)}</span>
      </div>
      <span className="analytics-bar-track" aria-hidden="true"><span style={{ inlineSize: `${share}%` }} /></span>
    </li>)}</ul>
  </div>
}

function ActivityPatterns({ report }) {
  const [patternsOpen, setPatternsOpen] = useState(false)

  return <details className="analytics-patterns" onToggle={event => setPatternsOpen(event.currentTarget.open)}>
    <summary><h2>Patrones de actividad</h2><ChevronDown size={16} aria-hidden="true" /></summary>
    {patternsOpen && <div className="analytics-secondary-grid">
      <WeekdaysChart report={report} />
      <HoursChart report={report} />
      <CategoriesChart report={report} />
      <CampaignsChart report={report} />
    </div>}
  </details>
}

export default function AnalyticsChartGrid({ report, ranking }) {
  return <>
    <div className="analytics-primary-grid">
      <TrafficChart report={report} />
      <TopProducts ranking={report.ranking} />
    </div>
    {ranking}
    <section className="analytics-breakdown" aria-labelledby="analytics-breakdown-title">
      <h2 id="analytics-breakdown-title">Dispositivos y navegadores</h2>
      {report.metrics.visits.value ? <div className="analytics-breakdown-grid">
        <VisitBreakdown title="Dispositivos" rows={report.devices} />
        <VisitBreakdown title="Navegadores" rows={report.browsers} />
      </div> : <p>Sin visitas para identificar dispositivos o navegadores en este período.</p>}
    </section>
    <ActivityPatterns report={report} />
  </>
}
