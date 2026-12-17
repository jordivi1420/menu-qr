import { memo, useDeferredValue, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Copy, GripVertical, Plus, Search, Trash2 } from 'lucide-react'
import { newId } from '../menu-data.js'
import { FONTS, graphicFont } from '../graphic/graphic-fonts.js'
import { BRAND_TYPE_ROLES, brandHex, brandRgb, rgbBrandHex, reorderBrandPalette } from './brand-model.js'

const numberSample = '0123456789'
const phraseSample = 'Sabores de la casa'
const swatchDragType = 'application/x-cartaviva-swatch'
const textSearch = value => value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')

function ColorControls({ swatch, change, copy, copied, move, canMoveBack, canMoveForward, remove, extra }) {
  const [hex, setHex] = useState(swatch.color.toUpperCase())
  const [invalid, setInvalid] = useState(false)
  const rgb = brandRgb(swatch.color)

  useEffect(() => {
    setHex(current => brandHex(current) === swatch.color && !invalid ? current : swatch.color.toUpperCase())
    setInvalid(false)
  }, [swatch.color])

  function typeHex(value) {
    setHex(value)
    setInvalid(false)
    if (/^#?[a-f\d]{6}$/i.test(value.trim())) change({ color: brandHex(value) })
  }

  function commitHex() {
    const color = brandHex(hex)
    if (!color) return setInvalid(true)
    change({ color })
    setHex(color.toUpperCase())
  }

  return <div className="bs-color-panel" aria-label={`Editar color ${swatch.name}`}>
    <div className="bs-color-fields">
      {extra ? <label className="bs-field"><span>Nombre del color</span><input className="rp-input" value={swatch.name} maxLength={48}
        onChange={event => change({ name: event.target.value })} onBlur={event => { if (!event.target.value.trim()) change({ name: 'Color adicional' }) }} /></label>
        : <div className="bs-color-name"><h3>{swatch.name}</h3><p>Color de la identidad</p></div>}
      <div className="bs-color-edit">
        <label className="bs-field"><span>Código hexadecimal</span>
          <input className="rp-input bs-hex" value={hex} maxLength={7} spellCheck={false} autoComplete="off" aria-invalid={invalid || undefined}
            aria-describedby={invalid ? 'bs-invalid-hex' : undefined}
            onChange={event => typeHex(event.target.value)} onBlur={commitHex}
            onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} />
        </label>
        <label className="bs-color-native" title="Abrir selector de color">
          <span className="rp-sr-only">Selector de color</span><input type="color" value={swatch.color} onChange={event => change({ color: event.target.value })} />
        </label>
        <button type="button" className="bs-icon bs-copy" aria-label="Copiar código hexadecimal" title="Copiar código" onClick={copy}>{copied ? <Check size={17} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}</button>
      </div>
    </div>
    {invalid && <p className="bs-field-error" id="bs-invalid-hex" role="alert">Escribe un código hexadecimal válido, como #A44730.</p>}
    <div className="bs-color-sliders" aria-label="Canales RGB" role="group">
      {['Rojo', 'Verde', 'Azul'].map((channel, index) => {
        const tint = value => rgbBrandHex(rgb.map((entry, i) => i === index ? value : entry))
        return <label key={channel} className="bs-channel">
          <span>{channel}</span><input type="range" min="0" max="255" value={rgb[index]}
            style={{ '--bs-channel-start': tint(0), '--bs-channel-end': tint(255) }}
            onChange={event => change({ color: tint(Number(event.target.value)) })} />
          <output>{rgb[index]}</output>
        </label>
      })}
    </div>
    <div className="bs-color-footer">
      <div className="bs-icon-group" role="group" aria-label="Reordenar muestra">
        <button type="button" className="bs-icon" aria-label="Mover muestra hacia el inicio" title="Mover hacia el inicio" disabled={!canMoveBack} onClick={() => move(-1)}><ArrowLeft size={16} aria-hidden="true" /></button>
        <button type="button" className="bs-icon" aria-label="Mover muestra hacia el final" title="Mover hacia el final" disabled={!canMoveForward} onClick={() => move(1)}><ArrowRight size={16} aria-hidden="true" /></button>
      </div>
      {extra && <button type="button" className="bs-inline-action bs-inline-action--danger" onClick={remove}><Trash2 size={15} aria-hidden="true" />Quitar color</button>}
    </div>
  </div>
}

export const BrandPalette = memo(function BrandPalette({ palette, onEdit }) {
  const [selected, setSelected] = useState('primary')
  const [dragTarget, setDragTarget] = useState(null)
  const [clipboard, setClipboard] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const index = Math.max(0, palette.findIndex(({ id }) => id === selected))
  const swatch = palette[index]
  const extra = !['primary', 'secondary', 'accent', 'text', 'background'].includes(swatch.id)
  const edit = action => onEdit('palette', action)
  const patch = value => {
    if (Object.entries(value).every(([key, next]) => swatch[key] === next)) return
    edit(colors => colors.map(color => color.id === swatch.id ? { ...color, ...value } : color))
  }

  function add() {
    const id = `extra-${newId()}`
    edit(colors => [...colors, { id, name: 'Color adicional', color: swatch.color }])
    setSelected(id)
    setClipboard(null)
  }

  function reorder(moved, target) {
    edit(colors => reorderBrandPalette(colors, moved, target))
    setSelected(moved)
    setAnnouncement('Orden de la paleta actualizado.')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(swatch.color.toUpperCase())
      setClipboard(swatch.color)
      setAnnouncement(`${swatch.color.toUpperCase()} copiado.`)
    } catch {
      setAnnouncement('Copia el código desde el campo hexadecimal.')
    }
  }

  return <div className="bs-palette">
    <ul className="bs-swatches" aria-label="Muestras de color">
      {palette.map(({ id, name, color }) => <li key={id} className="bs-swatch" data-active={id === swatch.id || undefined}
        data-drop={dragTarget === id || undefined}
        onDragOver={event => {
          if (!event.dataTransfer.types.includes(swatchDragType)) return
          event.preventDefault()
          event.dataTransfer.dropEffect = 'move'
          setDragTarget(id)
        }}
        onDragLeave={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragTarget(null)
        }}
        onDrop={event => {
          const moved = event.dataTransfer.getData(swatchDragType)
          if (!moved) return
          event.preventDefault()
          setDragTarget(null)
          reorder(moved, id)
        }}>
        <button type="button" className="bs-swatch-select" aria-pressed={id === swatch.id} onClick={() => { setSelected(id); setClipboard(null) }}>
          <span className="bs-swatch-paint" style={{ backgroundColor: color }} />
          <span className="bs-swatch-caption"><strong>{name || 'Color adicional'}</strong><span>{color.toUpperCase()}</span></span>
        </button>
        <span className="bs-swatch-grip" title={`Arrastrar ${name}`} aria-hidden="true" draggable
          onDragStart={event => { event.dataTransfer.setData(swatchDragType, id); event.dataTransfer.effectAllowed = 'move' }}
          onDragEnd={() => setDragTarget(null)}><GripVertical size={16} /></span>
      </li>)}
      <li><button className="bs-swatch-add" type="button" onClick={add}><Plus size={21} strokeWidth={1.6} aria-hidden="true" />Agregar color</button></li>
    </ul>
    <ColorControls key={swatch.id} swatch={swatch} change={patch} copy={copy} copied={clipboard === swatch.color}
      move={direction => reorder(swatch.id, palette[index + direction].id)} canMoveBack={index > 0} canMoveForward={index < palette.length - 1}
      extra={extra} remove={() => { edit(colors => colors.filter(({ id }) => id !== swatch.id)); setSelected('primary') }} />
    <p className="rp-sr-only" role="status">{announcement}</p>
  </div>
})

function TypeNumber({ label, value, min, max, step = 1, unit, change }) {
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  return <label className="bs-field"><span>{label}</span><span className="bs-type-number">
    <input type="number" className="rp-input" value={text} min={min} max={max} step={step}
      onChange={event => {
        const next = event.target.value
        setText(next)
        if (next !== '' && Number(next) >= min && Number(next) <= max) change(Number(next))
      }}
      onBlur={() => {
        const next = text === '' ? value : Math.min(max, Math.max(min, Number(text)))
        change(next)
        setText(String(next))
      }} />
    {unit && <span aria-hidden="true">{unit}</span>}</span>
  </label>
}

export const BrandTypography = memo(function BrandTypography({ typography, onEdit }) {
  const [role, setRole] = useState('heading')
  const [query, setQuery] = useState('')
  const term = textSearch(useDeferredValue(query))
  const style = typography[role]
  const filtered = FONTS.filter(font => textSearch(`${font.label} ${font.category}`).includes(term))
  const patch = value => {
    if (Object.entries(value).every(([key, next]) => style[key] === next)) return
    onEdit('typography', roles => ({ ...roles, [role]: { ...roles[role], ...value } }))
  }
  const selectedFont = FONTS.find(font => font.id === style.font) || FONTS[0]
  return <div className="bs-typography">
    <div className="bs-type-roles" role="group" aria-label="Uso de la tipografía">
      {BRAND_TYPE_ROLES.map(({ id, label }) => <button type="button" className="bs-chip" key={id} aria-pressed={role === id} onClick={() => setRole(id)}>{label}</button>)}
    </div>
    <div className="bs-type-specimen">
      <div className="bs-type-letters" style={{ fontFamily: selectedFont.family, fontWeight: style.weight }}>Aa</div>
      <div className="bs-type-example"><strong>{selectedFont.label}</strong>
        <div style={{ fontFamily: selectedFont.family, fontSize: style.size, fontWeight: style.weight, lineHeight: style.leading }}>{phraseSample}</div>
        <span style={{ fontFamily: selectedFont.family, fontWeight: style.weight }}>{numberSample}</span>
      </div>
    </div>
    <div className="bs-type-values" key={role}>
      <TypeNumber label="Tamaño" value={style.size} min={10} max={80} unit="px" change={size => patch({ size })} />
      <label className="bs-field"><span>Peso</span><select className="rp-input" value={style.weight} onChange={event => patch({ weight: Number(event.target.value) })}>
        <option value={300}>Ligero</option><option value={400}>Regular</option><option value={500}>Medio</option>
        <option value={600}>Seminegrita</option><option value={650}>Seminegrita · 650</option><option value={700}>Negrita</option><option value={800}>Muy grueso</option>
      </select></label>
      <TypeNumber label="Interlineado" value={style.leading} min={.9} max={2.5} step={.01} unit="×" change={leading => patch({ leading })} />
    </div>
    <label className="bs-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label="Buscar tipografías" placeholder="Buscar tipografías" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <div className="bs-font-grid" aria-label="Fuentes disponibles" role="group">
      {filtered.map(font => <button type="button" className="bs-font" key={font.id} aria-pressed={font.id === style.font} onClick={() => patch({ font: font.id })}>
        <span className="bs-font-glyph" style={{ fontFamily: graphicFont(font.id), fontWeight: style.weight }}>Aa</span>
        <span><strong>{font.label}</strong><small>{font.category}</small></span>
        {font.id === style.font && <Check size={15} aria-hidden="true" />}
      </button>)}
    </div>
    {!filtered.length && <p className="bs-muted">No encontramos fuentes con ese nombre.</p>}
  </div>
})

const componentChoices = [
  { id: 'button', name: 'Botones', sample: 'Ver plato', options: [['solid', 'Relleno'], ['outline', 'Contorno'], ['text', 'Texto'], ['pill', 'Píldora']] },
  { id: 'card', name: 'Tarjeta de producto', options: [['filled', 'Con fondo'], ['outline', 'Con borde'], ['flat', 'Plana']] },
  { id: 'label', name: 'Etiquetas', sample: 'De la casa', options: [['tint', 'Suave'], ['outline', 'Contorno'], ['text', 'Texto']] },
  { id: 'availability', name: 'Disponibilidad', sample: 'Disponible', options: [['dot', 'Indicador'], ['tint', 'Fondo'], ['outline', 'Contorno']] },
  { id: 'divider', name: 'Separadores', options: [['solid', 'Continuo'], ['dashed', 'Discontinuo'], ['none', 'Sin línea']] },
  { id: 'price', name: 'Precios', sample: '$ 24.000', options: [['plain', 'Simple'], ['pill', 'Destacado'], ['underline', 'Subrayado']] },
]

export const BrandComponents = memo(function BrandComponents({ components, onEdit }) {
  const patch = (id, value) => {
    if (components[id] !== value) onEdit('components', current => ({ ...current, [id]: value }))
  }
  return <div className="bs-components">
    <div className="bs-component-sliders">
      {[['borderWidth', 'Grosor del borde', 5], ['radius', 'Redondez de las esquinas', 28]].map(([id, label, max]) =>
        <label className="bs-component-range" key={id}>
          <span>{label}<output>{components[id]} px</output></span>
          <input type="range" min="0" max={max} value={components[id]} onChange={event => patch(id, Number(event.target.value))} />
        </label>)}
    </div>
    {componentChoices.map(({ id, name, sample, options }) => <fieldset className="bs-component-choice" key={id}>
      <legend>{name}</legend>
      <div className="bs-component-options">
        {options.map(([value, label]) => <button type="button" className="bs-option" key={value} aria-pressed={components[id] === value} onClick={() => patch(id, value)}>
          <span className={`bs-option-sample bs-option-sample--${id}`} data-value={value} aria-hidden="true"
            style={{ '--bs-example-radius': `${components.radius}px`, '--bs-example-border': `${Math.max(1, components.borderWidth)}px` }}>{sample}</span>
          <span>{label}</span>
        </button>)}
      </div>
    </fieldset>)}
  </div>
})
