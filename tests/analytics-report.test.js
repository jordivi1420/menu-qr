import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyticsCsv, buildAnalyticsReport } from '../src/analytics/report.js'

const restaurantId = '/menu/carta'
const now = new Date(2026, 11, 15, 14)
const options = { now, period: '7d', restaurantId }
const visit = (day, menu = restaurantId) => ({
  type: 'menu_open', timestamp: new Date(2026, 11, day, 9).getTime(), restaurantId: menu, visitorId: 'visitante',
})

test('leaves the comparison blank when the active restaurant has no events in the previous period', () => {
  const report = buildAnalyticsReport([visit(8, '/menu/otra-carta'), visit(14)], options)

  assert.equal(report.hasPrevious, false)
  assert.deepEqual(report.metrics.visits, { value: 1, previous: null, change: null })
  assert.deepEqual(report.metrics.qr, { value: 0, previous: null, change: null })
  assert.match(analyticsCsv(report), /"Visitas a la carta digital",1,"",""/)
})

test('distinguishes a known zero baseline from an absent comparison', () => {
  const report = buildAnalyticsReport([visit(8), visit(14), visit(15)], options)

  assert.deepEqual(report.metrics.visits, { value: 2, previous: 1, change: 100 })
  assert.deepEqual(report.metrics.qr, { value: 0, previous: 0, change: null })
  assert.match(analyticsCsv(report), /"Accesos identificados por QR",0,0,""/)
})

test('reports an actual drop to zero with history and leaves a new restaurant empty', () => {
  const inactive = buildAnalyticsReport([visit(8)], options)
  const fresh = buildAnalyticsReport([visit(15, '/menu/otra-carta')], options)

  assert.deepEqual(inactive.metrics.visits, { value: 0, previous: 1, change: -100 })
  assert.equal(inactive.hasActivity, true)
  assert.equal(fresh.hasActivity, false)
  assert.equal(fresh.ranking.length, 0)
})
