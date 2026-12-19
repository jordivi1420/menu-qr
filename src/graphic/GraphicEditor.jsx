import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, BookmarkPlus, ClipboardPaste, Ellipsis, Eye, FilePlus2, Grid2X2,
  History, Image, Layers3, LayoutTemplate, Magnet, Maximize2, Minus, Monitor, PanelLeft, Plus, Redo2, RotateCcw,
  Save, Scan, Send, Shapes, SlidersHorizontal, Smartphone, Tablet, Type, Undo2, Utensils, WandSparkles,
} from 'lucide-react';
import BrandLogo from '../admin/BrandLogo.jsx';
import { DESIGN_GALLERY_PATH } from '../app-routes.js';
import { resolveMenuMotion, resolvePageMotion } from '../menu-motion.js';
import { getProductPricing } from '../product-model.js';
import { brandIdentity } from '../design/brand-model.js';
import CanvasEditor from './CanvasEditor.jsx';
import { CanvasPiecePanel, VariantPrices } from './CanvasPiecePanel.jsx';
import ContextualToolbar, { CataloguePartInspector, CataloguePartToolbar, ObjectInspector } from './ContextualToolbar.jsx';
import GraphicGallery from './GraphicGallery.jsx';
import GraphicMenu from './GraphicMenu.jsx';
import { DataLibrary, ElementsLibrary, HistoryPanel, ImagesLibrary, LayersPanel, PageFields, PageManager } from './GraphicSidePanels.jsx';
import MotionSettings from './MotionSettings.jsx';
import { PageMotionSettings, PageToolbar } from './PageMotionControls.jsx';
import { Action, GraphicBrandPaletteContext, IconAction, TextField } from './editor-controls.jsx';
import { graphicBrandData } from './graphic-brand.js';
import { getGraphicCoverHeight } from './graphic-sections.js';
import {
  cataloguePartAppearance, cataloguePartIdentity, cataloguePartOffset, cataloguePartTransform, catalogueTextElement, graphicCataloguePart, isGraphicPart,
} from './graphic-catalogue-parts.js';
import { getGraphicTextCapabilities } from './graphic-text.js';
import useGraphicEditor from './useGraphicEditor.js';
import './graphic-editor.css';

const libraryTools = [
  { id: 'templates', name: 'Plantillas', icon: LayoutTemplate },
  { id: 'elements', name: 'Gráficos', icon: Shapes },
  { id: 'text', name: 'Texto', icon: Type },
  { id: 'photos', name: 'Imágenes', icon: Image },
  { id: 'data', name: 'Datos', icon: Utensils },
  { id: 'motion', name: 'Animaciones e interacciones', railLabel: 'Animación', icon: WandSparkles },
  { id: 'pages', name: 'Páginas', icon: FilePlus2 },
  { id: 'history', name: 'Historial', icon: History },
];

const devices = [
  { id: 'desktop', name: 'Escritorio', icon: Monitor },
  { id: 'tablet', name: 'Tablet', icon: Tablet },
  { id: 'mobile', name: 'Celular', icon: Smartphone },
];

const zoomLevels = [.1, .15, .25, .4, .55, .7, .85, 1, 1.2, 1.5, 1.75, 2, 2.5, 3, 3.5, 4];
const dialogs = {
  publish: ['Publicar carta', 'El diseño del borrador reemplazará la carta pública. La dirección y el código QR se conservan.', 'Confirmar publicación'],
  original: ['Restaurar diseño original', 'El borrador volverá a la composición inicial de la plantilla. La carta pública conservará su versión actual.', 'Restaurar diseño'],
  published: ['Restaurar versión publicada', 'Se recuperarán las páginas, objetos y estilos de la última versión publicada en este borrador.', 'Restaurar borrador'],
  page: ['Eliminar página', 'Se quitarán esta página y sus objetos del borrador. Puedes recuperar el cambio con Deshacer.', 'Eliminar página'],
  custom: ['Guardar como plantilla', 'Este diseño quedará disponible para reutilizarlo en la biblioteca.', 'Guardar plantilla'],
};

function EditorDialog({ kind, close, apply }) {
  const modal = useRef(null);
  const [name, setName] = useState('');
  const naming = kind === 'custom';
  const [title, copy, button] = dialogs[kind];
  useEffect(() => {
    const element = modal.current;
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog ref={modal} className="ge-dialog" aria-labelledby="ge-dialog-title" aria-describedby="ge-dialog-copy" onCancel={(event) => { event.preventDefault(); close(); }}>
    <form onSubmit={(event) => { event.preventDefault(); if (!naming || name.trim()) apply(name.trim()); }}>
      <h2 id="ge-dialog-title">{title}</h2><p id="ge-dialog-copy">{copy}</p>
      {naming && <TextField label="Nombre de plantilla" value={name} change={setName} maxLength={80} />}
      <div className="ge-dialog-actions"><Action onClick={close} autoFocus={!naming}>Cancelar</Action><button className={`ge-button ${kind === 'page' ? 'ge-button-danger' : 'ge-button-primary'}`} type="submit" disabled={naming && !name.trim()}>{button}</button></div>
    </form>
  </dialog>;
}

export default function GraphicEditor({ data, updateData, templateId, returnToGallery = false }) {
  const editor = useGraphicEditor({ data, updateData, templateId });
  const storedBrand = data.designEditor?.brand;
  const brandPalette = useMemo(() => storedBrand ? brandIdentity({ restaurant: data.restaurant, designEditor: { brand: storedBrand } }).palette : [],
    [storedBrand, data.restaurant]);
  const canvasData = useMemo(() => graphicBrandData(editor.document, data), [editor.document.appearance, data]);
  const [tool, setTool] = useState('elements');
  const [pane, setPane] = useState('canvas');
  const [inspector, setInspector] = useState('properties');
  const [preview, setPreview] = useState(false);
  const [previewRevision, setPreviewRevision] = useState(0);
  const [motionScope, setMotionScope] = useState('document');
  const [catalogueSelection, setCatalogueSelection] = useState(null);
  const [catalogueMulti, setCatalogueMulti] = useState(null);
  const [layerReveal, setLayerReveal] = useState(null);
  const [canvasHits, setCanvasHits] = useState(null);
  const [piecePanel, setPiecePanel] = useState(null);
  const [pageMotionRevision, setPageMotionRevision] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [snap, setSnap] = useState(true);
  const [zoom, setZoom] = useState(null);
  const [canvasScale, setCanvasScale] = useState(1);
  const [recenterKey, setRecenterKey] = useState(0);
  const [fitMode, setFitMode] = useState(() => window.innerWidth < 680 ? 'width' : 'design');
  const [textDraft, setTextDraft] = useState(null);
  const [inlineRequest, setInlineRequest] = useState(null);
  const requestSequence = useRef(0);
  const [action, setAction] = useState(null);
  const [clip, setClip] = useState(null);
  const root = useRef(null);
  const canvasStage = useRef(null);
  const more = useRef(null);
  const previewButton = useRef(null);
  const motionTestButton = useRef(null);
  const motionDuration = useRef(null);
  const previewArea = useRef(null);
  const openedFromMotion = useRef(false);
  const selected = editor.page?.objects.filter(({ id }) => editor.selectedIds.includes(id)) || [];
  const selectedObject = selected.length === 1 ? selected[0] : null;
  const cataloguePage = `${editor.document.templateId}:${editor.pageId}:${editor.device}`;
  const cataloguePart = catalogueSelection?.page === cataloguePage && catalogueSelection.objectId === selectedObject?.id
    && isGraphicPart(selectedObject, catalogueSelection.key) && !selectedObject.hidden && !selectedObject.locked ? catalogueSelection : null;
  const catalogueParts = useMemo(() => {
    if (catalogueMulti?.page !== cataloguePage || catalogueMulti.ids.length !== editor.selectedIds.length
      || !catalogueMulti.ids.every(id => editor.selectedIds.includes(id))) return [];
    return catalogueMulti.parts.filter(part => {
      const object = editor.page?.objects.find(item => item.id === part.objectId);
      return object && !object.hidden && !object.locked && isGraphicPart(object, part.key);
    });
  }, [catalogueMulti, cataloguePage, editor.page, editor.selectedIds]);
  const multipleCatalogue = catalogueParts.length > 0;
  const selectionCount = selected.length + catalogueParts.length;
  const partOffset = cataloguePart ? cataloguePartOffset(selectedObject, cataloguePart.key) : null;
  const partText = cataloguePart ? catalogueTextElement(selectedObject, cataloguePart.key) : null;
  const partAppearance = cataloguePart ? cataloguePartAppearance(selectedObject, cataloguePart.key) : null;
  const partIdentity = cataloguePart ? cataloguePartIdentity(cataloguePart.key) : null;
  const partProduct = ['row', 'name', 'description', 'price', 'original-price', 'photo', 'availability', 'sold-out'].includes(partIdentity?.kind)
    ? data.dishes.find(({ id }) => id === partIdentity.id) : null;
  const stockPart = partProduct && partIdentity.kind !== 'sold-out' && !getProductPricing(partProduct, data.dishes).available ? {
    objectId: cataloguePart.objectId, key: graphicCataloguePart('sold-out', partProduct.id), label: `Sello de agotado de ${partProduct.name}`,
  } : null;
  const editSelection = !multipleCatalogue && selectedObject && { objectId: selectedObject.id, key: cataloguePart?.key };
  const hits = canvasHits?.page === cataloguePage ? canvasHits.choices : [];
  const canvasPanel = !preview && piecePanel?.page === cataloguePage && (piecePanel.mode === 'pick'
    ? hits.length > 0 : editSelection?.objectId === piecePanel.objectId && editSelection?.key === piecePanel.key)
    ? piecePanel : null;
  const canEditPartText = partText && editableText(partText);
  const currentTool = libraryTools.find(({ id }) => id === tool);
  const currentDevice = devices.find(({ id }) => id === editor.device) || devices[0];
  const motion = resolveMenuMotion(editor.document.motion, editor.document.templateId);
  const pageMotion = resolvePageMotion(editor.page, editor.document);
  const hasPageAnimations = editor.document.pages.some((page) => resolvePageMotion(page, editor.document).preset !== 'none');
  const shownZoom = zoom ?? canvasScale;
  const percentage = Math.round(shownZoom * 100);
  const showCoverGuide = editor.document.pages[0]?.id === editor.pageId
    && (tool === 'pages' || (pane === 'inspector' && inspector === 'properties' && !selected.length));

  function changeZoom(direction) {
    const level = direction > 0
      ? zoomLevels.find((entry) => entry > shownZoom + .001)
      : zoomLevels.findLast((entry) => entry < shownZoom - .001);
    if (level != null) setZoom(level);
  }

  function chooseDevice(id) {
    editor.setDevice(id);
    setFitMode(id === 'mobile' ? 'width' : 'contain');
    setZoom(null);
    setRecenterKey((key) => key + 1);
    if (preview) replayMotion();
  }

  function fitScreen() {
    setFitMode('contain');
    setZoom(null);
    setRecenterKey((key) => key + 1);
  }

  function resetZoom() {
    setZoom(1);
    setRecenterKey((key) => key + 1);
  }

  function ask(kind) {
    if (more.current) more.current.open = false;
    setAction(kind);
  }

  function confirm(name) {
    if (action === 'publish') editor.publish();
    if (action === 'original') editor.restoreOriginal();
    if (action === 'published') editor.restorePublished();
    if (action === 'page') editor.removePage();
    if (action === 'custom') editor.saveCustom(name);
    setAction(null);
  }

  function showPreview(enabled, fromMotion = false) {
    if (enabled) openedFromMotion.current = fromMotion;
    setPreview(enabled);
    setPane(!enabled && openedFromMotion.current ? 'library' : 'canvas');
    if (!enabled && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    requestAnimationFrame(() => {
      if (enabled && fromMotion) previewArea.current?.focus({ preventScroll: true });
      if (!enabled) (openedFromMotion.current ? motionTestButton : previewButton).current?.focus();
    });
  }

  function replayMotion() {
    previewArea.current?.scrollTo(0, 0);
    setPreviewRevision((revision) => revision + 1);
  }

  function openPageMotion(focusDuration) {
    setMotionScope('page');
    setTool('motion');
    setPane('library');
    requestAnimationFrame(() => {
      const duration = motionDuration.current;
      if (focusDuration && duration && !duration.matches(':disabled')) duration.focus();
      else {
        const checked = root.current?.querySelector('.ge-page-motion input[type="radio"]:checked');
        const first = root.current?.querySelector('.ge-page-motion__option input');
        (checked?.getClientRects().length ? checked : first)?.focus();
      }
    });
  }

  function setPageEntrance(change, play) {
    if (editor.setPageMotion(change) && play) playPageEntrance();
  }

  function playPageEntrance() {
    setPane('canvas');
    setPageMotionRevision((revision) => revision + 1);
  }

  function fullScreen() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else root.current?.requestFullscreen?.().catch(() => {});
  }

  function insert(item, point, returnToCanvas) {
    const { type, props, binding, style, width, height, name } = item;
    setCatalogueMulti(null);
    setCatalogueSelection(null);
    const ok = editor.addObject(type, { ...props, binding, style, width, height, name }, point);
    if (ok && returnToCanvas) setPane('canvas');
  }

  function select(ids) {
    setCatalogueMulti(null);
    setCatalogueSelection(null);
    setLayerReveal(null);
    setPiecePanel(null);
    editor.select(ids);
    if (Array.isArray(ids) && ids.length || typeof ids === 'string') setInspector('properties');
  }

  function revealLayer(objectId, partKey) {
    setLayerReveal({ objectId, partKey, pageKey: `${editor.page.id}:${editor.device}` });
  }

  function selectLayer(objectId, append) {
    setCatalogueMulti(null);
    setCatalogueSelection(null);
    setPiecePanel(null);
    editor.select(objectId, append);
    revealLayer(objectId);
  }

  function selectCataloguePart(part, fromLayers = false) {
    setCatalogueMulti(null);
    setCatalogueSelection({ ...part, page: cataloguePage });
    setPiecePanel(null);
    editor.select(part.objectId);
    if (fromLayers) revealLayer(part.objectId, part.key);
    else {
      setLayerReveal(null);
      setInspector('properties');
    }
  }

  function selectPieces(ids, parts) {
    if (!parts.length) return select(ids);
    if (!ids.length && parts.length === 1) return selectCataloguePart(parts[0]);
    setCatalogueSelection(null);
    setCatalogueMulti({ page: cataloguePage, ids, parts });
    setLayerReveal(null);
    setPiecePanel(null);
    editor.select(ids);
    setInspector('properties');
  }

  function moveCataloguePart(position) {
    if (cataloguePart) editor.setCataloguePartOffset(cataloguePart.objectId, cataloguePart.key, position);
  }

  function selectCatalogueBlock() {
    setCatalogueMulti(null);
    setCatalogueSelection(null);
    setLayerReveal(null);
    setPiecePanel(null);
  }

  function editCataloguePart(part) {
    setPiecePanel(null);
    setPane('canvas');
    setInlineRequest({ id: part.objectId, part, key: ++requestSequence.current });
  }

  function openProperties() {
    setInspector('properties');
    setPane('inspector');
  }

  function editOnCanvas(id) {
    select(id);
    setPane('canvas');
    setInlineRequest({ id, key: ++requestSequence.current });
  }

  function editableText(element) {
    const { canLocal, canOriginal, canRestore } = getGraphicTextCapabilities(element, data);
    return canLocal || canOriginal || canRestore;
  }

  const closePiecePanel = useCallback(() => setPiecePanel(null), []);

  function reportCanvasPieces(choices, point) {
    setCanvasHits({ page: cataloguePage, choices });
    if (point) setPiecePanel({ mode: 'pick', page: cataloguePage, point });
  }

  function selectCanvasPiece(piece) {
    if (piece.key) selectCataloguePart(piece);
    else select(piece.objectId);
    revealLayer(piece.objectId, piece.key);
    setPane('canvas');
  }

  function editCanvasPiece(piece) {
    selectCanvasPiece(piece);
    setPiecePanel({ mode: 'edit', page: cataloguePage, objectId: piece.objectId, key: piece.key });
  }

  function openPiecePanel() {
    if (!editSelection) return;
    setPane('canvas');
    setPiecePanel({ mode: 'edit', page: cataloguePage, ...editSelection });
  }

  const pickCanvasPiece = hits.length > 1 ? () => setPiecePanel({ mode: 'pick', page: cataloguePage }) : undefined;
  const partInspectorProps = cataloguePart && {
    part: cataloguePart, offset: partOffset, textElement: partText, data, appearance: partAppearance, baseStyle: selectedObject.style || {},
    nativeStamp: selectedObject.type !== 'catalog',
    transform: cataloguePartTransform(selectedObject, cataloguePart.key),
    onTransform: patch => editor.setCataloguePartTransform(cataloguePart.objectId, cataloguePart.key, patch),
    onChange: moveCataloguePart, onBlock: selectCatalogueBlock, productLink: partProduct ? `/panel?section=products&q=${encodeURIComponent(partProduct.name)}` : undefined,
    onSaveText: change => editor.editCatalogueText(cataloguePart.objectId, cataloguePart.key, change),
    onAppearance: patch => editor.setCataloguePartAppearance(cataloguePart.objectId, cataloguePart.key, patch),
    onSelectStamp: stockPart ? () => selectCataloguePart(stockPart) : undefined,
  };
  const nativeBinding = !multipleCatalogue && !cataloguePart && selectedObject?.binding;
  const priceProduct = partIdentity?.kind === 'price' ? partProduct
    : nativeBinding?.kind === 'dish' && nativeBinding.field === 'price' ? data.dishes.find(dish => dish.id === nativeBinding.id) : null;
  const priceControls = priceProduct?.type === 'variant'
    ? <VariantPrices key={priceProduct.id} product={priceProduct} onEditPrice={editor.editVariantPrice} /> : null;

  function copy() {
    if (!multipleCatalogue && editor.copy()) setClip(selected.length);
  }

  useEffect(() => {
    function keyboard(event) {
      if (event.defaultPrevented || action || event.target.closest?.('input, textarea, select, [contenteditable], .ge-canvas-piece-panel')) return;
      if (event.key === 'Escape') {
        if (canvasPanel) closePiecePanel();
        else if (preview) showPreview(false);
        else select(null);
        return;
      }
      if (preview) return;
      if (event.key === 'F2' && !multipleCatalogue && selectedObject && !selectedObject.locked) {
        event.preventDefault();
        if (canEditPartText) editCataloguePart(cataloguePart);
        else if (!cataloguePart && selectedObject.type === 'text' && editableText(selectedObject)) editOnCanvas(selectedObject.id);
        else openPiecePanel();
        return;
      }
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod) {
        if ((cataloguePart || multipleCatalogue) && ['c', 'd', 'g'].includes(key)) { event.preventDefault(); return; }
        const commands = {
          z: event.shiftKey ? editor.redo : editor.undo,
          y: editor.redo, s: editor.saveDraft, d: editor.duplicate,
          c: copy, v: editor.paste, g: event.shiftKey ? editor.ungroup : editor.group,
          a: () => select(editor.page.objects.filter(({ hidden, locked }) => !hidden && !locked).map(({ id }) => id)),
        };
        if (commands[key]) { event.preventDefault(); commands[key](); }
        return;
      }
      if (multipleCatalogue) {
        if (['delete', 'backspace', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
        return;
      }
      if (!selected.length) return;
      if (key === 'delete' || key === 'backspace') { event.preventDefault(); if (!cataloguePart) editor.remove(); return; }
      const move = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }[key];
      if (move && event.target.getAttribute?.('role') !== 'tab') {
        event.preventDefault();
        const factor = event.shiftKey ? 10 : 1;
        if (partOffset) moveCataloguePart({ x: partOffset.x + move[0] * factor, y: partOffset.y + move[1] * factor });
        else editor.transform(Object.fromEntries(selected.filter(({ locked }) => !locked).map(({ id, x, y }) => [id, { x: x + move[0] * factor, y: y + move[1] * factor }])));
      }
    }
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, [action, canvasPanel, canEditPartText, cataloguePart, multipleCatalogue, editor, partOffset, preview, selected, selectedObject]);

  if (!editor.page) return <div className="ge-loading" role="status"><p>Cargando editor de diseño…</p></div>;

  return <GraphicBrandPaletteContext.Provider value={brandPalette}><div className={`graphic-editor${preview ? ' ge-preview-mode' : ''}`} ref={root}>
    <header className="ge-topbar">
      <div className="ge-top-brand">
        <a href={returnToGallery ? DESIGN_GALLERY_PATH : '/panel'} className="ge-top-back"
          aria-label={returnToGallery ? 'Volver a Diseños y plantillas' : 'Volver al panel'}
          title={returnToGallery ? 'Volver a Diseños y plantillas' : 'Volver al panel'}><ArrowLeft size={19} aria-hidden="true" /></a>
        <span className="ge-mark"><BrandLogo iconOnly /></span>
        <div className="ge-title"><h1>Editor gráfico</h1><p>{editor.document.name || data.restaurant.name}</p></div>
      </div>
      <div className={`ge-status ${editor.dirty ? 'ge-status-draft' : 'ge-status-live'}`}><span aria-hidden="true" />{editor.dirty ? 'Borrador' : 'Publicado'}</div>
      <div className="ge-top-actions">
        <Action className="ge-top-save" icon={Save} aria-label="Guardar borrador" title="Guardar borrador" onClick={editor.saveDraft}><span>Guardar borrador</span></Action>
        <button ref={previewButton} type="button" className="ge-button ge-top-preview" aria-pressed={preview} onClick={() => showPreview(!preview)}><Eye size={18} aria-hidden="true" />{preview ? 'Volver a editar' : 'Vista previa'}</button>
        {editor.canPublish && <Action className="ge-top-publish" icon={Send} aria-label="Publicar carta" onClick={() => ask('publish')}><span>Publicar</span></Action>}
        <details className="ge-more" ref={more}>
          <summary className="ge-icon" aria-label="Más acciones" title="Más acciones"><Ellipsis size={21} aria-hidden="true" /></summary>
          <div className="ge-more-menu">
            <Action icon={BookmarkPlus} onClick={() => ask('custom')}>Guardar como plantilla</Action>
            <Action icon={RotateCcw} onClick={() => ask('original')}>Restaurar diseño original</Action>
            <Action icon={Undo2} onClick={() => ask('published')}>Restaurar versión publicada</Action>
            <Action icon={FilePlus2} onClick={() => { more.current.open = false; editor.chooseTemplate('blank'); setPane('canvas'); }}>Empezar en blanco</Action>
            <a className="ge-button" href="/panel/editor/bloques"><LayoutTemplate size={17} aria-hidden="true" />Editor por bloques</a>
          </div>
        </details>
      </div>
    </header>

    {!preview && <nav className="ge-mobile-panes" aria-label="Áreas del editor">
      {[[PanelLeft, 'library', 'Biblioteca'], [Scan, 'canvas', 'Lienzo'], [SlidersHorizontal, 'inspector', 'Inspector']].map(([Icon, id, name]) => <Action key={id} icon={Icon} aria-pressed={pane === id} onClick={() => setPane(id)}>{name}</Action>)}
    </nav>}

    <div className="ge-workspace" data-pane={pane}>
      {!preview && <aside className="ge-left" aria-label="Biblioteca de diseño">
        <nav className="ge-rail" aria-label="Recursos gráficos">
          {libraryTools.map(({ id, name, railLabel, icon: Icon }) => <button type="button" key={id} aria-pressed={tool === id} onClick={() => setTool(id)} title={name} aria-label={name}><Icon size={20} strokeWidth={1.7} aria-hidden="true" /><span>{railLabel || name}</span></button>)}
        </nav>
        <section className="ge-library" aria-labelledby="ge-library-heading">
          <header className="ge-panel-heading"><h2 id="ge-library-heading">{currentTool.name}</h2>{tool === 'templates' && <IconAction icon={Plus} label="Lienzo en blanco" onClick={() => { if (editor.chooseTemplate('blank')) setPane('canvas'); }} />}</header>
          <div className="ge-library-body" key={tool}>
            {tool === 'templates' && <GraphicGallery data={data} compact onChoose={(id, remote) => { if (editor.chooseTemplate(id, remote)) setPane('canvas'); }} />}
            {tool === 'elements' && <ElementsLibrary data={data} insert={insert} />}
            {tool === 'text' && <ElementsLibrary data={data} insert={insert} onlyText />}
            {tool === 'photos' && <ImagesLibrary data={data} editor={editor} insert={insert} />}
            {tool === 'data' && <DataLibrary data={data} insert={insert} />}
            {tool === 'motion' && <>
              <div className="ge-motion-scope" role="group" aria-label="Alcance de la animación">
                <Action aria-pressed={motionScope === 'page'} onClick={() => setMotionScope('page')}>Esta página</Action>
                <Action aria-pressed={motionScope === 'document'} onClick={() => setMotionScope('document')}>Ajuste general</Action>
              </div>
              {motionScope === 'page' ? <PageMotionSettings page={editor.page} motion={pageMotion} activeAnywhere={hasPageAnimations}
                onChange={setPageEntrance} onPlay={playPageEntrance} onApplyAll={() => editor.setPageMotion(pageMotion, { all: true })}
                onClearAll={() => editor.setPageMotion({ preset: 'none' }, { all: true })} onInherit={() => editor.setPageMotion(null)}
                durationRef={motionDuration} />
                : <MotionSettings motion={motion} onChange={(next) => editor.patchDocument({ motion: next })} onTest={() => showPreview(true, true)} testButtonRef={motionTestButton} />}
            </>}
            {tool === 'pages' && <PageManager editor={editor} confirmRemove={() => ask('page')} />}
            {tool === 'history' && <HistoryPanel editor={editor} />}
          </div>
        </section>
      </aside>}

      <section ref={canvasStage} className="ge-stage" role={preview ? 'region' : 'main'} aria-label={preview ? 'Vista previa de la carta' : 'Lienzo de diseño'}>
        <div className="ge-stage-tools">
          {!preview && <div className="ge-stage-group" aria-label="Historial y alineación" role="group">
            <IconAction label="Deshacer" icon={Undo2} disabled={!editor.canUndo} onClick={editor.undo} />
            <IconAction label="Rehacer" icon={Redo2} disabled={!editor.canRedo} onClick={editor.redo} />
            <span className="ge-stage-divider" />
            <IconAction label="Mostrar cuadrícula" icon={Grid2X2} aria-pressed={showGrid} onClick={() => setShowGrid(!showGrid)} />
            <IconAction label="Ajustar a los objetos" icon={Magnet} aria-pressed={snap} onClick={() => setSnap(!snap)} />
          </div>}
          <div className="ge-stage-devices" role="group" aria-label="Dispositivo">
            {devices.map(({ id, name, icon: Icon }) => <IconAction key={id} label={name} icon={Icon} aria-pressed={editor.device === id} onClick={() => chooseDevice(id)} />)}
          </div>
          <div className="ge-stage-group ge-stage-zoom" aria-label={preview ? 'Pantalla' : 'Zoom'} role="group">
            {!preview && <>
            <IconAction label="Alejar" icon={Minus} disabled={shownZoom <= zoomLevels[0]} onClick={() => changeZoom(-1)} />
            <input className="ge-zoom-range" type="range" min={10} max={400} step={1} value={percentage}
              aria-label="Zoom del lienzo" aria-valuetext={`${percentage} por ciento`} onChange={(event) => setZoom(Number(event.target.value) / 100)} />
            <IconAction label="Acercar" icon={Plus} disabled={shownZoom >= zoomLevels.at(-1)} onClick={() => changeZoom(1)} />
            <button className="ge-zoom-value" type="button" aria-label={`Restablecer zoom al 100%, actual ${percentage}%`}
              title="Restablecer zoom al 100%" onClick={resetZoom}>{percentage}%</button>
            </>}
            {preview && hasPageAnimations && <IconAction label="Repetir animación" icon={RotateCcw} onClick={replayMotion} />}
            <IconAction label={preview ? 'Pantalla completa' : 'Ajustar diseño a pantalla'} icon={Maximize2}
              aria-pressed={preview ? undefined : zoom === null && fitMode === 'contain'} onClick={preview ? fullScreen : fitScreen} className="ge-fit-action" />
          </div>
        </div>
        {!preview && (multipleCatalogue ? <div className="ge-contextbar ge-context-selected" role="toolbar" aria-label="Selección múltiple">
          <div className="ge-context-tools"><span className="ge-context-name">{selectionCount} componentes seleccionados</span>
          <Action onClick={() => select([])}>Deseleccionar</Action></div>
          </div> : cataloguePart ? <CataloguePartToolbar part={cataloguePart} offset={partOffset} onBlock={selectCatalogueBlock} nativeStamp={partInspectorProps.nativeStamp}
          onProperties={openProperties} onReset={() => moveCataloguePart({ x: 0, y: 0 })}
          onEditPiece={openPiecePanel} onPickPiece={pickCanvasPiece}
          onEditText={canEditPartText ? () => editCataloguePart(cataloguePart) : undefined}
          onSelectStamp={stockPart ? () => selectCataloguePart(stockPart) : undefined} />
          : selected.length ? <ContextualToolbar selected={selected} editor={editor} onProperties={openProperties}
            onEditPiece={editSelection ? openPiecePanel : undefined} onPickPiece={pickCanvasPiece} />
          : <PageToolbar editor={editor} motion={pageMotion} motionOpen={tool === 'motion' && motionScope === 'page'}
            onEdit={openProperties} onTemplates={() => { setTool('templates'); setPane('library'); }} onMotion={openPageMotion}
            onPosition={() => { setInspector('layers'); setPane('inspector'); }} />)}
        {preview ? <div className="ge-preview-space" ref={previewArea} tabIndex={-1}><div className="ge-preview-sheet" data-device={editor.device}><GraphicMenu key={previewRevision} data={data} document={editor.document} device={editor.device} preview /></div></div> : <div className="ge-canvas-space" aria-label={`Lienzo para ${currentDevice.name.toLowerCase()}`}>
          <CanvasEditor page={editor.page} data={canvasData} selectedIds={editor.selectedIds} onSelect={select} onTransform={editor.transform}
            cataloguePart={cataloguePart} catalogueParts={catalogueParts} onSelectPieces={selectPieces} onTransformSelection={editor.transformSelection} onSelectCataloguePart={selectCataloguePart} onTransformCataloguePart={editor.setCataloguePartTransform}
            revealSelection={layerReveal} editorPane={pane}
            onCanvasPieces={reportCanvasPieces} onEditCanvasPiece={editCanvasPiece}
            onEditCatalogueTextCommit={editor.editCatalogueText}
            onInsert={(type, point, payload) => insert({ ...payload, type }, point)} onEditTextCommit={editor.editText}
            onTextDraftChange={setTextDraft} inlineRequest={inlineRequest} coverGuide={showCoverGuide ? getGraphicCoverHeight(editor.page) : undefined}
            zoom={zoom} fitMode={fitMode} onZoomChange={setZoom} onScaleChange={setCanvasScale} recenterKey={recenterKey}
            showGrid={showGrid} snap={snap} device={editor.device} entranceMotion={pageMotion} entranceRevision={pageMotionRevision} />
          {!editor.page.objects.length && <div className="ge-canvas-empty"><p>La página está vacía.</p><Action icon={Shapes} onClick={() => { setTool('elements'); setPane('library'); }}>Insertar elementos</Action></div>}
        </div>}
        {!preview && <div className="ge-canvas-footer">
          <IconAction label="Gestionar páginas" icon={Layers3} className="ge-page-shortcut" onClick={() => { setTool('pages'); setPane('library'); }} />
          <PageManager editor={editor} compact />
        </div>}
        {canvasPanel && <CanvasPiecePanel stage={canvasStage} mode={canvasPanel.mode} point={canvasPanel.point}
          title={canvasPanel.mode === 'pick' ? 'Piezas en este punto' : cataloguePart?.label || selectedObject?.name || 'Editar pieza'}
          choices={hits} selection={editSelection} onChoose={selectCanvasPiece} onClose={closePiecePanel}>
          {canvasPanel.mode === 'edit' && (partInspectorProps
            ? <CataloguePartInspector {...partInspectorProps} inline priceControls={priceControls} />
            : <ObjectInspector object={selectedObject} selected={selected} editor={editor} data={data} textDraft={textDraft}
              onEditText={editOnCanvas} inline priceControls={priceControls} />)}
        </CanvasPiecePanel>}
      </section>

      {!preview && <aside className="ge-right" aria-label="Inspector y capas">
        <div className="ge-inspector-tabs" role="group" aria-label="Pestañas del inspector">
          <button type="button" aria-pressed={inspector === 'properties'} onClick={() => setInspector('properties')}><SlidersHorizontal size={16} aria-hidden="true" />Propiedades</button>
          <button type="button" aria-pressed={inspector === 'layers'} onClick={() => setInspector('layers')}><Layers3 size={16} aria-hidden="true" />Capas</button>
        </div>
        <div className="ge-inspector-body">
          {inspector === 'layers' ? <LayersPanel selected={selected} editor={editor} data={canvasData} showProperties={openProperties}
            cataloguePart={cataloguePart} onSelectLayer={selectLayer} onSelectCataloguePart={part => selectCataloguePart(part, true)} />
            : canvasPanel?.mode === 'edit' ? null
            : multipleCatalogue ? <div className="ge-multi-selection-summary"><strong>{selectionCount} componentes seleccionados</strong><p>Arrastra cualquiera de las piezas seleccionadas para moverlas juntas. Usa Shift + clic para añadir o quitar piezas.</p><Action onClick={() => select([])}>Deseleccionar</Action></div>
            : partInspectorProps ? <CataloguePartInspector key={`${cataloguePart.objectId}:${cataloguePart.key}`} {...partInspectorProps} />
            : selected.length
            ? <ObjectInspector object={selectedObject} selected={selected} editor={editor} data={data} textDraft={textDraft} onEditText={editOnCanvas} />
            : <PageFields editor={editor} hasBrand={Boolean(storedBrand)} />}
        </div>
        <div className="ge-inspector-footer">
          <Action icon={ClipboardPaste} disabled={!clip} onClick={() => editor.paste()}>Pegar</Action>
          <Action onClick={copy} disabled={!selected.length || Boolean(cataloguePart) || multipleCatalogue}>Copiar</Action>
        </div>
      </aside>}
    </div>
    {action && <EditorDialog kind={action} close={() => setAction(null)} apply={confirm} />}
  </div></GraphicBrandPaletteContext.Provider>;
}
