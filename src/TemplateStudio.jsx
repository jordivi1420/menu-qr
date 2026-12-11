import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowUpRight, Check, ChevronDown, ImagePlus, Monitor, RotateCcw,
  SlidersHorizontal, Smartphone, Tablet,
} from 'lucide-react';
import { formatPrice, readImage } from './menu-data.js';
import MenuPreview from './MenuPreview.jsx';
import { BrandMark } from './shared.jsx';
import { DESIGN_EDITOR_PATH, isDesignDocument } from './design/design-model.js';
import { TEMPLATES, getActiveTemplate, getTemplate, getTemplateSettings, saveTemplateDesign } from './template-registry.js';
import './template-studio.css';

const devices = [
  { name: 'Celular', width: 360, icon: Smartphone },
  { name: 'Tablet', width: 768, icon: Tablet },
  { name: 'Escritorio', width: 1280, icon: Monitor },
];

const filters = ['Todas', ...new Set(TEMPLATES.map(({ style }) => style))];

function PresetSample({ template, data, cover, settings }) {
  const { restaurant, categories, dishes } = data;
  const hero = template.recipe.find(({ type }) => type === 'header');
  const product = template.recipe.find(({ type }) => type === 'products' || type === 'grid');
  const mode = hero?.props.variant || 'left';
  const image = hero?.props.showCover === false ? null : cover;
  const logo = settings.logo || restaurant.logo;
  const palette = {
    '--ts-mini-primary': settings.primary,
    '--ts-mini-bg': template.background,
    '--ts-mini-ink': template.ink,
    '--ts-mini-font': template.fonts.find(({ value }) => value === settings.font)?.family,
  };

  return (
    <div className="ts-mini ts-mini-preset" data-mode={mode} data-products={product?.type} style={palette} aria-hidden="true">
      <div className="ts-mini-preset-hero">
        <div className="ts-mini-preset-title">
          {logo ? <img className="ts-mini-logo" src={logo} alt="" loading="lazy" /> : <BrandMark size={17} />}
          <strong>{restaurant.name}</strong>
        </div>
        {image && <img className="ts-mini-preset-cover" src={image} alt="" loading="lazy" />}
      </div>
      <div className="ts-mini-nav">{categories.slice(0, 3).map(({ id, name }) => <span key={id}>{name}</span>)}</div>
      <div className="ts-mini-list">
        {dishes.slice(0, 2).map((dish) => <div className="ts-mini-item" key={dish.id}>
          {settings.showPhotos && dish.photo && <img src={dish.photo} alt="" loading="lazy" />}
          <strong>{dish.name}</strong><span>{formatPrice(dish.price)}</span>
        </div>)}
      </div>
    </div>
  );
}

function TemplateSample({ template, data }) {
  const settings = getTemplateSettings(data, template.id);
  const { categories, dishes, restaurant } = data;
  const examples = dishes.slice(0, 2);
  const cover = settings.cover ?? template.coverImage;
  if (!template.layout) return <PresetSample template={template} data={data} cover={cover} settings={settings} />;
  const logo = settings.logo || restaurant.logo;
  const isLuxury = template.id === 'luxury';
  const featured = template.id === 'gastronomic' || isLuxury;
  const miniStyle = {
    '--ts-mini-primary': settings.primary,
    '--ts-mini-secondary': settings.secondary,
    '--ts-mini-font': template.fonts.find(({ value }) => value === settings.font)?.family,
  };

  return (
    <div className={`ts-mini ts-mini--${template.id}`} style={miniStyle} aria-hidden="true">
      {!isLuxury && <div className="ts-mini-head">
        {logo ? <img src={logo} className="ts-mini-logo" alt="" loading="lazy" /> : <BrandMark size={20} />}
        <span>{restaurant.name}</span>
      </div>}
      {featured && <div className="ts-mini-cover">
        {isLuxury ? <span>{restaurant.name}</span> : <span>La Guajira<br /><em>a la mesa.</em></span>}
        <img src={cover} alt="" loading="lazy" />
      </div>}
      {template.id === 'classic-premium' && <img className="ts-mini-cover-photo" src={cover} alt="" loading="lazy" />}
      {template.id === 'fast-food' && <div className="ts-mini-cover">
        <span>{restaurant.name}</span>
        <img src={cover} alt="" loading="lazy" />
      </div>}
      <div className="ts-mini-content">
        <div className="ts-mini-nav">
          {categories.slice(0, 3).map(({ id, name }) => <span key={id}>{name}</span>)}
        </div>
        {template.id === 'rustic' && <img className="ts-mini-cover-photo" src={cover} alt="" loading="lazy" />}
        {template.id === 'minimalist' && settings.cover && <img className="ts-mini-cover-photo" src={settings.cover} alt="" loading="lazy" />}
        <div className="ts-mini-list">
          {examples.length ? examples.map((dish) => <div key={dish.id} className="ts-mini-item">
            {settings.showPhotos && dish.photo && <img src={dish.photo} alt="" loading="lazy" />}
            <strong>{dish.name}</strong><span>{formatPrice(dish.price)}</span>
          </div>) : <span className="ts-mini-empty">Carta en preparación</span>}
        </div>
      </div>
    </div>
  );
}

function TemplateCard({ template, data, active, onPreview, onApply }) {
  return (
    <article className={`ts-card${active ? ' ts-card-active' : ''}`}>
      <button type="button" className="ts-card-image" onClick={onPreview} aria-label={`Abrir vista previa de ${template.name}`}>
        <TemplateSample template={template} data={data} />
      </button>
      <div className="ts-card-copy">
        <div className="ts-card-title">
          <h2>{template.name}</h2>
          {active && <span className="ts-active"><Check size={13} aria-hidden="true" /> Activo</span>}
        </div>
        <p>{template.description}</p>
        <div className="ts-card-actions">
          <button type="button" onClick={onPreview} className="rp-button rp-secondary" aria-label={`Ver vista previa de ${template.name}`}>
            Ver vista previa <ArrowUpRight size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={onApply} className={`rp-button ${active ? 'ts-customize' : 'rp-primary'}`} aria-label={`${active ? 'Personalizar' : 'Aplicar'} ${template.name}`}>
            {active ? 'Personalizar' : 'Aplicar'}
          </button>
        </div>
      </div>
    </article>
  );
}

function ApplyDesignDialog({ name, isActive, onCancel, onApply }) {
  const dialog = useRef(null);
  const cancelButton = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    cancelButton.current?.focus();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className="rp-delete-dialog ts-apply-dialog" aria-labelledby="ts-apply-title" aria-describedby="ts-apply-message" onCancel={(event) => { event.preventDefault(); onCancel(); }}>
      <div className="ts-apply-icon"><Check size={23} aria-hidden="true" /></div>
      <h2 id="ts-apply-title">{isActive ? 'Guardar diseño' : 'Aplicar plantilla'}</h2>
      <p id="ts-apply-message">
        {isActive ? <>Los cambios de <strong>{name}</strong> quedarán visibles en la carta.</> : <>Tu carta usará el diseño <strong>{name}</strong>.</>}{' '}
        Tus clientes podrán seguir escaneando el mismo QR.
      </p>
      <div className="rp-dialog-actions">
        <button type="button" ref={cancelButton} className="rp-button rp-secondary" onClick={onCancel}>Cancelar</button>
        <button type="button" className="rp-button rp-primary" onClick={onApply}>{isActive ? 'Guardar cambios' : 'Confirmar plantilla'}</button>
      </div>
    </dialog>
  );
}

function DesignAsset({ label, value, fallback, onChange, reportPending, logo }) {
  const id = logo ? 'ts-logo-input' : 'ts-cover-input';
  const fileInput = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function loadFile(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setPending(true);
    reportPending(true);
    setError('');
    try {
      onChange(await readImage(file, { logo }));
    } catch (err) {
      setError(err.message || 'No se pudo procesar la imagen.');
    } finally {
      setPending(false);
      reportPending(false);
    }
  }

  const image = value || fallback;
  return (
    <div className="ts-asset rp-field">
      <label htmlFor={id}>{label}</label>
      <div className="ts-asset-control">
        <div className={`ts-asset-thumb${logo ? ' ts-asset-logo' : ''}`}>
          {image ? <img src={image} alt="" /> : logo ? <BrandMark size={24} /> : <ImagePlus size={20} aria-hidden="true" />}
        </div>
        <div className="ts-asset-buttons">
          <input ref={fileInput} id={id} className="rp-sr-only" type="file" tabIndex={-1} accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif" onChange={loadFile} />
          <button type="button" className="rp-button rp-secondary" disabled={pending} onClick={() => fileInput.current?.click()}>
            <ImagePlus size={16} aria-hidden="true" /> {pending ? 'Procesando…' : logo ? 'Subir logo' : 'Subir portada'}
          </button>
          {value && <button type="button" className="rp-button rp-text-button" disabled={pending} onClick={() => { onChange(null); setError(''); }}>Quitar</button>}
        </div>
      </div>
      {error && <p className="rp-field-error" role="alert">{error}</p>}
    </div>
  );
}

function ColorControl({ id, label, value, onChange }) {
  return (
    <div className="rp-field ts-color">
      <label htmlFor={id}>{label}</label>
      <div className="rp-color">
        <input type="color" id={id} value={value} onChange={(event) => onChange(event.target.value)} />
        <span>{value.toUpperCase()}</span>
      </div>
    </div>
  );
}

function DesignControls({ data, template, draft, onChange, onReset, reportPending, pending, controlsRef, onReturnToPreview }) {
  return (
    <section className="ts-controls" id="ts-design-controls" ref={controlsRef} tabIndex={-1} aria-labelledby="ts-controls-title">
      <div className="ts-controls-header">
        <h3 id="ts-controls-title"><SlidersHorizontal size={19} aria-hidden="true" /> Personalizar</h3>
        <button type="button" onClick={onReturnToPreview} className="rp-button rp-secondary ts-mobile-link">Ver vista previa</button>
      </div>
      <div className="ts-control-group">
        <DesignAsset label="Logo" value={draft.logo} fallback={data.restaurant.logo} onChange={(value) => onChange('logo', value)} reportPending={reportPending} logo />
        <DesignAsset label="Imagen de portada" value={draft.cover} fallback={template.coverImage} onChange={(value) => onChange('cover', value)} reportPending={reportPending} />
      </div>
      <div className="ts-control-group">
        <div className="ts-color-controls">
          <ColorControl id="ts-primary" label="Color primario" value={draft.primary} onChange={(value) => onChange('primary', value)} />
          <ColorControl id="ts-secondary" label="Color secundario" value={draft.secondary} onChange={(value) => onChange('secondary', value)} />
        </div>
        <div className="rp-field">
          <label htmlFor="ts-font">Tipografía</label>
          <span className="rp-select-wrap">
            <select id="ts-font" value={draft.font} onChange={(event) => onChange('font', event.target.value)}>
              {template.fonts.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </span>
        </div>
        <div className="rp-field">
          <label htmlFor="ts-text-size">Tamaño del texto</label>
          <span className="rp-select-wrap">
            <select id="ts-text-size" value={draft.textSize} onChange={(event) => onChange('textSize', event.target.value)}>
              <option value="compact">Compacto</option>
              <option value="normal">Normal</option>
              <option value="large">Grande</option>
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </span>
        </div>
      </div>
      <div className="ts-control-group ts-visibility">
        <label className="rp-form-checkbox"><input type="checkbox" checked={draft.showPhotos} onChange={(event) => onChange('showPhotos', event.target.checked)} /> Mostrar fotos de platos</label>
        <label className="rp-form-checkbox"><input type="checkbox" checked={draft.showDescriptions} onChange={(event) => onChange('showDescriptions', event.target.checked)} /> Mostrar descripciones</label>
      </div>
      <div className="ts-controls-footer">
        <button className="rp-button ts-reset" type="button" onClick={onReset} disabled={pending}>
          <RotateCcw size={16} aria-hidden="true" /> Restaurar valores originales
        </button>
      </div>
    </section>
  );
}

export default function TemplateStudio({ data, save }) {
  const [filter, setFilter] = useState('Todas');
  const [previewId, setPreviewId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [device, setDevice] = useState(360);
  const [uploads, setUploads] = useState(0);
  const [resetMessage, setResetMessage] = useState('');
  const galleryHeading = useRef(null);
  const previewHeading = useRef(null);
  const previewHeader = useRef(null);
  const previewStage = useRef(null);
  const controls = useRef(null);
  const moveFocus = useRef(null);
  const active = getActiveTemplate(data);
  const template = previewId ? getTemplate(previewId) : null;
  const publishedDesign = isDesignDocument(data.design?.document) ? data.design.document : null;
  const previewDesign = template?.id === active.id ? publishedDesign : null;
  const available = TEMPLATES.filter(({ style }) => filter === 'Todas' || filter === style)
    .sort((left, right) => Number(right.id === active.id) - Number(left.id === active.id));
  const current = template ? getTemplateSettings(data, template.id) : null;
  const dirty = Boolean(current && draft && Object.keys(current).some((key) => current[key] !== draft[key]));

  useEffect(() => {
    const view = moveFocus.current;
    const destination = view === 'controls' ? controls.current : view === 'preview' ? previewHeading.current : view === 'gallery' ? galleryHeading.current : null;
    if (destination) {
      destination.focus({ preventScroll: true });
      if (view === 'gallery') window.scrollTo(0, 0);
      else (view === 'preview' ? previewHeader.current : destination)?.scrollIntoView({ block: 'start' });
    }
    moveFocus.current = null;
  }, [previewId]);

  function openPreview(id, customize = false) {
    if (customize && id === active.id && publishedDesign) {
      window.location.assign(DESIGN_EDITOR_PATH);
      return;
    }
    moveFocus.current = customize ? 'controls' : 'preview';
    setDraft(getTemplateSettings(data, id));
    setPreviewId(id);
    setDevice(360);
    setUploads(0);
    setResetMessage('');
  }

  function showGallery() {
    moveFocus.current = 'gallery';
    setDraft(null);
    setPreviewId(null);
  }

  function change(key, value) {
    setResetMessage('');
    setDraft((item) => ({ ...item, [key]: value }));
  }

  function publish() {
    const { id, settings } = confirm;
    const target = getTemplate(id);
    const message = id === active.id ? 'Cambios del diseño guardados.' : `Plantilla ${target.name} aplicada.`;
    save((latest) => saveTemplateDesign(latest, id, settings), message);
    setConfirm(null);
  }

  function jumpTo(ref) {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: 'start' });
  }

  return (
    <div className="template-studio">
      {template && draft ? (
        <div className="ts-workspace">
          <header className="ts-workspace-header" ref={previewHeader}>
            <div>
              <button type="button" className="rp-back ts-gallery-back" onClick={showGallery} disabled={uploads > 0}><ArrowLeft size={17} aria-hidden="true" /> Todas las plantillas</button>
              <div className="ts-workspace-name">
                <h2 ref={previewHeading} tabIndex={-1}>{template.name}</h2>
                {template.id === active.id && <span className="ts-active"><Check size={13} aria-hidden="true" /> Activo</span>}
              </div>
              <p>{previewDesign ? 'Vista del diseño publicado' : dirty ? 'Cambios sin aplicar' : 'Vista privada con los platos de tu carta'}</p>
            </div>
            {previewDesign ? <a className="rp-button rp-primary ts-publish" href={DESIGN_EDITOR_PATH}>Abrir editor de diseño</a> : <button type="button" className="rp-button rp-primary ts-publish" disabled={uploads > 0 || (template.id === active.id && !dirty)} onClick={() => setConfirm({ id: template.id, settings: draft })}>
              <Check size={17} aria-hidden="true" /> {template.id === active.id ? 'Guardar cambios' : 'Aplicar plantilla'}
            </button>}
          </header>
          <div className={`ts-workspace-layout${previewDesign ? ' ts-workspace-layout--preview' : ''}`}>
            <section className="ts-preview-stage" ref={previewStage} tabIndex={-1} aria-label="Vista previa de la carta">
              <div className="ts-device-bar">
                <div className="ts-devices" role="group" aria-label="Tamaño de la vista previa">
                  {devices.map(({ name, icon: Icon, width }) => (
                    <button type="button" key={width} aria-pressed={device === width} onClick={() => setDevice(width)}>
                      <Icon size={17} aria-hidden="true" /> {name}
                    </button>
                  ))}
                </div>
                {!previewDesign && <button type="button" className="rp-button rp-secondary ts-mobile-link" onClick={() => jumpTo(controls)}>
                  <SlidersHorizontal size={16} aria-hidden="true" /> Personalizar
                </button>}
              </div>
              <div className="ts-preview-canvas">
                <MenuPreview data={data} templateId={template.id} settings={draft} designDocument={previewDesign} width={device} />
              </div>
            </section>
            {!previewDesign && <DesignControls data={data} template={template} draft={draft} onChange={change} pending={uploads > 0} reportPending={(started) => setUploads((count) => count + (started ? 1 : -1))} controlsRef={controls} onReturnToPreview={() => jumpTo(previewStage)} onReset={() => {
              setDraft({ ...template.defaults });
              setResetMessage('Valores originales restaurados en la vista previa.');
            }} />}
          </div>
          {resetMessage && <span className="rp-sr-only" role="status">{resetMessage}</span>}
        </div>
      ) : (
        <div className="ts-gallery">
          <div className="ts-gallery-toolbar" ref={galleryHeading} tabIndex={-1}>
            <div className="ts-filters" role="group" aria-label="Filtrar por estilo">
              {filters.map((item) => <button type="button" key={item} aria-pressed={item === filter} onClick={() => setFilter(item)}>{item}</button>)}
            </div>
            <span className="ts-result-count">{available.length} {available.length === 1 ? 'plantilla' : 'plantillas'}</span>
          </div>
          <div className="ts-gallery-grid">
            {available.map((record) => <TemplateCard key={record.id} template={record} data={data} active={record.id === active.id} onPreview={() => openPreview(record.id)} onApply={() => record.id === active.id ? openPreview(record.id, true) : setConfirm({ id: record.id, settings: getTemplateSettings(data, record.id) })} />)}
          </div>
        </div>
      )}
      {confirm && <ApplyDesignDialog name={getTemplate(confirm.id).name} isActive={active.id === confirm.id} onCancel={() => setConfirm(null)} onApply={publish} />}
    </div>
  );
}
