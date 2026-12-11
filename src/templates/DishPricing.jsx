import { useId } from 'react'
import { formatPrice } from '../menu-data.js'

export function getDishPriceBreakdown({ pricing, selected = pricing, extraCost = 0, outOfPeriod = false }) {
  const available = pricing.priceAvailable
  const base = available ? selected.originalPrice ?? selected.price : null
  const discount = available && !outOfPeriod ? base - selected.price : 0
  const total = available ? base - discount + extraCost : null

  return {
    available,
    base,
    discount,
    extras: extraCost,
    total,
    totalLabel: available ? formatPrice(total) : 'Precio no disponible',
  }
}

export function DishPricing({ breakdown, totalRef }) {
  const headingId = useId()
  const { available, base, discount, extras, totalLabel } = breakdown

  return (
    <section className="menu-detail__pricing-summary" aria-labelledby={headingId}>
      <h3 className="menu-detail__pricing-heading" id={headingId}>Resumen del precio</h3>
      <dl className="menu-detail__pricing-breakdown">
        {available && <>
          <div className="menu-detail__pricing-row">
            <dt>Precio base</dt><dd>{formatPrice(base)}</dd>
          </div>
          <div className="menu-detail__pricing-row menu-detail__pricing-row--discount" data-discount={discount > 0 || undefined}>
            <dt>Descuento</dt><dd>{discount > 0 ? `− ${formatPrice(discount)}` : formatPrice(0)}</dd>
          </div>
        </>}
        {(available || extras > 0) && (
          <div className="menu-detail__pricing-row">
            <dt>Complementos</dt><dd>{formatPrice(extras)}</dd>
          </div>
        )}
        <div ref={totalRef} className="menu-detail__pricing-row menu-detail__pricing-row--total" aria-live="polite" aria-atomic="true">
          <dt>Total</dt><dd><strong>{totalLabel}</strong></dd>
        </div>
      </dl>
    </section>
  )
}
