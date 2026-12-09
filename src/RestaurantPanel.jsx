import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowUpRight, Check, ChevronDown, CircleAlert, Download, ImagePlus,
  Layers, Pencil, Plus, QrCode, Search, Settings2, Trash2, Utensils, X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { formatPrice, MENU_PATH, newId, readImage, validVideoUrl } from './menu-data.js';
import { BrandMark } from './shared.jsx';
import './restaurant-panel.css';

const sections = [
  { id: 'dishes', name: 'Platos', icon: Utensils },
  { id: 'categories', name: 'Categorías', icon: Layers },
  { id: 'restaurant', name: 'Restaurante', icon: Settings2 },
];

const persistError = 'No se pudo guardar el cambio. Revisa si el navegador tiene espacio disponible y vuelve a intentarlo.';
const localHost = ['localhost', '0.0.0.0', '[::1]'].includes(window.location.hostname)
  || window.location.hostname.startsWith('127.');

function Field({ label, id, error, hint, children, wide = false }) {
  return (
    <div className={`rp-field${wide ? ' rp-span' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <span className="rp-field-error" id={`${id}-error`}>{error}</span> : null}
      {hint ? <span className="rp-field-hint" id={`${id}-hint`}>{hint}</span> : null}
    </div>
  );
}

function PhotoField({ label, photo, onChange, error, setError, pending, setPending, logo = false }) {
  const input = useRef(null);

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPending(true);
    setError('');
    try {
      onChange(await readImage(file, { logo }));
    } catch (error) {
      setError(error.message || 'No se pudo abrir esa imagen. Intenta con otro archivo.');
    } finally {
      setPending(false);
    }
  }

  const fieldId = logo ? 'restaurant-logo' : 'dish-photo';
  return (
    <div className="rp-field rp-span">
      <label htmlFor={fieldId}>{label}</label>
      <div className="rp-upload">
        <div className={`rp-upload-preview${logo ? ' rp-upload-logo' : ''}`}>
          {photo ? <img src={photo} alt="Vista previa" /> : logo ? <BrandMark size={28} /> : <ImagePlus size={23} aria-hidden="true" />}
        </div>
        <div className="rp-upload-actions">
          <input ref={input} id={fieldId} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={handleFile} className="rp-sr-only" tabIndex={-1} />
          <button type="button" className="rp-button rp-secondary" disabled={pending} onClick={() => input.current?.click()}>
            <ImagePlus size={17} aria-hidden="true" />
            {pending ? 'Procesando…' : photo ? 'Cambiar imagen' : `Subir ${logo ? 'logo' : 'foto'}`}
          </button>
          {photo ? <button type="button" className="rp-button rp-text-button" disabled={pending} onClick={() => { onChange(null); setError(''); }}>Quitar</button> : null}
          {error ? <p role="alert" className="rp-field-error">{error}</p> : <p className="rp-field-hint">JPG, PNG o WebP</p>}
        </div>
      </div>
    </div>
  );
}

function FormActions({ onCancel, pending, label = 'Guardar cambios' }) {
  return (
    <div className="rp-form-actions rp-span">
      {onCancel ? <button type="button" className="rp-button rp-secondary" onClick={onCancel}>Cancelar</button> : null}
      <button className="rp-button rp-primary" type="submit" disabled={pending}>
        <Check size={18} aria-hidden="true" /> {label}
      </button>
    </div>
  );
}

function DishForm({ dish, categories, onCancel, onSave }) {
  const [draft, setDraft] = useState(() => dish ? { ...dish, price: String(dish.price) } : {
    name: '', description: '', price: '', categoryId: categories[0]?.id || '', photo: null, video: '', available: true,
  });
  const [errors, setErrors] = useState({});
  const [photoError, setPhotoError] = useState('');
  const [pending, setPending] = useState(false);

  function change(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const name = draft.name.trim();
    const description = draft.description.trim();
    const video = (draft.video || '').trim();
    const price = Number(draft.price);
    const nextErrors = {};
    if (!name) nextErrors.name = 'Escribe el nombre del plato.';
    if (!description) nextErrors.description = 'Escribe una descripción breve.';
    if (!draft.price.trim() || !/^\d+$/.test(draft.price.trim()) || !Number.isSafeInteger(price) || price <= 0) {
      nextErrors.price = 'Escribe un precio mayor que cero, sin puntos ni decimales.';
    }
    if (!categories.some(({ id }) => id === draft.categoryId)) nextErrors.categoryId = 'Selecciona una categoría.';
    if (!validVideoUrl(video)) nextErrors.video = 'Pega un enlace completo que empiece con https:// o http://.';
    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      event.currentTarget.elements.namedItem(firstError)?.focus();
      return;
    }
    if (!pending) onSave({ ...draft, id: dish?.id || newId(), name, description, price, video });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rp-form">
      <Field id="dish-name" label="Nombre del plato" error={errors.name} wide>
        <input id="dish-name" name="name" value={draft.name} onChange={(event) => change('name', event.target.value)} maxLength={80} required autoFocus aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'dish-name-error' : undefined} />
      </Field>
      <Field id="dish-price" label="Precio (COP)" error={errors.price}>
        <input id="dish-price" name="price" inputMode="numeric" value={draft.price} onChange={(event) => change('price', event.target.value)} maxLength={9} required aria-invalid={Boolean(errors.price)} aria-describedby={errors.price ? 'dish-price-error' : undefined} placeholder="32000" />
      </Field>
      <Field id="dish-category" label="Categoría" error={errors.categoryId}>
        <span className="rp-select-wrap">
          <select id="dish-category" name="categoryId" value={draft.categoryId} onChange={(event) => change('categoryId', event.target.value)} required aria-invalid={Boolean(errors.categoryId)} aria-describedby={errors.categoryId ? 'dish-category-error' : undefined}>
            <option value="">Selecciona una categoría</option>
            {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
      </Field>
      <Field id="dish-description" label="Descripción" error={errors.description} wide>
        <textarea id="dish-description" name="description" value={draft.description} onChange={(event) => change('description', event.target.value)} maxLength={250} rows={3} required aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'dish-description-error' : undefined} />
      </Field>
      <PhotoField label="Foto" photo={draft.photo} onChange={(value) => change('photo', value)} error={photoError} setError={setPhotoError} pending={pending} setPending={setPending} />
      <Field id="dish-video" label="Enlace de video (opcional)" error={errors.video} wide>
        <input id="dish-video" name="video" type="text" inputMode="url" value={draft.video || ''} onChange={(event) => change('video', event.target.value)} maxLength={2000} aria-invalid={Boolean(errors.video)} aria-describedby={errors.video ? 'dish-video-error' : undefined} placeholder="https://…" />
      </Field>
      <label className="rp-form-checkbox rp-span">
        <input type="checkbox" checked={draft.available} onChange={(event) => change('available', event.target.checked)} />
        Disponible en la carta
      </label>
      <FormActions onCancel={onCancel} pending={pending} label={dish ? 'Guardar cambios' : 'Guardar plato'} />
    </form>
  );
}

function CategoryForm({ category, categories, onCancel, onSave }) {
  const [name, setName] = useState(category?.name || '');
  const [error, setError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = name.trim();
    const duplicate = categories.some((item) => item.id !== category?.id && item.name.localeCompare(trimmed, 'es', { sensitivity: 'base' }) === 0);
    if (!trimmed || duplicate) {
      setError(duplicate ? 'Ya existe una categoría con ese nombre.' : 'Escribe un nombre para la categoría.');
      event.currentTarget.elements.namedItem('name')?.focus();
      return;
    }
    onSave({ id: category?.id || newId(), name: trimmed });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rp-form">
      <Field id="category-name" label="Nombre de la categoría" error={error} wide>
        <input id="category-name" name="name" value={name} onChange={(event) => { setName(event.target.value); setError(''); }} maxLength={40} required autoFocus aria-invalid={Boolean(error)} aria-describedby={error ? 'category-name-error' : undefined} />
      </Field>
      <FormActions onCancel={onCancel} label={category ? 'Guardar cambios' : 'Guardar categoría'} />
    </form>
  );
}

function RestaurantForm({ restaurant, onSave }) {
  const [draft, setDraft] = useState(restaurant);
  const [error, setError] = useState('');
  const [logoError, setLogoError] = useState('');
  const [pending, setPending] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    if (!draft.name.trim()) {
      setError('Escribe el nombre del restaurante.');
      event.currentTarget.elements.namedItem('name')?.focus();
      return;
    }
    if (!pending) onSave({ ...draft, name: draft.name.trim() });
  }

  return (
    <form className="rp-form" onSubmit={handleSubmit} noValidate>
      <Field id="restaurant-name" label="Nombre del restaurante" error={error} wide>
        <input id="restaurant-name" name="name" value={draft.name} onChange={(event) => { setDraft({ ...draft, name: event.target.value }); setError(''); }} maxLength={60} required aria-invalid={Boolean(error)} aria-describedby={error ? 'restaurant-name-error' : undefined} />
      </Field>
      <PhotoField label="Logo" photo={draft.logo} onChange={(logo) => setDraft((current) => ({ ...current, logo }))} error={logoError} setError={setLogoError} pending={pending} setPending={setPending} logo />
      <Field id="restaurant-color" label="Color principal de la carta" wide>
        <div className="rp-color">
          <input id="restaurant-color" type="color" value={draft.color} onChange={(event) => setDraft({ ...draft, color: event.target.value })} />
          <span>{draft.color.toUpperCase()}</span>
        </div>
      </Field>
      <FormActions pending={pending} />
    </form>
  );
}

function DeleteDialog({ target, count, onCancel, onConfirm }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => dialog.close();
  }, []);

  const title = target.type === 'dish' ? 'Eliminar plato' : 'Eliminar categoría';
  return (
    <dialog ref={dialogRef} className="rp-delete-dialog" aria-labelledby="rp-delete-title" aria-describedby="rp-delete-message" onCancel={(event) => { event.preventDefault(); onCancel(); }}>
      <div className="rp-delete-icon"><Trash2 size={22} aria-hidden="true" /></div>
      <h2 id="rp-delete-title">{title}</h2>
      <p id="rp-delete-message">
        Se eliminará <strong>«{target.item.name}»</strong> de la carta.{' '}
        {count > 0 && (count === 1 ? 'También se eliminará el plato de esta categoría. ' : `También se eliminarán los ${count} platos de esta categoría. `)}
        Esta acción es permanente.
      </p>
      <div className="rp-dialog-actions">
        <button type="button" ref={cancelRef} className="rp-button rp-secondary" onClick={onCancel}>Cancelar</button>
        <button type="button" className="rp-button rp-danger" onClick={onConfirm}>{title}</button>
      </div>
    </dialog>
  );
}

function DishList({ dishes, categoryById, onToggle, onEdit, onDelete }) {
  return (
    <div className="rp-table" role="table" aria-label="Platos de la carta">
      <div className="rp-table-head rp-dish-grid" role="row">
        <div role="columnheader">Plato</div>
        <div role="columnheader">Categoría</div>
        <div role="columnheader">Precio</div>
        <div role="columnheader">Disponibilidad</div>
        <div role="columnheader" className="rp-actions-heading">Acciones</div>
      </div>
      {dishes.map((dish) => (
        <div key={dish.id} className="rp-dish-grid rp-table-row" role="row">
          <div className="rp-dish-cell" role="cell">
            {dish.photo ? <img src={dish.photo} alt="" loading="lazy" className="rp-dish-photo" /> : <span className="rp-dish-photo rp-dish-photo-empty"><Utensils size={18} aria-hidden="true" /></span>}
            <div className="rp-dish-name"><strong>{dish.name}</strong><span aria-hidden="true" className="rp-mobile-category">{categoryById[dish.categoryId]}</span></div>
          </div>
          <div className="rp-category-cell" role="cell">{categoryById[dish.categoryId]}</div>
          <div className="rp-price-cell" role="cell">{formatPrice(dish.price)}</div>
          <div className="rp-state-cell" role="cell">
            <button type="button" className={`rp-availability ${dish.available ? 'is-available' : 'is-sold'}`} role="switch" aria-checked={dish.available} aria-label={`Disponibilidad de ${dish.name}`} onClick={() => onToggle(dish)}>
              <span className="rp-switch" aria-hidden="true" /><span>{dish.available ? 'Disponible' : 'Agotado'}</span>
            </button>
          </div>
          <div className="rp-row-actions" role="cell">
            <button type="button" className="rp-icon-button" onClick={() => onEdit(dish)} aria-label={`Editar ${dish.name}`} title={`Editar ${dish.name}`}><Pencil size={17} aria-hidden="true" /></button>
            <button type="button" className="rp-icon-button rp-delete-button" onClick={() => onDelete(dish)} aria-label={`Eliminar ${dish.name}`} title={`Eliminar ${dish.name}`}><Trash2 size={17} aria-hidden="true" /></button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function RestaurantPanel({ data, updateData }) {
  const [section, setSection] = useState('dishes');
  const [editor, setEditor] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [downloading, setDownloading] = useState(false);
  const heading = useRef(null);
  const focusHeading = useRef(false);
  const deletingButton = useRef(null);
  const { restaurant, categories, dishes } = data;
  const categoryById = Object.fromEntries(categories.map(({ id, name }) => [id, name]));
  const query = search.trim().toLocaleLowerCase('es-CO');
  const visibleDishes = dishes.filter((dish) => (!filter || dish.categoryId === filter) && dish.name.toLocaleLowerCase('es-CO').includes(query));
  const soldCount = dishes.filter(({ available }) => !available).length;
  const attachedCount = deleteTarget?.type === 'category' ? dishes.filter(({ categoryId }) => categoryId === deleteTarget.item.id).length : 0;

  useEffect(() => {
    if (focusHeading.current) {
      heading.current?.focus();
      heading.current?.scrollIntoView({ block: 'nearest' });
      focusHeading.current = false;
    }
  }, [section, editor]);

  function switchSection(next) {
    if (section === next && !editor) return;
    focusHeading.current = true;
    setSection(next);
    setEditor(null);
    setNotice(null);
  }

  function openEditor(item = null) {
    setEditor({ item });
    setNotice(null);
    heading.current?.scrollIntoView({ block: 'nearest' });
  }

  function closeEditor() {
    focusHeading.current = true;
    setEditor(null);
    setNotice(null);
  }

  function save(updater, message) {
    if (!updateData(updater)) {
      setNotice({ type: 'error', text: persistError });
      return false;
    }
    setNotice({ type: 'success', text: message });
    return true;
  }

  function saveItem(item) {
    const editing = Boolean(editor.item);
    const label = section === 'dishes' ? 'Plato guardado.' : 'Categoría guardada.';
    const didSave = save((current) => ({
      ...current,
      [section]: editing ? current[section].map((entry) => entry.id === item.id ? item : entry) : [...current[section], item],
    }), label);
    if (!didSave) return;
    if (!editing && section === 'dishes') {
      setSearch('');
      setFilter('');
    }
    focusHeading.current = true;
    setEditor(null);
  }

  function toggleDish(dish) {
    const available = !dish.available;
    save((current) => ({
      ...current,
      dishes: current.dishes.map((item) => item.id === dish.id ? { ...item, available } : item),
    }), `«${dish.name}» está ${available ? 'disponible' : 'agotado'} en la carta.`);
  }

  function confirmDelete(type, item) {
    deletingButton.current = document.activeElement;
    setDeleteTarget({ type, item });
  }

  function cancelDelete() {
    setDeleteTarget(null);
    requestAnimationFrame(() => deletingButton.current?.focus());
  }

  function deleteItem() {
    const { type, item } = deleteTarget;
    const deletingDish = type === 'dish';
    const didSave = save((current) => deletingDish ? {
      ...current,
      dishes: current.dishes.filter(({ id }) => id !== item.id),
    } : {
      ...current,
      categories: current.categories.filter(({ id }) => id !== item.id),
      dishes: current.dishes.filter(({ categoryId }) => categoryId !== item.id),
    }, deletingDish ? 'Plato eliminado de la carta.' : 'Categoría eliminada de la carta.');
    if (didSave && !deletingDish && filter === item.id) setFilter('');
    setDeleteTarget(null);
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function downloadQR() {
    setDownloading(true);
    try {
      const dataUrl = await QRCode.toDataURL(new URL(MENU_PATH, window.location.origin).href, {
        width: 768,
        margin: 4,
        errorCorrectionLevel: 'M',
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'sabor-guajiro-qr.png';
      document.body.append(link);
      link.click();
      link.remove();
      setNotice({
        type: 'success',
        text: localHost ? 'QR descargado en PNG. Para escanearlo desde otro celular, vuelve a descargarlo desde una URL accesible.' : 'QR descargado en PNG.',
      });
    } catch {
      setNotice({ type: 'error', text: 'No se pudo generar el QR. Intenta descargarlo de nuevo.' });
    } finally {
      setDownloading(false);
    }
  }

  const itemLabel = section === 'dishes' ? 'plato' : 'categoría';
  const editorTitle = editor?.item ? `Editar ${itemLabel}` : section === 'dishes' ? 'Nuevo plato' : 'Nueva categoría';
  const headingText = editor ? editorTitle : sections.find(({ id }) => id === section).name;
  return (
    <div className="restaurant-panel">
      <aside className="rp-sidebar">
        <div className="rp-brand">
          <div className="rp-brand-mark">
            {restaurant.logo ? <img src={restaurant.logo} alt="" /> : <BrandMark size={25} />}
          </div>
          <div className="rp-brand-label"><strong>{restaurant.name}</strong><span>Panel del restaurante</span></div>
        </div>
        <nav className="rp-nav" aria-label="Administrar la carta">
          {sections.map(({ id, name, icon: Icon }) => (
            <button type="button" key={id} onClick={() => switchSection(id)} className="rp-nav-button" aria-current={section === id ? 'page' : undefined}>
              <Icon size={18} aria-hidden="true" /><span>{name}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="rp-main">
        <div className="rp-content">
          {editor ? <button type="button" className="rp-back" onClick={closeEditor}><ArrowLeft size={17} aria-hidden="true" /> Volver a {section === 'dishes' ? 'platos' : 'categorías'}</button> : null}
          <header className="rp-page-header">
            <div>
              <h1 ref={heading} tabIndex={-1}>{headingText}</h1>
              {!editor && section === 'dishes' && <p>Gestiona los precios y la disponibilidad de tu carta.</p>}
              {!editor && section === 'categories' && <p>Organiza los platos que aparecen en la carta.</p>}
              {section === 'restaurant' && <p>Personaliza la identidad que verán tus clientes.</p>}
            </div>
            {!editor && <div className="rp-header-actions">
              <a className="rp-button rp-secondary" href={MENU_PATH}><ArrowUpRight size={18} aria-hidden="true" /> Ver carta</a>
              <button type="button" className="rp-button rp-primary" onClick={downloadQR} disabled={downloading}><Download size={18} aria-hidden="true" /> {downloading ? 'Generando QR…' : 'Descargar QR'}</button>
            </div>}
          </header>

          {notice && <div className={`rp-notice rp-notice-${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
            {notice.type === 'error' ? <CircleAlert size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}
            <span>{notice.text}</span>
            <button type="button" className="rp-icon-button" onClick={() => setNotice(null)} aria-label="Cerrar mensaje"><X size={16} aria-hidden="true" /></button>
          </div>}

          {editor && section === 'dishes' && <DishForm dish={editor.item} categories={categories} onCancel={closeEditor} onSave={saveItem} />}
          {editor && section === 'categories' && <CategoryForm category={editor.item} categories={categories} onCancel={closeEditor} onSave={saveItem} />}
          {!editor && section === 'dishes' && <>
            <div className="rp-toolbar">
              <div className="rp-filters">
                <label className="rp-search">
                  <Search size={17} aria-hidden="true" />
                  <input type="search" aria-label="Buscar platos" placeholder="Buscar…" value={search} onChange={(event) => setSearch(event.target.value)} />
                </label>
                <span className="rp-select-wrap rp-filter">
                  <select aria-label="Filtrar por categoría" value={filter} onChange={(event) => setFilter(event.target.value)}>
                    <option value="">Todas las categorías</option>
                    {categories.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </span>
              </div>
              <button type="button" className="rp-button rp-new" onClick={() => categories.length ? openEditor() : switchSection('categories')}>
                <Plus size={18} aria-hidden="true" /> {categories.length ? 'Nuevo plato' : 'Crear una categoría'}
              </button>
            </div>

            {visibleDishes.length ? <DishList dishes={visibleDishes} categoryById={categoryById} onToggle={toggleDish} onEdit={openEditor} onDelete={(dish) => confirmDelete('dish', dish)} /> : <div className="rp-empty">
              <Utensils size={24} aria-hidden="true" />
              <h2>{dishes.length ? 'No hay resultados' : 'Aún no hay platos'}</h2>
              <p>{dishes.length ? 'Prueba con otro nombre o cambia la categoría del filtro.' : categories.length ? 'Agrega un plato para empezar tu carta.' : 'Crea una categoría para poder agregar platos.'}</p>
            </div>}
            <p className="rp-list-summary">
              {query || filter ? `${visibleDishes.length} de ${dishes.length} platos` : `${dishes.length} ${dishes.length === 1 ? 'plato' : 'platos'}`}
              {soldCount > 0 ? ` · ${soldCount} ${soldCount === 1 ? 'agotado' : 'agotados'}` : ''}
            </p>
          </>}

          {!editor && section === 'categories' && <>
            <div className="rp-toolbar rp-category-toolbar">
              <p className="rp-list-summary">{categories.length} {categories.length === 1 ? 'categoría' : 'categorías'}</p>
              <button type="button" className="rp-button rp-new" onClick={() => openEditor()}><Plus size={18} aria-hidden="true" /> Nueva categoría</button>
            </div>
            {categories.length ? <ul className="rp-category-list">
              {categories.map((category) => {
                const count = dishes.filter(({ categoryId }) => categoryId === category.id).length;
                return <li key={category.id}>
                  <div className="rp-category-item">
                    <span className="rp-category-icon"><Layers size={18} aria-hidden="true" /></span>
                    <div><strong>{category.name}</strong><span>{count} {count === 1 ? 'plato' : 'platos'}</span></div>
                  </div>
                  <div className="rp-row-actions">
                    <button type="button" className="rp-icon-button" onClick={() => openEditor(category)} aria-label={`Editar ${category.name}`} title={`Editar ${category.name}`}><Pencil size={17} aria-hidden="true" /></button>
                    <button type="button" className="rp-icon-button rp-delete-button" onClick={() => confirmDelete('category', category)} aria-label={`Eliminar ${category.name}`} title={`Eliminar ${category.name}`}><Trash2 size={17} aria-hidden="true" /></button>
                  </div>
                </li>;
              })}
            </ul> : <div className="rp-empty"><Layers size={24} aria-hidden="true" /><h2>Aún no hay categorías</h2><p>Crea una categoría para organizar tu carta.</p></div>}
          </>}

          {section === 'restaurant' && <RestaurantForm restaurant={restaurant} onSave={(next) => save((current) => ({ ...current, restaurant: next }), 'Datos del restaurante guardados.')} />}

          {!editor && <div className="rp-qr-note">
            <div className="rp-qr-icon"><QrCode size={22} strokeWidth={1.8} aria-hidden="true" /></div>
            <div>
              <h2>El mismo QR para todas las mesas</h2>
              <p>La dirección de la carta se conserva cuando editas el menú. Los cambios de esta demo se guardan en este navegador.</p>
              {localHost && <p>Para escanear el QR desde otro celular necesitas abrir la demo en una URL accesible y descargar el QR desde allí.</p>}
            </div>
          </div>}
        </div>
      </main>
      {deleteTarget && <DeleteDialog target={deleteTarget} count={attachedCount} onCancel={cancelDelete} onConfirm={deleteItem} />}
    </div>
  );
}
