import { useMemo, useRef, useState } from 'react'
import { AlertCircle, ArrowUpRight, Check, Circle, Copy, Eye, ImagePlus, LoaderCircle, Palette, Pipette, Save, Store, Trash2 } from 'lucide-react'
import BrandAssetImage from '../design/BrandAssetImage.jsx'
import { useDropZone } from '../design/BrandAssets.jsx'
import BrandPreview from '../design/BrandPreview.jsx'
import { brandColorMap, brandHex, brandOnColor, readBrandIdentity } from '../design/brand-model.js'
import { readImageAsset } from '../menu-data.js'
import { BrandMark } from '../shared.jsx'
import '../design/brand-identity.css'
import './restaurant-profile.css'

const acceptedImages = 'image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp'
const profilePreview = readBrandIdentity(null)
const previewColors = brandColorMap(profilePreview.palette)
const previewMark = <span className="restaurant-preview-mark"><BrandMark size={31} /></span>

function LogoField({ asset, busy, processing, error, upload, remove }) {
  const input = useRef(null)
  const [measurement, setMeasurement] = useState(null)
  const drop = useDropZone(upload, busy || processing)
  const dimensions = asset && measurement?.src === asset.src ? `${measurement.width} × ${measurement.height} px` : ''
  const description = asset && [asset.format, dimensions].filter(Boolean).join(' · ')

  return <section className="restaurant-profile-resource" aria-labelledby="restaurant-logo-title">
    <h3 id="restaurant-logo-title">Logotipo</h3>
    <div className="restaurant-logo-stage" {...drop}>
      <input id="restaurant-logo" ref={input} className="rp-sr-only" tabIndex={-1} type="file" accept={acceptedImages}
        aria-label="Archivo de logotipo" onChange={event => {
          const files = Array.from(event.currentTarget.files)
          event.currentTarget.value = ''
          upload(files)
        }} />
      {asset ? <BrandAssetImage key={asset.src} src={asset.src} alt="Logotipo del restaurante" loading="eager"
        onLoad={event => setMeasurement({ src: asset.src, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />
        : <div className="restaurant-logo-placeholder"><BrandMark size={43} /><span>Arrastra aquí tu logotipo</span></div>}
    </div>
    <div className="restaurant-logo-actions">
      <button type="button" className="rp-button rp-secondary" disabled={busy || processing} onClick={() => input.current?.click()}>
        {processing ? <LoaderCircle size={17} className="bs-spinner" aria-hidden="true" /> : <ImagePlus size={17} aria-hidden="true" />}
        {processing ? 'Procesando…' : asset ? 'Cambiar logo' : 'Subir logo'}
      </button>
      {asset && <button type="button" className="bs-icon bs-icon--danger" disabled={busy || processing} onClick={remove}
        aria-label="Quitar logotipo" title="Quitar logotipo"><Trash2 size={17} aria-hidden="true" /></button>}
    </div>
    {error ? <p className="rp-field-error" role="alert">{error}</p>
      : processing ? <p className="rp-field-hint" role="status">Preparando el logotipo</p>
        : <p className="rp-field-hint">{asset ? description || 'Logotipo actual' : 'JPG, PNG, WebP, AVIF, GIF o BMP'}</p>}
  </section>
}

function BaseColorField({ color, raw, invalid, onChange, onBlur, onPick }) {
  const [clipboard, setClipboard] = useState(null)
  const hex = color.toUpperCase()
  const copied = clipboard?.color === color && clipboard.copied

  async function copyColor() {
    try {
      await navigator.clipboard.writeText(hex)
      setClipboard({ color, copied: true })
    } catch { setClipboard({ color, copied: false }) }
  }

  return <section className="restaurant-profile-resource" aria-labelledby="restaurant-base-color-title">
    <h3 id="restaurant-base-color-title">Color base</h3>
    <label className="restaurant-color-swatch" style={{ background: color, color: brandOnColor(color) }}>
      <span className="restaurant-color-swatch-value" aria-hidden="true">Cambiar color</span>
      <span className="restaurant-color-swatch-picker" aria-hidden="true"><Pipette size={18} /></span>
      <input id="restaurant-color" type="color" aria-label="Selector de color base" value={color} onChange={event => onPick(event.target.value)} />
    </label>
    <div className="rp-field restaurant-color-field">
      <label htmlFor="restaurant-hex">Código hexadecimal</label>
      <div className="restaurant-color-entry">
        <input id="restaurant-hex" name="hex" className="rp-input bs-hex" value={raw ?? hex} autoComplete="off" spellCheck={false} maxLength={7}
          aria-invalid={invalid || undefined} aria-describedby={invalid ? 'restaurant-color-error' : 'restaurant-color-hint'}
          onChange={event => onChange(event.target.value)} onBlur={onBlur} />
        <button type="button" className="bs-icon" aria-label="Copiar código hexadecimal" title="Copiar código hexadecimal" onClick={copyColor}>
          {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        </button>
      </div>
    </div>
    {invalid && <p className="rp-field-error" id="restaurant-color-error" role="alert">Escribe un código válido, como #A44730.</p>}
    <p className="rp-field-hint" id="restaurant-color-hint">Cada plantilla puede usar sus propios colores.</p>
    {clipboard?.color === color && <p className={copied ? 'rp-sr-only' : 'rp-field-hint'} role="status">
      {copied ? 'Código copiado.' : 'Puedes copiar el código desde el campo hexadecimal.'}
    </p>}
  </section>
}

export default function RestaurantProfileSettings({ data, save, title, description, headingRef, brandHref, onOpenBrand, publicationAction }) {
  const { restaurant, dishes, categories } = data
  const [pane, setPane] = useState('configure')
  const [edits, setEdits] = useState({})
  const [acknowledged, setAcknowledged] = useState(null)
  const [hex, setHex] = useState(null)
  const [nameInvalid, setNameInvalid] = useState(false)
  const [hexInvalid, setHexInvalid] = useState(false)
  const [logoState, setLogoState] = useState({ processing: false, error: '' })
  const [status, setStatus] = useState({ tone: 'ready' })
  const form = useRef(null)
  const readingLogo = useRef(false)
  const saving = useRef(false)

  const checkpoint = acknowledged?.before === restaurant ? acknowledged.patch : null
  const saved = { ...restaurant, ...checkpoint }
  const savedColor = brandHex(saved.color) || previewColors.primary
  const name = edits.name ?? saved.name ?? ''
  const logo = Object.hasOwn(edits, 'logo') ? edits.logo : saved.logo || null
  const color = edits.color ?? savedColor
  const validColor = hex === null ? color : brandHex(hex)
  const patch = {
    ...(name.trim() !== (saved.name || '').trim() && { name: name.trim() }),
    ...(logo !== (saved.logo || null) && { logo }),
    ...(validColor && validColor !== savedColor && { color: validColor }),
  }
  const dirty = Object.keys(patch).length > 0 || !validColor
  const busy = status.tone === 'working'
  const colors = useMemo(() => ({ ...previewColors, primary: color }), [color])
  const logos = useMemo(() => readBrandIdentity(null, { logo }).logos, [logo])

  function change(field, value) {
    setEdits(current => ({ ...current, [field]: value }))
    setStatus({ tone: 'ready' })
  }

  function pickColor(value) {
    change('color', value)
    setHex(null)
    setHexInvalid(false)
  }

  function typeHex(value) {
    setHex(value)
    setHexInvalid(false)
    setStatus({ tone: 'ready' })
    if (/^#?[a-f\d]{6}$/i.test(value.trim())) change('color', brandHex(value))
  }

  function finalizeHex() {
    if (hex === null) return
    if (validColor) pickColor(validColor)
    else setHexInvalid(true)
  }

  async function uploadLogo(files) {
    if (!files.length || readingLogo.current || saving.current) return
    readingLogo.current = true
    setLogoState({ processing: true, error: '' })
    try {
      const { src } = await readImageAsset(files[0], { maximum: 360 })
      change('logo', src)
      setLogoState({ processing: false, error: '' })
    } catch (error) {
      setLogoState({ processing: false, error: error.message || 'No se pudo abrir el logotipo.' })
    } finally { readingLogo.current = false }
  }

  function removeLogo() {
    change('logo', null)
    setLogoState({ processing: false, error: '' })
  }

  function reset() {
    setEdits({})
    setHex(null)
    setNameInvalid(false)
    setHexInvalid(false)
    setLogoState({ processing: false, error: '' })
    setStatus({ tone: 'ready' })
  }

  async function submit(event) {
    event.preventDefault()
    if (saving.current || readingLogo.current) return
    if (!name.trim() || !validColor) {
      setNameInvalid(!name.trim())
      setHexInvalid(!validColor)
      setPane('configure')
      requestAnimationFrame(() => form.current?.elements.namedItem(!name.trim() ? 'name' : 'hex')?.focus())
      return
    }
    if (!Object.keys(patch).length) return

    saving.current = true
    setStatus({ tone: 'working' })
    try {
      await save(current => ({ ...current, restaurant: { ...current.restaurant, ...patch } }), 'Datos del restaurante guardados.', {
        waitForCommit: true, inlineFeedback: true, failureMessage: 'No se pudieron guardar los datos del restaurante. Vuelve a intentarlo.',
      })
      setAcknowledged({ before: restaurant, patch: { ...checkpoint, ...patch } })
      reset()
      setStatus({ tone: 'saved' })
    } catch (error) { setStatus({ tone: 'error', message: error.message }) }
    finally { saving.current = false }
  }

  const [tone, StatusIcon, statusText] = busy ? ['working', LoaderCircle, 'Guardando…']
    : status.tone === 'error' ? ['error', AlertCircle, 'Error al guardar']
      : dirty ? ['pending', Circle, 'Cambios pendientes']
        : status.tone === 'saved' ? ['saved', Check, 'Cambios guardados'] : ['ready', Circle, 'Sin cambios']

  return <form ref={form} className="brand-studio restaurant-profile" noValidate onSubmit={submit}>
    <header className="admin-page-header bs-header">
      <div><h1 ref={headingRef} tabIndex={-1}>{title}</h1><p>{description}</p></div>
      <div className="bs-header-actions">
        <span className="bs-status" data-tone={tone} role="status">
          <StatusIcon size={15} className={busy ? 'bs-spinner' : undefined} aria-hidden="true" />{statusText}
        </span>
        <div className="bs-save-buttons">
          {publicationAction && <span className="restaurant-profile-publication">{publicationAction}</span>}
          {dirty && <button type="button" className="rp-button rp-text-button" onClick={reset} disabled={busy || logoState.processing}>Descartar cambios</button>}
          <button type="submit" className="rp-button rp-primary" disabled={busy || logoState.processing || !dirty}>
            <Save size={17} aria-hidden="true" />Guardar cambios
          </button>
        </div>
      </div>
    </header>
    {status.message && <p className="bs-save-error" role="alert"><AlertCircle size={17} aria-hidden="true" />{status.message}</p>}

    <div className="bs-mobile-panes" role="group" aria-label="Vista de información del restaurante">
      <button className="bs-chip" type="button" aria-pressed={pane === 'configure'} onClick={() => setPane('configure')}><Store size={16} aria-hidden="true" />Datos del restaurante</button>
      <button className="bs-chip" type="button" aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}><Eye size={16} aria-hidden="true" />Vista previa</button>
    </div>
    <div className="bs-layout" data-pane={pane}>
      <div className="bs-configure">
        <fieldset className="bs-section restaurant-profile-fields" disabled={busy} aria-labelledby="restaurant-profile-title">
          <div className="restaurant-profile-heading">
            <span className="admin-section-icon"><Store size={20} strokeWidth={1.75} aria-hidden="true" /></span>
            <h2 id="restaurant-profile-title">Datos de la carta</h2>
          </div>
          <div className="rp-field restaurant-profile-name">
            <label htmlFor="restaurant-name">Nombre del restaurante</label>
            <input id="restaurant-name" className="rp-input" name="name" required maxLength={60} value={name}
              aria-invalid={nameInvalid || undefined} aria-describedby={nameInvalid ? 'restaurant-name-error' : undefined}
              onChange={event => { change('name', event.target.value); setNameInvalid(false) }} />
            {nameInvalid && <p className="rp-field-error" id="restaurant-name-error" role="alert">Escribe el nombre del restaurante.</p>}
          </div>
          <div className="restaurant-profile-resources">
            <LogoField asset={logos.primary} busy={busy} {...logoState} upload={uploadLogo} remove={removeLogo} />
            <BaseColorField color={color} raw={hex} invalid={hexInvalid} onPick={pickColor} onChange={typeHex} onBlur={finalizeHex} />
          </div>
        </fieldset>
        {brandHref && <div className="restaurant-profile-brand">
          <Palette size={18} strokeWidth={1.75} aria-hidden="true" />
          <p>Paletas, tipografías y versiones del logotipo</p>
          <a href={brandHref} onClick={event => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onOpenBrand()
          }}>Identidad de marca<ArrowUpRight size={15} aria-hidden="true" /></a>
        </div>}
      </div>
      <BrandPreview restaurant={name.trim() || 'Nombre del restaurante'} dishes={dishes} categories={categories}
        logos={logos} colors={colors} typography={profilePreview.typography} components={profilePreview.components} fallbackMark={previewMark} />
    </div>
  </form>
}
