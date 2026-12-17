import { memo, useMemo, useState } from 'react'
import { ArrowRight, Image, Monitor, Smartphone, Tablet, Utensils } from 'lucide-react'
import { formatProductPrice } from '../menu-data.js'
import { getProductPhoto, getProductPricing } from '../product-model.js'
import { graphicFont } from '../graphic/graphic-fonts.js'
import { brandLogoForSurface, brandOnColor, readableBrandColor } from './brand-model.js'
import BrandAssetImage from './BrandAssetImage.jsx'

const devices = [
  { id: 'mobile', name: 'Celular', icon: Smartphone },
  { id: 'tablet', name: 'Tablet', icon: Tablet },
  { id: 'desktop', name: 'Escritorio', icon: Monitor },
]

function makeProductSpecimens(dishes, categories) {
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]))
  return dishes.map(dish => {
    const pricing = getProductPricing(dish, dishes)
    return {
      id: dish.id,
      name: dish.name,
      description: dish.description,
      photo: getProductPhoto(dish, pricing),
      category: categoryNames.get(dish.categoryId) || 'Carta',
      price: formatProductPrice(dish, dishes),
      available: pricing.available,
    }
  }).sort((left, right) => Number(Boolean(right.photo)) - Number(Boolean(left.photo)) || Number(right.available) - Number(left.available))
}

function menuVariables(colors, typography, components) {
  const paper = colors.background
  const inks = {
    text: readableBrandColor(colors.text, paper),
    primary: readableBrandColor(colors.primary, paper),
    secondary: readableBrandColor(colors.secondary, paper),
    accent: readableBrandColor(colors.accent, paper),
  }
  return {
    '--bs-menu-paper': paper,
    '--bs-menu-ink': inks.text,
    '--bs-menu-primary': inks.primary,
    '--bs-menu-cta': colors.primary,
    '--bs-menu-on-cta': brandOnColor(colors.primary),
    '--bs-menu-secondary': inks.secondary,
    '--bs-menu-accent': inks.accent,
    '--bs-menu-radius': `${components.radius}px`,
    '--bs-menu-border': `${components.borderWidth}px`,
    ...Object.fromEntries(Object.entries(typography).flatMap(([id, type]) => [
      [`--bs-${id}-font`, graphicFont(type.font)],
      [`--bs-${id}-size`, `${type.size}px`],
      [`--bs-${id}-weight`, type.weight],
      [`--bs-${id}-leading`, type.leading],
    ])),
  }
}

const SpecimenHeader = memo(function SpecimenHeader({ logo, restaurant, fallbackMark }) {
  return <header className="bs-specimen-header">
    {logo ? <BrandAssetImage className="bs-specimen-logo" src={logo} loading="eager" alt="" />
      : fallbackMark || <Utensils size={22} strokeWidth={1.5} aria-hidden="true" />}
    <h3>{restaurant}</h3>
  </header>
})

const SpecimenPhoto = memo(function SpecimenPhoto({ photo, name }) {
  return photo ? <BrandAssetImage className="bs-specimen-photo" src={photo} loading="eager" alt={name} />
    : <div className="bs-specimen-photo bs-specimen-photo--empty"><Image size={28} strokeWidth={1.45} aria-hidden="true" /><span>Sin fotografía</span></div>
})

const SpecimenProduct = memo(function SpecimenProduct({ item, components }) {
  const [expanded, setExpanded] = useState(false)
  return <>
    <div className="bs-specimen-section" data-divider={components.divider}><h4>{item.category}</h4></div>
    <article className="bs-specimen-card" data-card={components.card} data-expanded={expanded || undefined}>
      <SpecimenPhoto photo={item.photo} name={item.name} />
      <div className="bs-specimen-copy">
        <div className="bs-specimen-meta">
          <span className="bs-specimen-tag" data-label={components.label}>En la carta</span>
          <span className="bs-specimen-stock" data-availability={components.availability} data-available={item.available}>
            {item.available ? 'Disponible' : 'Agotado'}
          </span>
        </div>
        <h5>{item.name}</h5>
        {item.description && <div className="bs-specimen-description" id="bs-specimen-description">{item.description}</div>}
        <div className="bs-specimen-actions">
          <strong className="bs-specimen-price" data-price={components.price}>{item.price}</strong>
          {item.description && <button type="button" className="bs-specimen-button" data-button={components.button}
            aria-expanded={expanded} aria-controls="bs-specimen-description" onClick={() => setExpanded(value => !value)}>
            {expanded ? 'Cerrar detalle' : 'Ver plato'}<ArrowRight size={14} aria-hidden="true" />
          </button>}
        </div>
      </div>
    </article>
  </>
})

export default memo(function BrandPreview({ restaurant, dishes, categories, logos, colors, typography, components, fallbackMark }) {
  const [device, setDevice] = useState('mobile')
  const [dishId, setDishId] = useState('')
  const products = useMemo(() => makeProductSpecimens(dishes, categories), [dishes, categories])
  const item = products.find(({ id }) => id === dishId) || products[0]
  const styles = useMemo(() => menuVariables(colors, typography, components), [colors, typography, components])
  const logo = brandLogoForSurface(logos, colors.background)?.src

  return <aside className="bs-preview" aria-labelledby="bs-preview-title">
    <div className="bs-preview-toolbar">
      <h2 id="bs-preview-title">Vista previa</h2>
      <div className="bs-devices" aria-label="Dispositivo de vista previa" role="group">
        {devices.map(({ id, name, icon: Icon }) => <button key={id} type="button" className="bs-icon" title={name} aria-label={name} aria-pressed={device === id} onClick={() => setDevice(id)}>
          <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>)}
      </div>
    </div>
    <div className="bs-preview-stage" data-device={device} tabIndex={0} aria-label={`Carta en ${devices.find(({ id }) => id === device).name.toLowerCase()}`}>
      <div className="bs-specimen" style={styles}>
        <SpecimenHeader logo={logo} restaurant={restaurant} fallbackMark={fallbackMark} />
        {item ? <SpecimenProduct key={item.id} item={item} components={components} />
          : <div className="bs-specimen-empty"><p>Agrega un producto al catálogo para verlo aquí.</p></div>}
      </div>
    </div>
    {item && products.length > 1 && <label className="bs-preview-footer">
      <span>Plato de muestra</span>
      <select className="rp-input" value={item.id} onChange={event => setDishId(event.target.value)}>
        {products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
      </select>
    </label>}
  </aside>
})
