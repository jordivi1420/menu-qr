import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Copy, Image as ImageIcon, Pencil, Trash2, WandSparkles, X } from 'lucide-react';
import DataTable, { TableActions } from '../admin/DataTable.jsx';
import { formatPrice, newId } from '../menu-data.js';
import { generateVariants, getValidVariants, variantLabel } from '../product-model.js';
import { selectedDishVariant, VariantOptions } from '../templates/DishOptions.jsx';
import { AddButton, IconButton, numericEntry, PhotoUploader, ProductField, ProductInput, ProductMoney, ProductSection, ProductSelect } from './ProductFields.jsx';
import './variant-editor.css';

const normalize = (value) => value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
const keyOf = (values) => JSON.stringify(Object.entries(values).sort(([left], [right]) => left.localeCompare(right)));
const nameKey = (name) => name.trim().normalize('NFKC').toLocaleLowerCase('es');
const labelOnly = (label) => <span className="rp-sr-only">{label}</span>;
const priceValid = (value) => numericEntry(value) >= 0 && numericEntry(value) <= 99999999;
const suggestions = [
  { name: 'Tamaño', values: ['Pequeño', 'Mediano', 'Grande'] },
  { name: 'Sabor', values: ['Hawaiana', 'Pepperoni', 'Mexicana'] },
  { name: 'Relleno', values: ['Carne', 'Pollo', 'Queso'] },
];

function repeatedNames(items) {
  const names = new Set();
  const repeated = new Set();
  for (const { name } of items) {
    const key = nameKey(name);
    if (key && names.has(key)) repeated.add(key);
    names.add(key);
  }
  return repeated;
}

function move(items, index, delta) {
  const next = index + delta;
  if (next < 0 || next >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[next]] = [copy[next], copy[index]];
  return copy;
}

function Attributes({ draft, onChange, showErrors }) {
  const repeated = repeatedNames(draft.attributeGroups);
  const availableSuggestions = suggestions.filter((preset) => !draft.attributeGroups.some(({ name }) => nameKey(name) === nameKey(preset.name)));

  function addGroup(preset) {
    const values = (preset?.values || ['']).map((name) => ({ id: newId(), name }));
    const group = { id: newId(), name: preset?.name || '', values };
    onChange((current) => ({
      attributeGroups: [...current.attributeGroups, group],
      variants: current.variants.map((variant) => ({ ...variant, values: { ...variant.values, [group.id]: values[0].id } })),
    }));
  }

  function setGroup(id, change) {
    onChange((current) => ({ attributeGroups: current.attributeGroups.map((group) => group.id === id ? change(group) : group) }));
  }

  function removeGroup(id) {
    onChange((current) => {
      const attributeGroups = current.attributeGroups.filter((group) => group.id !== id);
      const seen = new Set();
      const variants = attributeGroups.length ? current.variants.flatMap((variant) => {
        const values = Object.fromEntries(Object.entries(variant.values).filter(([key]) => key !== id));
        const key = keyOf(values);
        if (seen.has(key)) return [];
        seen.add(key);
        return [{ ...variant, values }];
      }) : [];
      return { attributeGroups, variants };
    });
  }

  function addValue(id) {
    const value = { id: newId(), name: '' };
    setGroup(id, (group) => ({ ...group, values: [...group.values, value] }));
  }

  function removeValue(groupId, valueId) {
    onChange((current) => ({
      attributeGroups: current.attributeGroups.map((group) => group.id === groupId ? { ...group, values: group.values.filter(({ id }) => id !== valueId) } : group),
      variants: current.variants.filter(({ values }) => values[groupId] !== valueId),
    }));
  }

  return <ProductSection title="Atributos y valores" className="pv-section" description="Un atributo es lo que cambia en el producto. Sus valores son las alternativas que el cliente puede elegir.">
    {availableSuggestions.length > 0 && <div className="pv-examples"><span>Añade un ejemplo</span>{availableSuggestions.map((preset) =>
      <button type="button" className="rp-button rp-secondary" key={preset.name} onClick={() => addGroup(preset)}>{preset.name}</button>)}</div>}
    {draft.attributeGroups.map((group, index) => {
      const repeatedValues = repeatedNames(group.values);
      return <fieldset className="pv-panel pv-attribute" key={group.id}>
      <legend>{group.name.trim() || `Atributo ${index + 1}`}</legend>
      <div className="pv-attribute-head">
        <ProductInput label={`Nombre del atributo ${index + 1}`} value={group.name} onChange={(name) => setGroup(group.id, (item) => ({ ...item, name }))} maxLength={45} placeholder="Ej. Tamaño"
          error={repeated.has(nameKey(group.name)) ? 'Ya existe un atributo con este nombre.' : showErrors && !group.name.trim() ? 'Escribe un nombre para el atributo.' : undefined} />
        <div className="pv-controls">
          <IconButton icon={ArrowUp} label={`Subir atributo ${index + 1}`} disabled={index === 0} onClick={() => onChange((current) => ({ attributeGroups: move(current.attributeGroups, index, -1) }))} />
          <IconButton icon={ArrowDown} label={`Bajar atributo ${index + 1}`} disabled={index === draft.attributeGroups.length - 1} onClick={() => onChange((current) => ({ attributeGroups: move(current.attributeGroups, index, 1) }))} />
          <IconButton icon={Trash2} label={`Eliminar atributo ${index + 1}`} danger onClick={() => removeGroup(group.id)} />
        </div>
      </div>
      <div className="pv-value-list"><span className="pv-value-label">Valores del atributo</span>{group.values.map((value, position) => <div className="pv-value" key={value.id}>
        <ProductInput label={labelOnly(`Valor ${position + 1} del atributo ${index + 1}`)} value={value.name} placeholder="Ej. Grande" onChange={(name) => setGroup(group.id, (item) => ({ ...item, values: item.values.map((entry) => entry.id === value.id ? { ...entry, name } : entry) }))} maxLength={45}
          error={repeatedValues.has(nameKey(value.name)) ? 'Este valor ya está en el atributo.' : showErrors && !value.name.trim() ? 'Escribe un valor.' : undefined} />
        <div className="pv-controls">
          <IconButton icon={ArrowUp} label={`Subir valor ${position + 1} del atributo ${index + 1}`} disabled={position === 0} onClick={() => setGroup(group.id, (item) => ({ ...item, values: move(item.values, position, -1) }))} />
          <IconButton icon={ArrowDown} label={`Bajar valor ${position + 1} del atributo ${index + 1}`} disabled={position === group.values.length - 1} onClick={() => setGroup(group.id, (item) => ({ ...item, values: move(item.values, position, 1) }))} />
          <IconButton icon={Trash2} label={`Eliminar valor ${position + 1} del atributo ${index + 1}`} danger onClick={() => removeValue(group.id, value.id)} />
        </div>
      </div>)}
      {showErrors && !group.values.length && <p className="rp-field-error">Añade al menos un valor a este atributo.</p>}</div>
      <AddButton label="Añadir valor" onClick={() => addValue(group.id)} />
    </fieldset>})}
    <div className="pc-section-actions"><AddButton label="Añadir atributo" onClick={addGroup} /></div>
  </ProductSection>;
}

function CombinationComposer({ draft, source, onAdd, onClose }) {
  const [values, setValues] = useState({});
  const [attempted, setAttempted] = useState(false);
  const entries = draft.attributeGroups.map(({ id }) => [id, values[id]]);
  const combination = Object.fromEntries(entries);
  const complete = draft.attributeGroups.every(({ id, values: options }) => options.some((option) => option.id === values[id]));
  const duplicate = complete && draft.variants.some((variant) => keyOf(variant.values) === keyOf(combination));

  function add() {
    setAttempted(true);
    if (!complete || duplicate) return;
    const base = numericEntry(draft.price);
    onAdd({ price: Number.isFinite(base) ? base : 0, promoPrice: null, photo: null, description: '', available: true, ...source, id: newId(), values: combination });
  }

  return <fieldset className="pv-panel pv-composer">
    <legend>{source ? `Duplicar ${variantLabel(draft, source)}` : 'Nueva combinación'}</legend>
    {source && <p className="rp-field-hint">Elige una combinación distinta. Se copiarán los precios, la foto y la descripción.</p>}
    <div className="pv-combination-fields">{draft.attributeGroups.map((group, index) => <ProductSelect key={group.id} label={group.name || `Atributo ${index + 1}`} value={values[group.id]}
      error={attempted && !group.values.some(option => option.id === values[group.id]) ? 'Selecciona un valor.' : undefined}
      onChange={(value) => setValues((current) => ({ ...current, [group.id]: value }))}>
      <option value="">Selecciona un valor</option>{group.values.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </ProductSelect>)}</div>
    {duplicate && <p className="rp-field-error" role="alert">Esta combinación ya existe. Elige valores diferentes.</p>}
    <div className="pc-section-actions"><button type="button" className="rp-button rp-secondary" onClick={onClose}>Cancelar variante</button><button type="button" className="rp-button rp-primary" onClick={add}>{source ? 'Duplicar combinación' : 'Guardar combinación'}</button></div>
  </fieldset>;
}

function BulkEditor({ count, apply, onClose }) {
  const [price, setPrice] = useState('');
  const [promoPrice, setPromoPrice] = useState('');
  const [availability, setAvailability] = useState('');
  const [clearPromo, setClearPromo] = useState(false);
  const [error, setError] = useState('');

  function run() {
    const patch = {};
    if (price !== '') patch.price = numericEntry(price);
    if (clearPromo) patch.promoPrice = null;
    else if (promoPrice !== '') patch.promoPrice = numericEntry(promoPrice);
    if (availability) patch.available = availability === 'available';
    if (!Object.keys(patch).length) { setError('Indica un precio o una disponibilidad para aplicar.'); return; }
    if ((price !== '' && !priceValid(price)) || (!clearPromo && promoPrice !== '' && !priceValid(promoPrice))) {
      setError('Ingresa precios enteros en pesos colombianos.');
      return;
    }
    setError(apply(patch) || '');
  }

  return <fieldset className="pv-panel pv-bulk">
    <legend>Edición masiva · {count} {count === 1 ? 'seleccionada' : 'seleccionadas'}</legend>
    <div className="pv-bulk-fields">
      <ProductMoney label="Precio masivo (COP)" value={price} onChange={setPrice} placeholder="Sin cambios" />
      <ProductMoney label="Precio promocional masivo (COP)" value={promoPrice} onChange={setPromoPrice} placeholder="Sin cambios" disabled={clearPromo} />
      <ProductSelect label="Disponibilidad masiva" value={availability} onChange={setAvailability}>
        <option value="">Sin cambios</option><option value="available">Disponible</option><option value="unavailable">Agotada</option>
      </ProductSelect>
    </div>
    <label className="rp-form-checkbox"><input type="checkbox" checked={clearPromo} onChange={(event) => setClearPromo(event.target.checked)} />Quitar precios promocionales</label>
    {error && <p className="rp-field-error" role="alert">{error}</p>}
    <div className="pc-section-actions">
      <button type="button" className="rp-button rp-secondary" onClick={onClose}>Cerrar edición masiva</button>
      <button type="button" className="rp-button rp-primary" onClick={run}>Aplicar a las variantes</button>
    </div>
  </fieldset>;
}

function VariantDetails({ variant, name, change, onUploadState, close }) {
  return <section className="pv-panel pv-inspector" aria-label={`Editar ${name}`}>
    <header><h3>{name}</h3><IconButton icon={X} label="Cerrar edición de variante" onClick={close} /></header>
    <ProductField label="Descripción de la variante">{(field) => <textarea {...field} rows={3} value={variant.description ?? ''} maxLength={250}
      onChange={(event) => change({ description: event.target.value })} />}</ProductField>
    <div className="pv-variant-photo">
      {variant.photo && <img src={variant.photo} alt={`Foto de ${name}`} />}
      <PhotoUploader label={variant.photo ? 'Cambiar foto de la variante' : 'Subir foto de la variante'}
        onUpload={(photo) => change({ photo })} onUploadState={onUploadState} />
      {variant.photo && <IconButton icon={Trash2} label={`Quitar foto de ${name}`} danger onClick={() => change({ photo: null })} />}
    </div>
  </section>;
}

function VariantPreview({ draft }) {
  const [selectedId, setSelectedId] = useState(null);
  const variants = getValidVariants(draft);
  const variant = selectedDishVariant(variants, selectedId);
  if (!variant) return null;
  const price = numericEntry(variant.price);
  const offer = numericEntry(variant.promoPrice);
  const discounted = priceValid(variant.promoPrice) && offer < price;

  return <details className="pv-panel pv-preview">
    <summary>Vista previa de las presentaciones <ChevronDown size={16} aria-hidden="true" /></summary>
    <div className="pv-preview-layout">
      <VariantOptions dish={draft} variants={variants} variant={variant} choose={setSelectedId} />
      <div aria-live="polite" className="pv-preview-product">
        {(variant.photo || draft.photo) && <img src={variant.photo || draft.photo} alt="" />}
        <strong>{variantLabel(draft, variant)}</strong>
        {priceValid(variant.price) && <span>{discounted && <del>{formatPrice(price)}</del>} {formatPrice(discounted ? offer : price)}</span>}
        {variant.description && <p>{variant.description}</p>}
        {draft.available === false || variant.available === false ? <small>Agotada</small> : null}
      </div>
    </div>
  </details>;
}

export default function VariantEditor({ draft, priceIssue, onChange, onUploadState, showErrors = false, issue }) {
  const [selected, setSelected] = useState([]);
  const [composer, setComposer] = useState(null);
  const [inspectedId, setInspectedId] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  const [reveal, setReveal] = useState(null);
  const tools = useRef(null);
  const inspector = useRef(null);
  const bulk = useRef(null);
  const hasAttributes = draft.attributeGroups.length > 0;
  const complete = hasAttributes && draft.attributeGroups.every((group) => group.name.trim() && group.values.length && group.values.every((value) => value.name.trim()));
  const duplicates = repeatedNames(draft.attributeGroups).size > 0 || draft.attributeGroups.some(({ values }) => repeatedNames(values).size > 0);
  const ready = complete && !duplicates;
  const count = hasAttributes ? draft.attributeGroups.reduce((total, group) => total * group.values.length, 1) : 0;
  const activeSelection = selected.filter((id) => draft.variants.some((variant) => variant.id === id));
  const rowKeys = new Set();
  const rows = draft.variants.map((variant) => {
    const key = keyOf(variant.values);
    const duplicate = rowKeys.has(key);
    rowKeys.add(key);
    return { ...variant, name: variantLabel(draft, variant) || 'Variante sin nombre', duplicate };
  });
  const inspected = rows.find(({ id }) => id === inspectedId);
  const validVariantsCount = getValidVariants(draft).length;

  function changeVariant(id, patch) {
    onChange((current) => ({ variants: current.variants.map((variant) => variant.id === id ? { ...variant, ...patch } : variant) }));
  }

  function generate() {
    try {
      const base = numericEntry(draft.price);
      const variants = generateVariants(draft.attributeGroups, draft.variants, Number.isFinite(base) ? base : 0);
      onChange({ variants });
      setComposer(null);
      setNotice({ text: `${variants.length} ${variants.length === 1 ? 'combinación lista' : 'combinaciones listas'}.` });
    } catch (error) {
      setNotice({ text: error.message, error: true });
    }
  }

  function applyBulk(patch) {
    const ids = new Set(activeSelection);
    const variants = draft.variants.map((variant) => ids.has(variant.id) ? { ...variant, ...patch } : variant);
    if (variants.some((variant) => ids.has(variant.id) && variant.promoPrice != null && variant.promoPrice !== '' &&
      (!priceValid(variant.promoPrice) || numericEntry(variant.promoPrice) >= numericEntry(variant.price)))) {
      return 'El precio promocional debe quedar por debajo del precio normal de todas las variantes seleccionadas.';
    }
    onChange({ variants });
    setNotice({ text: `Cambios aplicados a ${activeSelection.length} ${activeSelection.length === 1 ? 'variante' : 'variantes'}.` });
    setSelected([]);
    setBulkOpen(false);
    return '';
  }

  function moneyColumn(field, header, label) {
    return {
      id: field, header, width: '145px', align: 'right',
      value: (row) => Number.isFinite(numericEntry(row[field])) ? numericEntry(row[field]) : undefined,
      sort: true,
      cell: (row) => {
        const promo = field === 'promoPrice';
        const value = row[field] ?? '';
        let error;
        if (priceIssue?.id === row.id && priceIssue.field === field) error = priceIssue.message;
        else if ((!promo || value !== '') && (value !== '' || showErrors) && !priceValid(value)) error = 'Ingresa un precio válido en COP.';
        else if (promo && value !== '' && priceValid(row.price) && numericEntry(value) >= numericEntry(row.price)) error = 'Debe ser menor que el precio normal.';
        return <ProductMoney label={labelOnly(`${label} de ${row.name}`)} data-variant-field={field} value={value}
          placeholder={promo ? 'Sin oferta' : '0'} error={error} onChange={(price) => changeVariant(row.id, { [field]: price })} />;
      },
    };
  }

  const columns = [
    { id: 'name', header: 'Combinación', mobile: 'primary', value: (row) => row.name, sort: true, cell: (row) => (
      <div className="pv-row-name">
        {row.photo ? <img src={row.photo} alt="" /> : <span className="pv-thumbnail"><ImageIcon size={16} aria-hidden="true" /></span>}
        <div><strong>{row.name}</strong>{row.duplicate && <p className="rp-field-error">Combinación duplicada</p>}</div>
      </div>
    ) },
    moneyColumn('price', 'Precio (COP)', 'Precio'),
    moneyColumn('promoPrice', 'Promoción (COP)', 'Precio promocional'),
    {
      id: 'availability', header: 'Estado', width: '142px',
      filter: { label: 'Filtrar disponibilidad', options: [{ value: 'available', label: 'Disponible' }, { value: 'sold', label: 'Agotada' }],
        match: (row, value) => (row.available !== false) === (value === 'available') },
      cell: (row) => <label className="pv-stock">
        <input type="checkbox" checked={row.available !== false} aria-label={`Disponibilidad de variante ${row.name}`}
          onChange={(event) => changeVariant(row.id, { available: event.target.checked })} />
        <span>{row.available === false ? 'Agotada' : 'Disponible'}</span>
      </label>,
    },
  ];

  function showBulk() {
    setBulkOpen(true);
    requestAnimationFrame(() => bulk.current?.scrollIntoView({ block: 'nearest' }));
  }

  return <>
    <Attributes draft={draft} onChange={onChange} showErrors={showErrors} />
    <ProductSection title="Combinaciones" className="pv-section"
      description="Genera todas las combinaciones o agrega solo las que ofreces. Al regenerar se conservan los precios y las fotos de las existentes.">
      <div className="pv-variant-tools" ref={tools}>
        <button type="button" className="rp-button rp-primary" onClick={generate} disabled={!ready}><WandSparkles size={17} aria-hidden="true" />Generar combinaciones{count > 0 ? ` (${count})` : ''}</button>
        <AddButton label="Agregar combinación" onClick={() => { setComposer({}); setNotice(null); }} disabled={!ready} />
      </div>
      {!complete && <p className={showErrors ? 'rp-field-error' : 'rp-field-hint'}>Completa el nombre y al menos un valor de cada atributo.</p>}
      {duplicates && <p className="rp-field-error" role="alert">Usa nombres distintos para los atributos y sus valores.</p>}
      {showErrors && ready && (!rows.length || validVariantsCount !== rows.length) &&
        <p className="rp-field-error" role="alert">{issue || 'Agrega al menos una combinación con valores válidos.'}</p>}
      {notice && <p className={notice.error ? 'rp-field-error' : 'pc-inline-note'} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      {composer && ready && <CombinationComposer key={composer.source?.id || 'new'} draft={draft} source={composer.source} onClose={() => setComposer(null)} onAdd={(variant) => {
        onChange((current) => ({ variants: [...current.variants, variant] }));
        setComposer(null);
        setReveal(variant.id);
      }} />}
      {bulkOpen && activeSelection.length > 0 && <div ref={bulk}><BulkEditor count={activeSelection.length} apply={applyBulk} onClose={() => setBulkOpen(false)} /></div>}
      <DataTable
        label="Variantes del producto"
        rows={rows}
        columns={columns}
        rowLabel={(row) => row.name}
        rowProps={(row) => ({ 'data-variant-id': row.id })}
        search={{ label: 'Buscar variantes', placeholder: 'Buscar combinación…', match: (row, query) => normalize(row.name).includes(normalize(query)) }}
        pageSizes={[8, 16, 24, 48]}
        defaultPageSize={8}
        revealRowId={priceIssue?.id || reveal}
        onRevealRow={(row) => {
          if (priceIssue) {
            row.querySelector(`[data-variant-field="${priceIssue.field}"]`)?.focus({ preventScroll: true });
            row.scrollIntoView({ block: 'nearest' });
          }
          if (reveal) setReveal(null);
        }}
        emptyState={({ filtered }) => <p>{filtered ? 'No hay combinaciones que coincidan con los filtros.' : 'Las combinaciones que generes aparecerán aquí.'}</p>}
        selection={{ ids: activeSelection, onChange: setSelected, renderActions: () => (
          <button type="button" className="rp-button rp-secondary" onClick={showBulk}>Editar selección</button>
        ) }}
        actions={(row) => <TableActions label={`Acciones de ${row.name}`} items={[
          { label: 'Editar foto y descripción', icon: Pencil, onSelect: () => {
            setInspectedId(row.id);
            requestAnimationFrame(() => inspector.current?.scrollIntoView({ block: 'nearest' }));
          } },
          { label: 'Duplicar combinación', icon: Copy, disabled: !ready, onSelect: () => {
            setComposer({ source: draft.variants.find(({ id }) => id === row.id) });
            setNotice(null);
            requestAnimationFrame(() => tools.current?.scrollIntoView({ block: 'nearest' }));
          } },
          { label: 'Eliminar variante', icon: Trash2, danger: true, onSelect: () =>
            onChange((current) => ({ variants: current.variants.filter(({ id }) => id !== row.id) })) },
        ]} />}
      />
      {inspected && <div ref={inspector}>
        <VariantDetails key={inspected.id} variant={inspected} name={inspected.name} change={(patch) => changeVariant(inspected.id, patch)}
          onUploadState={onUploadState} close={() => setInspectedId(null)} />
      </div>}
      {ready && rows.length > 0 && <VariantPreview draft={draft} />}
    </ProductSection>
  </>;
}
