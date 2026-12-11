import {
  BrowsersChart, CampaignsChart, CategoriesChart, DevicesChart, HoursChart,
  TopProductsChart, TrafficChart, WeekdaysChart,
} from '../analytics/AnalyticsCharts.jsx'

export default function AnalyticsChartGrid({ report, ranking }) {
  return <>
    <section className="analytics-primary-grid" aria-label="Tráfico de la carta">
      <div className="analytics-primary-traffic"><TrafficChart report={report} /></div>
      <div className="analytics-primary-devices"><DevicesChart report={report} /></div>
      <div className="analytics-primary-browsers"><BrowsersChart report={report} /></div>
    </section>
    <div className="analytics-ranking-grid">
      {ranking}
      <TopProductsChart report={report} />
    </div>
    <section aria-labelledby="analytics-engagement-heading">
      <h2 className="analytics-section-heading" id="analytics-engagement-heading">Patrones de actividad</h2>
      <div className="analytics-secondary-grid">
        <WeekdaysChart report={report} />
        <HoursChart report={report} />
        <CategoriesChart report={report} />
        <CampaignsChart report={report} />
      </div>
    </section>
  </>
}
