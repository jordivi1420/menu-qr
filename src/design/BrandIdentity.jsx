import { useCallback, useMemo, useRef, useState } from 'react'
import { AlertCircle, ArrowUpRight, Check, Circle, Eye, Image, Layers, LoaderCircle, Palette, Save, Shapes, Type } from 'lucide-react'
import { newId, readImageAsset } from '../menu-data.js'
import { DESIGN_EDITOR_PATH } from '../app-routes.js'
import { brandIdentity } from './brand-model.js'
import { BrandLogos, BrandMedia } from './BrandAssets.jsx'
import { BrandComponents, BrandPalette, BrandTypography } from './BrandStylePanels.jsx'
import BrandPreview from './BrandPreview.jsx'
import './brand-identity.css'

const sections = [
  { id: 'logos', name: 'Logotipos', title: 'Logotipos', icon: Shapes, description: 'Sube las versiones que utilizas sobre distintos fondos. Puedes arrastrar un archivo a cada espacio.' },
  { id: 'palette', name: 'Colores', title: 'Paleta de colores', icon: Palette, description: 'Edita una muestra o arrástrala para ordenar la paleta de tu editor.' },
  { id: 'typography', name: 'Tipografía', title: 'Sistema tipográfico', icon: Type, description: 'Elige qué fuente se utiliza en cada parte de la carta.' },
  { id: 'components', name: 'Componentes', title: 'Estilos de componentes', icon: Layers, description: 'Ajusta las superficies, los contornos y los elementos de la carta.' },
  { id: 'images', name: 'Multimedia', title: 'Biblioteca multimedia', icon: Image, description: 'Reutiliza estas imágenes en los diseños de tu restaurante.' },
]

function useStudioBrand(data) {
  const raw = data.designEditor?.brand
  const { logo, color } = data.restaurant
  const saved = useMemo(() => brandIdentity({ restaurant: { logo, color }, designEditor: { brand: raw } }), [raw, logo, color])
  const [edits, setEdits] = useState({})
  const [acknowledged, setAcknowledged] = useState(null)
  const base = acknowledged?.before === saved ? acknowledged.brand : saved
  const current = useRef(base)
  current.current = base
  const edit = useCallback((scope, action) => {
    setEdits(previous => {
      const value = previous[scope] ?? current.current[scope]
      const next = action(value)
      return next === value ? previous : { ...previous, [scope]: next }
    })
  }, [])

  function acknowledge(brand, submitted) {
    setAcknowledged({ before: saved, brand })
    setEdits(previous => Object.fromEntries(Object.entries(previous).filter(([scope, value]) => submitted[scope] !== value)))
  }

  return { brand: { ...base, ...edits }, edits, edit, acknowledge }
}

function useStudioUploads(edit) {
  const [uploads, setUploads] = useState({})
  const active = useRef(new Set())
  const upload = useCallback(async (files, slot) => {
    if (!files.length || active.current.has(slot)) return
    active.current.add(slot)
    const images = slot === 'images'
    const batch = images ? files : files.slice(0, 1)
    const errors = []
    const report = (done, working) => setUploads(current => ({ ...current, [slot]: { done, total: batch.length, working, errors: [...errors] } }))
    report(0, true)
    for (const [index, file] of batch.entries()) {
      try {
        const asset = {
          ...await readImageAsset(file, images ? { maximum: 1440, thumbnailSize: 360 } : { maximum: 720 }),
          id: newId(), name: file.name.slice(0, 120),
        }
        if (images) edit('images', current => [...current, asset])
        else edit('logos', current => ({ ...current, [slot]: asset }))
      } catch (error) {
        errors.push(images ? `${file.name}: ${error.message}` : error.message)
      }
      report(index + 1, index + 1 < batch.length)
    }
    active.current.delete(slot)
  }, [edit])

  return { uploads, upload, uploading: Object.values(uploads).some(progress => progress.working) }
}

function SaveStatus({ pending, mode, stored }) {
  const status = mode === 'saving' ? ['working', LoaderCircle, 'Guardando…']
    : mode === 'applying' ? ['working', LoaderCircle, 'Aplicando al borrador…']
      : mode === 'save-error' ? ['error', AlertCircle, 'Error al guardar']
        : mode === 'apply-error' ? ['error', AlertCircle, 'Error al aplicar']
          : pending ? ['pending', Circle, 'Cambios pendientes']
            : mode === 'applied' ? ['saved', Check, 'Identidad aplicada al borrador']
              : stored || mode === 'saved' ? ['saved', Check, 'Cambios guardados'] : ['ready', Circle, 'Sin cambios']
  const [tone, Icon, label] = status
  return <span className="bs-status" data-tone={tone} role="status">
    <Icon size={15} className={tone === 'working' ? 'bs-spinner' : undefined} aria-hidden="true" />{label}
  </span>
}

export default function BrandIdentity({ data, save, canApply, headingRef }) {
  const [section, setSection] = useState('logos')
  const [pane, setPane] = useState('configure')
  const [status, setStatus] = useState({ mode: 'ready' })
  const inFlight = useRef(false)
  const tabs = useRef([])
  const { brand, edits, edit, acknowledge } = useStudioBrand(data)
  const { uploads, upload, uploading } = useStudioUploads(edit)
  const { logos, palette, typography, components, images } = brand
  const primary = palette.find(({ id }) => id === 'primary').color
  const secondary = palette.find(({ id }) => id === 'secondary').color
  const accent = palette.find(({ id }) => id === 'accent').color
  const background = palette.find(({ id }) => id === 'background').color
  const text = palette.find(({ id }) => id === 'text').color
  const colors = useMemo(() => ({ primary, secondary, accent, background, text }), [primary, secondary, accent, background, text])
  const activeSection = sections.find(item => item.id === section)
  const pending = Object.keys(edits).length > 0
  const hasSavedBrand = Boolean(data.designEditor?.brand || status.mode === 'saved' || status.mode === 'applied')
  const busy = status.mode === 'saving' || status.mode === 'applying'

  const onEdit = useCallback((scope, action) => {
    setStatus(current => current.error || current.mode === 'applied' ? { mode: 'ready' } : current)
    edit(scope, action)
  }, [edit])

  function moveTab(event, index) {
    const offset = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? sections.length - 1
      : offset ? (index + offset + sections.length) % sections.length : null
    if (next === null) return
    event.preventDefault()
    setSection(sections[next].id)
    tabs.current[next]?.focus()
  }

  async function commit(apply = false) {
    if (inFlight.current || uploading || (apply ? !canApply || !hasSavedBrand || pending : !pending)) return
    inFlight.current = true
    setStatus({ mode: apply ? 'applying' : 'saving' })
    try {
      const applyIdentity = apply ? (await import('../graphic/graphic-model.js')).applySavedBrandToDraft : null
      let written
      await save(current => {
        if (applyIdentity) return applyIdentity(current)
        written = { ...current.designEditor?.brand, ...brandIdentity(current), ...edits }
        return { ...current, designEditor: { ...current.designEditor, brand: written } }
      }, apply ? 'Identidad aplicada al borrador.' : 'Identidad de marca guardada.', {
        waitForCommit: true,
        inlineFeedback: true,
        failureMessage: apply ? 'No se pudo actualizar el borrador. Vuelve a intentarlo.' : 'No se pudo guardar la identidad. Vuelve a intentarlo.',
      })
      if (written) acknowledge(written, edits)
      setStatus({ mode: apply ? 'applied' : 'saved' })
    } catch (error) {
      setStatus({ mode: apply ? 'apply-error' : 'save-error', error: error.message })
    } finally {
      inFlight.current = false
    }
  }

  return <div className="brand-studio">
    <header className="admin-page-header bs-header">
      <div><h1 ref={headingRef} tabIndex={-1}>Identidad de marca</h1><p>Prepara los recursos y estilos que usarás en tus cartas.</p></div>
      <div className="bs-header-actions">
        <SaveStatus pending={pending} mode={status.mode} stored={hasSavedBrand} />
        <div className="bs-save-buttons">
          {canApply && <button type="button" className="rp-button rp-secondary" disabled={busy || uploading || pending || !hasSavedBrand}
            onClick={() => commit(true)} title={pending || !hasSavedBrand ? 'Guarda la identidad para aplicarla al borrador' : 'Aplicar la identidad guardada al borrador'}>
            <Layers size={16} aria-hidden="true" /> Aplicar al borrador
          </button>}
          <button type="button" className="rp-button rp-primary" disabled={busy || uploading || !pending} onClick={() => commit()}>
            <Save size={16} aria-hidden="true" /> Guardar identidad
          </button>
        </div>
      </div>
    </header>
    {status.error && <p role="alert" className="bs-save-error"><AlertCircle size={17} aria-hidden="true" />{status.error}</p>}
    {status.mode === 'applied' && <div className="bs-applied"><span>Revisa el diseño y publícalo desde el editor cuando esté listo.</span>
      <a href={DESIGN_EDITOR_PATH}>Abrir editor <ArrowUpRight size={15} aria-hidden="true" /></a>
    </div>}

    <div className="bs-mobile-panes" role="group" aria-label="Área del estudio">
      <button type="button" className="bs-chip" aria-pressed={pane === 'configure'} onClick={() => setPane('configure')}><Layers size={16} aria-hidden="true" /> Recursos de marca</button>
      <button type="button" className="bs-chip" aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}><Eye size={16} aria-hidden="true" /> Vista previa</button>
    </div>
    <div className="bs-layout" data-pane={pane}>
      <div className="bs-configure">
        <div className="bs-tabs" role="tablist" aria-label="Recursos de identidad">
          {sections.map(({ id, name, icon: Icon }, index) => <button ref={button => { tabs.current[index] = button }} type="button" role="tab" key={id} id={`bs-tab-${id}`}
            aria-selected={section === id} aria-controls={`bs-panel-${id}`} tabIndex={section === id ? 0 : -1}
            onKeyDown={event => moveTab(event, index)} onClick={() => setSection(id)}>
            <Icon size={16} strokeWidth={1.75} aria-hidden="true" />{name}
          </button>)}
        </div>
        <section className="bs-section" role="tabpanel" id={`bs-panel-${section}`} aria-labelledby={`bs-tab-${section}`}>
          <div className="bs-section-title"><h2>{activeSection.title}</h2><p>{activeSection.description}</p></div>
          {section === 'logos' && <BrandLogos logos={logos} uploads={uploads} upload={upload} onEdit={onEdit} />}
          {section === 'palette' && <BrandPalette palette={palette} onEdit={onEdit} />}
          {section === 'typography' && <BrandTypography typography={typography} onEdit={onEdit} />}
          {section === 'components' && <BrandComponents components={components} onEdit={onEdit} />}
          {section === 'images' && <BrandMedia images={images} uploads={uploads} upload={upload} onEdit={onEdit} />}
        </section>
      </div>
      <BrandPreview restaurant={data.restaurant.name} dishes={data.dishes} categories={data.categories}
        logos={logos} colors={colors} typography={typography} components={components} />
    </div>
  </div>
}
