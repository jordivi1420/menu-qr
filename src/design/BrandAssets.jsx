import { memo, useDeferredValue, useEffect, useRef, useState } from 'react'
import { Check, Expand, Image, ImagePlus, LoaderCircle, Pencil, Search, Trash2, UploadCloud, X } from 'lucide-react'
import { BRAND_LOGOS } from './brand-model.js'
import BrandAssetImage from './BrandAssetImage.jsx'

const acceptedImages = 'image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp'
const assetSearch = value => value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLocaleLowerCase('es')
const imageSize = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 })

function fileDetails(asset, dimensions) {
  const { width, height } = asset.width ? asset : dimensions || {}
  return [
    asset.format,
    width && height ? `${width} × ${height} px` : '',
    asset.bytes ? asset.bytes >= 1048576 ? `${imageSize.format(asset.bytes / 1048576)} MB` : `${imageSize.format(asset.bytes / 1024)} KB` : '',
  ].filter(Boolean).join(' · ')
}

export function useDropZone(onFiles, disabled) {
  const [dragging, setDragging] = useState(false)
  return {
    'data-dragging': dragging || undefined,
    onDragOver(event) {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
      if (!disabled) setDragging(true)
    },
    onDragLeave(event) {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false)
    },
    onDrop(event) {
      if (!event.dataTransfer.files.length) return
      event.preventDefault()
      setDragging(false)
      if (!disabled) onFiles(Array.from(event.dataTransfer.files))
    },
  }
}

function fileSelection(event, onFiles) {
  const files = Array.from(event.currentTarget.files)
  event.currentTarget.value = ''
  if (files.length) onFiles(files)
}

function UploadFeedback({ progress, label }) {
  return <>
    {progress?.working && <div className="bs-upload-progress" role="status">
      <LoaderCircle size={15} className="bs-spinner" aria-hidden="true" />
      <span>{label}</span>
      {progress.total > 1 && <progress max={progress.total} value={progress.done} aria-label="Imágenes preparadas" />}
    </div>}
    {progress?.errors?.length > 0 && <ul className="bs-upload-errors" role="alert">{progress.errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
  </>
}

const BrandLogoCard = memo(function BrandLogoCard({ role, asset, progress, upload, onEdit }) {
  const input = useRef(null)
  const [measured, setMeasured] = useState(null)
  const choose = files => upload(files, role.id)
  const drop = useDropZone(choose, progress?.working)
  const description = asset && fileDetails(asset, measured?.src === asset.src ? measured : null)
  return <article className="bs-logo">
    <div className="bs-logo-stage" data-slot={role.id} {...drop}>
      <input ref={input} type="file" accept={acceptedImages} aria-label={`Archivo de logotipo ${role.label.toLowerCase()}`} className="rp-sr-only" tabIndex={-1}
        onChange={event => fileSelection(event, choose)} />
      {asset
        ? <BrandAssetImage key={asset.src} src={asset.src} loading="eager" alt={`Logotipo ${role.label.toLowerCase()}`}
          onLoad={event => setMeasured({ src: asset.src, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />
        : <button type="button" className="bs-logo-empty" disabled={progress?.working} onClick={() => input.current.click()}
          aria-label={`Subir logotipo ${role.label.toLowerCase()}`}><ImagePlus size={23} strokeWidth={1.55} aria-hidden="true" />Subir logotipo</button>}
    </div>
    <div className="bs-logo-info">
      <div><h3>{role.label}</h3><p>{description || 'Sin archivo'}</p></div>
      {asset && <div className="bs-icon-group">
        <button type="button" className="bs-icon" disabled={progress?.working} onClick={() => input.current.click()} aria-label={`Reemplazar logotipo ${role.label.toLowerCase()}`} title="Reemplazar"><UploadCloud size={17} aria-hidden="true" /></button>
        <button type="button" className="bs-icon bs-icon--danger" disabled={progress?.working} onClick={() => onEdit('logos', logos => ({ ...logos, [role.id]: null }))}
          aria-label={`Quitar logotipo ${role.label.toLowerCase()}`} title="Quitar"><Trash2 size={16} aria-hidden="true" /></button>
      </div>}
    </div>
    <UploadFeedback progress={progress} label="Preparando logotipo…" />
  </article>
})

export const BrandLogos = memo(function BrandLogos({ logos, upload, uploads, onEdit }) {
  return <div className="bs-logo-grid">{BRAND_LOGOS.map(role =>
    <BrandLogoCard key={role.id} role={role} asset={logos[role.id]} progress={uploads[role.id]} upload={upload} onEdit={onEdit} />,
  )}</div>
})

const MediaCard = memo(function MediaCard({ asset, open, onEdit }) {
  const [renaming, setRenaming] = useState(false)
  const nameInput = useRef(null)
  const details = fileDetails(asset)

  function rename(event) {
    event.preventDefault()
    const name = nameInput.current.value.trim()
    if (!name) {
      nameInput.current.focus()
      return
    }
    onEdit('images', images => images.map(image => image.id === asset.id ? { ...image, name } : image))
    setRenaming(false)
  }

  return <article className="bs-media-card">
    <button type="button" className="bs-media-image" aria-label={`Ampliar ${asset.name}`} onClick={() => open(asset.id)}>
      <BrandAssetImage src={asset.thumbnail || asset.src} fallback={asset.thumbnail ? asset.src : undefined} alt="" />
      <span className="bs-media-zoom"><Expand size={15} aria-hidden="true" /></span>
    </button>
    {renaming ? <form className="bs-media-rename" onSubmit={rename}>
      <input ref={nameInput} autoFocus className="rp-input" defaultValue={asset.name} required maxLength={120} aria-label="Nombre del recurso" />
      <button type="submit" className="bs-icon" aria-label="Confirmar nombre"><Check size={16} aria-hidden="true" /></button>
      <button type="button" className="bs-icon" aria-label="Cancelar cambio de nombre" onClick={() => setRenaming(false)}><X size={16} aria-hidden="true" /></button>
    </form> : <div className="bs-media-info">
      <div><h3 title={asset.name}>{asset.name}</h3>{details && <p>{details}</p>}</div>
      <div className="bs-icon-group">
        <button type="button" className="bs-icon" aria-label={`Renombrar ${asset.name}`} title="Renombrar" onClick={() => setRenaming(true)}><Pencil size={15} aria-hidden="true" /></button>
        <button type="button" className="bs-icon bs-icon--danger" aria-label={`Quitar ${asset.name}`} title="Quitar" onClick={() => onEdit('images', images => images.filter(({ id }) => id !== asset.id))}><Trash2 size={16} aria-hidden="true" /></button>
      </div>
    </div>}
  </article>
})

function MediaInspect({ asset, close }) {
  const dialog = useRef(null)
  const [dimensions, setDimensions] = useState(null)
  const [errored, setErrored] = useState(false)
  useEffect(() => {
    const element = dialog.current
    if (!element.open) element.showModal()
  }, [])
  return <dialog ref={dialog} className="bs-media-dialog" aria-labelledby="bs-media-title" onClose={close}
    onClick={event => { if (event.target === event.currentTarget) dialog.current.close() }}>
    <div>
      <div className="bs-media-dialog-heading">
        <div><h2 id="bs-media-title">{asset.name}</h2><p>{fileDetails(asset, dimensions)}</p></div>
        <button className="bs-icon" type="button" autoFocus aria-label="Cerrar imagen" onClick={() => dialog.current.close()}><X size={20} aria-hidden="true" /></button>
      </div>
      {errored ? <p className="bs-media-unavailable" role="alert">No se pudo abrir esta imagen.</p>
        : <BrandAssetImage src={asset.src} loading="eager" alt={asset.name} onError={() => setErrored(true)}
          onLoad={event => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />}
    </div>
  </dialog>
}

export const BrandMedia = memo(function BrandMedia({ images, upload, uploads, onEdit }) {
  const input = useRef(null)
  const [query, setQuery] = useState('')
  const [format, setFormat] = useState('')
  const [active, setActive] = useState(null)
  const deferredQuery = useDeferredValue(query)
  const formats = [...new Set(images.map(asset => asset.format).filter(Boolean))].sort()
  const filtered = images.filter(asset => (!format || asset.format === format) && assetSearch(asset.name).includes(assetSearch(deferredQuery)))
  const enlarged = images.find(asset => asset.id === active)
  const progress = uploads.images
  const choose = files => upload(files, 'images')
  const drop = useDropZone(choose, progress?.working)

  return <div className="bs-media">
    <div className="bs-upload-zone" {...drop}>
      <UploadCloud size={25} strokeWidth={1.6} aria-hidden="true" />
      <div><strong>Arrastra tus imágenes aquí</strong><p>JPG, PNG, WebP, AVIF, GIF o BMP · Hasta 12 MB por archivo</p></div>
      <input ref={input} className="rp-sr-only" type="file" tabIndex={-1} multiple accept={acceptedImages} aria-label="Archivos de la biblioteca de marca" onChange={event => fileSelection(event, choose)} />
      <button type="button" className="rp-button rp-secondary" onClick={() => input.current.click()} disabled={progress?.working}><ImagePlus size={16} aria-hidden="true" />Subir imágenes</button>
    </div>
    <UploadFeedback progress={progress} label={`Preparando imágenes · ${progress?.done || 0} de ${progress?.total || 0}`} />
    {images.length > 0 && <div className="bs-media-filters">
      <label className="bs-search"><Search size={17} aria-hidden="true" /><input type="search" placeholder="Buscar imágenes" aria-label="Buscar imágenes" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <select className="rp-input" aria-label="Filtrar por formato" value={format} onChange={event => setFormat(event.target.value)}>
        <option value="">Todos los formatos</option>
        {formats.map(type => <option key={type}>{type}</option>)}
      </select>
    </div>}
    {filtered.length > 0 ? <div className="bs-media-grid">{filtered.map(asset => <MediaCard key={asset.id} asset={asset} open={setActive} onEdit={onEdit} />)}</div>
      : <div className="bs-empty"><Image size={25} strokeWidth={1.5} aria-hidden="true" /><p>{images.length ? 'No hay imágenes que coincidan.' : 'Tu biblioteca está vacía.'}</p></div>}
    {enlarged && <MediaInspect key={enlarged.id} asset={enlarged} close={() => setActive(null)} />}
  </div>
})
