import { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  AlignCenter, AlignEndHorizontal, AlignHorizontalDistributeCenter, AlignLeft,
  AlignRight, AlignStartHorizontal, AlignVerticalDistributeCenter, Bold, ChevronLeft, ChevronRight, Circle, Copy, Film,
  FlipHorizontal2, FlipVertical2, Group as GroupIcon, Image as ImageIcon, Italic, LayoutGrid, Layers3, Link2, LockKeyhole, Minus, MoveVertical,
  Pencil, RectangleHorizontal, RotateCcw, Shapes, SlidersHorizontal, Sparkles, Strikethrough, Trash2, Type, Underline, Ungroup, UnlockKeyhole,
} from 'lucide-react';
import { Action, ColorField, FontSelector, Group, IconAction, NumberField, RangeField, SelectField, TextField, ToggleField, Upload, labelOptions } from './editor-controls.jsx';
import { getGraphicText, getGraphicTextCapabilities } from './graphic-text.js';
import { CATALOGUE_PART_LIMIT, CATALOGUE_PART_SCALE, cataloguePartIdentity } from './graphic-catalogue-parts.js';
import { graphicProductFields, graphicProductLink, graphicVariantOptions, PRODUCT_BINDINGS } from './product-bindings.js';

const alignments = labelOptions([['left', 'Izquierda'], ['center', 'Centro'], ['right', 'Derecha'], ['justify', 'Justificado']]);
const casing = labelOptions([['none', 'Original'], ['uppercase', 'Mayúsculas'], ['lowercase', 'Minúsculas'], ['capitalize', 'Capitalizar']]);
const textEffects = labelOptions([
  ['none', 'Sin efecto'], ['outline', 'Contorno'], ['shadow', 'Sombra'], ['glow', 'Brillo'], ['neon', 'Neón'],
  ['echo', 'Eco'], ['double-shadow', 'Doble sombra'], ['hollow', 'Sin relleno'], ['highlight', 'Fondo de color'],
  ['curved', 'Curvado'], ['gradient', 'Degradado'],
]);
const imageFilters = labelOptions([['none', 'Original'], ['grayscale', 'Blanco y negro'], ['sepia', 'Sepia'], ['warm', 'Cálido'], ['cool', 'Frío'], ['vintage', 'Vintage']]);
const shadows = labelOptions([['none', 'Sin sombra'], ['soft', 'Suave'], ['medium', 'Media'], ['strong', 'Intensa']]);
const shapes = labelOptions([['rectangle', 'Rectángulo'], ['ellipse', 'Elipse'], ['triangle', 'Triángulo'], ['diamond', 'Rombo']]);
const iconTypes = labelOptions([['utensils', 'Cubiertos'], ['coffee', 'Café'], ['pizza', 'Pizza'], ['fish', 'Pescado'], ['martini', 'Cóctel'], ['leaf', 'Hoja'], ['flame', 'Llama'], ['croissant', 'Cruasán'], ['map-pin', 'Ubicación'], ['chef-hat', 'Chef'], ['sparkles', 'Destello']]);
const ornaments = labelOptions([['frame', 'Marco doble'], ['botanical', 'Rama botánica'], ['waves', 'Ondas'], ['deco', 'Filete Art Déco'], ['sun', 'Sol grabado']]);
const patterns = labelOptions([['paper', 'Papel'], ['dots', 'Puntos'], ['checker', 'Damero']]);
const inspectorIcons = { text: Type, image: ImageIcon, video: Film, shape: Shapes, line: Minus, icon: Circle, ornament: Sparkles, pattern: LayoutGrid, catalog: LayoutGrid };
const bindings = labelOptions([['', 'Ninguno'], ['restaurant', 'Restaurante'], ['dish', 'Producto'], ['category', 'Categoría']]);
const bindingFields = {
  restaurant: [['name', 'Nombre', 'text'], ['logo', 'Logotipo', 'image']],
  category: [['name', 'Nombre', 'text']],
};
const replaceGraphicImage = (src) => ({ binding: null, props: { src, inkArtwork: undefined }, style: { tint: undefined } });

function ObjectActions({ editor, selected, object }) {
  const locked = object ? object.locked : selected?.every((item) => item.locked);
  return <div className="ge-quick" aria-label="Acciones de selección" role="group">
    {selected?.length > 1 && <IconAction label={locked ? 'Desbloquear selección' : 'Bloquear selección'}
      icon={locked ? UnlockKeyhole : LockKeyhole} onClick={() => editor.lockSelected(!locked)} />}
    <IconAction label="Duplicar selección" icon={Copy} onClick={editor.duplicate} disabled={locked} />
    <IconAction label="Eliminar selección" icon={Trash2} onClick={editor.remove} disabled={locked} className="ge-danger-icon" />
  </div>;
}

function TextToggles({ style, patch }) {
  const bold = Number(style.weight || 400) >= 650;
  return <div className="ge-quick" role="group" aria-label="Formato de texto">
    <IconAction label="Negrita" icon={Bold} aria-pressed={bold} onClick={() => patch({ weight: bold ? 400 : 750 })} />
    <IconAction label="Cursiva" icon={Italic} aria-pressed={Boolean(style.italic)} onClick={() => patch({ italic: !style.italic })} />
    <IconAction label="Subrayado" icon={Underline} aria-pressed={Boolean(style.underline)} onClick={() => patch({ underline: !style.underline })} />
    <IconAction label="Tachado" icon={Strikethrough} aria-pressed={Boolean(style.strike)} onClick={() => patch({ strike: !style.strike })} />
  </div>;
}

function AlignText({ style, patch }) {
  return <div className="ge-quick" role="group" aria-label="Alineación de texto">
    {[['left', 'Alinear texto a la izquierda', AlignLeft], ['center', 'Centrar texto', AlignCenter], ['right', 'Alinear texto a la derecha', AlignRight]].map(([value, label, Icon]) => <IconAction key={value} label={label} icon={Icon} aria-pressed={(style.align || 'left') === value} onClick={() => patch({ align: value })} />)}
  </div>;
}

export function LayoutActions({ editor, multiple, canUngroup, canDistribute = false }) {
  const actions = [
    ['left', 'Alinear a la izquierda', AlignLeft], ['center', 'Alinear al centro', AlignCenter], ['right', 'Alinear a la derecha', AlignRight],
    ['top', 'Alinear arriba', AlignStartHorizontal], ['middle', 'Alinear al medio', MoveVertical], ['bottom', 'Alinear abajo', AlignEndHorizontal],
  ];
  return <div className="ge-layout-actions">
    <div className="ge-layout-buttons" role="group" aria-label="Alinear objetos">{actions.map(([value, label, Icon]) => <IconAction key={value} label={label} icon={Icon} onClick={() => editor.align(value)} />)}</div>
    <div className="ge-layout-buttons" role="group" aria-label="Distribuir y agrupar objetos">
      <IconAction label="Distribuir horizontalmente" icon={AlignHorizontalDistributeCenter} disabled={!canDistribute} onClick={() => editor.distribute('horizontal')} />
      <IconAction label="Distribuir verticalmente" icon={AlignVerticalDistributeCenter} disabled={!canDistribute} onClick={() => editor.distribute('vertical')} />
      <IconAction label="Agrupar selección" icon={GroupIcon} disabled={!multiple} onClick={editor.group} />
      <IconAction label="Desagrupar selección" icon={Ungroup} disabled={!canUngroup} onClick={editor.ungroup} />
    </div>
  </div>;
}

function ToolStrip({ children, label = 'Herramientas del elemento' }) {
  const toolbar = useRef(null);
  const scroller = useRef(null);
  const tools = useRef(null);
  const scrollId = useId();
  const [overflow, setOverflow] = useState(null);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(syncScroll);
    observer.observe(toolbar.current);
    observer.observe(scroller.current);
    observer.observe(tools.current);
    syncScroll();
    return () => observer.disconnect();
  }, []);

  function syncScroll() {
    const viewport = scroller.current;
    if (tools.current.scrollWidth <= toolbar.current.clientWidth + 1) {
      setOverflow(null);
      return;
    }
    const previous = viewport.scrollLeft > 1;
    const next = viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 1;
    setOverflow((current) => current?.previous === previous && current.next === next
      ? current : { previous, next });
  }

  function move(direction) {
    const viewport = scroller.current;
    viewport.scrollBy({ left: direction * Math.max(96, viewport.clientWidth - 36) });
  }

  return <div ref={toolbar} className="ge-contextbar ge-context-selected" role="toolbar" aria-label={label}>
    <div ref={scroller} id={scrollId} className="ge-context-scroll" onScroll={syncScroll}>
      <div ref={tools} className="ge-context-tools">{children}</div>
    </div>
    {overflow && <div className="ge-context-navigation" role="group" aria-label="Ver más herramientas">
      <IconAction label="Herramientas anteriores" icon={ChevronLeft} aria-controls={scrollId} aria-disabled={!overflow.previous} onClick={() => overflow.previous && move(-1)} />
      <IconAction label="Herramientas siguientes" icon={ChevronRight} aria-controls={scrollId} aria-disabled={!overflow.next} onClick={() => overflow.next && move(1)} />
    </div>}
  </div>;
}

function CanvasPieceActions({ onEditPiece, onPickPiece }) {
  return <>
    {onEditPiece && <Action icon={SlidersHorizontal} data-piece-panel-trigger onClick={onEditPiece}>Editar pieza</Action>}
    {onPickPiece && <IconAction label="Piezas en este punto" icon={Layers3} data-piece-panel-trigger onClick={onPickPiece} />}
  </>;
}

export function CataloguePartToolbar({ part, offset, onBlock, nativeStamp, onProperties, onReset, onEditText, onSelectStamp, onEditPiece, onPickPiece }) {
  return <ToolStrip label="Herramientas del componente del catálogo">
    <CanvasPieceActions onEditPiece={onEditPiece} onPickPiece={onPickPiece} />
    {onEditText && <IconAction label="Editar texto del componente" icon={Pencil} onClick={onEditText} />}
    <Action icon={Layers3} onClick={onBlock}>{nativeStamp ? 'Capa del producto' : 'Catálogo completo'}</Action>
    <div className="ge-context-divider" />
    <button type="button" className="ge-context-name" title={part.label} onClick={onProperties}>{part.label}</button>
    {onSelectStamp && <IconAction label="Seleccionar sello de agotado" icon={Sparkles} onClick={onSelectStamp} />}
    <IconAction label="Restablecer posición del componente" icon={RotateCcw} onClick={onReset} disabled={!offset.x && !offset.y} />
  </ToolStrip>;
}

function CatalogueTextFields({ element, data, onSave, productLink }) {
  const text = getGraphicText(element, data);
  const options = getGraphicTextCapabilities(element, data);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const value = draft ?? text;
  const writable = options.canLocal || options.canOriginal;

  function save(mode) {
    const result = onSave({ text: value, mode });
    setError(result.error || '');
    if (result.ok) setDraft(null);
  }

  return <Group title="Contenido" open>
    <TextField label={element.binding?.field === 'price' ? 'Precio' : 'Texto'} value={value}
      area={element.binding?.field === 'description'} maxLength={500} readOnly={!writable}
      change={(next) => { setDraft(next); setError(''); }} />
    {options.note && <p className="ge-muted">{options.note}</p>}
    {error && <p className="ge-inline-error" role="alert">{error}</p>}
    {options.canLocal && <Action disabled={value === text} icon={Pencil} onClick={() => save('local')}>Guardar en el diseño</Action>}
    {options.canOriginal && <Action disabled={value === text} onClick={() => save('original')}>Actualizar catálogo</Action>}
    {options.canRestore && <Action icon={RotateCcw} onClick={() => save('restore')}>Recuperar texto del catálogo</Action>}
    {!writable && productLink && <a className="ge-button" href={productLink} target="_blank" rel="noreferrer">Editar en Productos</a>}
  </Group>;
}

function CatalogueAppearanceFields({ kind, appearance, baseStyle, onAppearance }) {
  const patch = (key, value) => onAppearance({ [key]: value });
  const isPhoto = kind === 'photo';
  const isArea = kind === 'row' || kind === 'section';
  return <Group title="Apariencia" open>
    {isPhoto ? <>
      <Upload label="Reemplazar foto en el diseño" value={appearance.src} change={src => patch('src', src)} />
      {appearance.src && <Action icon={RotateCcw} onClick={() => patch('src', null)}>Usar foto del catálogo</Action>}
      <div className="ge-pair">
        <NumberField label="Ancho de la foto" value={appearance.width} min={12} max={1200} suffix="px" change={value => patch('width', value)} />
        <NumberField label="Alto de la foto" value={appearance.height} min={12} max={1200} suffix="px" change={value => patch('height', value)} />
      </div>
      <SelectField label="Encuadre" value={appearance.fit || 'cover'}
        options={labelOptions([['cover', 'Rellenar'], ['contain', 'Contener'], ['fill', 'Estirar']])} change={value => patch('fit', value)} />
    </> : <>
      {!isArea && <>
        <FontSelector value={appearance.font || baseStyle.font} change={value => patch('font', value)} />
        <div className="ge-pair">
          <NumberField label="Tamaño de la pieza" value={appearance.size} min={6} max={180} suffix="px" change={value => patch('size', value)} />
          <ColorField label="Color de la pieza" value={appearance.color || baseStyle.color} change={value => patch('color', value)} />
        </div>
        <IconAction label="Negrita de la pieza" icon={Bold} aria-pressed={appearance.weight === 750} onClick={() => patch('weight', appearance.weight === 750 ? 400 : 750)} />
      </>}
      <ColorField label="Fondo de la pieza" value={appearance.background} fallback="#ffffff" change={value => patch('background', value)} />
    </>}
    {(isPhoto || isArea) && <NumberField label="Esquinas de la pieza" value={appearance.radius} min={0} max={300} suffix="px" change={value => patch('radius', value)} />}
    {Object.keys(appearance).length > 0 && <Action icon={RotateCcw} onClick={() => onAppearance(null)}>Restablecer apariencia</Action>}
  </Group>;
}

export function CataloguePartInspector({
  part, offset, onChange, onBlock, nativeStamp, textElement, data, onSaveText, onSelectStamp, productLink, transform, onTransform,
  inline = false, appearance, baseStyle, onAppearance, priceControls,
}) {
  return <div className="ge-inspector-inner">
    {!inline && <div className="ge-inspector-title"><LayoutGrid size={21} aria-hidden="true" /><div><h3>{part.label}</h3><p>Componente del catálogo</p></div></div>}
    {priceControls || (textElement && <CatalogueTextFields element={textElement} data={data} onSave={onSaveText} productLink={productLink} />)}
    {onAppearance && <CatalogueAppearanceFields kind={cataloguePartIdentity(part.key).kind} appearance={appearance} baseStyle={baseStyle} onAppearance={onAppearance} />}
    <Group title="Transformación" open>
      <div className="ge-pair">
        <NumberField label="Desplazamiento X" value={offset.x} min={-CATALOGUE_PART_LIMIT} max={CATALOGUE_PART_LIMIT}
          suffix="px" change={(x) => onChange({ ...offset, x })} />
        <NumberField label="Desplazamiento Y" value={offset.y} min={-CATALOGUE_PART_LIMIT} max={CATALOGUE_PART_LIMIT}
          suffix="px" change={(y) => onChange({ ...offset, y })} />
      </div>
      <div className="ge-pair">
        <NumberField label="Escala de la pieza" value={transform.scale * 100} min={CATALOGUE_PART_SCALE.min * 100}
          max={CATALOGUE_PART_SCALE.max * 100} suffix="%" change={scale => onTransform({ scale: scale / 100 })} />
        <NumberField label="Giro de la pieza" value={transform.rotation} min={-180} max={180}
          suffix="°" change={rotation => onTransform({ rotation })} />
      </div>
      <Action icon={RotateCcw} disabled={!offset.x && !offset.y} onClick={() => onChange({ x: 0, y: 0 })}>Restablecer posición</Action>
      {(transform.scale !== 1 || transform.rotation !== 0) && <Action icon={RotateCcw}
        onClick={() => onTransform({ scale: 1, rotation: 0 })}>Restablecer tamaño y giro</Action>}
    </Group>
    {onSelectStamp && <Action icon={Sparkles} onClick={onSelectStamp}>Seleccionar sello de agotado</Action>}
    {!textElement && productLink && <a className="ge-button" href={productLink} target="_blank" rel="noreferrer">Editar en Productos</a>}
    {!inline && <Action icon={Layers3} onClick={onBlock}>{nativeStamp ? 'Seleccionar capa del producto' : 'Seleccionar catálogo completo'}</Action>}
  </div>;
}

export default function ContextualToolbar({ selected, editor, onProperties, onEditPiece, onPickPiece }) {
  const object = selected.length === 1 ? selected[0] : null;
  if (!selected.length) return null;

  const style = object?.style || {};
  const editable = selected.filter(({ locked }) => !locked);
  const allText = editable.length > 1 && editable.every(({ type }) => type === 'text');
  const allShapes = editable.length > 1 && editable.every(({ type }) => type === 'shape');
  const patch = (value) => editor.patchSelected({ style: value });
  const text = object?.type === 'text';
  const image = object?.type === 'image';
  const ink = ['icon', 'ornament'].includes(object?.type) ? 'color' : object?.type === 'line' ? 'borderColor' : 'fill';
  return <ToolStrip key={selected.map(({ id }) => id).join(':')}>
    <IconAction label="Herramientas de página" icon={RectangleHorizontal} onClick={() => editor.select(null)} />
    <CanvasPieceActions onEditPiece={onEditPiece} onPickPiece={onPickPiece} />
    <button type="button" className="ge-context-name" title="Ir a propiedades" onClick={onProperties}>{object?.name || `${selected.length} objetos`}</button>
    {object && !object.locked && <>
      <div className="ge-context-divider" />
      {text && <>
        <FontSelector value={style.font} change={(font) => patch({ font })} compact />
        <NumberField label="Tamaño" value={style.size || 36} change={(size) => patch({ size })} min={6} max={420} inline />
        <ColorField label="Color de texto" value={style.color} change={(color) => patch({ color })} compact />
        <TextToggles style={style} patch={patch} /><AlignText style={style} patch={patch} />
        <SelectField label="Efecto" value={style.effect || 'none'} change={(effect) => patch({ effect })} options={textEffects} inline />
      </>}
      {image && <>
        <Upload label="Reemplazar imagen" change={(src) => editor.patchSelected(replaceGraphicImage(src))} />
        <IconAction label="Voltear horizontalmente" icon={FlipHorizontal2} aria-pressed={Boolean(style.flipX)} onClick={() => patch({ flipX: !style.flipX })} />
        <IconAction label="Voltear verticalmente" icon={FlipVertical2} aria-pressed={Boolean(style.flipY)} onClick={() => patch({ flipY: !style.flipY })} />
      </>}
      {!text && !image && !['video', 'catalog'].includes(object.type) && <ColorField label={ink === 'fill' ? 'Relleno' : 'Color'} value={style[ink]} change={(value) => patch({ [ink]: value })} compact />}
      <NumberField label="Rotación" value={object.rotation ?? 0} change={(rotation) => editor.patchSelected({ rotation })} min={-360} max={360} suffix="°" inline />
    </>}
    {selected.length > 1 && <>
      <div className="ge-context-divider" />
      {allText && <>
        <FontSelector value={editable[0].style?.font} change={(font) => patch({ font })} compact />
        <NumberField label="Tamaño de la selección" value={editable[0].style?.size ?? 36} change={(size) => patch({ size })} min={6} max={420} inline />
        <ColorField label="Color de los textos" value={editable[0].style?.color} change={(color) => patch({ color })} compact />
      </>}
      {allShapes && <ColorField label="Relleno de las formas" value={editable[0].style?.fill} change={(fill) => patch({ fill })} compact />}
      {editable.length > 0 && <LayoutActions editor={editor} multiple={editable.length > 1}
        canDistribute={editable.length > 2} canUngroup={editable.some(({ groupId }) => groupId)} />}
    </>}
    <div className="ge-context-divider" /><ObjectActions editor={editor} object={object} selected={selected} />
  </ToolStrip>;
}

function PositionFields({ object, patch }) {
  const keep = Boolean(object.keepRatio);
  const ratio = object.width / object.height;
  return <>
    <div className="ge-pair">
      <NumberField label="Posición X" value={object.x} change={(x) => patch({ x })} suffix="px" />
      <NumberField label="Posición Y" value={object.y} change={(y) => patch({ y })} suffix="px" />
      <NumberField label="Ancho" value={object.width} change={(width) => patch(keep ? { width, height: Math.round(width / ratio) } : { width })} min={8} max={4000} suffix="px" />
      <NumberField label="Alto" value={object.height} change={(height) => patch(keep ? { height, width: Math.round(height * ratio) } : { height })} min={8} max={4000} suffix="px" />
    </div>
    <ToggleField label="Conservar proporciones" checked={keep} change={(keepRatio) => patch({ keepRatio })} />
    <NumberField label="Rotación" value={object.rotation ?? 0} change={(rotation) => patch({ rotation })} min={-360} max={360} suffix="°" />
  </>;
}

function Opacity({ style, patch }) {
  return <RangeField label="Opacidad" value={style.opacity ?? 1} change={(opacity) => patch({ opacity })} min={0} max={1} step={0.01} pretty={(value) => `${Math.round(value * 100)}%`} />;
}

function TextProperties({ object, patch, stylePatch, data, textDraft, onEditText }) {
  const style = object.style || {};
  const effect = style.effect || 'none';
  const inline = textDraft?.id === object.id;
  const visibleText = inline ? textDraft.text : getGraphicText(object, data);
  return <>
    <Group title="Texto y tipografía" open>
      <TextField label={object.binding ? 'Texto vinculado' : 'Texto'} area value={visibleText} readOnly={Boolean(object.binding) || inline}
        change={(text) => patch({ props: { text } })} maxLength={1800} />
      {!inline && <Action icon={Pencil} onClick={() => onEditText(object.id)}>Editar sobre el lienzo</Action>}
      <FontSelector value={style.font} change={(font) => stylePatch({ font })} />
      <div className="ge-pair"><NumberField label="Tamaño de fuente" value={style.size ?? 36} min={6} max={420} change={(size) => stylePatch({ size })} suffix="px" /><ColorField label="Color de texto" value={style.color} change={(color) => stylePatch({ color })} /></div>
      <TextToggles style={style} patch={stylePatch} />
      <SelectField label="Alineación" options={alignments} value={style.align || 'left'} change={(align) => stylePatch({ align })} />
      <div className="ge-pair">
        <NumberField label="Interlineado" value={style.lineHeight ?? 1.12} min={0.65} max={3} step={0.05} change={(lineHeight) => stylePatch({ lineHeight })} />
        <NumberField label="Espacio entre letras" value={style.letterSpacing ?? 0} min={-12} max={36} step={0.25} change={(letterSpacing) => stylePatch({ letterSpacing })} suffix="px" />
      </div>
      <SelectField label="Mayúsculas y minúsculas" options={casing} value={style.textCase || 'none'} change={(textCase) => stylePatch({ textCase })} />
      <Opacity style={style} patch={stylePatch} />
    </Group>
    <Group title="Efectos de texto">
      <SelectField label="Efecto" options={textEffects} value={effect} change={(value) => stylePatch({ effect: value })} />
      {effect !== 'none' && <>
        <ColorField label="Color del efecto" value={effect === 'gradient' ? style.gradientColor : style.effectColor} fallback="#bb6d47" change={(value) => stylePatch(effect === 'gradient' ? { gradientColor: value } : { effectColor: value })} />
        <RangeField label="Intensidad del efecto" value={style.effectStrength ?? 4} change={(effectStrength) => stylePatch({ effectStrength })} min={1} max={30} />
      </>}
    </Group>
  </>;
}

function ImageProperties({ object, patch, stylePatch }) {
  const style = object.style || {};
  const props = object.props || {};
  return <>
    <Group title="Imagen" open>
      <Upload label="Reemplazar imagen" value={props.src} change={(src) => patch(replaceGraphicImage(src))} />
      <TextField label="Texto alternativo" value={props.alt} change={(alt) => patch({ props: { alt } })} />
      {props.inkArtwork && <>
        <ToggleField label="Usar tinta personalizada" checked={Boolean(style.tint)} change={(enabled) => stylePatch({ tint: enabled ? '#403129' : undefined })} />
        {style.tint && <ColorField label="Color de la tinta" value={style.tint} change={(tint) => stylePatch({ tint })} />}
      </>}
      <SelectField label="Ajuste de imagen" options={labelOptions([['cover', 'Rellenar'], ['contain', 'Encajar'], ['fill', 'Estirar']])} value={style.objectFit || 'cover'} change={(objectFit) => stylePatch({ objectFit })} />
      <div className="ge-layout-buttons"><IconAction label="Voltear horizontalmente" icon={FlipHorizontal2} aria-pressed={Boolean(style.flipX)} onClick={() => stylePatch({ flipX: !style.flipX })} /><IconAction label="Voltear verticalmente" icon={FlipVertical2} aria-pressed={Boolean(style.flipY)} onClick={() => stylePatch({ flipY: !style.flipY })} /></div>
      <Opacity style={style} patch={stylePatch} />
    </Group>
    <Group title="Recorte y encuadre">
      <RangeField label="Recorte horizontal" value={style.cropX ?? 50} change={(cropX) => stylePatch({ cropX })} pretty={(value) => `${value}%`} />
      <RangeField label="Recorte vertical" value={style.cropY ?? 50} change={(cropY) => stylePatch({ cropY })} pretty={(value) => `${value}%`} />
      <RangeField label="Acercamiento" value={style.cropZoom ?? 1} change={(cropZoom) => stylePatch({ cropZoom })} min={1} max={3} step={0.05} pretty={(value) => `${Math.round(value * 100)}%`} />
    </Group>
    <Group title="Ajustes y filtros">
      <RangeField label="Brillo" value={style.brightness ?? 100} change={(brightness) => stylePatch({ brightness })} max={200} pretty={(value) => `${value}%`} />
      <RangeField label="Contraste" value={style.contrast ?? 100} change={(contrast) => stylePatch({ contrast })} max={200} pretty={(value) => `${value}%`} />
      <RangeField label="Saturación" value={style.saturation ?? 100} change={(saturation) => stylePatch({ saturation })} max={200} pretty={(value) => `${value}%`} />
      <SelectField label="Filtro" options={imageFilters} value={style.filter || 'none'} change={(filter) => stylePatch({ filter })} />
    </Group>
    <Group title="Bordes y sombra">
      <div className="ge-pair"><NumberField label="Esquinas" value={style.radius ?? 0} min={0} max={300} change={(radius) => stylePatch({ radius })} suffix="px" /><NumberField label="Grosor del borde" value={style.borderWidth ?? 0} min={0} max={35} change={(borderWidth) => stylePatch({ borderWidth })} suffix="px" /></div>
      <ColorField label="Color del borde" value={style.borderColor} change={(borderColor) => stylePatch({ borderColor })} />
      <SelectField label="Sombra" options={shadows} value={style.shadow || 'none'} change={(shadow) => stylePatch({ shadow })} />
    </Group>
  </>;
}

function GraphicProperties({ object, patch, stylePatch, data }) {
  const style = object.style || {};
  const props = object.props || {};
  const catalog = object.type === 'catalog';
  return <Group title={object.type === 'video' ? 'Video' : catalog ? 'Productos dinámicos' : 'Apariencia'} open>
    {object.type === 'video' ? <>
      <TextField label="URL del video" value={props.url} change={(url) => patch({ binding: null, props: { url } })} maxLength={2048} />
      <Upload label="Imagen previa" value={props.poster || props.src} change={(poster) => patch({ props: { poster } })} />
    </> : catalog ? <>
      <SelectField label="Categoría de productos" value={props.categoryId || ''} change={(categoryId) => patch({ props: { categoryId } })} options={[{ value: '', label: 'Todas las categorías' }, ...data.categories.map(({ id, name }) => ({ value: id, label: name }))]} />
      <NumberField label="Columnas" value={props.columns ?? 1} min={1} max={4} change={(columns) => patch({ props: { columns } })} />
      <ToggleField label="Mostrar fotos" checked={props.showPhotos !== false} change={(showPhotos) => patch({ props: { showPhotos } })} />
      <ToggleField label="Mostrar descripciones" checked={props.showDescriptions !== false} change={(showDescriptions) => patch({ props: { showDescriptions } })} />
      <ToggleField label="Mostrar precios" checked={props.showPrices !== false} change={(showPrices) => patch({ props: { showPrices } })} />
    </> : object.type === 'shape' ? <>
      <SelectField label="Forma" value={props.shape === 'circle' ? 'ellipse' : props.shape || 'rectangle'} change={(shape) => patch({ props: { shape } })} options={shapes} />
      <div className="ge-pair"><ColorField label="Relleno" value={style.fill} change={(fill) => stylePatch({ fill })} /><ColorField label="Color de borde" value={style.borderColor} change={(borderColor) => stylePatch({ borderColor })} /></div>
      <NumberField label="Grosor del borde" value={style.borderWidth ?? 0} min={0} max={36} change={(borderWidth) => stylePatch({ borderWidth })} suffix="px" />
      {(!props.shape || props.shape === 'rectangle') && <NumberField label="Esquinas" value={style.radius ?? 0} min={0} max={300} change={(radius) => stylePatch({ radius })} suffix="px" />}
      <ToggleField label="Relleno degradado" checked={Boolean(style.gradientColor)} change={(enabled) => stylePatch({ gradientColor: enabled ? '#f5d59b' : null })} />
      {style.gradientColor && <ColorField label="Segundo color" value={style.gradientColor} change={(gradientColor) => stylePatch({ gradientColor })} />}
    </> : object.type === 'line' ? <><ColorField label="Color de línea" value={style.borderColor} change={(borderColor) => stylePatch({ borderColor })} /><NumberField label="Grosor de línea" value={style.borderWidth ?? 1} min={1} max={36} change={(borderWidth) => stylePatch({ borderWidth })} suffix="px" /></>
      : object.type === 'icon' ? <><SelectField label="Icono" options={iconTypes} value={props.icon || 'utensils'} change={(icon) => patch({ props: { icon } })} /><ColorField label="Color del icono" value={style.color} change={(color) => stylePatch({ color })} /></>
        : object.type === 'ornament' ? <><SelectField label="Ornamento" options={ornaments} value={props.variant || 'deco'} change={(variant) => patch({ props: { variant } })} /><ColorField label="Color del ornamento" value={style.color} change={(color) => stylePatch({ color })} /></>
          : <><SelectField label="Patrón" options={patterns} value={props.variant || 'paper'} change={(variant) => patch({ props: { variant } })} /><ColorField label="Color del patrón" value={style.fill} change={(fill) => stylePatch({ fill })} /></>}
    <Opacity style={style} patch={stylePatch} />
  </Group>;
}

function BindingFields({ object, patch, data }) {
  const binding = object.binding || {};
  const kind = binding.kind || '';
  const product = data.dishes.find(({ id }) => binding.id === id);
  const source = kind === 'dish' ? data.dishes : data.categories;
  const variants = graphicVariantOptions(product);
  const spec = PRODUCT_BINDINGS[binding.field];

  function fieldsFor(value, sourceProduct) {
    if (value === 'dish') return graphicProductFields(sourceProduct, object.type).map(([field, fieldSpec]) => [field, fieldSpec.label]);
    return (bindingFields[value] || []).filter(([, , type]) => type === object.type);
  }

  function rebind(nextKind, id, requestedField, variantId = '') {
    if (!nextKind) return patch({
      binding: null,
      ...(object.type === 'text' && { props: { text: getGraphicText(object, data), textOverride: null } }),
    });
    const nextProduct = nextKind === 'dish' && data.dishes.find((item) => item.id === id);
    const candidates = fieldsFor(nextKind, nextProduct);
    const field = candidates.some(([value]) => value === requestedField) ? requestedField : candidates[0]?.[0];
    if (nextProduct) {
      const choices = graphicVariantOptions(nextProduct);
      const valid = choices.find(({ value }) => value === variantId)?.value;
      const chosen = valid || (PRODUCT_BINDINGS[field]?.variant === 'required' ? choices[0]?.value : '');
      return patch({ binding: graphicProductLink(nextProduct, field, chosen), props: { textOverride: null } });
    }
    return patch({ binding: { kind: nextKind, id, field }, props: { textOverride: null } });
  }

  const options = fieldsFor(kind, product);
  if (binding.field && !options.some(([value]) => value === binding.field)) options.unshift([binding.field, spec?.label || binding.field]);
  const kinds = bindings.filter(({ value }) => !value || fieldsFor(value, value === 'dish' && data.dishes[0]).length > 0);
  const wantsVariant = kind === 'dish' && spec?.variant && (product?.type === 'variant' || spec.variant === 'required');
  const selectedVariant = variants.find(({ value }) => value === binding.variantId)?.value || '';
  const variantChoice = spec?.variant === 'required' ? 'Elige una variante' : 'Todo el producto';

  return <Group title="Vincular datos">
    <SelectField label="Fuente de datos" value={kind} options={kinds} change={(value) => rebind(value, value === 'dish' ? data.dishes[0]?.id : value === 'category' ? data.categories[0]?.id : undefined)} />
    {['dish', 'category'].includes(kind) && <SelectField
      label={kind === 'dish' ? 'Producto vinculado' : 'Categoría vinculada'}
      value={source.some(({ id }) => id === binding.id) ? binding.id : ''}
      change={(id) => rebind(kind, id, binding.field, binding.variantId)}
      options={[{ value: '', label: kind === 'dish' ? 'Elige un producto' : 'Elige una categoría' }, ...source.map(({ id, name }) => ({ value: id, label: name }))]}
    />}
    {kind && <SelectField label="Campo vinculado" value={binding.field} options={labelOptions(options)} change={(field) => rebind(kind, binding.id, field, binding.variantId)} />}
    {wantsVariant && <SelectField label="Variante vinculada" value={selectedVariant} change={(id) => rebind(kind, binding.id, binding.field, id)}
      options={[...(spec.variant !== 'required' || !selectedVariant ? [{ value: '', label: variantChoice }] : []), ...variants]} />}
    {wantsVariant && !variants.length && <p className="ge-muted">Elige un producto que tenga variantes para completar este vínculo.</p>}
    {kind && <p className="ge-muted"><Link2 size={14} aria-hidden="true" /> Se actualiza con los datos del restaurante.</p>}
  </Group>;
}

export function ObjectInspector({ object, selected, editor, data, textDraft, onEditText, inline = false, priceControls }) {
  const editable = selected.filter(({ locked }) => !locked);
  if (selected.length > 1) return <div className="ge-inspector-inner">
    <div className="ge-inspector-title"><Layers3 size={20} strokeWidth={1.7} aria-hidden="true" /><div><h3>{selected.length} objetos</h3><p>Selección múltiple</p></div></div>
    {editable.length > 0 && <>
      <LayoutActions editor={editor} multiple={editable.length > 1} canDistribute={editable.length > 2} canUngroup={editable.some(({ groupId }) => groupId)} />
      <Group title="Apariencia de la selección">
        <Opacity style={editable[0].style || {}} patch={(style) => editor.patchSelected({ style })} />
      </Group>
    </>}
    <ObjectActions editor={editor} selected={selected} />
  </div>;
  if (!object) return null;
  const Icon = inspectorIcons[object.type] || Type;
  const patch = (value) => editor.patchObject(object.id, value);
  const stylePatch = (style) => patch({ style });
  return <div className="ge-inspector-inner" key={object.id}>
    {!inline && <div className="ge-inspector-title"><Icon size={20} strokeWidth={1.7} aria-hidden="true" /><div><h3>{object.name}</h3><p>{object.locked ? 'Capa bloqueada' : 'Objeto seleccionado'}</p></div></div>}
    <ToggleField label="Bloquear capa" checked={object.locked} change={(locked) => patch({ locked })} />
    <fieldset className="ge-fields-reset" disabled={object.locked}>
      {priceControls}
      <Group title="Posición y tamaño" open><PositionFields object={object} patch={patch} /></Group>
      {object.type === 'text' ? <TextProperties object={object} patch={patch} stylePatch={stylePatch} data={data} textDraft={textDraft} onEditText={onEditText} />
        : object.type === 'image' ? <ImageProperties object={object} patch={patch} stylePatch={stylePatch} />
          : <GraphicProperties object={object} patch={patch} stylePatch={stylePatch} data={data} />}
      {['text', 'image', 'video'].includes(object.type) && <BindingFields object={object} patch={patch} data={data} />}
      <Group title="Organizar capa"><LayoutActions editor={editor} multiple={false} canUngroup={Boolean(object.groupId)} /><ObjectActions editor={editor} object={object} /></Group>
    </fieldset>
  </div>;
}
