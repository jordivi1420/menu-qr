import { useId, useState } from 'react';
import {
  BadgePercent, Boxes, Check, ChevronDown, Grid2X2, ImageOff,
  Layers3, List, PackageOpen, Pencil, Plus, Search, SlidersHorizontal, Trash2, X,
} from 'lucide-react';
import CurrencyInput from '../admin/CurrencyInput.jsx';
import DataTable, { TableActions, TableStatus } from '../admin/DataTable.jsx';
import { parseCop } from '../admin/currency.js';
import { formatPrice } from '../menu-data.js';
import { getProductPhoto, getProductPricing, getValidVariants, getVariantPricing } from '../product-model.js';
import './product-inventory.css';

const kinds = { simple: 'Simple', variant: 'Con variantes', combo: 'Combo', promotion: 'Promoción' };
const sortOptions = [
  ['name-asc', 'Nombre, A–Z'], ['name-desc', 'Nombre, Z–A'],
  ['price-asc', 'Menor precio'], ['price-desc', 'Mayor precio'],
];
const statusOptions = [['available', 'Disponible'], ['unavailable', 'No disponible'], ['sold', 'Agotado'], ['scheduled', 'Programada'], ['paused', 'Pausada']];
const searchKey = (value) => String(value || '').trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
const names = new Intl.Collator('es-CO', { sensitivity: 'base', numeric: true });
const availabilityMatches = (entry, status) => status === 'unavailable' ? entry.status !== 'available' : entry.status === status;
const matchesProduct = (entry, query) => searchKey(`${entry.dish.name} ${entry.dish.description || ''} ${entry.category || ''} ${kinds[entry.type]}`).includes(query);
const filterOptions = (options) => options.map(([value, label]) => ({ value, label }));
const nameSort = (left, right) => names.compare(left.dish.name, right.dish.name);

function priceSort(left, right, direction) {
  const tie = direction === 'desc' ? -1 : 1;
  if (left.pricing.priceAvailable !== right.pricing.priceAvailable) return (left.pricing.priceAvailable ? -1 : 1) * tie;
  return left.min - right.min || nameSort(left, right) * tie;
}

export function inventoryEntry(dish, dishes, category, now) {
  const type = Object.hasOwn(kinds, dish.type) ? dish.type : 'simple';
  const pricing = getProductPricing(dish, dishes, now);
  const variants = type === 'variant' ? getValidVariants(dish).map(getVariantPricing) : [];
  const all = variants.map(({ price }) => price);
  const enabled = dish.available !== false;
  const status = pricing.available ? 'available' : type === 'promotion' && !enabled ? 'paused'
    : type === 'promotion' && !pricing.active && pricing.priceAvailable ? 'scheduled' : 'sold';
  return {
    dish, type, category, pricing, enabled, status, photo: getProductPhoto(dish, pricing), count: variants.length,
    min: all.length ? Math.min(...all) : pricing.price,
    max: all.length ? Math.max(...all) : pricing.price,
  };
}

function InventorySelect({ label, value, onChange, options }) {
  return <div className="pi-select">
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
    <ChevronDown size={15} aria-hidden="true" />
  </div>;
}

export function InventoryPhoto({ src, className = '', eager = false }) {
  const [failed, setFailed] = useState(false);
  return <span className={`pi-photo ${className}`}>
    {src && !failed ? <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} /> : <ImageOff size={19} strokeWidth={1.55} aria-hidden="true" />}
  </span>;
}

export function InventoryPrice({ entry }) {
  const { pricing, min, max } = entry;
  if (!pricing.priceAvailable) return <span className="pi-price-missing">Sin precio</span>;
  return <div className="pi-price">
    <strong><span>{formatPrice(min)}</span>{min !== max && <> <span>– {formatPrice(max)}</span></>}</strong>
    {min === max && pricing.originalPrice != null && <s>{formatPrice(pricing.originalPrice)}</s>}
  </div>;
}

export function Availability({ entry, onToggle }) {
  const { dish, enabled, status } = entry;
  const statusId = useId();
  const statusLabel = status === 'available' ? 'Disponible' : status === 'scheduled' ? 'Programada'
    : status === 'paused' ? 'Pausada' : 'Agotado';
  const tone = { available: 'success', sold: 'danger', scheduled: 'warning', paused: 'neutral' }[status];
  return <button type="button" role="switch" aria-checked={enabled} aria-label={`Disponibilidad de ${dish.name}`} aria-describedby={statusId}
    className={`pi-status pi-status--${status} dt-status`} data-tone={tone} data-dot onClick={() => onToggle(dish)}>
    <span id={statusId}>{statusLabel}</span>
  </button>;
}

export function QuickPrice({ dish, onSave, onCancel }) {
  const [value, setValue] = useState(dish.price ?? '');
  const [error, setError] = useState('');
  const errorId = useId();

  function save(event) {
    event.preventDefault();
    const price = parseCop(value);
    if (!(price > 0 && price <= 99999999)) { setError('Escribe un precio entero entre $1 y $99.999.999.'); return; }
    if (dish.type === 'simple' && dish.promoPrice != null && price <= dish.promoPrice) {
      setError('El precio normal debe ser mayor que el promocional.');
      return;
    }
    if (!onSave(dish, price)) setError('No se pudo guardar el precio.');
  }

  return <form className="pi-quick-price" onSubmit={save}>
    <div>
      <CurrencyInput value={value} aria-label={`Precio de ${dish.name} (COP)`} aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        autoFocus onFocus={(event) => event.currentTarget.select()} onValueChange={(next) => { setValue(next); setError(''); }}
        onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); onCancel(); } }} />
      <button type="submit" className="pi-icon pi-quick-save" aria-label="Guardar precio" title="Guardar precio"><Check size={17} aria-hidden="true" /></button>
      <button type="button" className="pi-icon" aria-label="Cancelar edición del precio" title="Cancelar edición del precio" onClick={onCancel}><X size={17} aria-hidden="true" /></button>
    </div>
    {error && <p id={errorId} role="alert">{error}</p>}
  </form>;
}

function RowActions({ entry, onEdit, onDelete, onToggle, onQuick, quickDisabled }) {
  const { dish, enabled, type } = entry;
  const canEditPrice = type === 'simple' || type === 'combo';
  const items = [
    { label: 'Editar producto', icon: Pencil, onSelect: () => onEdit(dish) },
    ...(canEditPrice ? [{ label: 'Editar precio', icon: Pencil, disabled: quickDisabled, onSelect: onQuick }] : []),
    ...(type === 'variant' ? [{ label: 'Editar variantes', icon: Layers3, onSelect: () => onEdit(dish, 'variants') }] : []),
    { label: enabled ? type === 'promotion' ? 'Pausar promoción' : 'Marcar agotado' : 'Habilitar', icon: Check, onSelect: () => onToggle(dish) },
    { label: 'Eliminar producto', ariaLabel: `Eliminar ${dish.name}`, icon: Trash2, danger: true, onSelect: () => onDelete(dish) },
  ];

  return <div className="pi-row-actions">
    <button type="button" className="pi-icon pi-row-edit" aria-label={`Editar ${dish.name}`} title={`Editar ${dish.name}`} onClick={() => onEdit(dish)}><Pencil size={16} aria-hidden="true" /><span>Editar</span></button>
    <TableActions label={`Acciones de ${dish.name}`} items={items} />
  </div>;
}

export function Kind({ entry, className = '' }) {
  const tone = { simple: 'neutral', variant: 'success', combo: 'info', promotion: 'warning' }[entry.type];
  return <TableStatus tone={tone} className={className}>{kinds[entry.type]}{entry.type === 'variant' && ` · ${entry.count} ${entry.count === 1 ? 'variante' : 'variantes'}`}</TableStatus>;
}

function ProductLink({ entry, onInspect, isInspected }) {
  const { dish, photo, category } = entry;
  return <button type="button" onClick={() => onInspect(dish)} className="pi-product-link" aria-label={`Ver detalles de ${dish.name}`} aria-current={isInspected || undefined}>
    <InventoryPhoto key={photo} src={photo} />
    <span className="pi-product-title"><strong>{dish.name}</strong><small>{category || 'Sin categoría'}</small></span>
  </button>;
}

function ProductCard({ entry, checked, isInspected, onCheck, onInspect, onToggle, actions, price }) {
  const { dish } = entry;
  return <article className="pi-product-card" aria-label={dish.name} data-inspected={isInspected || undefined}>
    <div className="pi-selection"><label><input type="checkbox" aria-label={`Seleccionar ${dish.name}`} checked={checked} onChange={(event) => onCheck(event.target.checked)} /></label></div>
    <div className="pi-product">
      <ProductLink entry={entry} isInspected={isInspected} onInspect={onInspect} />
      <p className="pi-product-description">{dish.description}</p>
    </div>
    <div className="pi-type"><Kind entry={entry} /></div>
    <div className="pi-price-cell">{price}</div>
    <div className="pi-status-cell"><Availability entry={entry} onToggle={onToggle} /></div>
    <div className="pi-actions-cell">{actions}</div>
  </article>;
}

export default function ProductInventory({
  dishes, categories, mode = 'products', visibleTypes, initialAvailability = '', query, onQueryChange, view, onViewChange,
  selectedId, onSelect, onEdit, onDelete, onToggle, onBulkAvailability, onQuickPrice, onCreate,
}) {
  const [localQuery, setLocalQuery] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState('');
  const [availability, setAvailability] = useState(initialAvailability);
  const [sort, setSort] = useState('name-asc');
  const [localView, setLocalView] = useState('grid');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState([]);
  const [editingPrice, setEditingPrice] = useState(null);
  const [revealRowId, setRevealRowId] = useState(null);
  const filterId = useId();
  const search = query ?? localQuery;
  const setSearch = onQueryChange ?? setLocalQuery;
  const grid = (view ?? localView) === 'grid';
  const setView = onViewChange ?? setLocalView;
  const campaigns = mode === 'campaigns';
  const modeProducts = dishes.filter(({ type }) => (!campaigns || type === 'combo' || type === 'promotion') && (!visibleTypes || visibleTypes.includes(type || 'simple')));
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const typeList = Object.entries(kinds).filter(([key]) => (!campaigns || key === 'combo' || key === 'promotion') && (!visibleTypes || visibleTypes.includes(key)));
  const searchValue = searchKey(search);
  const now = new Date();
  const activeType = typeList.some(([key]) => key === type) ? type : '';
  const inventory = modeProducts.map((dish) => inventoryEntry(dish, dishes, categoryNames.get(dish.categoryId), now));
  const order = { id: sort.startsWith('price') ? 'price' : 'name', direction: sort.endsWith('desc') ? 'desc' : 'asc' };
  const entries = inventory.filter((entry) => (
    (!category || entry.dish.categoryId === category) && (!activeType || entry.type === activeType)
    && (!availability || availabilityMatches(entry, availability))
    && (!searchValue || matchesProduct(entry, searchValue))
  )).sort((left, right) => {
    const compare = order.id === 'price' ? priceSort(left, right, order.direction) : nameSort(left, right);
    return compare * (order.direction === 'desc' ? -1 : 1);
  });
  const shownIds = entries.map(({ dish }) => dish.id);
  const shownSet = new Set(shownIds);
  const activeSelection = selected.filter((id) => shownSet.has(id));
  const selectedSet = new Set(activeSelection);
  const allSelected = shownIds.length > 0 && activeSelection.length === shownIds.length;
  const advancedCount = [activeType, availability].filter(Boolean).length;
  const filterCount = advancedCount + Number(Boolean(category));

  function updateFilter(set, value) {
    set(value);
    setSelected([]);
    setEditingPrice(null);
  }

  function clearFilters() {
    setSearch(''); setCategory(''); setType(''); setAvailability('');
    setSelected([]); setEditingPrice(null);
  }

  function changeTableFilters(values) {
    setCategory(values.category || '');
    setType(values.type || '');
    setAvailability(values.status || '');
    setSelected([]);
    setEditingPrice(null);
  }

  function bulk(available) {
    if (onBulkAvailability(activeSelection, available)) setSelected([]);
  }

  function savePrice(dish, price) {
    if (!onQuickPrice(dish, price)) return false;
    finishPrice(dish.id);
    return true;
  }

  function finishPrice(id) {
    setEditingPrice(null);
    if (grid) requestAnimationFrame(() => document.getElementById(`pi-price-${id}`)?.focus());
    else setRevealRowId(id);
  }

  function priceCell(entry) {
    const { dish, type } = entry;
    const quick = editingPrice === dish.id;
    const editable = type === 'simple' || type === 'combo';
    return quick ? <QuickPrice dish={dish} onSave={savePrice} onCancel={() => finishPrice(dish.id)} /> :
      <div className="pi-price-display"><InventoryPrice entry={entry} />{editable && <button id={`pi-price-${dish.id}`} className="pi-icon pi-price-edit"
        type="button" aria-label={`Editar precio de ${dish.name}`} title="Editar precio" onClick={() => setEditingPrice(dish.id)}><Pencil size={14} aria-hidden="true" /></button>}</div>;
  }

  function rowActions(entry) {
    return <RowActions entry={entry} onEdit={onEdit} onDelete={onDelete} onToggle={onToggle}
      onQuick={() => setEditingPrice(entry.dish.id)} quickDisabled={editingPrice === entry.dish.id} />;
  }

  const empty = <div className="pi-empty-copy">
    <span><PackageOpen size={26} strokeWidth={1.65} aria-hidden="true" /></span>
    <h2>{searchValue || filterCount ? 'Sin resultados' : campaigns ? 'Aún no hay combos ni promociones' : 'Aún no hay productos'}</h2>
    <p>{searchValue || filterCount ? 'Prueba con otro nombre o cambia los filtros.' : campaigns ? 'Crea tu primer combo o promoción para la carta.' : 'Agrega un producto para empezar tu carta.'}</p>
    {!(searchValue || filterCount || campaigns) && <button type="button" className="rp-button rp-primary" onClick={() => onCreate('simple')}><Plus size={17} aria-hidden="true" />Nuevo producto</button>}
  </div>;
  const bulkActions = <>
    <button className="rp-button rp-secondary" type="button" onClick={() => bulk(true)}>Habilitar</button>
    <button className="rp-button rp-secondary" type="button" onClick={() => bulk(false)}>Deshabilitar</button>
  </>;
  const columns = [
    { id: 'name', header: 'Producto', label: 'Nombre', sort: nameSort, mobile: 'primary', value: ({ dish }) => dish.name,
      cell: (entry) => <ProductLink entry={entry} onInspect={onSelect || onEdit} isInspected={selectedId === entry.dish.id} /> },
    { id: 'category', header: 'Categoría', width: '15%', mobile: 'hide', className: 'pi-category',
      cell: ({ category: name }) => name || 'Sin categoría', value: ({ dish }) => dish.categoryId,
      filter: { label: 'Filtrar por categoría', options: categories.map(({ id, name }) => ({ value: id, label: name })) } },
    { id: 'type', header: 'Tipo', width: '14%', value: (entry) => entry.type, cell: (entry) => <Kind entry={entry} />,
      filter: { label: 'Filtrar por tipo', options: filterOptions(typeList) } },
    { id: 'price', header: 'Precio', width: '17%', align: 'right', sort: priceSort, value: ({ min }) => min, cell: priceCell },
    { id: 'status', header: 'Estado', width: '110px', cell: (entry) => <Availability entry={entry} onToggle={onToggle} />,
      filter: { label: 'Filtrar por disponibilidad', options: filterOptions(statusOptions), match: availabilityMatches } },
  ];
  return <section className="pi-inventory" aria-label={campaigns ? 'Inventario de combos y promociones' : 'Inventario de productos'}>
    {campaigns && <div className="pi-campaign-actions">
      {(!visibleTypes || visibleTypes.includes('combo')) && <button type="button" className="rp-button rp-secondary" onClick={() => onCreate('combo')}><Boxes size={17} aria-hidden="true" />Nuevo combo</button>}
      <button type="button" className="rp-button rp-primary" onClick={() => onCreate('promotion')}><BadgePercent size={17} aria-hidden="true" />Nueva promoción</button>
    </div>}
    <div className="pi-shell">
      <div className="pi-toolbar" data-shared-search={query != null || undefined} data-table={!grid || undefined}>
        <label className="pi-search"><Search size={18} strokeWidth={1.8} aria-hidden="true" />
          <input type="search" aria-label="Buscar productos" placeholder="Buscar productos" value={search} onChange={(event) => updateFilter(setSearch, event.target.value)} />
        </label>
        <div role="group" aria-label="Filtrar por categoría" className="pi-category-chips">
          {[['', 'Todas'], ...categories.map(({ id, name }) => [id, name])].map(([id, name]) =>
            <button key={id} type="button" aria-pressed={category === id} onClick={() => updateFilter(setCategory, id)}>{name}</button>
          )}
        </div>
        {grid && <>
          <button type="button" className="pi-filter-toggle pi-icon" aria-expanded={filtersOpen} aria-controls={filterId} aria-label={advancedCount ? `Filtros (${advancedCount} activos)` : 'Mostrar filtros'} title="Filtros" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={18} aria-hidden="true" />{advancedCount > 0 && <span aria-hidden="true">{advancedCount}</span>}</button>
          <div className="pi-filters" id={filterId} data-expanded={filtersOpen || undefined}>
            <InventorySelect label="Filtrar por tipo" value={activeType} onChange={(value) => updateFilter(setType, value)} options={[["", 'Tipo'], ...typeList]} />
            <InventorySelect label="Filtrar por disponibilidad" value={availability} onChange={(value) => updateFilter(setAvailability, value)} options={[["", 'Disponibilidad'], ...statusOptions]} />
            <InventorySelect label="Ordenar productos" value={sort} onChange={setSort} options={sortOptions} />
          </div>
        </>}
        <div className="pi-view-toggle" role="group" aria-label="Vista de productos">
          <button type="button" className="pi-icon" title="Vista de cuadrícula" aria-label="Vista de cuadrícula" aria-pressed={grid} onClick={() => setView('grid')}><Grid2X2 size={17} aria-hidden="true" /></button>
          <button type="button" className="pi-icon" title="Vista de tabla" aria-label="Vista de tabla" aria-pressed={!grid} onClick={() => setView('table')}><List size={18} aria-hidden="true" /></button>
        </div>
      </div>
      {grid ? <>
        <div className="pi-results" aria-live="polite">
          {activeSelection.length ? <div className="pi-bulk-actions"><strong>{activeSelection.length} {activeSelection.length === 1 ? 'seleccionado' : 'seleccionados'}</strong>{bulkActions}<button className="pi-icon" type="button" title="Limpiar selección" aria-label="Limpiar selección" onClick={() => setSelected([])}><X size={17} aria-hidden="true" /></button></div>
            : <strong>{entries.length} {entries.length === 1 ? 'producto' : 'productos'}</strong>}
          <div className="pi-result-actions">
            {!activeSelection.length && (searchValue || filterCount > 0) && <button className="pi-text-action" type="button" onClick={clearFilters}>Limpiar filtros</button>}
            {entries.length > 0 && <label className="pi-select-grid"><input type="checkbox" aria-label="Seleccionar todos los productos visibles" checked={allSelected} onChange={(event) => setSelected(event.target.checked ? shownIds : [])} />Seleccionar todos</label>}
          </div>
        </div>
        {entries.length > 0 ? <div className="pi-products-grid" aria-label="Cuadrícula de productos">
          {entries.map((entry) => {
            const { id } = entry.dish;
            return <ProductCard key={id} entry={entry} checked={selectedSet.has(id)} isInspected={selectedId === id}
              onCheck={(checked) => setSelected((ids) => checked ? [...new Set([...ids, id])] : ids.filter((item) => item !== id))}
              onToggle={onToggle} onInspect={onSelect || onEdit} price={priceCell(entry)} actions={rowActions(entry)} />;
          })}
        </div> : <div className="pi-empty">{empty}</div>}
      </> : <DataTable className="pi-data-table" label={campaigns ? 'Tabla de combos y promociones' : 'Tabla de productos'}
        rows={inventory} columns={columns} rowKey={({ dish }) => dish.id} rowLabel={({ dish }) => dish.name} recordLabel={['producto', 'productos']}
        rowProps={({ dish }) => ({ 'data-inspected': selectedId === dish.id || undefined })}
        search={{ value: search, onChange: (value) => updateFilter(setSearch, value), match: matchesProduct, visible: false }}
        filterValues={{ category, type: activeType, status: availability }} onFilterChange={changeTableFilters}
        sort={order} onSortChange={({ id, direction }) => setSort(id ? `${id}-${direction}` : 'name-asc')}
        selection={{ ids: activeSelection, onChange: setSelected, allLabel: 'Seleccionar todos los productos visibles', renderActions: () => bulkActions }}
        actions={rowActions} actionWidth={87} revealRowId={revealRowId}
        onRevealRow={(row) => { row.querySelector('.pi-price-edit')?.focus(); setRevealRowId(null); }}
        emptyState={empty} />}
    </div>
  </section>;
}
