import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookmarkPlus, CaseSensitive, Check, ChevronDown, CircleAlert,
  Clock, Copy, Ellipsis, Eye, EyeOff, Film, GripVertical, Heading, Image, ImagePlus,
  Layers3, LayoutGrid, LayoutTemplate, Link, Lock, MapPin, Megaphone, Minus, Monitor,
  MousePointer2, PaintBucket, Palette, PanelsTopLeft, Plus, Redo2, RotateCcw, Save, Search,
  Send, Shapes, SlidersHorizontal, Smartphone, Sparkles, Tablet, Text, Trash2, Type, Undo2, Unlock, X,
} from 'lucide-react';
import BrandLogo from '../admin/BrandLogo.jsx';
import { readImage } from '../menu-data.js';
import { TEMPLATES, TEMPLATE_FONTS } from '../template-registry.js';
import { BLOCKS } from './block-registry.js';
import DesignCanvas from './DesignCanvas.jsx';
import { getBrand, getCustomTemplates } from './design-model.js';
import { useDesignEditor } from './useDesignEditor.js';
import './design-editor.css';

const tools = [
  { id: 'templates', label: 'Plantillas', icon: LayoutTemplate },
  { id: 'elements', label: 'Elementos', icon: Shapes },
  { id: 'text', label: 'Textos', icon: Type },
  { id: 'images', label: 'Imágenes', icon: Image },
  { id: 'background', label: 'Fondos', icon: PaintBucket },
  { id: 'colors', label: 'Colores', icon: Palette },
  { id: 'fonts', label: 'Tipografías', icon: CaseSensitive },
  { id: 'sections', label: 'Secciones', icon: PanelsTopLeft },
  { id: 'layers', label: 'Capas', icon: Layers3 },
];

const devices = [
  { id: 'mobile', label: 'Celular', width: 360, icon: Smartphone },
  { id: 'tablet', label: 'Tablet', width: 768, icon: Tablet },
  { id: 'desktop', label: 'Escritorio', width: 1280, icon: Monitor },
];

const blockIcons = {
  header: PanelsTopLeft, title: Heading, subtitle: Type, text: Text, image: Image, video: Film,
  logo: Sparkles, divider: Minus, shape: Shapes, banner: Megaphone, featured: Sparkles, categories: Layers3,
  products: Text, grid: LayoutGrid, hours: Clock, social: Link, contact: Send, location: MapPin, footer: PanelsTopLeft,
};

const textBlocks = ['title', 'subtitle', 'text'];
const sectionBlocks = ['header', 'banner', 'featured', 'categories', 'products', 'grid', 'hours', 'contact', 'location', 'social', 'footer'];
const fontOptions = Object.values(TEMPLATE_FONTS);
const fontsWithDefault = [{ value: '', label: 'Por defecto' }, ...fontOptions];
const uploadTypes = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif';
const zoomLevels = [0.4, 0.5, 0.65, 0.8, 1, 1.2, 1.4, 1.6, 2];

const labels = (pairs) => pairs.map(([value, label]) => ({ value, label }));
const displayOptions = labels([['compact', 'Compacto'], ['normal', 'Normal'], ['large', 'Grande']]);
const productOptions = labels([['outlined', 'Borde fino'], ['filled', 'Superficie'], ['plain', 'Sin tarjeta'], ['shadow', 'Con sombra']]);
const priceOptions = labels([['plain', 'Texto'], ['pill', 'Píldora'], ['tag', 'Etiqueta']]);
const categoryOptions = labels([['chips', 'Píldoras'], ['underline', 'Subrayado'], ['tiles', 'Mosaico'], ['stacked', 'En lista']]);
const buttonOptions = labels([['solid', 'Relleno'], ['outline', 'Contorno'], ['text', 'Solo texto'], ['pill', 'Redondeado']]);
const backgroundOptions = labels([['solid', 'Color sólido'], ['gradient', 'Degradado'], ['texture', 'Textura'], ['image', 'Imagen']]);
const textures = labels([['paper', 'Papel'], ['woven', 'Tejido'], ['grain', 'Granulado']]);
const iconButtonSize = 17;

function IconButton({ label, icon: Icon, className = '', size = iconButtonSize, ...props }) {
  return <button type="button" title={label} aria-label={label} className={`de-icon-button ${className}`} {...props}><Icon size={size} aria-hidden="true" /></button>;
}

function Field({ label, children }) {
  return <label className="de-field"><span>{label}</span>{children}</label>;
}

function SelectField({ label, value, options, onChange }) {
  return <Field label={label}>
    <span className="de-select"><select value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
      {options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
    </select><ChevronDown size={15} aria-hidden="true" /></span>
  </Field>;
}

function NumberField({ label, value, onChange, min = 0, max = 160, fallback, suffix }) {
  const [draft, setDraft] = useState(value ?? '');
  useEffect(() => { setDraft(value ?? ''); }, [value]);
  return <Field label={label}><span className="de-number">
    <input type="number" min={min} max={max} value={draft} placeholder={fallback} onChange={(event) => {
      const raw = event.target.value;
      setDraft(raw);
      const next = Number(raw);
      if (raw === '') onChange(undefined);
      else if (Number.isFinite(next) && next >= min && next <= max) onChange(next);
    }} onBlur={() => {
      if (draft !== '' && (Number(draft) < min || Number(draft) > max)) {
        const next = Math.max(min, Math.min(max, Number(draft)));
        setDraft(next);
        if (next !== value) onChange(next);
      }
    }} />{suffix && <small>{suffix}</small>}
  </span></Field>;
}

function ColorField({ label, value, fallback = '#ffffff', onChange }) {
  const input = /^#[a-f\d]{6}$/i.test(value ?? '') ? value : fallback;
  return <Field label={label}><span className="de-color"><input type="color" aria-label={label} value={input} onChange={(event) => onChange(event.target.value)} /><small>{input.toUpperCase()}</small></span></Field>;
}

function ToggleField({ label, checked, onChange }) {
  return <label className="de-toggle"><span>{label}</span><input type="checkbox" checked={Boolean(checked)} onChange={(event) => onChange(event.target.checked)} /></label>;
}

function Upload({ label, value, onChange, logo = false, showThumb = true }) {
  const input = useRef(null);
  const mounted = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function upload(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setPending(true);
    setError('');
    try {
      const image = await readImage(file, { logo });
      if (mounted.current) onChange(image);
    } catch (err) {
      if (mounted.current) setError(err.message || 'No se pudo abrir esa imagen.');
    } finally {
      if (mounted.current) setPending(false);
    }
  }

  return <div className="de-upload">
    {showThumb && value && <img src={value} alt="" />}
    <div className="de-upload-actions">
      <input ref={input} type="file" accept={uploadTypes} disabled={pending} aria-label={label} hidden onChange={upload} />
      <button type="button" className="de-button de-button-secondary" disabled={pending} onClick={() => input.current?.click()}>
        <ImagePlus size={16} aria-hidden="true" /> {pending ? 'Procesando…' : label}
      </button>
      {showThumb && value && <IconButton label={`Quitar ${label.toLocaleLowerCase('es')}`} icon={X} onClick={() => onChange(null)} />}
    </div>
    {error && <p className="de-inline-error" role="alert">{error}</p>}
  </div>;
}

function Group({ title, children, open = false }) {
  return <details className="de-group" open={open}><summary>{title}<ChevronDown size={16} aria-hidden="true" /></summary><div className="de-group-body">{children}</div></details>;
}

function TemplateLibrary({ activeId, customTemplates, choose }) {
  const [query, setQuery] = useState('');
  const search = query.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
  const all = [
    ...customTemplates.map((entry) => ({ ...entry, name: entry.name, style: 'Personalizadas', ...entry.document.appearance })),
    ...TEMPLATES,
  ];
  const visible = all.filter((template) => `${template.name} ${template.style}`.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').includes(search));
  return <>
    <label className="de-search"><Search size={17} aria-hidden="true" /><input type="search" placeholder="Buscar diseño" aria-label="Buscar plantilla" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    {visible.length ? <ul className="de-template-list">
      {visible.map(({ id, name, style, background, ink, cover, coverImage, defaults }) => {
        const source = cover || coverImage || defaults?.cover || '/images/hero.webp';
        return <li key={id}>
          <button type="button" className="de-template" aria-label={`Usar plantilla ${name}`} aria-pressed={id === activeId} onClick={() => choose(id)}>
            <span className="de-template-thumb" style={{ background: background || '#eee4d4', color: ink || '#292820' }} aria-hidden="true">
              <span>{name.split(' ').slice(0, 2).join(' ')}</span><img src={source} alt="" loading="lazy" />
            </span>
            <span className="de-template-name"><strong>{name}</strong><span>{style}</span></span>
            {id === activeId && <Check size={15} className="de-template-active" aria-hidden="true" />}
          </button>
        </li>;
      })}
    </ul> : <p className="de-muted">No hay diseños que coincidan con la búsqueda.</p>}
  </>;
}

function BlockLibrary({ types, insert }) {
  return <div className="de-tiles">
    {types.map((type) => {
      const block = BLOCKS[type];
      if (!block) return null;
      const Icon = blockIcons[type] || Shapes;
      return <button type="button" key={type} className="de-tile" aria-label={`Insertar ${block.label}`} title={block.description} onClick={() => insert(type)}>
        <Icon size={21} strokeWidth={1.65} aria-hidden="true" /><span>{block.label}</span>
      </button>;
    })}
  </div>;
}

function ImageLibrary({ brand, appearance, patchAppearance, insert }) {
  const imageKey = BLOCKS.image?.fields.find(({ type }) => type === 'image')?.key || 'src';
  return <div className="de-library-fields">
    <Upload label="Insertar imagen" showThumb={false} onChange={(src) => insert('image', { [imageKey]: src })} />
    <Upload label="Cambiar portada" value={appearance.cover} onChange={(cover) => patchAppearance({ cover })} />
    <div className="de-library-divider" />
    <div className="de-library-heading"><h3>Imágenes de marca</h3><a href="/panel?section=brand">Gestionar</a></div>
    {brand.logo && <button className="de-button de-button-secondary" type="button" onClick={() => patchAppearance({ logo: brand.logo })}>Usar logo de marca</button>}
    {brand.images.length ? <div className="de-brand-images">
      {brand.images.map(({ id, name, src }) => <button type="button" key={id} title={`Insertar ${name}`} aria-label={`Insertar ${name}`} onClick={() => insert('image', { [imageKey]: src, alt: name })}><img src={src} alt="" /></button>)}
    </div> : <p className="de-muted">Agrega imágenes a tu kit para usarlas en tus diseños.</p>}
  </div>;
}

function BackgroundLibrary({ appearance, patch }) {
  return <div className="de-library-fields">
    <SelectField label="Estilo de fondo" value={appearance.backgroundType || 'solid'} options={backgroundOptions} onChange={(value) => patch({ backgroundType: value })} />
    <ColorField label="Color de fondo" value={appearance.background} onChange={(value) => patch({ background: value })} />
    {appearance.backgroundType === 'gradient' && <ColorField label="Segundo color del degradado" value={appearance.gradientColor} fallback="#d3b890" onChange={(value) => patch({ gradientColor: value })} />}
    {appearance.backgroundType === 'texture' && <SelectField label="Textura" value={appearance.texture === 'none' ? 'grain' : appearance.texture || 'grain'} options={textures} onChange={(value) => patch({ texture: value })} />}
    {appearance.backgroundType === 'image' && <Upload label="Subir imagen de fondo" value={appearance.backgroundImage} onChange={(value) => patch({ backgroundImage: value })} />}
  </div>;
}

function ColorLibrary({ appearance, patch, brand }) {
  return <div className="de-library-fields">
    <ColorField label="Color primario" value={appearance.primary} onChange={(value) => patch({ primary: value })} />
    <ColorField label="Color secundario" value={appearance.secondary} onChange={(value) => patch({ secondary: value })} />
    <ColorField label="Color del texto" value={appearance.ink} fallback="#28281f" onChange={(value) => patch({ ink: value })} />
    <div className="de-library-divider" />
    <div className="de-library-heading"><h3>Paleta de marca</h3><a href="/panel?section=brand">Gestionar</a></div>
    <div className="de-palette">
      {brand.colors.map((color, index) => <button key={`${color}-${index}`} type="button" title={`Usar ${color} como color primario`} aria-label={`Usar ${color} como color primario`} style={{ '--de-swatch': color }} onClick={() => patch({ primary: color })} />)}
    </div>
    {brand.colors.length > 1 && <button type="button" className="de-button de-button-secondary" onClick={() => patch({ primary: brand.colors[0], secondary: brand.colors[1] })}>Usar colores de marca</button>}
  </div>;
}

function FontLibrary({ appearance, patch, brand }) {
  return <div className="de-library-fields">
    <SelectField label="Tipografía principal" value={appearance.font} options={fontOptions} onChange={(font) => patch({ font })} />
    <SelectField label="Tipografía secundaria" value={appearance.secondaryFont} options={fontsWithDefault} onChange={(secondaryFont) => patch({ secondaryFont: secondaryFont || null })} />
    <SelectField label="Tamaño de texto" value={appearance.textSize || 'normal'} options={displayOptions} onChange={(textSize) => patch({ textSize })} />
    {brand.primaryFont && <button type="button" className="de-button de-button-secondary" onClick={() => patch({ font: brand.primaryFont, secondaryFont: brand.secondaryFont })}>Usar tipografías de marca</button>}
  </div>;
}

function LayerList({ editor, onChoose }) {
  const [dragged, setDragged] = useState(null);
  const [over, setOver] = useState(null);
  const blocks = editor.document.blocks;
  return blocks.length ? <ol className="de-layer-list">
    {blocks.map((block, index) => {
      const Icon = blockIcons[block.type] || Shapes;
      const label = BLOCKS[block.type]?.label || block.type;
      const chosen = block.id === editor.selectedId;
      return <li key={block.id} className={over === block.id ? 'de-layer-over' : undefined} draggable={!block.locked} onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', block.id);
        setDragged(block.id);
      }} onDragEnd={() => { setDragged(null); setOver(null); }} onDragOver={(event) => {
        if (dragged && dragged !== block.id && !block.locked) {
          event.preventDefault();
          setOver(block.id);
        }
      }} onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOver(null);
      }} onDrop={(event) => {
        event.preventDefault();
        if (dragged && dragged !== block.id && !block.locked) editor.moveBlock(dragged, block.id);
        setOver(null);
        setDragged(null);
      }}>
        <button className="de-layer" type="button" aria-pressed={chosen} onClick={() => onChoose(block.id)}>
          <GripVertical size={15} className="de-layer-grip" aria-hidden="true" /><Icon size={16} aria-hidden="true" /><span>{label}</span>
          {block.hidden && <EyeOff aria-label="Oculto" size={14} />}{block.locked && <Lock aria-label="Bloqueado" size={14} />}
        </button>
        {chosen && <div className="de-layer-actions">
          <IconButton label={`Subir ${label}`} icon={ArrowUp} disabled={index === 0 || block.locked} onClick={() => editor.shiftBlock(block.id, -1)} />
          <IconButton label={`Bajar ${label}`} icon={ArrowDown} disabled={index === blocks.length - 1 || block.locked} onClick={() => editor.shiftBlock(block.id, 1)} />
          <IconButton label={block.hidden ? 'Mostrar bloque' : 'Ocultar bloque'} icon={block.hidden ? EyeOff : Eye} disabled={block.locked} onClick={() => editor.patchBlock(block.id, { hidden: !block.hidden })} />
          <IconButton label={block.locked ? 'Desbloquear bloque' : 'Bloquear bloque'} icon={block.locked ? Lock : Unlock} onClick={() => editor.patchBlock(block.id, { locked: !block.locked })} />
          <IconButton label="Abrir propiedades" icon={ArrowRight} onClick={() => onChoose(block.id, true)} />
        </div>}
      </li>;
    })}
  </ol> : <p className="de-muted">Inserta un elemento para verlo aquí.</p>;
}

function Property({ field, value, change, data }) {
  const label = field.label;
  if (field.type === 'image') return <Upload label={label} logo={field.key.toLowerCase().includes('logo')} value={value} onChange={change} />;
  if (field.type === 'checkbox') return <ToggleField label={label} checked={value} onChange={change} />;
  if (field.type === 'number') return <NumberField label={label} value={value} onChange={change} min={field.min ?? 0} max={field.max ?? 1200} />;
  if (field.type === 'select') return <SelectField label={label} value={value} options={field.options} onChange={change} />;
  if (field.type === 'dish' || field.type === 'category') {
    const entries = field.type === 'dish' ? data.dishes : data.categories;
    return <SelectField label={label} value={value} options={[{ value: '', label: field.type === 'dish' ? 'Elegir automáticamente' : 'Todas las categorías' }, ...entries.map(({ id, name }) => ({ value: id, label: name }))]} onChange={change} />;
  }
  return <Field label={label}>
    {field.type === 'textarea'
      ? <textarea rows={3} value={value ?? ''} maxLength={1200} onChange={(event) => change(event.target.value)} />
      : <input value={value ?? ''} type="text" inputMode={field.type === 'url' ? 'url' : undefined} maxLength={field.type === 'url' ? 2048 : 240} onChange={(event) => change(event.target.value)} />}
  </Field>;
}

function BlockStyle({ style, patch }) {
  return <>
    <div className="de-field-grid">
      <ColorField label="Fondo" value={style.background} onChange={(background) => patch({ background })} />
      <ColorField label="Texto" value={style.color} fallback="#272620" onChange={(color) => patch({ color })} />
    </div>
    <SelectField label="Tipografía" value={style.font} options={fontsWithDefault} onChange={(font) => patch({ font })} />
    <div className="de-field-grid">
      <NumberField label="Tamaño de texto" value={style.textSize} fallback="Auto" min={10} max={160} suffix="px" onChange={(textSize) => patch({ textSize })} />
      <SelectField label="Peso" value={String(style.fontWeight || '')} options={labels([['', 'Normal'], ['400', 'Regular'], ['550', 'Medio'], ['650', 'Seminegrita'], ['750', 'Negrita'], ['900', 'Extra']])} onChange={(fontWeight) => patch({ fontWeight })} />
    </div>
    <SelectField label="Alineación" value={style.align || ''} options={labels([['', 'Automática'], ['left', 'Izquierda'], ['center', 'Centro'], ['right', 'Derecha']])} onChange={(align) => patch({ align })} />
    <div className="de-field-grid">
      <NumberField label="Relleno" value={style.padding} max={100} fallback="Auto" suffix="px" onChange={(padding) => patch({ padding })} />
      <NumberField label="Margen" value={style.margin} max={100} fallback="Auto" suffix="px" onChange={(margin) => patch({ margin })} />
      <NumberField label="Esquinas" value={style.radius} max={100} fallback="Auto" suffix="px" onChange={(radius) => patch({ radius })} />
      <NumberField label="Grosor del borde" value={style.borderWidth} max={16} fallback="0" suffix="px" onChange={(borderWidth) => patch({ borderWidth })} />
    </div>
    <div className="de-field-grid">
      <ColorField label="Color del borde" value={style.borderColor} fallback="#a58f7b" onChange={(borderColor) => patch({ borderColor })} />
      <SelectField label="Sombra" value={style.shadow || 'none'} options={labels([['none', 'Ninguna'], ['soft', 'Suave'], ['medium', 'Media'], ['strong', 'Profunda']])} onChange={(shadow) => patch({ shadow })} />
    </div>
    <Field label="Opacidad"><span className="de-range"><input type="range" min={0} max={1} step={0.01} value={style.opacity ?? 1} onChange={(event) => patch({ opacity: Number(event.target.value) })} /><output>{Math.round((style.opacity ?? 1) * 100)}%</output></span></Field>
    <SelectField label="Proporción de imagen" value={style.imageRatio || 'auto'} options={labels([['auto', 'Automática'], ['1/1', '1:1 · Cuadrada'], ['4/3', '4:3'], ['16/9', '16:9 · Panorámica'], ['3/4', '3:4 · Vertical']])} onChange={(imageRatio) => patch({ imageRatio })} />
    <div className="de-field-grid">
      <NumberField label="Alto de imagen" value={style.imageHeight} max={720} fallback="Auto" suffix="px" onChange={(imageHeight) => patch({ imageHeight })} />
      <NumberField label="Ancho máximo" value={style.maxWidth} max={1600} fallback="Auto" suffix="px" onChange={(maxWidth) => patch({ maxWidth })} />
    </div>
  </>;
}

function ResponsiveFields({ block, patch }) {
  return devices.slice(0, 2).map(({ id, label }) => {
    const rules = block.responsive?.[id] || {};
    const display = rules.visible !== false && rules.hidden !== true;
    const setRules = (partial) => patch({ responsive: { [id]: { ...rules, ...partial } } });
    return <div key={id} className="de-responsive-group">
      <ToggleField label={`Mostrar en ${label.toLocaleLowerCase('es')}`} checked={display} onChange={(visible) => setRules({ visible, hidden: !visible })} />
      {['grid', 'products', 'featured'].includes(block.type) && <SelectField label={`Columnas en ${label.toLocaleLowerCase('es')}`} value={String(rules.columns ?? '')} options={labels([['', 'Automáticas'], ['1', '1 columna'], ['2', '2 columnas'], ['3', '3 columnas']])} onChange={(columns) => setRules({ columns: columns ? Number(columns) : undefined })} />}
    </div>;
  });
}

function BlockInspector({ block, data, editor, askRemove }) {
  const meta = BLOCKS[block.type];
  const Icon = blockIcons[block.type] || Shapes;
  function patch(partial) { editor.patchBlock(block.id, partial); }
  return <>
    <div className="de-inspector-selection">
      <span className="de-inspector-symbol"><Icon size={21} strokeWidth={1.7} aria-hidden="true" /></span>
      <div><h3>{meta?.label ?? block.type}</h3><p>{block.locked ? 'Bloque bloqueado' : block.hidden ? 'Bloque oculto' : 'Bloque seleccionado'}</p></div>
    </div>
    <div className="de-inspector-actions" role="group" aria-label="Acciones del bloque">
      <IconButton label={block.hidden ? 'Mostrar bloque' : 'Ocultar bloque'} icon={block.hidden ? EyeOff : Eye} disabled={block.locked} onClick={() => patch({ hidden: !block.hidden })} />
      <IconButton label={block.locked ? 'Desbloquear bloque' : 'Bloquear bloque'} icon={block.locked ? Lock : Unlock} onClick={() => patch({ locked: !block.locked })} />
      <IconButton label="Duplicar bloque" icon={Copy} disabled={block.locked} onClick={() => editor.duplicateBlock(block.id)} />
      <IconButton label="Eliminar bloque" icon={Trash2} className="de-delete" disabled={block.locked} onClick={() => askRemove(block)} />
    </div>
    <fieldset className="de-property-fields" disabled={block.locked}>
      {meta?.fields.length > 0 && <Group title="Contenido" open>
        {meta.fields.map((field) => <Property key={field.key} field={field} data={data} value={block.props?.[field.key] ?? meta.defaults[field.key]} change={(value) => patch({ props: { [field.key]: value } })} />)}
      </Group>}
      <Group title="Estilo" open={!meta?.fields.length}>
        <BlockStyle style={block.style || {}} patch={(style) => patch({ style })} />
      </Group>
      <Group title="Adaptación móvil">
        <ResponsiveFields block={block} patch={patch} />
      </Group>
    </fieldset>
  </>;
}

function GlobalInspector({ data, editor, brand }) {
  const appearance = editor.document.appearance;
  const patch = editor.patchAppearance;
  return <>
    <div className="de-inspector-selection">
      <span className="de-inspector-symbol"><SlidersHorizontal size={20} strokeWidth={1.7} aria-hidden="true" /></span>
      <div><h3>Diseño general</h3><p>Estilos para toda la carta</p></div>
    </div>
    <Group title="Presentación" open>
      <SelectField label="Tarjetas de platos" value={appearance.productStyle || ''} options={[{ value: '', label: 'De la plantilla' }, ...productOptions]} onChange={(productStyle) => patch({ productStyle })} />
      <SelectField label="Estilo de precios" value={appearance.priceStyle || ''} options={[{ value: '', label: 'De la plantilla' }, ...priceOptions]} onChange={(priceStyle) => patch({ priceStyle })} />
      <SelectField label="Estilo de categorías" value={appearance.categoryStyle || ''} options={[{ value: '', label: 'De la plantilla' }, ...categoryOptions]} onChange={(categoryStyle) => patch({ categoryStyle })} />
      <SelectField label="Estilo de botones" value={appearance.buttonStyle || ''} options={[{ value: '', label: 'De la plantilla' }, ...buttonOptions]} onChange={(buttonStyle) => patch({ buttonStyle })} />
      {brand.buttonStyle && <button type="button" className="de-button de-button-secondary" onClick={() => patch({ buttonStyle: brand.buttonStyle })}>Usar botones de marca</button>}
    </Group>
    <Group title="Espaciado y contenido">
      <div className="de-field-grid">
        <NumberField label="Separación" value={appearance.spacing} max={80} fallback="Auto" suffix="px" onChange={(spacing) => patch({ spacing })} />
        <NumberField label="Ancho máximo" value={appearance.contentWidth} max={1600} fallback="Auto" suffix="px" onChange={(contentWidth) => patch({ contentWidth })} />
      </div>
      <ToggleField label="Mostrar fotos de platos" checked={appearance.showPhotos ?? true} onChange={(showPhotos) => patch({ showPhotos })} />
      <ToggleField label="Mostrar descripciones" checked={appearance.showDescriptions ?? true} onChange={(showDescriptions) => patch({ showDescriptions })} />
    </Group>
    <Group title="Logotipo y portada">
      <Upload label="Cambiar logo" value={appearance.logo} logo onChange={(logo) => patch({ logo })} />
      <Upload label="Cambiar portada" value={appearance.cover} onChange={(cover) => patch({ cover })} />
      {data.restaurant.logo && <button type="button" className="de-button de-button-secondary" onClick={() => patch({ logo: data.restaurant.logo })}>Usar logo del restaurante</button>}
    </Group>
    <div className="de-inspector-hint"><MousePointer2 size={17} aria-hidden="true" /><span>Selecciona un bloque del lienzo para editar sus propiedades.</span></div>
  </>;
}

const confirmation = {
  publish: ['Publicar cambios', 'El borrador actual pasará a la carta pública. Tus clientes seguirán usando el mismo enlace y código QR.', 'Publicar carta'],
  original: ['Restaurar diseño original', 'El borrador volverá al diseño inicial de esta plantilla. La carta pública conserva su versión actual.', 'Restaurar diseño'],
  published: ['Restaurar versión publicada', 'El borrador recuperará los bloques y estilos de la última versión publicada.', 'Restaurar borrador'],
  remove: ['Eliminar bloque', 'El bloque saldrá de este borrador. Puedes recuperarlo con Deshacer.', 'Eliminar bloque'],
};

function EditorDialog({ action, close, apply }) {
  const ref = useRef(null);
  const [name, setName] = useState('');
  const naming = action.kind === 'custom';
  const [title, body, confirmLabel] = naming
    ? ['Guardar como plantilla', 'Usa este diseño como base para crear otras cartas.', 'Guardar plantilla']
    : confirmation[action.kind];

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} className="de-dialog" aria-labelledby="de-dialog-title" aria-describedby="de-dialog-description" onCancel={(event) => { event.preventDefault(); close(); }}>
    <form onSubmit={(event) => { event.preventDefault(); if (!naming || name.trim()) apply(name.trim()); }}>
      <div className="de-dialog-icon">{naming ? <BookmarkPlus size={23} aria-hidden="true" /> : action.kind === 'remove' ? <Trash2 size={23} aria-hidden="true" /> : <Check size={23} aria-hidden="true" />}</div>
      <h2 id="de-dialog-title">{title}</h2>
      <p id="de-dialog-description">{body}</p>
      {naming && <Field label="Nombre de la plantilla"><input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} autoFocus required /></Field>}
      <div className="de-dialog-actions"><button type="button" className="de-button de-button-secondary" autoFocus={!naming} onClick={close}>Cancelar</button><button type="submit" className={`de-button ${action.kind === 'remove' ? 'de-button-danger' : 'de-button-primary'}`} disabled={naming && !name.trim()}>{confirmLabel}</button></div>
    </form>
  </dialog>;
}

export default function DesignEditor({ data, updateData }) {
  const editor = useDesignEditor(data, updateData);
  const { document: design, selectedId, notice } = editor;
  const brand = getBrand(data);
  const [tool, setTool] = useState('elements');
  const [device, setDevice] = useState(devices[0]);
  const [zoom, setZoom] = useState(1);
  const [pane, setPane] = useState('canvas');
  const [preview, setPreview] = useState(false);
  const [action, setAction] = useState(null);
  const [dismissedNotice, setDismissedNotice] = useState(null);
  const more = useRef(null);
  const canvasScroll = useRef(null);
  const selected = design.blocks.find(({ id }) => id === selectedId);
  const customTemplates = getCustomTemplates(data);
  const chooseTool = tools.find(({ id }) => id === tool);

  useEffect(() => {
    function shortcuts(event) {
      if (event.defaultPrevented || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'Escape' && preview && !action) setPreview(false);
      if (!(event.ctrlKey || event.metaKey) || preview || action) return;
      const key = event.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        if (key === 'y' || event.shiftKey) editor.redo();
        else editor.undo();
      }
      if (key === 's') {
        event.preventDefault();
        editor.saveDraft();
      }
    }
    window.addEventListener('keydown', shortcuts);
    return () => window.removeEventListener('keydown', shortcuts);
  }, [editor, action, preview]);

  function ask(kind, id) {
    if (more.current) more.current.open = false;
    setAction({ kind, id });
  }

  function confirm(name) {
    if (action.kind === 'publish') editor.publish();
    if (action.kind === 'original') editor.restoreOriginal();
    if (action.kind === 'published') editor.restorePublished();
    if (action.kind === 'remove') editor.removeBlock(action.id);
    if (action.kind === 'custom') editor.saveCustom(name);
    setAction(null);
  }

  function insert(type, props) {
    if (editor.addBlock(type, props)) setPane('canvas');
  }

  function selectLayer(id, showProperties) {
    editor.setSelectedId(id);
    if (showProperties) setPane('properties');
  }

  function editText(id, key, value) {
    editor.patchBlock(id, { props: { [key]: value } });
  }

  function zoomStep(direction) {
    const index = zoomLevels.indexOf(zoom);
    setZoom(zoomLevels[Math.max(0, Math.min(zoomLevels.length - 1, index + direction))]);
  }

  function setPreviewMode(value) {
    setPreview(value);
    setPane('canvas');
  }

  function clearSelection() {
    editor.setSelectedId(null);
    setPane('properties');
  }

  return <div className={`design-editor${preview ? ' de-preview-mode' : ''}`}>
    <header className="de-topbar">
      <div className="de-identity">
        <a className="de-back" href="/panel" aria-label="Volver al panel" title="Volver al panel"><ArrowLeft size={19} aria-hidden="true" /></a>
        <span className="de-mark"><BrandLogo iconOnly /></span>
        <div><h1>Editor de diseño</h1><p>{data.restaurant.name}</p></div>
      </div>
      <div className="de-document-state"><span className={editor.dirty ? 'de-state-draft' : 'de-state-published'}>{editor.dirty ? 'Borrador' : 'Publicado'}</span></div>
      <div className="de-top-actions">
        <button className="de-button de-button-secondary de-save" type="button" aria-label="Guardar borrador" title="Guardar borrador" onClick={() => editor.saveDraft()}><Save size={17} aria-hidden="true" /><span>Guardar borrador</span></button>
        <button type="button" className="de-button de-button-secondary de-preview-button" aria-pressed={preview} onClick={() => setPreviewMode(!preview)}><Eye size={18} aria-hidden="true" />{preview ? 'Volver a editar' : 'Vista previa'}</button>
        <button type="button" className="de-button de-button-primary de-publish" aria-label="Publicar cambios" onClick={() => ask('publish')}><Send size={17} aria-hidden="true" /><span>Publicar<span className="de-publish-suffix"> cambios</span></span></button>
        <details className="de-more" ref={more}>
          <summary className="de-icon-button" title="Más acciones" aria-label="Más acciones"><Ellipsis size={20} aria-hidden="true" /></summary>
          <div className="de-more-menu">
            <button type="button" onClick={() => ask('custom')}><BookmarkPlus size={17} aria-hidden="true" />Guardar como plantilla</button>
            <button type="button" onClick={() => ask('original')}><RotateCcw size={17} aria-hidden="true" />Restaurar diseño original</button>
            <button type="button" onClick={() => ask('published')}><Undo2 size={17} aria-hidden="true" />Restaurar versión publicada</button>
          </div>
        </details>
      </div>
    </header>
    {!preview && <nav className="de-mobile-nav" aria-label="Paneles del editor">
      {[['tools', 'Herramientas', Shapes], ['canvas', 'Lienzo', LayoutTemplate], ['properties', 'Propiedades', SlidersHorizontal]].map(([id, label, Icon]) => <button key={id} type="button" aria-pressed={pane === id} onClick={() => setPane(id)}><Icon size={17} aria-hidden="true" />{label}</button>)}
    </nav>}

    <div className="de-workspace" data-pane={pane}>
      {!preview && <aside className="de-left" aria-label="Herramientas del editor">
        <nav className="de-rail" aria-label="Bibliotecas de diseño">
          {tools.map(({ id, label, icon: Icon }) => <button type="button" key={id} aria-pressed={tool === id} onClick={() => setTool(id)} title={label}>
            <Icon size={20} strokeWidth={1.65} aria-hidden="true" /><span>{label}</span>
          </button>)}
        </nav>
        <section className="de-library" aria-labelledby="de-library-title">
          <div className="de-panel-heading"><h2 id="de-library-title">{chooseTool.label}</h2></div>
          <div className="de-library-content" key={tool}>
            {tool === 'templates' && <TemplateLibrary activeId={design.originId || design.templateId} customTemplates={customTemplates} choose={(id) => { if (editor.selectTemplate(id)) setPane('canvas'); }} />}
            {tool === 'elements' && <BlockLibrary types={Object.keys(BLOCKS)} insert={insert} />}
            {tool === 'text' && <BlockLibrary types={textBlocks} insert={insert} />}
            {tool === 'sections' && <BlockLibrary types={sectionBlocks} insert={insert} />}
            {tool === 'images' && <ImageLibrary brand={brand} appearance={design.appearance} patchAppearance={editor.patchAppearance} insert={insert} />}
            {tool === 'background' && <BackgroundLibrary appearance={design.appearance} patch={editor.patchAppearance} />}
            {tool === 'colors' && <ColorLibrary appearance={design.appearance} patch={editor.patchAppearance} brand={brand} />}
            {tool === 'fonts' && <FontLibrary appearance={design.appearance} patch={editor.patchAppearance} brand={brand} />}
            {tool === 'layers' && <LayerList editor={editor} onChoose={selectLayer} />}
          </div>
        </section>
      </aside>}

      <section className="de-stage" aria-label={preview ? 'Vista previa de la carta' : 'Lienzo de diseño'}>
        <div className="de-stage-bar">
          {!preview && <div className="de-history" role="group" aria-label="Historial">
            <IconButton label="Deshacer" icon={Undo2} disabled={!editor.canUndo} onClick={editor.undo} />
            <IconButton label="Rehacer" icon={Redo2} disabled={!editor.canRedo} onClick={editor.redo} />
          </div>}
          <div className="de-device-controls" role="group" aria-label="Dispositivo de vista previa">
            {devices.map(({ id, label, width, icon: Icon }) => <button type="button" key={id} aria-label={label} aria-pressed={device.id === id} title={label} onClick={() => { setDevice({ id, label, width, icon: Icon }); canvasScroll.current?.scrollTo(0, 0); }}><Icon size={18} aria-hidden="true" /><span>{label}</span></button>)}
          </div>
          <div className="de-zoom" role="group" aria-label="Zoom">
            <IconButton label="Alejar" icon={Minus} disabled={zoom === zoomLevels[0]} onClick={() => zoomStep(-1)} />
            <button className="de-zoom-reset" type="button" title="Restablecer zoom" aria-label={`Restablecer zoom, ${Math.round(zoom * 100)} por ciento`} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
            <IconButton label="Acercar" icon={Plus} disabled={zoom === zoomLevels.at(-1)} onClick={() => zoomStep(1)} />
          </div>
        </div>
        <div className="de-stage-scroll" ref={canvasScroll}>
          <div className="de-stage-content">
            <div className="de-artboard-label"><span>{device.label}</span><span>{device.width} px</span></div>
            <DesignCanvas data={data} document={design} width={device.width} zoom={zoom} editing={!preview} selectedId={selectedId} onSelect={editor.setSelectedId} onEditText={editText} onMove={editor.moveBlock} />
          </div>
        </div>
      </section>

      {!preview && <aside className="de-right" aria-label="Propiedades del diseño">
        <div className="de-panel-heading"><h2>Propiedades</h2>{selected && <IconButton label="Abrir diseño general" icon={SlidersHorizontal} onClick={clearSelection} />}</div>
        <div className="de-inspector" key={selected?.id || 'general'}>
          {selected ? <BlockInspector data={data} block={selected} editor={editor} askRemove={(block) => ask('remove', block.id)} /> : <GlobalInspector data={data} editor={editor} brand={brand} />}
        </div>
      </aside>}
    </div>

    {notice && notice !== dismissedNotice && <div className={`de-notice de-notice-${notice.type}`}>
      <div role={notice.type === 'error' ? 'alert' : 'status'}>{notice.type === 'error' ? <CircleAlert size={19} aria-hidden="true" /> : <Check size={19} aria-hidden="true" />}<span>{notice.text}</span></div>
      <IconButton label="Cerrar aviso" icon={X} onClick={() => setDismissedNotice(notice)} />
    </div>}
    {action && <EditorDialog action={action} close={() => setAction(null)} apply={confirm} />}
  </div>;
}
