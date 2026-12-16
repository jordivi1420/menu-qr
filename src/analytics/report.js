import { getProductPhoto, getProductPricing } from '../product-model.js'

export const ANALYTICS_PERIODS = [
  { value: 'today', label: 'Hoy' },
  { value: '7d', label: 'Últimos 7 días' },
  { value: '30d', label: 'Últimos 30 días' },
  { value: '90d', label: 'Últimos 90 días' },
  { value: 'year', label: 'Año actual' },
]

const daysInPeriod = { today: 1, '7d': 7, '30d': 30, '90d': 90 }
const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const deviceNames = {
  mobile: 'Celular', tablet: 'Tablet', desktop: 'Escritorio', unknown: 'Sin identificar',
}
const deviceAliases = {
  mobile: 'mobile', móvil: 'mobile', celular: 'mobile', tablet: 'tablet',
  desktop: 'desktop', escritorio: 'desktop', ordenador: 'desktop',
}
const browserNames = {
  chrome: 'Chrome', safari: 'Safari', edge: 'Edge', firefox: 'Firefox',
  opera: 'Opera', samsung: 'Samsung Internet', brave: 'Brave',
  chromium: 'Chromium', other: 'Otro', unknown: 'Sin identificar',
}
const browserAliases = { 'samsung internet': 'samsung', 'microsoft edge': 'edge', otro: 'other' }
const shortDate = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' })
const longDate = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' })
const fullDate = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' })
const monthLabel = new Intl.DateTimeFormat('es-CO', { month: 'short' })
const monthDetail = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' })
const sortNames = new Intl.Collator('es-CO', { sensitivity: 'base' })
const dailyKey = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
const hourLabel = (hour) => `${String(hour).padStart(2, '0')}:00`

function shiftDay(date, days) {
  const target = new Date(date)
  target.setDate(date.getDate() + days)
  return target
}

function getRange(period, now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const start = period === 'year' ? new Date(now.getFullYear(), 0, 1) : shiftDay(today, 1 - daysInPeriod[period])
  const days = dailyKey(today) - dailyKey(start) + 1
  return {
    days,
    label: ANALYTICS_PERIODS.find(({ value }) => value === period).label,
    start: start.getTime(),
    end: now.getTime(),
    previousStart: shiftDay(start, -days).getTime(),
    previousEnd: shiftDay(now, -days).getTime(),
  }
}

function timelineFor(period, range) {
  const start = new Date(range.start)
  const end = new Date(range.end)
  const step = period === '90d' ? 7 : 1
  const size = period === 'today' ? end.getHours() + 1 : period === 'year' ? end.getMonth() + 1 : Math.ceil(range.days / step)

  return Array.from({ length: size }, (_, index) => {
    const date = period === 'today' ? new Date(start).setHours(index)
      : period === 'year' ? new Date(start.getFullYear(), index, 1).getTime()
        : shiftDay(start, index * step).getTime()
    const label = period === 'today' ? hourLabel(index)
      : period === 'year' ? monthLabel.format(date) : shortDate.format(date)
    let detail = period === 'today' ? `${fullDate.format(date)}, ${label}`
      : period === 'year' ? monthDetail.format(date) : fullDate.format(date)
    if (period === '90d') {
      const last = shiftDay(new Date(date), Math.min(step, range.days - index * step) - 1)
      detail = fullDate.formatRange(date, last)
    }
    return { label, detail, start: date, visits: 0, products: 0 }
  })
}

function emptyTotals() {
  return { visits: 0, qr: 0, products: 0, visitors: new Set() }
}

function addTotals(totals, event) {
  switch (event.type) {
    case 'menu_open':
      totals.visits += 1
      if (event.visitorId) totals.visitors.add(event.visitorId)
      break
    case 'qr_open':
      totals.qr += 1
      break
    case 'product_open':
      totals.products += 1
      break
  }
}

function metric(value, previous) {
  return { value, previous, change: previous > 0 ? (value - previous) * 100 / previous : null }
}

function ratio(value, total) {
  return total ? value * 100 / total : 0
}

function count(map, key) {
  map.set(key, (map.get(key) || 0) + 1)
}

function orderCounts(first, second) {
  return second.value - first.value || sortNames.compare(first.label, second.label)
}

function distribution(counts, labels, total) {
  return Array.from(counts, ([id, value]) => ({ id, label: labels[id], value, share: ratio(value, total) })).sort(orderCounts)
}

function safeKey(value) {
  return typeof value === 'string' ? value.trim().toLocaleLowerCase('es') : ''
}

function browserKey(value) {
  const key = safeKey(value)
  if (Object.hasOwn(browserAliases, key)) return browserAliases[key]
  return Object.hasOwn(browserNames, key) ? key : 'unknown'
}

export function buildAnalyticsReport(events, { period = '7d', now = new Date(), restaurantId, products = [], categories = [] } = {}) {
  if (!ANALYTICS_PERIODS.some(({ value }) => value === period)) period = '7d'
  now = new Date(now)
  if (!Number.isFinite(now.getTime())) now = new Date()

  const range = getRange(period, now)
  const timeline = timelineFor(period, range)
  const dayStart = dailyKey(new Date(range.start))
  const totals = emptyTotals()
  const previous = emptyTotals()
  const deviceCounts = new Map()
  const browserCounts = new Map()
  const productCounts = new Map()
  const categoryCounts = new Map()
  const weekdayCounts = Array(7).fill(0)
  const hourCounts = Array(24).fill(0)
  const campaignCounts = { combo: 0, promotion: 0 }
  const catalog = new Map(products.map((product) => [product.id, product]))
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]))
  let hasActivity = false
  let hasPrevious = false

  function addCategory(event, product, field) {
    const id = event.categoryId || product?.categoryId
    if (!id) return
    const tally = categoryCounts.get(id) || { id, label: '', value: 0, views: 0, timestamp: 0 }
    tally[field] += 1
    if (event.categoryName && event.timestamp >= tally.timestamp) {
      tally.label = event.categoryName
      tally.timestamp = event.timestamp
    }
    categoryCounts.set(id, tally)
  }

  for (const event of events || []) {
    if (!event || !Number.isFinite(event.timestamp) || (restaurantId && event.restaurantId !== restaurantId)) continue
    const { timestamp } = event
    if (timestamp > range.end) continue
    hasActivity = true
    if (timestamp < range.start) {
      if (timestamp >= range.previousStart && timestamp <= range.previousEnd) {
        hasPrevious = true
        addTotals(previous, event)
      }
      continue
    }
    addTotals(totals, event)
    if (event.type === 'category_view') {
      addCategory(event, null, 'views')
      continue
    }
    if (!['menu_open', 'product_open'].includes(event.type)) continue

    const date = new Date(timestamp)
    const index = period === 'today' ? date.getHours() : period === 'year' ? date.getMonth()
      : Math.floor((dailyKey(date) - dayStart) / (period === '90d' ? 7 : 1))
    const point = timeline[index]
    if (event.type === 'menu_open') {
      if (point) point.visits += 1
      const device = safeKey(event.device)
      count(deviceCounts, Object.hasOwn(deviceAliases, device) ? deviceAliases[device] : 'unknown')
      count(browserCounts, browserKey(event.browser))
      weekdayCounts[(date.getDay() + 6) % 7] += 1
      hourCounts[date.getHours()] += 1
      continue
    }

    if (point) point.products += 1
    const product = catalog.get(event.productId)
    const type = event.productType || product?.type
    if (Object.hasOwn(campaignCounts, type)) campaignCounts[type] += 1
    addCategory(event, product, 'value')
    if (!event.productId) continue
    const tally = productCounts.get(event.productId)
    if (!tally) productCounts.set(event.productId, { queries: 1, event })
    else {
      tally.queries += 1
      if (event.timestamp >= tally.event.timestamp) tally.event = event
    }
  }

  const ranking = Array.from(productCounts, ([id, { event, queries }]) => {
    const product = catalog.get(id)
    const pricing = product ? getProductPricing(product, products, now) : null
    return {
      id,
      name: product?.name || event.productName || 'Producto eliminado',
      category: categoryNames.get(product?.categoryId || event.categoryId) || event.categoryName || 'Sin categoría',
      queries,
      share: ratio(queries, totals.products),
      photo: product ? getProductPhoto(product, pricing) : null,
      available: Boolean(pricing?.available),
      removed: !product,
    }
  }).sort((first, second) => second.queries - first.queries || sortNames.compare(first.name, second.name))

  const categoryQueries = Array.from(categoryCounts.values(), ({ id, label, value, views }) => ({
    id, label: categoryNames.get(id) || label || 'Sin categoría', value, views, share: ratio(value, totals.products),
  })).sort((first, second) => second.value - first.value || second.views - first.views || sortNames.compare(first.label, second.label))

  return {
    period,
    range,
    hasActivity,
    hasPrevious,
    metrics: {
      visits: metric(totals.visits, hasPrevious ? previous.visits : null),
      products: metric(totals.products, hasPrevious ? previous.products : null),
      qr: metric(totals.qr, hasPrevious ? previous.qr : null),
      visitors: metric(totals.visitors.size, hasPrevious ? previous.visitors.size : null),
    },
    timeline,
    devices: distribution(deviceCounts, deviceNames, totals.visits),
    browsers: distribution(browserCounts, browserNames, totals.visits),
    weekdays: weekdayCounts.map((value, id) => ({ id, label: weekdays[id], value, share: ratio(value, totals.visits) })),
    hours: hourCounts.map((value, id) => ({ id, label: hourLabel(id), value, share: ratio(value, totals.visits) })),
    categoryQueries,
    campaigns: [
      { id: 'combo', label: 'Combos', value: campaignCounts.combo, share: ratio(campaignCounts.combo, totals.products) },
      { id: 'promotion', label: 'Promociones', value: campaignCounts.promotion, share: ratio(campaignCounts.promotion, totals.products) },
    ],
    ranking,
  }
}

function csvCell(value) {
  if (typeof value === 'number') return String(value)
  const text = String(value ?? '')
  const literal = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text
  return `"${literal.replaceAll('"', '""')}"`
}

export function analyticsCsv(report) {
  const { range, metrics, ranking } = report
  const indicators = [
    ['Visitas a la carta digital', metrics.visits],
    ['Consultas de productos', metrics.products],
    ['Accesos identificados por QR', metrics.qr],
    ['Visitantes únicos estimados', metrics.visitors],
  ]
  const rows = [
    ['Informe de CartaViva', range.label],
    ['Período', longDate.format(range.start), longDate.format(range.end)],
    ['Período anterior', longDate.format(range.previousStart), longDate.format(range.previousEnd)],
    ['Alcance', 'Actividad registrada en este navegador'],
    [],
    ['Indicador', 'Valor', 'Período anterior', 'Variación porcentual'],
    ...indicators.map(([label, entry]) => [label, entry.value, entry.previous, entry.change == null ? '' : Number(entry.change.toFixed(1))]),
    [],
    ['Producto', 'Categoría', 'Consultas', 'Participación (%)', 'Disponibilidad actual'],
    ...ranking.map((entry) => [entry.name, entry.category, entry.queries, Number(entry.share.toFixed(2)), entry.removed ? 'Eliminado' : entry.available ? 'Disponible' : 'Agotado']),
  ]
  return '\ufeff' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

export function downloadAnalyticsCsv(report) {
  const date = new Date(report.range.end)
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const source = URL.createObjectURL(new Blob([analyticsCsv(report)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = source
  link.download = `cartaviva-informe-${report.period}-${day}.csv`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(source), 1000)
}
