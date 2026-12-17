import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, ImagePlus, Palette, Search, X } from 'lucide-react';
import { FONTS } from './graphic-fonts.js';
import { readGraphicImage } from './graphic-media.js';

export const labelOptions = (pairs) => pairs.map(([value, label]) => ({ value, label }));
export const GraphicBrandPaletteContext = createContext([]);

export function IconAction({ label, icon: Icon, className = '', size = 17, ...props }) {
  return <button type="button" className={`ge-icon ${className}`} aria-label={label} title={label} {...props}><Icon size={size} strokeWidth={1.8} aria-hidden="true" /></button>;
}

export function Action({ icon: Icon, children, className = '', ...props }) {
  return <button type="button" className={`ge-button ${className}`} {...props}>{Icon && <Icon size={17} strokeWidth={1.8} aria-hidden="true" />}{children}</button>;
}

export function Field({ label, children, inline = false }) {
  const id = useId();
  return <div className={`ge-field${inline ? ' ge-field-inline' : ''}`}><label htmlFor={id}>{label}</label>{children(id)}</div>;
}

export function TextField({ label, value, change, area = false, placeholder, maxLength = 160, type = 'text', inline, readOnly = false }) {
  const Element = area ? 'textarea' : 'input';
  return <Field label={label} inline={inline}>{(id) => <Element id={id} type={area ? undefined : type} rows={area ? 3 : undefined} placeholder={placeholder} value={value ?? ''} maxLength={maxLength} readOnly={readOnly} onChange={readOnly ? undefined : (event) => change(event.target.value)} />}</Field>;
}

export function NumberField({ label, value, change, min = -4096, max = 4096, step = 1, suffix, inline = false }) {
  const display = Number.isFinite(value) ? Math.round(value * 100) / 100 : '';
  const [draft, setDraft] = useState(display);
  useEffect(() => setDraft(display), [display]);

  function update(next) {
    setDraft(next);
    const number = Number(next);
    if (next !== '' && Number.isFinite(number) && number >= min && number <= max && number !== value) change(number);
  }

  function normalize() {
    if (draft === '' || draft === display) return setDraft(display);
    const next = Math.max(min, Math.min(max, Number(draft)));
    if (Number.isFinite(next)) update(next);
    else setDraft(display);
  }

  return <Field label={label} inline={inline}>{(id) => <span className="ge-number"><input id={id} value={draft} type="number" min={min} max={max} step={step} onChange={(event) => update(event.target.value)} onBlur={normalize} />{suffix && <small aria-hidden="true">{suffix}</small>}</span>}</Field>;
}

export function SelectField({ label, value, change, options, inline = false }) {
  return <Field label={label} inline={inline}>{(id) => <span className="ge-select"><select id={id} value={value ?? ''} onChange={(event) => change(event.target.value)}>{options.map(({ value: entry, label: name }) => <option key={entry} value={entry}>{name}</option>)}</select><ChevronDown size={15} aria-hidden="true" /></span>}</Field>;
}

export function ColorField({ label, value, change, fallback = '#36302d', compact = false }) {
  const color = /^#[a-f0-9]{6}$/i.test(value || '') ? value : fallback;
  const palette = useContext(GraphicBrandPaletteContext);
  const popoverId = useId();
  const popover = useRef(null);
  function positionPalette(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const width = Math.min(222, window.innerWidth - 16);
    Object.assign(popover.current.style, {
      width: `${width}px`,
      left: `${Math.max(8, Math.min(bounds.left, window.innerWidth - width - 8))}px`,
      top: bounds.bottom + 220 > window.innerHeight ? 'auto' : `${bounds.bottom + 6}px`,
      bottom: bounds.bottom + 220 > window.innerHeight ? `${window.innerHeight - bounds.top + 6}px` : 'auto',
    });
  }
  const picker = palette.length > 0 && <>
    <button type="button" className="ge-icon ge-brand-palette-trigger" aria-label={`Colores de marca para ${label.toLowerCase()}`}
      title="Colores de marca" popoverTarget={popoverId} onClick={positionPalette}><Palette size={15} aria-hidden="true" /></button>
    <span className="ge-brand-palette" id={popoverId} ref={popover} popover="auto" aria-label="Colores de marca">
      <strong>Colores de marca</strong><span>
        {palette.map(swatch => <button key={swatch.id} type="button" style={{ backgroundColor: swatch.color }}
          title={`${swatch.name} · ${swatch.color.toUpperCase()}`} aria-label={`Usar ${swatch.name} ${swatch.color.toUpperCase()}`}
          onClick={() => { change(swatch.color); popover.current.hidePopover() }} />)}
      </span>
    </span>
  </>;
  if (compact) return <span className="ge-brand-color-control"><label className="ge-compact-color" title={label}><span className="ge-sr-only">{label}</span><input type="color" value={color} onChange={(event) => change(event.target.value)} /></label>{picker}</span>;
  return <Field label={label}>{(id) => <span className="ge-brand-color-control"><span className="ge-color"><input id={id} type="color" value={color} onChange={(event) => change(event.target.value)} /><small aria-hidden="true">{color.toUpperCase()}</small></span>{picker}</span>}</Field>;
}

export function RangeField({ label, value, change, min = 0, max = 100, step = 1, pretty = (number) => number }) {
  return <Field label={label}>{(id) => <span className="ge-range"><input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(event) => change(Number(event.target.value))} /><output aria-hidden="true">{pretty(value)}</output></span>}</Field>;
}

export function ToggleField({ label, checked, change }) {
  return <label className="ge-toggle"><span>{label}</span><input type="checkbox" checked={Boolean(checked)} onChange={(event) => change(event.target.checked)} /></label>;
}

export function Group({ title, children, open = false }) {
  return <details className="ge-group" open={open}><summary>{title}<ChevronDown size={16} aria-hidden="true" /></summary><div className="ge-group-body">{children}</div></details>;
}

export function Upload({ label, value, change, canRemove = false }) {
  const input = useRef(null);
  const active = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function load(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setPending(true);
    setError('');
    try {
      const source = await readGraphicImage(file);
      if (active.current) change(source);
    } catch (error) {
      if (active.current) setError(error.message || 'Esta imagen no se pudo abrir.');
    } finally {
      if (active.current) setPending(false);
    }
  }

  return <div className="ge-upload">
    <input hidden ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/avif" aria-label={label} onChange={load} />
    {value && <img src={value} alt="" />}
    <div className="ge-upload-actions"><Action icon={ImagePlus} disabled={pending} onClick={() => input.current?.click()}>{pending ? 'Procesando…' : label}</Action>{canRemove && value && <IconAction label="Quitar imagen" icon={X} onClick={() => change(null)} />}</div>
    {error && <p className="ge-inline-error" role="alert">{error}</p>}
  </div>;
}

export function SearchField({ label, value, change, placeholder }) {
  return <label className="ge-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(event) => change(event.target.value)} /></label>;
}

export function FontSelector({ value, change, compact = false }) {
  const [query, setQuery] = useState('');
  const popover = useRef(null);
  const source = FONTS.find(({ id }) => id === value) || FONTS[0];
  const filter = query.trim().toLocaleLowerCase('es');
  const fonts = FONTS.filter(({ label, category }) => `${label} ${category}`.toLocaleLowerCase('es').includes(filter));
  const panelId = useId();

  return <div className={`ge-font-picker${compact ? ' ge-font-compact' : ''}`}>
    {!compact && <span className="ge-font-label">Tipografía</span>}
    <button className="ge-font-trigger" aria-label="Seleccionar tipografía" title="Seleccionar tipografía" type="button" popoverTarget={panelId} onClick={(event) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      const rail = popover.current;
      rail.style.setProperty('--ge-anchor-x', `${Math.max(8, Math.min(bounds.left, window.innerWidth - 300))}px`);
      rail.style.setProperty('--ge-anchor-y', `${Math.min(bounds.bottom + 5, Math.max(8, window.innerHeight - 390))}px`);
    }}><span style={{ fontFamily: source?.family }}>{source?.label || 'Tipografía'}</span><ChevronDown size={14} aria-hidden="true" /></button>
    <div ref={popover} id={panelId} popover="auto" className="ge-font-popover">
      <SearchField label="Buscar fuente" value={query} change={setQuery} placeholder="Buscar tipografía" />
      <div className="ge-font-options">{fonts.map(({ id, label, family, category }) => <button key={id} type="button" aria-pressed={value === id} onClick={() => { change(id); popover.current?.hidePopover(); }}>
        <strong style={{ fontFamily: family }}>{label}</strong><small>{category}</small>{value === id && <Check size={15} aria-hidden="true" />}
      </button>)}</div>
      {!fonts.length && <p className="ge-muted">No hay tipografías para esa búsqueda.</p>}
    </div>
  </div>;
}
