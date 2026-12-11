import { useEffect, useId, useState } from 'react'
import { formatPrice, formatProductPrice } from '../menu-data.js'
import { getProductPhoto, getProductPricing, getProductReference, getPromotionSchedule, getVariantPricing } from '../product-model.js'
import { DishPhoto } from './MenuMedia.jsx'
import './inline-dish-options.css'

function preferredVariant(variants, selected, groups = []) {
  return variants.map((variant) => ({
    variant,
    matches: groups.filter(({ id }) => selected?.values[id] === variant.values[id]).length,
    pricing: getVariantPricing(variant),
  })).sort((left, right) =>
    Number(right.pricing.available) - Number(left.pricing.available) ||
    right.matches - left.matches ||
    left.pricing.price - right.pricing.price,
  )[0]?.variant
}

export function selectedDishVariant(variants, id) {
  return variants.find(variant => variant.id === id) || preferredVariant(variants)
}

export function getProductListing(dish, products, date) {
  const pricing = getProductPricing(dish, products, date)
  const offer = pricing.available && (
    dish.type === 'promotion' ? pricing.active && pricing.label : pricing.originalPrice > pricing.price && 'Oferta'
  )
  const lead = getProductPhoto(dish, pricing)

  return {
    ...pricing, offer, lead, priceText: formatProductPrice(dish, products, date),
    actionDish: lead && lead !== dish.photo ? { ...dish, photo: lead } : dish,
  }
}

export function ProductOfferLabel({ label }) {
  return label ? <span className="menu-product-offer">{label}</span> : null
}

export function DishGallery({ photos, alt, children }) {
  const [selection, setSelection] = useState(null)
  const [loaded, setLoaded] = useState(null)
  const lead = photos[0]
  const active = selection?.lead === lead && photos.includes(selection.photo) ? selection.photo : lead
  const hasLoaded = loaded?.photo === active

  return (
    <div className="menu-detail__visual">
      <figure className="menu-detail__media" data-photo-loaded={hasLoaded || undefined} data-full-photo={hasLoaded && loaded.fullFrame || undefined}>
        <DishPhoto key={active} src={active} className="menu-detail__photo" alt={alt} eager fallback onLoad={({ currentTarget }) => {
          const ratio = currentTarget.naturalWidth / currentTarget.naturalHeight
          setLoaded({ photo: active, fullFrame: ratio < .78 || ratio > 2.05 })
        }} />
      </figure>
      {photos.length > 1 && (
        <div className="menu-detail__thumbs" role="group" aria-label="Fotografías del plato">
          {photos.map((src, index) => (
            <button type="button" key={src} aria-label={`Fotografía ${index + 1}`} aria-pressed={active === src} onClick={() => setSelection({ lead, photo: src })}>
              <DishPhoto src={src} alt="" fallback />
            </button>
          ))}
        </div>
      )}
      {children}
    </div>
  )
}

export function VariantOptions({ dish, variants, variant, choose, photos, inline = false }) {
  const instance = useId()
  if (dish.type !== 'variant') return null
  if (!variant) return <p className="menu-detail__muted">Aún no hay presentaciones registradas.</p>

  return (
    <section className="menu-detail__section" aria-labelledby={`${instance}-variant-title`}>
      <h3 id={`${instance}-variant-title`}>Presentaciones</h3>
      {dish.attributeGroups.map((group, index) => {
        const earlier = dish.attributeGroups.slice(0, index)
        const later = dish.attributeGroups.slice(index + 1)
        const candidates = variants.filter(candidate => earlier.every(({ id }) => candidate.values[id] === variant.values[id]))
        return (
          <fieldset key={group.id} className="menu-detail__fieldset">
            <legend>{group.name}</legend>
            <div className="menu-detail__chips">
              {group.values.map(value => {
                const options = candidates.filter(candidate => candidate.values[group.id] === value.id)
                if (!options.length) return null
                const sold = dish.available === false || options.every(option => !getVariantPricing(option).available)
                const checked = variant.values[group.id] === value.id
                const option = checked ? variant : preferredVariant(options, variant, later)
                return (
                  <label key={value.id} className="menu-detail__chip">
                    <input type="radio" name={`${instance}-variant-${group.id}`} checked={checked}
                      onChange={() => choose(option.id)} />
                    {inline && photos && option.photo && <DishPhoto src={option.photo} className="menu-detail__choice-photo" />}
                    <span className={inline ? 'menu-detail__choice-name' : undefined}>{value.name}</span>
                    {sold && <small>Agotado</small>}
                  </label>
                )
              })}
            </div>
          </fieldset>
        )
      })}
    </section>
  )
}

function modifierRule(min, max) {
  if (min === max) return `Obligatorio · ${min === 1 ? 'elige 1' : `elige ${min}`}`
  return min ? `Obligatorio · elige entre ${min} y ${max}` : `Opcional · elige hasta ${max}`
}

function availableSelections(group, ids = []) {
  return group.options.filter(option => option.available !== false && ids.includes(option.id)).slice(0, group.max)
}

export function selectedModifierOptions(groups, selections) {
  return (groups || []).flatMap(group => availableSelections(group, selections[group.id]))
}

export function ModifierOptions({ groups = [], selections: providedSelections, onChange, basePrice, announceTotal = true, showTotal = true, photos, inline = false }) {
  const [localSelections, setLocalSelections] = useState({})
  const selections = providedSelections ?? localSelections
  const setSelections = onChange ?? setLocalSelections
  const instance = useId()
  useEffect(() => {
    setSelections(current => {
      const ids = Object.keys(current)
      if (!ids.length) return current
      const valid = Object.fromEntries(groups.flatMap(group => {
        const active = availableSelections(group, current[group.id]).map(({ id }) => id)
        return active.length ? [[group.id, active]] : []
      }))
      return Object.keys(valid).length === ids.length && ids.every(id => valid[id]?.length === current[id].length)
        ? current : valid
    })
  }, [groups, setSelections])
  if (!groups.length) return null

  const selectedOptions = showTotal ? selectedModifierOptions(groups, selections) : []
  const total = selectedOptions.reduce((sum, option) => sum + option.price, 0)

  return (
    <section className="menu-detail__section" aria-labelledby={`${instance}-modifier-title`}>
      <h3 id={`${instance}-modifier-title`}>Complementos</h3>
      {groups.map(group => {
        const selected = availableSelections(group, selections[group.id]).map(option => option.id)
        const radio = group.min === 1 && group.max === 1
        const hintId = `${instance}-rule-${group.id}`
        return (
          <fieldset className="menu-detail__fieldset" key={group.id} aria-describedby={hintId}>
            <legend>{group.name}</legend>
            <p id={hintId} className="menu-detail__muted">{modifierRule(group.min, group.max)}</p>
            <div className="menu-detail__options">
              {group.options.map(option => {
                const checked = selected.includes(option.id)
                const soldOut = option.available === false
                const photo = inline && photos && option.photo
                return (
                  <label key={option.id} className="menu-detail__option">
                    <input type={radio ? 'radio' : 'checkbox'} name={`${instance}-modifier-${group.id}`} checked={checked}
                      disabled={soldOut || !checked && group.max !== 1 && selected.length >= group.max}
                      onChange={() => {
                        const next = checked ? selected.filter(id => id !== option.id) : group.max === 1 ? [option.id] : [...selected, option.id]
                        setSelections(previous => ({ ...previous, [group.id]: next }))
                      }} />
                    {photo ? <span className="menu-detail__choice-content">
                      <DishPhoto src={photo} className="menu-detail__choice-photo" />
                      <span>{option.name}</span>
                    </span> : <span>{option.name}</span>}
                    <span className="menu-detail__option-price">{soldOut ? 'Agotado' : option.price > 0 ? `+ ${formatPrice(option.price)}` : 'Sin costo'}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )
      })}
      {showTotal && <div className="menu-detail__modifier-total" aria-live={announceTotal ? 'polite' : undefined}>
        {selectedOptions.length > 0 && (Number.isFinite(basePrice)
          ? <><span>Total con complementos</span><strong>{formatPrice(basePrice + total)}</strong></>
          : <><span>Complementos seleccionados</span><strong>{total ? `+ ${formatPrice(total)}` : 'Sin costo'}</strong></>)}
      </div>}
    </section>
  )
}

export function resolveComboChoices(items, products, choices) {
  return items.map(item => {
    const options = item.options.map(option => ({
      id: option.id,
      reference: getProductReference(products, option.productId, option.variantId),
    }))
    return {
      ...item,
      options,
      selected: options.find(option => option.id === choices[item.id]) ||
        options.find(option => option.reference?.available) || options[0],
    }
  })
}

function IncludedItem({ reference, quantity, photos, label }) {
  return (
    <span className="menu-detail__included">
      {photos && reference?.photo && <DishPhoto src={reference.photo} alt="" className="menu-detail__included-photo" />}
      <span className="menu-detail__included-name">
        {label && <small>{label}</small>}
        <strong>{quantity > 1 && `${quantity} × `}{reference?.name || 'Producto no disponible'}</strong>
        {reference && !reference.available && <small>Agotado</small>}
      </span>
    </span>
  )
}

function ComboQuantity({ quantity }) {
  return <span className="menu-detail__quantity">{quantity} {quantity === 1 ? 'unidad' : 'unidades'}</span>
}

export function ComboOptions({ items, choose, photos, inline = false }) {
  const instance = useId()
  if (!items.length) return null
  return (
    <section className="menu-detail__section" aria-labelledby={`${instance}-combo-title`}>
      <h3 id={`${instance}-combo-title`}>Incluye</h3>
      {items.map(item => item.options.length > 1 ? (
        <fieldset key={item.id} className="menu-detail__fieldset">
          <legend>Elige una opción{item.quantity > 1 && ` (${item.quantity} unidades)`}</legend>
          <div className="menu-detail__options">
            {item.options.map(option => (
              <label key={option.id} className="menu-detail__option">
                <input type="radio" name={`${instance}-combo-${item.id}`} checked={item.selected?.id === option.id}
                  onChange={() => choose(item.id, option.id)} />
                <IncludedItem reference={option.reference} quantity={inline ? 1 : item.quantity} photos={photos} />
                {inline && <ComboQuantity quantity={item.quantity} />}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <div key={item.id} className="menu-detail__fixed">
          <IncludedItem reference={item.selected?.reference} quantity={inline ? 1 : item.quantity} photos={photos} />
          {(inline || item.quantity === 1) && <ComboQuantity quantity={item.quantity} />}
        </div>
      ))}
    </section>
  )
}

export function PromotionDetails({ dish, pricing, photos }) {
  if (dish.type !== 'promotion' || !dish.promotion) return null
  const promotion = dish.promotion
  const schedule = getPromotionSchedule(dish)
  const quantity = promotion.kind === '2x1' ? 2 : promotion.kind === '3x2' ? 3 : 1

  return (
    <section className="menu-detail__section" aria-labelledby="dish-promotion-title">
      <h3 id="dish-promotion-title">{pricing.active && pricing.label ? pricing.label : 'Promoción'}</h3>
      {schedule && <p className="menu-detail__muted">{schedule}</p>}
      <div className="menu-detail__fixed"><IncludedItem reference={pricing.reference} quantity={quantity} photos={photos} /></div>
      {pricing.gift && (
        <div className="menu-detail__fixed">
          <IncludedItem reference={pricing.gift} quantity={1} photos={photos} label="Producto de regalo" />
        </div>
      )}
    </section>
  )
}
