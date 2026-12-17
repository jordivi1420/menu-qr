import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, ChevronRight, Circle, Copy, Eye, EyeOff, FilePlus2,
  Film, Frame, Grid2X2, GripVertical, Group as GroupIcon, Image, Layers3, LockKeyhole, Minus, Pencil, Plus, Shapes, Sparkles,
  Tag, Trash2, Type, UnlockKeyhole, Utensils,
} from 'lucide-react';
import { Action, ColorField, Group, IconAction, NumberField, SearchField, SelectField, TextField, ToggleField, Upload, labelOptions } from './editor-controls.jsx';
import { CanvasElement } from './CanvasElement.jsx';
import { ELEMENT_LIBRARY, graphicBinding, OBJECT_TYPES } from './graphic-model.js';
import { graphicProductLink, graphicVariantOptions, PRODUCT_BINDINGS } from './product-bindings.js';
import { getGraphicCoverHeight } from './graphic-sections.js';
import { graphicCataloguePartTree } from './graphic-catalogue-parts.js';
import { BRAND_LOGOS, brandIdentity } from '../design/brand-model.js';
import BrandAssetImage from '../design/BrandAssetImage.jsx';
import FoodArtLibrary from './FoodArtLibrary.jsx';
import { findFoodArt } from './food-art.js';

const elementIcons = { text: Type, image: Image, video: Film, shape: Shapes, line: Minus, icon: Circle, ornament: Sparkles, pattern: Grid2X2, catalog: Utensils };
const specialties = {
  text: [{ id: 'plain-title', label: 'Título', type: 'text', props: { text: 'Título' }, style: { size: 72, weight: 750 } }, { id: 'plain-subtitle', label: 'Subtítulo', type: 'text', props: { text: 'Subtítulo' }, style: { size: 48, weight: 600 } }, { id: 'plain-body', label: 'Texto', type: 'text', props: { text: 'Escribe aquí tu texto' }, style: { size: 30 } }],
};
const elementMime = 'application/x-menuqr-object';
const foodCategory = 'Ilustraciones de comida';

function textSearch(value) {
  return value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
}

export function ElementsLibrary({ data, insert, onlyText = false }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const host = useRef(null);
  const pool = onlyText ? specialties.text : ELEMENT_LIBRARY;
  const categories = [...new Set(pool.map((entry) => entry.category).filter(Boolean))];
  const needle = textSearch(search);
  const filtered = pool.filter((entry) => (!category || entry.category === category) && (!needle || textSearch(`${entry.label} ${entry.category || ''}`).includes(needle)));
  const food = useMemo(() => findFoodArt(needle), [needle]);
  const fullFoodLibrary = category === foodCategory;
  const showFood = !onlyText && (fullFoodLibrary || (!category && food.length > 0));
  const showFoodPreview = !fullFoodLibrary && !needle;

  function browseFood() {
    setCategory(foodCategory);
    requestAnimationFrame(() => host.current?.querySelector('.ge-food-filters select')?.focus());
  }

  return <div className="ge-library-pad" ref={host}>
    {!onlyText && <><SearchField label="Buscar elementos" value={search} change={setSearch} placeholder="Buscar elementos" />
      <SelectField label="Tipo de recurso" value={category} change={setCategory} options={[{ value: '', label: 'Todos los elementos' }, ...[foodCategory, ...categories].map((value) => ({ value, label: value }))]} /></>}
    {showFood && <>
      <FoodArtLibrary data={data} insert={insert} results={food} preview={showFoodPreview} full={fullFoodLibrary} onBrowse={browseFood} />
      {filtered.length > 0 && <div className="ge-food-divider" />}
    </>}
    {filtered.length > 0 && (
    <div className={`ge-elements-grid${onlyText ? ' ge-elements-text' : ''}`}>
      {filtered.map(({ id, label, type, props, binding, style, src, width, height }) => {
        const Icon = elementIcons[type] || Shapes;
        const item = { type, props: { ...props, ...(src ? { src } : {}) }, binding, style, width, height, name: label };
        const illustrated = ['ornament', 'pattern', 'icon', 'shape', 'line'].includes(type);
        const sample = { ...item, id, width: 56, height: 30, style: { color: '#785373', fill: '#b07796', borderColor: '#785373', ...style } };
        return <button key={id} className="ge-element" type="button" draggable aria-label={`Insertar ${label}`} title={`Insertar ${label}`} onDragStart={(event) => {
          event.dataTransfer.effectAllowed = 'copy';
          event.dataTransfer.setData(elementMime, JSON.stringify(item));
        }} onClick={() => insert(item, undefined, true)}>
          <span className={`ge-element-preview ge-element-preview-${type}`} aria-hidden="true">
            {src && type === 'image' ? <img src={src} alt="" /> : illustrated ? <span className="ge-element-art"><CanvasElement object={sample} data={data} thumbnail /></span> : <Icon size={23} strokeWidth={1.6} aria-hidden="true" />}
          </span><span>{label}</span>
        </button>;
      })}
    </div>
    )}
    {!showFood && !filtered.length && <p className="ge-muted">Prueba con otro nombre o tipo de recurso.</p>}
  </div>;
}

export function ImagesLibrary({ data, insert, editor }) {
  const brand = brandIdentity(data);
  const logos = BRAND_LOGOS.flatMap(({ id, label }) => brand.logos[id] ? [{
    ...brand.logos[id], id: `logo-${id}`, name: `Logotipo ${label.toLowerCase()}`, slot: id,
  }] : []);
  const images = [...logos, ...brand.images, ...data.dishes.filter(({ photo }) => photo).map(({ id, name, photo: src }) => ({ id: `dish-${id}`, name, src, dish: id }))];
  return <div className="ge-library-pad">
    <Upload label="Subir archivo gráfico" change={(src) => insert({ type: 'image', props: { src } }, undefined, true)} />
    <p className="ge-muted">PNG, JPG, WebP o SVG</p>
    <Upload label="Fondo de esta página" value={editor.page.backgroundImage} canRemove change={(backgroundImage) => editor.patchPage({ backgroundImage })} />
    {!logos.length && data.restaurant.logo && <Action icon={Image} onClick={() => insert({ type: 'image', props: { src: data.restaurant.logo, alt: data.restaurant.name, logo: true }, binding: { kind: 'restaurant', field: 'logo' } }, undefined, true)}>Insertar logotipo</Action>}
    {(logos.length > 0 || brand.images.length > 0) && <p className="ge-muted">Recursos de marca</p>}
    <div className="ge-gallery-assets">{images.map(({ id, name, src, thumbnail, dish, slot }) => {
      const item = { type: 'image', props: { src, alt: name, ...(slot && { logo: true, fit: 'contain' }) },
        ...(slot && { width: 124, height: 92, style: { objectFit: 'contain' } }),
        binding: dish ? { kind: 'dish', id: dish, field: 'photo' } : undefined };
      return <button key={id} type="button" title={name} aria-label={`Insertar foto de ${name}`} draggable onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'copy';
        event.dataTransfer.setData(elementMime, JSON.stringify(item));
      }} onClick={() => insert(item, undefined, true)}><BrandAssetImage src={thumbnail || src} fallback={thumbnail ? src : undefined} alt="" data-logo-slot={slot} /><span>{name}</span></button>;
    })}</div>
  </div>;
}

function GraphicDataAction({ icon, label, binding, data, insert }) {
  const spec = binding.kind === 'dish' ? PRODUCT_BINDINGS[binding.field] : { type: 'text', width: 300, height: 58 };
  const design = data.designEditor?.graphicDraft || data.design?.graphicDocument;
  const color = design?.appearance?.ink;
  const value = spec.multiline ? graphicBinding({ binding }, data) || '' : '';
  const lines = value.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 36)), 0);
  const item = {
    type: spec.type,
    name: label,
    binding,
    width: spec.width,
    height: spec.multiline ? Math.max(86, lines * 22 + 14) : spec.height,
    style: { ...(color && { color }), ...spec.style },
  };

  return <Action className="ge-data-insert" icon={icon || elementIcons[spec.type]} draggable onDragStart={(event) => {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(elementMime, JSON.stringify(item));
  }} onClick={() => insert(item, undefined, true)}>{label}</Action>;
}

export function DataLibrary({ data, insert }) {
  const [product, setProduct] = useState(data.dishes[0]?.id || '');
  const [variantId, setVariantId] = useState('');
  const [category, setCategory] = useState(data.categories[0]?.id || '');
  const currentProduct = data.dishes.find(({ id }) => product === id);
  const currentCategory = data.categories.find(({ id }) => category === id);
  const variants = graphicVariantOptions(currentProduct);
  const activeVariant = variants.find(({ value }) => value === variantId)?.value || variants[0]?.value;
  const selectedFields = ['name', 'price', 'description', 'photo', 'video', 'available'];
  const isPromotion = currentProduct?.type === 'promotion';
  const isCombo = currentProduct?.type === 'combo';

  function dynamicField(field, { specific = false, label, icon } = {}) {
    return <GraphicDataAction
      key={`${field}-${specific}`}
      data={data}
      insert={insert}
      icon={icon || (['price', 'variantPrice', 'promoPrice', 'promoLabel'].includes(field) ? Tag : undefined)}
      binding={graphicProductLink(currentProduct, field, specific ? activeVariant : '')}
      label={label || PRODUCT_BINDINGS[field].label}
    />;
  }

  return <div className="ge-library-pad ge-product-data">
    <GraphicDataAction label="Nombre del restaurante" data={data} insert={insert} binding={{ kind: 'restaurant', field: 'name' }} />
    <div className="ge-library-rule" />
    <section className="ge-product-data-group" aria-label="Datos de producto">
      <SelectField label="Producto" value={currentProduct?.id} change={(id) => { setProduct(id); setVariantId(''); }} options={[
        { value: '', label: 'Elige un producto' }, ...data.dishes.map(({ id, name }) => ({ value: id, label: name })),
      ]} />
      {currentProduct && <div className="ge-product-data-actions">{selectedFields.map((field) => dynamicField(field))}</div>}
    </section>
    {variants.length > 0 && <section className="ge-product-data-group" aria-labelledby="ge-variant-data-heading">
      <h3 id="ge-variant-data-heading">Variantes</h3>
      <SelectField label="Variante" value={activeVariant} change={setVariantId} options={variants} />
      <div className="ge-product-data-actions">
        {dynamicField('variantPrice', { specific: true })}
        {dynamicField('variantPhoto', { specific: true })}
        {dynamicField('available', { specific: true, label: 'Disponibilidad de variante' })}
        {dynamicField('variants')}
        {dynamicField('promoPrice', { specific: true })}
        {dynamicField('promoLabel', { specific: true })}
      </div>
    </section>}
    {isPromotion && <section className="ge-product-data-group" aria-labelledby="ge-promotion-data-heading">
      <h3 id="ge-promotion-data-heading">Promoción</h3>
      <div className="ge-product-data-actions">
        {dynamicField('promoPrice')}
        {dynamicField('promoLabel')}
      </div>
      <p className="ge-muted">Estos datos aparecen mientras la promoción está vigente.</p>
    </section>}
    {isCombo && <section className="ge-product-data-group" aria-labelledby="ge-combo-data-heading">
      <h3 id="ge-combo-data-heading">Combo</h3>
      {dynamicField('comboContent', { icon: Utensils })}
    </section>}
    <div className="ge-library-rule" />
    <section className="ge-product-data-group" aria-label="Datos de categoría">
      <SelectField label="Categoría" value={currentCategory?.id} change={setCategory} options={[{ value: '', label: 'Todas las categorías' }, ...data.categories.map(({ id, name }) => ({ value: id, label: name }))]} />
      {currentCategory && <GraphicDataAction label="Nombre de categoría" data={data} insert={insert} binding={{ kind: 'category', id: currentCategory.id, field: 'name' }} />}
      <Action icon={Utensils} onClick={() => insert({ type: 'catalog', props: { categoryId: currentCategory?.id, columns: 1, showPhotos: true, showPrices: true, showDescriptions: true } }, undefined, true)}>Listado dinámico</Action>
    </section>
  </div>;
}

function LayerName({ object, finish, rename }) {
  const [name, setName] = useState(object.name ?? OBJECT_TYPES[object.type]);
  return <form onSubmit={(event) => { event.preventDefault(); rename(name.trim()); finish(); }}>
    <input aria-label="Nombre de capa" autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={90} onBlur={() => { rename(name.trim()); finish(); }} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); finish(); } }} />
  </form>;
}

function catalogueBranchHas(items, key) {
  return items.some(item => item.key === key || item.children && catalogueBranchHas(item.children, key));
}

function CatalogueLayerItem({ component, activeKey, onPick }) {
  const [open, setOpen] = useState(null);
  const children = component.children;
  const expanded = open ?? Boolean(children && activeKey && catalogueBranchHas(children, activeKey));
  return <li>
    <div className="ge-catalogue-layer-row">
      {children?.length > 0 && <IconAction label={`Componentes de ${component.label}`} icon={ChevronRight}
        className="ge-layer-expand" aria-expanded={expanded} onClick={() => setOpen(!expanded)} size={15} />}
      <button type="button" className="ge-catalogue-layer-name" title={component.label}
        aria-pressed={component.key === activeKey} onClick={() => onPick(component)}>{component.label}</button>
    </div>
    {expanded && children && <ol className="ge-catalogue-layer-children">
      {children.map(child => <CatalogueLayerItem key={child.key} component={child} activeKey={activeKey} onPick={onPick} />)}
    </ol>}
  </li>;
}

function CatalogueLayerParts({ object, data, activeKey, onPick }) {
  const components = useMemo(() => graphicCataloguePartTree(object, data), [object, data]);
  const select = component => onPick({ objectId: object.id, key: component.key, label: component.label });
  return <div className="ge-catalogue-layer-parts" onDragStart={event => { event.preventDefault(); event.stopPropagation(); }}>
    {components.length ? <ol className="ge-catalogue-layer-children" aria-label={`Componentes de ${object.name}`}>
      {components.map(component => <CatalogueLayerItem key={component.key} component={component} activeKey={activeKey} onPick={select} />)}
    </ol> : <p className="ge-muted">No hay componentes visibles.</p>}
  </div>;
}

export function LayersPanel({ editor, data, selected, showProperties, cataloguePart, onSelectLayer, onSelectCataloguePart }) {
  const [renameId, setRenameId] = useState(null);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const [expanded, setExpanded] = useState({});
  const objects = [...editor.page.objects].reverse();
  return <div className="ge-layers-pane">
    {selected.length > 0 && !cataloguePart && <div className="ge-layer-toolbar" role="group" aria-label="Orden de capas">
      <IconAction label="Traer al frente" icon={ArrowUpToLine} onClick={() => editor.layer('front')} />
      <IconAction label="Adelantar una posición" icon={ArrowUp} onClick={() => editor.layer('forward')} />
      <IconAction label="Retroceder una posición" icon={ArrowDown} onClick={() => editor.layer('backward')} />
      <IconAction label="Enviar al fondo" icon={ArrowDownToLine} onClick={() => editor.layer('back')} />
      {selected.length === 1 && <IconAction label="Renombrar capa" icon={Pencil} onClick={() => setRenameId(selected[0].id)} />}
    </div>}
    {objects.length ? <ol className="ge-layer-list">{objects.map((object) => {
      const Icon = elementIcons[object.type] || Layers3;
      const pressed = editor.selectedIds.includes(object.id);
      const activePart = cataloguePart?.objectId === object.id ? cataloguePart.key : undefined;
      const canExpand = object.type === 'catalog' && !object.hidden && !object.locked;
      const open = canExpand && (expanded[object.id] ?? Boolean(activePart));
      return <li key={object.id} className={`${pressed ? 'ge-layer-active' : ''} ${over === object.id ? 'ge-layer-drop' : ''}`} draggable={!object.locked && renameId !== object.id} onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', object.id);
        setDrag(object.id);
      }} onDragOver={(event) => {
        if (drag && drag !== object.id) { event.preventDefault(); setOver(object.id); }
      }} onDragEnd={() => { setDrag(null); setOver(null); }} onDrop={(event) => {
        event.preventDefault();
        if (drag && drag !== object.id) editor.reorder(drag, object.id);
        setDrag(null); setOver(null);
      }}>
        <GripVertical className="ge-layer-grip" size={15} aria-hidden="true" />
        {renameId === object.id ? <LayerName key={object.id} object={object} finish={() => setRenameId(null)} rename={(name) => { if (name && name !== object.name) editor.patchObject(object.id, { name }); }} />
          : <div className="ge-layer-control">
            {canExpand && <IconAction label={`Componentes de ${object.name}`} icon={ChevronRight} className="ge-layer-expand"
              aria-expanded={open} onClick={() => setExpanded(current => ({ ...current, [object.id]: !open }))} size={15} />}
            <button type="button" className="ge-layer-name" title={object.name} aria-pressed={pressed && !activePart}
              onDoubleClick={() => setRenameId(object.id)} onClick={event => onSelectLayer(object.id, event.shiftKey || event.ctrlKey || event.metaKey)}>
              <Icon size={16} aria-hidden="true" /><span>{object.name || OBJECT_TYPES[object.type]}</span>
              {object.groupId && <GroupIcon size={13} aria-label="Agrupado" />}
            </button>
          </div>}
        <IconAction label={object.hidden ? `Mostrar ${object.name}` : `Ocultar ${object.name}`} icon={object.hidden ? EyeOff : Eye} onClick={() => editor.patchObject(object.id, { hidden: !object.hidden })} size={15} />
        <IconAction label={object.locked ? `Desbloquear ${object.name}` : `Bloquear ${object.name}`} icon={object.locked ? LockKeyhole : UnlockKeyhole} onClick={() => editor.patchObject(object.id, { locked: !object.locked })} size={15} />
        {open && <CatalogueLayerParts object={object} data={data} activeKey={activePart} onPick={onSelectCataloguePart} />}
      </li>;
    })}</ol> : <div className="ge-panel-empty"><Layers3 size={23} aria-hidden="true" /><p>Inserta un objeto para verlo en capas.</p></div>}
    {selected.length > 0 && <Action className="ge-properties-link" icon={Frame} onClick={showProperties}>Ver propiedades</Action>}
  </div>;
}

export function PageFields({ editor, hasBrand }) {
  const page = editor.page;
  const ownVariant = Boolean(editor.document.pages.find(({ id }) => id === editor.pageId)?.variants?.[editor.device]);
  return <div className="ge-inspector-inner" key={page.id}>
    <div className="ge-inspector-title"><Frame size={21} aria-hidden="true" /><div><h3>{page.name}</h3><p>Página del diseño</p></div></div>
    <Group title="Página" open>
      <TextField label="Nombre de página" value={page.name} change={(name) => editor.patchPage({ name })} maxLength={70} />
      <div className="ge-pair"><NumberField label="Ancho de página" value={page.width} min={200} max={4000} change={(width) => editor.patchPage({ width })} suffix="px" /><NumberField label="Alto de página" value={page.height} min={200} max={4000} change={(height) => editor.patchPage({ height })} suffix="px" /></div>
      <ColorField label="Color de fondo" value={page.background} fallback="#fff8ed" change={(background) => editor.patchPage({ background })} />
      <ToggleField label="Fondo degradado" checked={Boolean(page.backgroundGradient)} change={(enabled) => editor.patchPage({ backgroundGradient: enabled ? '#e3bc9f' : null })} />
      {page.backgroundGradient && <ColorField label="Segundo color del fondo" value={page.backgroundGradient} change={(backgroundGradient) => editor.patchPage({ backgroundGradient })} />}
      <ToggleField label="Textura de papel" checked={Boolean(page.texture && page.texture !== 'none')} change={(enabled) => editor.patchPage({ texture: enabled ? 'paper' : 'none' })} />
      <Upload label="Imagen de fondo" value={page.backgroundImage} canRemove change={(backgroundImage) => editor.patchPage({ backgroundImage })} />
    </Group>
    {hasBrand && <Group title="Identidad de marca" open>
      <Action icon={Layers3} onClick={editor.applyBrand}>Aplicar identidad guardada</Action>
    </Group>}
    {editor.document.pages[0]?.id === editor.pageId && <Group title="Portada en la carta pública" open>
      <p className="ge-muted">El detalle del plato reemplaza el contenido que queda debajo de este límite.</p>
      <ToggleField label="Ajustar límite manualmente" checked={Number.isFinite(page.detailStart)}
        change={(manual) => editor.patchCoverBoundary(manual ? Math.round(getGraphicCoverHeight(page)) : null)} />
      {Number.isFinite(page.detailStart) && <NumberField label="Fin de la portada" value={page.detailStart}
        min={0} max={Math.floor(page.height)} suffix="px" change={editor.patchCoverBoundary} />}
      {!Number.isFinite(page.detailStart) && <p className="ge-muted">Límite automático a {Math.round(getGraphicCoverHeight(page))} px.</p>}
    </Group>}
    <Group title="Composición responsive" open>
      <SelectField label="Modo de diseño" options={labelOptions([['free', 'Diseño libre'], ['adaptive', 'Diseño adaptable']])} value={editor.document.mode} change={(mode) => editor.patchDocument({ mode })} />
      {editor.device !== 'desktop' && <>
        <p className="ge-muted">{ownVariant ? 'Editas una composición propia para este dispositivo.' : 'Este dispositivo usa la composición del diseño.'}</p>
        <div className="ge-data-buttons"><Action icon={Copy} disabled={ownVariant} onClick={editor.createVariant}>Crear versión propia</Action><Action disabled={!ownVariant} onClick={editor.resetVariant}>Usar composición base</Action></div>
      </>}
    </Group>
  </div>;
}

function PageTile({ page, active, pick, index }) {
  const entries = page.objects.filter(({ hidden }) => !hidden).slice(0, 16);
  return <button type="button" className="ge-page-tile" aria-pressed={active} aria-label={`Abrir página ${index + 1}, ${page.name}`} title={page.name} onClick={pick}>
    <span className="ge-page-mini" style={{ aspectRatio: `${page.width} / ${page.height}`, background: page.background || '#fff8ed', backgroundImage: page.backgroundImage ? `url(${JSON.stringify(page.backgroundImage)})` : undefined }} aria-hidden="true">
      {entries.map((object) => <span key={object.id} style={{ left: `${object.x / page.width * 100}%`, top: `${object.y / page.height * 100}%`, width: `${object.width / page.width * 100}%`, height: `${object.height / page.height * 100}%`, transform: `rotate(${object.rotation || 0}deg)`, background: object.style?.fill || object.style?.color || '#b3a692' }}>
        {object.type === 'image' && object.props?.src && <img src={object.props.src} alt="" loading="lazy" />}
      </span>)}
    </span>
    <span>{page.name}</span>
  </button>;
}

export function PageManager({ editor, confirmRemove, compact = false }) {
  const pages = editor.document.pages;
  const index = pages.findIndex(({ id }) => id === editor.pageId);
  return <div className={compact ? 'ge-pages-tray' : 'ge-library-pad ge-page-manager'}>
    {compact ? <span className="ge-pages-count" aria-hidden="true">{index + 1} de {pages.length}</span> : <div className="ge-page-manager-actions">
      <Action icon={FilePlus2} onClick={editor.addPage}>Añadir página</Action>
      <IconAction label="Duplicar página" icon={Copy} onClick={editor.duplicatePage} />
      <IconAction label="Eliminar página" icon={Trash2} disabled={pages.length < 2} onClick={confirmRemove} />
      <IconAction label="Adelantar página" icon={ArrowUp} disabled={index <= 0} onClick={() => editor.movePage(-1)} />
      <IconAction label="Retroceder página" icon={ArrowDown} disabled={index >= pages.length - 1} onClick={() => editor.movePage(1)} />
    </div>}
    <div className="ge-page-list">{pages.map((page, position) => <PageTile key={page.id} page={page} index={position} active={page.id === editor.pageId} pick={() => editor.setPageId(page.id)} />)}</div>
    {compact && <IconAction label="Agregar página" icon={Plus} onClick={editor.addPage} />}
    {!compact && <PageFields editor={editor} />}
  </div>;
}

export function HistoryPanel({ editor }) {
  return <div className="ge-library-pad">
    {editor.history.length ? <ol className="ge-history-list">{editor.history.map(({ label, active }, index) => <li key={`${label}-${index}`} aria-current={active ? 'step' : undefined}><span aria-hidden="true" /><p>{label}</p></li>)}</ol> : <p className="ge-muted">Las operaciones aparecerán aquí a medida que edites el diseño.</p>}
  </div>;
}
