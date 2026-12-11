import { useMemo, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { SelectField, labelOptions } from './editor-controls.jsx'
import { FEATURED_FOOD_ART, FOOD_ART_GROUPS, FOOD_ART_STYLES } from './food-art.js'
import './food-art-library.css'

const elementMime = 'application/x-menuqr-object'
const pickers = [
  ['Gastronomía', 'Todas las cocinas', FOOD_ART_GROUPS],
  ['Estilo de ilustración', 'Todos los estilos', FOOD_ART_STYLES],
]

function FoodArtTile({ entry, insert, ink, eager }) {
  const { name, src, thumbnail, inkArtwork } = entry
  const label = `Insertar ilustración de ${name}`
  const item = {
    type: 'image',
    name,
    width: 176,
    height: 176,
    props: { src, alt: '', fit: 'contain', ...(inkArtwork && { inkArtwork: true }) },
    style: { objectFit: 'contain', ...(inkArtwork && ink && { tint: ink }) },
  }
  return <button type="button" className="ge-food-tile" aria-label={label} title={name} draggable
    onDragStart={(event) => {
      event.dataTransfer.setData(elementMime, JSON.stringify(item))
      event.dataTransfer.effectAllowed = 'copy'
    }}
    onClick={() => insert(item, undefined, true)}>
    <span className="ge-food-artwork" aria-hidden="true"><img src={thumbnail} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" width="104" height="104" draggable="false" /></span>
    <span className="ge-food-name">{name}</span>
  </button>
}

export default function FoodArtLibrary({ data, insert, results, preview, full, onBrowse }) {
  const [group, setGroup] = useState('')
  const [style, setStyle] = useState('')
  const artwork = useMemo(() => {
    if (preview) return FEATURED_FOOD_ART
    if (!full) return results
    return results.filter((entry) => (!group || entry.group === group) && (!style || entry.style === style))
  }, [full, group, preview, results, style])
  const design = data.designEditor?.graphicDraft || data.design?.graphicDocument
  const ink = design?.appearance?.ink
  const values = [group, style]
  const changes = [setGroup, setStyle]
  return <section className={`ge-food-library${preview ? ' ge-food-library--preview' : ''}`} aria-label="Ilustraciones de comida">
    <header className="ge-food-heading">
      <h3>Ilustraciones de comida</h3>
      {preview && <button type="button" aria-label="Ver todas las ilustraciones de comida" onClick={onBrowse}>Ver todas <ArrowRight size={13} aria-hidden="true" /></button>}
    </header>
    {full && <>
      <div className="ge-food-filters">{pickers.map(([label, all, options], index) =>
        <SelectField key={label} label={label} value={values[index]} change={changes[index]} options={labelOptions([['', all], ...options.map((option) => [option, option])])} />,
      )}</div>
      <p className="ge-food-count" role="status">{artwork.length} {artwork.length === 1 ? 'ilustración' : 'ilustraciones'}</p>
    </>}
    {artwork.length ? <div className="ge-food-grid">{artwork.map((entry, index) =>
      <FoodArtTile key={entry.id} entry={entry} insert={insert} ink={ink} eager={index < 6} />,
    )}</div> : <p className="ge-muted">Prueba con otro nombre, cocina o estilo.</p>}
  </section>
}
