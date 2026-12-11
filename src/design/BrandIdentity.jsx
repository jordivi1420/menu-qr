import { useRef, useState } from 'react'
import { ArrowRight, Check, ChevronDown, ImagePlus, Plus, Trash2, UploadCloud } from 'lucide-react'
import { newId, readImage } from '../menu-data.js'
import { BrandMark } from '../shared.jsx'
import { resolveMenuTheme, TEMPLATE_FONTS } from '../template-registry.js'
import { getBrand } from './design-model.js'
import './brand-identity.css'

const fonts = Object.values(TEMPLATE_FONTS)
const buttonStyles = [
  { value: 'solid', label: 'Relleno' },
  { value: 'outline', label: 'Contorno' },
  { value: 'text', label: 'Texto' },
  { value: 'pill', label: 'Redondeado' },
]

function BrandLogo({ logo, size }) {
  return logo ? <img src={logo} alt="Logotipo de marca" /> : <BrandMark size={size} />
}

function BrandSection({ id, title, description, children }) {
  return (
    <section className="brand-kit__section" aria-labelledby={id}>
      <div className="brand-kit__section-title">
        <h2 id={id}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      <div className="brand-kit__section-body">{children}</div>
    </section>
  )
}

function BrandPreview({ brand, data, image }) {
  const primary = brand.colors[0] || data.restaurant.color
  const { variables } = resolveMenuTheme(data, undefined, { primary, secondary: brand.colors[1], font: brand.primaryFont }, { background: '#ffffff' })
  const previewStyle = {
    '--specimen-color': variables['--theme-primary'],
    '--specimen-secondary': variables['--theme-secondary'],
    '--specimen-on-color': variables['--theme-on-primary'],
    '--specimen-heading': TEMPLATE_FONTS[brand.primaryFont]?.family,
    '--specimen-body': TEMPLATE_FONTS[brand.secondaryFont]?.family,
  }
  return (
    <aside className="brand-kit__preview" aria-labelledby="brand-preview-title">
      <div className="brand-kit__preview-heading">
        <h2 id="brand-preview-title">Vista previa</h2>
        <p>Así se combinan tus recursos en una carta.</p>
      </div>
      <div className="brand-kit__specimen" style={previewStyle}>
        {image && <img className="brand-kit__specimen-image" src={image.src} alt={image.name} />}
        <div className="brand-kit__specimen-body">
          <div className="brand-kit__specimen-logo"><BrandLogo logo={brand.logo} size={32} /></div>
          <strong>{data.restaurant.name}</strong>
          <p>Carta del restaurante</p>
          <span className={`brand-kit__specimen-button brand-kit__specimen-button--${brand.buttonStyle}`} aria-hidden="true">
            Ver carta <ArrowRight size={15} strokeWidth={1.75} />
          </span>
          {brand.colors.length > 0 && <div className="brand-kit__specimen-palette" aria-label="Paleta de marca">
            {brand.colors.map((color, index) => <span key={index} style={{ backgroundColor: color }} title={color.toUpperCase()} />)}
          </div>}
        </div>
      </div>
    </aside>
  )
}

export default function BrandIdentity({ data, save }) {
  const [brand, setBrand] = useState(() => getBrand(data))
  const [loading, setLoading] = useState('')
  const [error, setError] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [saved, setSaved] = useState(null)
  const [previewImageId, setPreviewImageId] = useState(null)
  const logoInput = useRef(null)
  const imagesInput = useRef(null)
  const previewImage = brand.images.find(({ id }) => id === previewImageId) || brand.images[0]

  function change(key, value) {
    setSaved(null)
    setBrand((current) => ({ ...current, [key]: value }))
  }

  async function upload(files, type) {
    if (!files.length || loading) return
    setSaved(null)
    setLoading(type)
    setError(null)
    try {
      if (type === 'logo') {
        change('logo', await readImage(files[0], { logo: true }))
      } else {
        const images = []
        for (const file of files) images.push({ id: newId(), name: file.name, src: await readImage(file) })
        setBrand((current) => ({ ...current, images: [...current.images, ...images] }))
      }
    } catch (imageError) {
      setError({ type, message: imageError.message })
    } finally {
      setLoading('')
    }
  }

  function chooseFiles(event, type) {
    const files = Array.from(event.currentTarget.files)
    event.currentTarget.value = ''
    upload(files, type)
  }

  function submit(event) {
    event.preventDefault()
    if (loading) return
    const result = save((latest) => ({ ...latest, designEditor: { ...latest.designEditor, brand } }), 'Identidad de marca guardada.')
    setSaved(result === false ? 'error' : 'success')
  }

  return (
    <form className="brand-kit" onSubmit={submit}>
      <div className="brand-kit__layout">
        <div className="brand-kit__workspace">
          <BrandSection id="brand-logo-title" title="Logotipo" description="Disponible en el editor de cartas.">
            <div className="brand-kit__logo-row">
              <div className="brand-kit__logo"><BrandLogo logo={brand.logo} size={38} /></div>
              <div className="brand-kit__logo-controls">
                <div className="brand-kit__actions">
                  <input ref={logoInput} type="file" className="rp-sr-only" tabIndex={-1} aria-label="Archivo de logotipo de marca" accept="image/*" onChange={(event) => chooseFiles(event, 'logo')} />
                  <button type="button" className="rp-button rp-secondary" disabled={Boolean(loading)} onClick={() => logoInput.current.click()}>
                    <ImagePlus size={16} aria-hidden="true" /> {brand.logo ? 'Cambiar logotipo' : 'Subir logotipo'}
                  </button>
                  {brand.logo && <button type="button" className="rp-button rp-text-button" disabled={Boolean(loading)} onClick={() => change('logo', null)}>Quitar</button>}
                </div>
                {loading === 'logo' && <p role="status">Preparando el logotipo…</p>}
                {error?.type === 'logo' && <p role="alert" className="rp-field-error">{error.message}</p>}
              </div>
            </div>
          </BrandSection>

          <BrandSection id="brand-palette-title" title="Paleta de colores" description="El primer color es el acento de la vista previa.">
            {brand.colors.length > 0 && <div className="brand-kit__swatches">
              {brand.colors.map((color, index) => (
                <div className="brand-kit__swatch" key={index}>
                  <label>
                    <input type="color" aria-label={`Color de marca ${index + 1}`} value={color}
                      onChange={(event) => change('colors', brand.colors.map((item, i) => i === index ? event.target.value : item))} />
                    <span aria-hidden="true">{color.toUpperCase()}</span>
                  </label>
                  <button type="button" className="rp-icon-button" aria-label={`Quitar color ${index + 1}`}
                    onClick={() => change('colors', brand.colors.filter((_, i) => i !== index))}><Trash2 size={15} aria-hidden="true" /></button>
                </div>
              ))}
            </div>}
            <button type="button" className="rp-button rp-secondary" onClick={() => change('colors', [...brand.colors, data.restaurant.color || '#15875c'])}>
              <Plus size={16} aria-hidden="true" /> Agregar color
            </button>
          </BrandSection>

          <BrandSection id="brand-type-title" title="Tipografías">
            <div className="brand-kit__type">
              <label className="rp-field">
                <span>Títulos</span>
                <span className="brand-kit__select">
                  <select value={brand.primaryFont} onChange={(event) => change('primaryFont', event.target.value)}>
                    {fonts.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </span>
              </label>
              <label className="rp-field">
                <span>Texto</span>
                <span className="brand-kit__select">
                  <select value={brand.secondaryFont} onChange={(event) => change('secondaryFont', event.target.value)}>
                    {fonts.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </span>
              </label>
            </div>
          </BrandSection>

          <BrandSection id="brand-button-title" title="Estilos de componentes">
            <fieldset className="brand-kit__components">
              <legend>Botones de la carta</legend>
              <div className="brand-kit__buttons">
                {buttonStyles.map(({ value, label }) => <label key={value} className="brand-kit__button-choice">
                  <input className="rp-sr-only" name="brand-button-style" type="radio" value={value} checked={brand.buttonStyle === value}
                    onChange={() => change('buttonStyle', value)} />
                  <span className={`brand-kit__button-sample brand-kit__button-sample--${value}`} aria-hidden="true">Aa</span>
                  <span>{label}</span>
                </label>)}
              </div>
            </fieldset>
          </BrandSection>

          <BrandSection id="brand-images-title" title="Imágenes corporativas"
            description={brand.images.length ? 'Selecciona una imagen para previsualizarla.' : 'Reutiliza tus imágenes en el editor.'}>
            <input ref={imagesInput} type="file" className="rp-sr-only" tabIndex={-1} aria-label="Archivos de imágenes corporativas" accept="image/*" multiple onChange={(event) => chooseFiles(event, 'images')} />
            {brand.images.length > 0 && <div className="brand-kit__images">
              {brand.images.map((asset) => <figure key={asset.id} data-previewing={asset.id === previewImage?.id}>
                <button type="button" className="brand-kit__image-preview" aria-label={`Previsualizar ${asset.name}`}
                  aria-pressed={asset.id === previewImage?.id} onClick={() => setPreviewImageId(asset.id)}>
                  <img src={asset.src} alt="" loading="lazy" />
                  {asset.id === previewImage?.id && <span><Check size={13} aria-hidden="true" /> En vista previa</span>}
                </button>
                <figcaption><span title={asset.name}>{asset.name}</span><button type="button" className="rp-icon-button" aria-label={`Quitar ${asset.name}`}
                  onClick={() => change('images', brand.images.filter(({ id }) => id !== asset.id))}><Trash2 size={15} aria-hidden="true" /></button></figcaption>
              </figure>)}
            </div>}
            <div className={`brand-kit__drop${dragging ? ' brand-kit__drop--active' : ''}`}
              onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
              onDragLeave={(event) => {
                if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false)
              }}
              onDrop={(event) => { event.preventDefault(); setDragging(false); upload(Array.from(event.dataTransfer.files), 'images') }}>
              <UploadCloud size={22} aria-hidden="true" />
              <p>Arrastra fotos aquí</p>
              <button type="button" className="rp-button rp-secondary" disabled={Boolean(loading)} onClick={() => imagesInput.current.click()}>Subir imágenes</button>
            </div>
            {loading === 'images' && <p role="status" className="brand-kit__upload-feedback">Preparando las imágenes…</p>}
            {error?.type === 'images' && <p role="alert" className="rp-field-error brand-kit__upload-feedback">{error.message}</p>}
          </BrandSection>
          <div className="brand-kit__footer">
            {saved && <span className={`brand-kit__save-result brand-kit__save-result--${saved}`}>
              {saved === 'success' ? 'Cambios guardados' : 'No se pudo guardar. Vuelve a intentarlo.'}
            </span>}
            <button className="rp-button rp-primary" type="submit" disabled={Boolean(loading)}><Check size={17} aria-hidden="true" /> Guardar identidad</button>
          </div>
        </div>
        <BrandPreview data={data} brand={brand} image={previewImage} />
      </div>
    </form>
  )
}
