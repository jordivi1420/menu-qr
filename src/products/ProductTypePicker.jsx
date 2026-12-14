import { BadgePercent, Boxes, Layers3, Utensils } from 'lucide-react'
import { PRODUCT_TYPES } from '../product-model.js'

const options = {
  simple: {
    icon: Utensils,
    description: 'Una sola presentación con su propio precio.',
    example: 'Hamburguesa de la casa',
  },
  variant: {
    icon: Layers3,
    description: 'Tamaños, sabores o presentaciones con precios propios.',
    example: 'Pizza personal, mediana y grande',
  },
  combo: {
    icon: Boxes,
    description: 'Varios productos incluidos por un precio total.',
    example: 'Hamburguesa, papas y gaseosa a elegir',
  },
  promotion: {
    icon: BadgePercent,
    description: 'Una oferta vinculada a un producto y sus condiciones de vigencia.',
    example: '2×1 en limonadas los jueves',
  },
}

export default function ProductTypePicker({ types, value, onChange }) {
  return <fieldset className="pc-type-picker">
    <legend className="pc-sr-only">Tipo de producto</legend>
    <div className="pc-type-grid">{types.map(type => {
      const { icon: Icon, description, example } = options[type]
      const label = PRODUCT_TYPES[type]
      const helpId = `pc-type-${type}-help`
      const exampleId = `pc-type-${type}-example`
      return <label key={type} className="pc-type-option" data-product-type={type}>
        <span className="pc-type-icon"><Icon size={21} strokeWidth={1.8} aria-hidden="true" /></span>
        <span className="pc-type-name">
          <strong>{label}</strong><span id={helpId}>{description}</span><small id={exampleId}>Ej. {example}</small>
        </span>
        <input type="radio" name="product-type" value={type} aria-label={label} aria-describedby={`${helpId} ${exampleId}`}
          checked={type === value} onChange={() => onChange(type)} />
      </label>
    })}</div>
  </fieldset>
}
