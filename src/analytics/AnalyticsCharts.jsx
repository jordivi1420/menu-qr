import { useId, useSyncExternalStore } from 'react'
import { Activity, BarChart3, ChevronDown, Clock, Globe, Layers3, MonitorSmartphone, Package, Utensils } from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import DataTable from '../admin/DataTable.jsx'
import './analytics-charts.css'

const number = new Intl.NumberFormat('es-CO')
const percentage = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 })
const mediaQuery = '(prefers-reduced-motion: reduce)'
const teal = 'var(--analytics-teal)'
const blue = 'var(--analytics-blue)'
const monoAxis = { fill: 'var(--admin-muted)', fontSize: 11 }
const grid = 'var(--admin-line)'
const trafficSeries = [
  { key: 'visits', name: 'Visitas', color: teal },
  { key: 'products', name: 'Consultas de productos', color: blue, line: true },
]
const categorySeries = [
  { key: 'value', name: 'Consultas de productos', color: blue },
  { key: 'views', name: 'Vistas de categoría', color: teal },
]
const deviceColors = {
  mobile: teal, desktop: blue, tablet: 'var(--analytics-navy)', unknown: 'var(--analytics-neutral)',
}

function subscribeMotion(listener) {
  const media = window.matchMedia(mediaQuery)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}

function reducedMotion() {
  return window.matchMedia(mediaQuery).matches
}

function ChartLegend({ series }) {
  return <ul className="analytics-legend" aria-label="Leyenda">{series.map(({ key, name, color, line }) =>
    <li key={key}><span className={line ? 'analytics-legend-line' : undefined} style={{ background: color }} aria-hidden="true" />{name}</li>,
  )}</ul>
}

function ChartData({ rows, labelHeading, series }) {
  const columns = [
    { id: 'label', header: labelHeading, value: (row) => row.detail || row.label, sort: true, mobile: 'primary' },
    ...series.map(({ key, name }) => ({
      id: key, header: name, value: (row) => row[key] || 0, align: 'right', sort: true,
      cell: (row) => number.format(row[key] || 0),
    })),
  ]
  return <details className="analytics-chart-data">
    <summary>Ver datos <ChevronDown size={13} aria-hidden="true" /></summary>
    <DataTable label={`Datos por ${labelHeading.toLocaleLowerCase('es')}`} rows={rows} columns={columns}
      rowKey={(row) => row.id ?? row.start ?? row.label} pagination={rows.length > 7}
      pageSizes={[5, 10, 25]} defaultPageSize={5} />
  </details>
}

function ChartPanel({ title, meta, icon: Icon, children, empty, rows, column, series }) {
  const titleId = useId()
  return <section className="analytics-chart" aria-labelledby={titleId} data-empty={Boolean(empty)}>
    <header className="analytics-chart-header">
      <div className="analytics-chart-heading">
        <span className="analytics-chart-icon" aria-hidden="true"><Icon size={16} strokeWidth={1.8} /></span>
        <h2 id={titleId}>{title}</h2>
      </div>
      {meta && <span className="analytics-chart-meta">{meta}</span>}
    </header>
    {empty ? <div className="analytics-chart-empty"><p>{empty}</p></div> : children}
    {!empty && rows?.length > 0 && <ChartData rows={rows} labelHeading={column} series={series} />}
  </section>
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const point = payload[0]?.payload
  return <div className="analytics-chart-tooltip" role="status" aria-atomic="true">
    <strong>{point?.detail || point?.label || payload[0]?.name}</strong>
    <ul>{payload.map(({ dataKey, name, value, color }) => <li key={dataKey}>
      <span><span className="analytics-tooltip-key" style={{ background: color || teal }} aria-hidden="true" />{name}</span>
      <b>{number.format(value)}</b>
    </li>)}</ul>
  </div>
}

function clipLabel(value, max) {
  return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`
}

function BarPlot({ data, series, label, horizontal = false, dense = false, categoricalWidth = 91, colors }) {
  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion, () => true)
  const margin = horizontal ? { left: 1, right: 12, top: 0, bottom: 3 } : { left: 0, right: 7, top: 12, bottom: 0 }
  return <div className="analytics-chart-plot">
    <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={80}>
      <BarChart aria-label={label} data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={margin} barSize={dense ? 10 : 17} barGap={3}>
        <CartesianGrid vertical={horizontal} horizontal={!horizontal} stroke={grid} strokeDasharray="3 4" />
        {horizontal ? <>
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={monoAxis} tickMargin={6} height={23} tickCount={5} />
          <YAxis type="category" dataKey="label" width={categoricalWidth} tickFormatter={(value) => clipLabel(value, categoricalWidth > 105 ? 17 : 13)}
            tickLine={false} axisLine={false} tick={monoAxis} interval={0} tickMargin={5} />
        </> : <>
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={monoAxis} height={25} minTickGap={7} tickMargin={7} interval={dense ? 'preserveStartEnd' : 0} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={monoAxis} width={32} tickCount={5} />
        </>}
        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--admin-hover)' }} />
        {series.map(({ key, name, color }) => <Bar key={key} dataKey={key} name={name} fill={color}
          radius={horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]} isAnimationActive={!reduce} animationDuration={320}>
          {colors && data.map(({ id }, index) => <Cell key={id} fill={colors[index % colors.length]} />)}
        </Bar>)}
      </BarChart>
    </ResponsiveContainer>
  </div>
}

export function TrafficChart({ report }) {
  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion, () => true)
  const { timeline, period, metrics } = report
  const noTraffic = !metrics.visits.value && !metrics.products.value
  const bucket = { today: 'Por hora', '90d': 'Por semana', year: 'Por mes' }[period] || 'Por día'

  return <ChartPanel title="Actividad de la carta" meta={bucket} icon={Activity}
    empty={noTraffic ? 'Sin visitas ni consultas en este período.' : null}
    rows={timeline} column={bucket === 'Por hora' ? 'Hora' : 'Fecha'} series={trafficSeries}>
    <ChartLegend series={trafficSeries} />
    <div className="analytics-chart-plot analytics-traffic-plot">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={80}>
        <ComposedChart aria-label="Visitas y consultas de productos en el período" data={timeline}
          margin={{ left: -4, right: 8, top: 8, bottom: 2 }} barCategoryGap="34%">
          <CartesianGrid vertical={false} stroke={grid} strokeDasharray="3 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={monoAxis} minTickGap={15} tickMargin={9} height={29} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={monoAxis} width={33} tickCount={5} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--admin-hover)' }} />
          <Bar name={trafficSeries[0].name} dataKey="visits" fill={trafficSeries[0].color} maxBarSize={28}
            radius={[4, 4, 0, 0]} isAnimationActive={!reduce} animationDuration={320} />
          <Line name={trafficSeries[1].name} dataKey="products" type="linear" stroke={trafficSeries[1].color} strokeWidth={2.3}
            dot={timeline.length > 14 ? false : { r: 3, fill: blue, stroke: 'var(--admin-surface)', strokeWidth: 1 }}
            activeDot={{ r: 4.5, fill: blue, stroke: 'var(--admin-surface)', strokeWidth: 1.5 }} isAnimationActive={!reduce} animationDuration={360} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  </ChartPanel>
}

export function DevicesChart({ report }) {
  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion, () => true)
  const { devices, metrics } = report
  return <ChartPanel title="Dispositivos" icon={MonitorSmartphone} empty={devices.length ? null : 'Sin visitas para identificar dispositivos.'}>
    <div className="analytics-donut">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={80}>
        <PieChart aria-label="Distribución de visitas por dispositivo">
          <Pie data={devices} nameKey="label" dataKey="value" cx="50%" cy="50%" innerRadius="63%" outerRadius="93%"
            stroke="var(--admin-surface)" strokeWidth={2} startAngle={90} endAngle={-270} isAnimationActive={!reduce} animationDuration={380}>
            {devices.map(({ id }) => <Cell key={id} fill={deviceColors[id]} />)}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="analytics-donut-label" aria-label={`${metrics.visits.value} visitas`}>
        <strong>{number.format(metrics.visits.value)}</strong><span>Visitas</span>
      </div>
    </div>
    <ul className="analytics-donut-key" aria-label="Visitas por dispositivo">{devices.map(({ id, label, value, share }) => <li key={id}>
      <span aria-hidden="true" style={{ background: deviceColors[id] }} />
      <span>{label}</span><b>{number.format(value)}</b><small>{percentage.format(share)} %</small>
    </li>)}</ul>
  </ChartPanel>
}

const visitsSeries = [{ key: 'value', name: 'Visitas', color: teal }]
const querySeries = [{ key: 'value', name: 'Consultas', color: blue }]

export function BrowsersChart({ report }) {
  const { browsers } = report
  return <ChartPanel title="Navegadores" icon={Globe} empty={browsers.length ? null : 'Sin visitas para identificar navegadores.'}
    rows={browsers} column="Navegador" series={visitsSeries}>
    <BarPlot data={browsers} series={visitsSeries} label="Visitas por navegador" horizontal dense={browsers.length > 6} categoricalWidth={114} />
  </ChartPanel>
}

export function TopProductsChart({ report }) {
  const data = report.ranking.slice(0, 7).map(({ id, name, queries }) => ({ id, label: name, value: queries }))
  return <ChartPanel title="Consultas por producto" icon={Utensils} empty={data.length ? null : 'Sin aperturas de productos en este período.'}
    rows={data} column="Producto" series={querySeries}>
    <BarPlot data={data} series={querySeries} label="Consultas por producto" horizontal categoricalWidth={114} />
  </ChartPanel>
}

export function WeekdaysChart({ report }) {
  return <ChartPanel title="Visitas por día de la semana" icon={BarChart3} empty={report.metrics.visits.value ? null : 'Sin visitas para comparar los días.'}
    rows={report.weekdays} column="Día" series={visitsSeries}>
    <BarPlot data={report.weekdays} series={visitsSeries} label="Visitas por día de la semana" />
  </ChartPanel>
}

export function HoursChart({ report }) {
  return <ChartPanel title="Horas de mayor actividad" meta="Hora local" icon={Clock} empty={report.metrics.visits.value ? null : 'Sin visitas para identificar horas de actividad.'}
    rows={report.hours} column="Hora" series={visitsSeries}>
    <BarPlot data={report.hours} series={visitsSeries} label="Visitas por hora local" dense />
  </ChartPanel>
}

export function CategoriesChart({ report }) {
  const { categoryQueries } = report
  const visible = categoryQueries.slice(0, 7)
  return <ChartPanel title="Consultas por categoría" icon={Layers3} empty={categoryQueries.length ? null : 'Sin actividad en categorías en este período.'}
    rows={categoryQueries} column="Categoría" series={categorySeries}>
    <ChartLegend series={categorySeries} />
    <BarPlot data={visible} series={categorySeries} label="Consultas de productos y vistas por categoría" horizontal categoricalWidth={104} dense />
  </ChartPanel>
}

export function CampaignsChart({ report }) {
  const { campaigns } = report
  const total = campaigns.reduce((sum, row) => sum + row.value, 0)
  return <ChartPanel title="Combos y promociones" icon={Package} empty={total ? null : 'Sin consultas de combos o promociones en este período.'}
    rows={campaigns} column="Tipo" series={querySeries}>
    <BarPlot data={campaigns} series={querySeries} label="Consultas de combos y promociones" colors={[teal, blue]} horizontal />
  </ChartPanel>
}
