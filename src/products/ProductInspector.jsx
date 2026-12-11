import { useRef, useState } from 'react';
import { Layers3, MousePointer2, Pencil } from 'lucide-react';
import DataTable, { TableStatus } from '../admin/DataTable.jsx';
import { formatPrice } from '../menu-data.js';
import { getValidVariants, getVariantPricing, variantLabel } from '../product-model.js';
import { Availability, InventoryPhoto, InventoryPrice, Kind, QuickPrice, inventoryEntry } from './ProductInventory.jsx';
import './product-inspector.css';

function InspectorPhotos({ dish, photo }) {
  const photos = [...new Set([photo, ...(dish.photos || [])].filter(Boolean))];
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const activePhoto = photos.includes(selectedPhoto) ? selectedPhoto : photos[0];

  return <div className="px-media">
    <InventoryPhoto key={activePhoto} src={activePhoto} className="px-image" eager />
    {photos.length > 1 && <div className="px-thumbnails" role="group" aria-label="Fotos del producto">
      {photos.map((src, index) => <button key={index} type="button" aria-label={`Ver foto ${index + 1} de ${photos.length}`} aria-pressed={src === activePhoto} onClick={() => setSelectedPhoto(src)}>
        <InventoryPhoto key={src} src={src} />
      </button>)}
    </div>}
  </div>;
}

function InspectorVariants({ dish, onEdit }) {
  const variants = getValidVariants(dish).map((variant) => {
    const pricing = getVariantPricing(variant);
    return { ...variant, label: variantLabel(dish, variant), pricing, available: dish.available !== false && pricing.available };
  });
  const columns = [
    { id: 'variant', header: 'Variante', value: (row) => row.label, mobile: 'primary' },
    {
      id: 'price', header: 'Precio', value: (row) => row.pricing.price, align: 'right',
      cell: ({ pricing }) => <span className="px-variant-price"><strong>{formatPrice(pricing.price)}</strong>
        {pricing.originalPrice != null && <s>{formatPrice(pricing.originalPrice)}</s>}</span>,
    },
    { id: 'status', header: 'Estado', cell: (row) => <TableStatus tone={row.available ? 'success' : 'danger'}>
      {row.available ? 'Disponible' : 'Agotado'}
    </TableStatus> },
  ];
  return <section className="px-variants" aria-label="Variantes del producto">
    <div className="px-section-title"><h4>Variantes</h4><span>{variants.length}</span></div>
    <DataTable label="Precios y disponibilidad de variantes" rows={variants} columns={columns}
      pagination={variants.length > 5} defaultPageSize={5} pageSizes={[5, 10]}
      emptyState={<p>Aún no hay variantes configuradas.</p>} />
    <button type="button" className="rp-button rp-secondary" onClick={() => onEdit(dish, 'variants')}><Layers3 size={16} aria-hidden="true" />Editar variantes</button>
  </section>;
}

function InspectorDetails({ dish, dishes, categories, onEdit, onToggle, onQuickPrice }) {
  const [editingPrice, setEditingPrice] = useState(false);
  const priceAction = useRef(null);
  const entry = inventoryEntry(dish, dishes, categories.find(({ id }) => id === dish.categoryId)?.name, new Date());
  const { category, enabled, photo, type } = entry;
  const canEditPrice = (type === 'simple' || type === 'combo') && Boolean(onQuickPrice);

  function finishPrice() {
    setEditingPrice(false);
    requestAnimationFrame(() => priceAction.current?.focus());
  }

  function savePrice(product, price) {
    if (!onQuickPrice(product, price)) return false;
    finishPrice();
    return true;
  }

  return <div className="px-inspector">
    <InspectorPhotos key={dish.id} dish={dish} photo={photo} />
    <div className="px-product-heading">
      <h3>{dish.name}</h3>
      <div className="px-meta"><Kind entry={entry} /><span>{category || 'Sin categoría'}</span></div>
      {dish.description && <p>{dish.description}</p>}
    </div>
    <div className="px-facts">
      <div className="px-fact">
        <span>{type === 'variant' ? 'Rango de precios' : 'Precio en la carta'}</span>
        {editingPrice ? <QuickPrice dish={dish} onSave={savePrice} onCancel={finishPrice} /> :
          <div className="px-price"><InventoryPrice entry={entry} />
            {canEditPrice && <button ref={priceAction} type="button" className="pi-icon" aria-label="Editar precio en el detalle" title="Editar precio" onClick={() => setEditingPrice(true)}><Pencil size={15} aria-hidden="true" /></button>}
          </div>}
      </div>
      <div className="px-fact">
        <span>Disponibilidad</span>
        <Availability entry={entry} onToggle={onToggle} />
      </div>
      {entry.status !== 'available' && enabled && ['combo', 'promotion', 'variant'].includes(type) && <p className="px-muted">El estado se calcula según las variantes, productos asociados o la programación.</p>}
    </div>
    {type === 'variant' && <InspectorVariants dish={dish} onEdit={onEdit} />}
    <button type="button" className="rp-button rp-secondary px-edit-product" onClick={() => onEdit(dish)}><Pencil size={16} aria-hidden="true" />Editar producto</button>
  </div>;
}

export default function ProductInspector({ dish, dishes, categories, onEdit, onToggle, onQuickPrice }) {
  if (!dish) return <div className="px-inspector px-empty">
    <span><MousePointer2 size={23} strokeWidth={1.65} aria-hidden="true" /></span>
    <h3>Selecciona un producto</h3>
    <p>Abre un producto del catálogo para revisar su precio, disponibilidad y fotos.</p>
  </div>;

  return <InspectorDetails key={dish.id} dish={dish} dishes={dishes} categories={categories} onEdit={onEdit} onToggle={onToggle} onQuickPrice={onQuickPrice} />;
}
