import { toast } from '../ui/toast-store.js'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, CircleAlert, CircleHelp, Eye, ImageOff, Pencil, Plus,
} from 'lucide-react';
import { parseCop } from '../admin/currency.js';
import { CategoryDialog } from '../admin/AdminSettings.jsx';
import { formatPrice, formatProductPrice, newId, validVideoUrl } from '../menu-data.js';
import {
  PRODUCT_TYPES, PROMOTION_TYPES, emptyProduct, findProductDependents, getProductPhoto, getProductPricing,
  getProductReference, getPromotionSchedule, getValidVariants, getVariantPriceIssue, getVariantPricing, normalizeProduct,
  validateProduct, variantLabel,
} from '../product-model.js';
import { resolveMenuTheme } from '../template-registry.js';
import { DishDetail } from '../templates/MenuParts.jsx';
import { useTenant } from '../saas/TenantContext.js';
import { numericEntry, ProductField, ProductInput, ProductMoney, ProductPhotos, ProductSection, ProductSelect } from './ProductFields.jsx';
import { ComboRules, ModifierRules, PromotionRules } from './ProductRules.jsx';
import { recordProductGuideVisit } from './product-guide-preference.js';
import ProductTypePicker from './ProductTypePicker.jsx';
import { createProductTypeTour, createProductWizardTour } from './product-type-tour.js';
import ProductVideo from './ProductVideo.jsx';
import VariantEditor from './VariantEditor.jsx';
import '../templates/theme-shell.css';
import './product-editor.css';

const steps = [
  { label: 'Tipo de producto', short: 'Tipo', description: 'Elige cómo quieres ofrecer el producto en tu carta.' },
  { label: 'Información general', short: 'Datos', description: 'El nombre, la categoría y la descripción son obligatorios.' },
  { label: 'Precios y configuración', short: 'Precios', description: 'Define el precio y cómo se ofrece este producto.' },
  { label: 'Multimedia y complementos', short: 'Multimedia', description: 'Agrega fotos, video o extras si los ofreces.' },
  { label: 'Revisión y confirmación', short: 'Revisión', description: 'Revisa los datos y prueba el detalle antes de guardar.' },
];

const reviewStep = steps.length - 1;
const maxPrice = 99999999;
const validMoney = (amount, minimum = 0) => Number.isInteger(amount) && amount >= minimum && amount <= maxPrice;
const hasValue = (value) => Boolean(String(value ?? '').trim());
const optionalMoney = (value) => hasValue(value) ? parseCop(value) : null;

function prepareProduct(draft) {
  const basePrice = parseCop(draft.price);
  const { type } = draft;
  const defaultBasePrice = (type === 'variant' && !hasValue(draft.price)) || (type === 'promotion' && !Number.isFinite(basePrice));
  return {
    ...draft,
    name: draft.name.trim(),
    description: String(draft.description ?? '').trim(),
    video: draft.video.trim(),
    price: defaultBasePrice ? 0 : basePrice,
    promoPrice: type === 'simple' ? optionalMoney(draft.promoPrice) : null,
    photo: draft.photos[0] || null,
    attributeGroups: type === 'variant' ? draft.attributeGroups.map((group) => ({
      ...group, name: group.name.trim(), values: group.values.map((value) => ({ ...value, name: value.name.trim() })),
    })) : [],
    variants: type === 'variant' ? draft.variants.map((variant) => ({
      ...variant, price: parseCop(variant.price), promoPrice: optionalMoney(variant.promoPrice), description: String(variant.description ?? '').trim(),
    })) : [],
    modifierGroups: draft.modifierGroups.map((group) => ({
      ...group, name: group.name.trim(), min: numericEntry(group.min), max: numericEntry(group.max),
      options: group.options.map((option) => ({ ...option, name: option.name.trim(), price: parseCop(option.price) })),
    })),
    comboItems: type === 'combo' ? draft.comboItems.map((item) => ({ ...item, quantity: numericEntry(item.quantity) })) : [],
    promotion: type === 'promotion' ? {
      ...draft.promotion,
      amount: draft.promotion.kind === 'percent' ? numericEntry(draft.promotion.amount)
        : ['fixed', 'special'].includes(draft.promotion.kind) ? parseCop(draft.promotion.amount) : 0,
    } : emptyProduct().promotion,
  };
}

function wizardIssues(draft, product, categories, products) {
  const type = {};
  const general = {};
  const configuration = {};
  const media = {};
  const previous = products.find(({ id }) => id === product.id);
  if (previous && previous.type !== product.type && findProductDependents(products, product.id).length) {
    type.section = 'Este producto forma parte de un combo o promoción. Actualiza sus referencias antes de cambiar el tipo.';
  }
  if (!product.name) general.name = 'Escribe el nombre del producto.';
  if (!categories.some(({ id }) => id === product.categoryId)) general.categoryId = 'Selecciona una categoría.';
  if (!product.description) general.description = 'Escribe una descripción breve.';
  if (['simple', 'combo'].includes(product.type) && !validMoney(product.price, 1)) {
    configuration.price = 'Ingresa un precio en pesos colombianos entre $1 y $99.999.999.';
  }
  if (product.type === 'variant' && hasValue(draft.price) && !validMoney(product.price)) {
    configuration.price = 'Ingresa un precio base entero en pesos colombianos.';
  }
  if (product.promoPrice != null && (!validMoney(product.promoPrice) || product.promoPrice >= product.price)) {
    configuration.promoPrice = 'Ingresa un precio promocional menor que el precio normal.';
  }
  if (!type.section && !Object.keys(configuration).length) {
    const issue = validateProduct(product, products, { scope: 'configuration' });
    if (issue) configuration.section = issue;
  }
  if (!validVideoUrl(product.video)) media.video = 'Pega un enlace completo que empiece con https:// o http://.';
  const modifierIssue = validateProduct(product, products, { scope: 'modifiers' });
  if (modifierIssue) media.section = modifierIssue;
  return [type, general, configuration, media];
}

function WizardProgress({ current, reached, attempted, issues, onSelect, uploading, saving }) {
  return <nav className="pc-progress" aria-label="Pasos del producto">
    <ol>{steps.map(({ label, short }, index) => {
      const problem = attempted.has(index) && Boolean(Object.keys(issues[index] || {}).length);
      const complete = index < reached && !Object.keys(issues[index] || {}).length;
      return <li key={label}>
        <button type="button" className="pc-progress-step" aria-label={`Paso ${index + 1}. ${label}`}
          aria-current={current === index ? 'step' : undefined}
          data-state={problem ? 'error' : complete ? 'complete' : 'pending'}
          disabled={saving || index > reached || (uploading && index > current)} onClick={() => onSelect(index)}>
          <span className="pc-step-number">{complete && current !== index ? <Check size={14} aria-hidden="true" /> : index + 1}</span>
          <span className="pc-step-full">{label}</span><span className="pc-step-short" aria-hidden="true">{short}</span>
        </button>
      </li>;
    })}</ol>
  </nav>;
}

function GeneralFields({ draft, categories, onChange, error, onCreateCategory }) {
  return <div className="pc-general-fields">
    <ProductInput label="Nombre del producto" value={draft.name} name="name" required error={error('name')} onChange={(name) => onChange({ name })}
      placeholder="Ej. Hamburguesa de la casa" maxLength={80} />
    <div className="pc-category-field"><ProductSelect label="Categoría" value={draft.categoryId} name="categoryId" required error={error('categoryId')} onChange={(categoryId) => onChange({ categoryId })}>
      <option value="">Selecciona una categoría</option>
      {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </ProductSelect>
      {onCreateCategory && <button type="button" className="rp-button rp-text-button pc-create-category" onClick={onCreateCategory}><Plus size={16} aria-hidden="true" /> Nueva categoría</button>}
    </div>
    <div className="pc-general-description">
      <ProductField label="Descripción" hint="Incluye los ingredientes principales o el acompañamiento." error={error('description')}>
        {(field) => <textarea {...field} name="description" rows={4} required maxLength={500} value={draft.description}
          placeholder="Ej. Carne a la parrilla, queso y salsa de la casa. Incluye papas."
          onChange={(event) => onChange({ description: event.target.value })} />}
      </ProductField>
    </div>
    <fieldset className="pc-availability-setting">
      <legend>Disponibilidad</legend>
      <label className="rp-form-checkbox">
        <input type="checkbox" checked={draft.available !== false} onChange={(event) => onChange({ available: event.target.checked })} />
        {draft.type === 'promotion' ? 'Promoción habilitada' : 'Disponible en la carta'}
      </label>
      <p className="rp-field-hint">{draft.type === 'promotion' ? 'La vigencia se define en el siguiente paso.' : 'Puedes cambiar la disponibilidad desde el catálogo.'}</p>
    </fieldset>
  </div>;
}

function PriceFields({ draft, error, onChange }) {
  const labels = { simple: 'Precio normal (COP)', variant: 'Precio base (COP)', combo: 'Precio total del combo (COP)' };
  if (!labels[draft.type]) return null;
  return <div className="pc-price-fields">
    <ProductMoney label={labels[draft.type]} name="price" value={draft.price} required={draft.type !== 'variant'} error={error('price')}
      hint={draft.type === 'variant' ? 'Opcional. Se propone al generar combinaciones y puedes ajustarlo en cada fila.'
        : draft.type === 'combo' ? 'El cliente paga este total por todos los componentes.' : 'Úsalo para productos con una sola presentación.'}
      onChange={(price) => onChange({ price })} placeholder="$ 32.000" />
    {draft.type === 'simple' && <ProductMoney label="Precio promocional (opcional)" name="promoPrice" value={draft.promoPrice}
      error={error('promoPrice')} hint="Debe ser menor que el precio normal." onChange={(promoPrice) => onChange({ promoPrice })} placeholder="$ 28.000" />}
  </div>;
}

function ProductMedia({ draft, error, onChange, onUploadState, active, uploadEnabled, videoSelection, onVideoSelect, onVideoRemove }) {
  return <ProductSection title="Fotografías y video" description="La foto principal aparece primero. Las demás se muestran en la galería del producto." className="pc-media">
    <ProductPhotos photos={draft.photos} onChange={onChange} onUploadState={onUploadState} />
    <div className="pc-video">
      <h3>Video (opcional)</h3>
      {uploadEnabled
        ? <ProductVideo saved={draft.videoUpload} selection={videoSelection} active={active}
          onSelect={onVideoSelect} onRemove={onVideoRemove} onUploadState={onUploadState} />
        : <p className="rp-field-hint">Puedes pegar un enlace o subir un archivo desde una cuenta de restaurante.</p>}
      <ProductInput label="Enlace de video (opcional)" name="video" type="text" inputMode="url" value={draft.video}
        onChange={(video) => onChange({ video })} placeholder="https://…" error={error} maxLength={2000}
        hint={draft.videoUpload || videoSelection ? 'El archivo subido tiene prioridad sobre el enlace.' : undefined} />
    </div>
  </ProductSection>;
}

function ReviewGroup({ title, onEdit, disabled, children }) {
  return <section className="pc-review-group">
    <div className="pc-review-group-head"><h3>{title}</h3>
      <button type="button" className="rp-button rp-secondary" aria-label={`Editar ${title.toLocaleLowerCase('es')}`} onClick={onEdit} disabled={disabled}>
        <Pencil size={14} aria-hidden="true" />Editar
      </button>
    </div>
    {children}
  </section>;
}

function ReviewConfiguration({ product, products }) {
  if (product.type === 'variant') {
    const variants = getValidVariants(product);
    return <>
      <dl>{product.attributeGroups.map((group) => <div key={group.id}><dt>{group.name}</dt><dd>{group.values.map(({ name }) => name).join(', ')}</dd></div>)}</dl>
      <details className="pc-review-disclosure"><summary>{`Ver ${variants.length} ${variants.length === 1 ? 'variante' : 'variantes'}`}</summary>
        <ul>{variants.map((variant) => {
          const { price, available } = getVariantPricing(variant);
          return <li key={variant.id}><span>{variantLabel(product, variant)}{(!available || product.available === false) && ' · Agotada'}</span><strong>{formatPrice(price)}</strong></li>;
        })}</ul>
      </details>
    </>;
  }
  if (product.type === 'combo') return <>
    <dl><div><dt>Precio total</dt><dd>{formatPrice(product.price)}</dd></div></dl>
    <ul className="pc-review-items">{product.comboItems.map((item) => <li key={item.id}>
      <strong>{item.quantity} × </strong>{item.options.map(({ productId, variantId }) => getProductReference(products, productId, variantId)?.name || 'Producto sin seleccionar').join(' o ')}
    </li>)}</ul>
  </>;
  if (product.type === 'promotion') {
    const { promotion } = product;
    const pricing = getProductPricing(product, products);
    return <dl>
      <div><dt>Modalidad</dt><dd>{PROMOTION_TYPES[promotion.kind]}</dd></div>
      <div><dt>Producto</dt><dd>{pricing.reference?.name}</dd></div>
      {pricing.gift && <div><dt>Regalo</dt><dd>{pricing.gift.name}</dd></div>}
      <div><dt>Precio de la oferta</dt><dd>{formatProductPrice(product, products)}</dd></div>
      <div><dt>Vigencia</dt><dd>{getPromotionSchedule(product) || 'Sin límite de fechas'}</dd></div>
    </dl>;
  }
  return <dl>
    <div><dt>Precio normal</dt><dd>{formatPrice(product.price)}</dd></div>
    {product.promoPrice != null && <div><dt>Precio promocional</dt><dd>{formatPrice(product.promoPrice)}</dd></div>}
  </dl>;
}

function ProductReview({ product, category, products, onEdit, onPreview, saving, videoSelection }) {
  const pricing = getProductPricing(product, products);
  const photo = getProductPhoto(product, pricing);
  const status = pricing.available ? 'Disponible' : pricing.active === false && product.available ? 'Fuera de vigencia' : 'Agotado';
  return <div className="pc-review">
    <div className="pc-review-summary">
      <ReviewGroup title="Tipo de producto" onEdit={() => onEdit(0)} disabled={saving}><p>{PRODUCT_TYPES[product.type]}</p></ReviewGroup>
      <ReviewGroup title="Información general" onEdit={() => onEdit(1)} disabled={saving}>
        <dl><div><dt>Nombre</dt><dd>{product.name}</dd></div><div><dt>Categoría</dt><dd>{category?.name}</dd></div>
          <div><dt>Disponibilidad</dt><dd>{product.available === false ? 'Deshabilitado' : status}</dd></div></dl>
        <p>{product.description}</p>
      </ReviewGroup>
      <ReviewGroup title="Precios y configuración" onEdit={() => onEdit(2)} disabled={saving}><ReviewConfiguration product={product} products={products} /></ReviewGroup>
      <ReviewGroup title="Multimedia y complementos" onEdit={() => onEdit(3)} disabled={saving}>
        <dl>
          <div><dt>Fotografías</dt><dd>{product.photos.length || 'Sin fotos'}</dd></div>
          <div><dt>Video</dt><dd>{videoSelection ? 'Se subirá al guardar' : product.videoUpload ? 'Archivo adjunto' : product.video ? 'Enlace agregado' : 'Sin video'}</dd></div>
          <div><dt>Complementos</dt><dd>{product.modifierGroups.map((group) => group.name).join(', ') || 'Sin complementos'}</dd></div>
        </dl>
        {product.modifierGroups.length > 0 && <details className="pc-review-disclosure"><summary>Ver opciones de complementos</summary>
          <ul>{product.modifierGroups.flatMap((group) => group.options.map((option) => <li key={`${group.id}-${option.id}`}>
            <span>{group.name} · {option.name}{option.available === false && ' · Agotado'}</span>
            <strong>{option.price ? formatPrice(option.price) : 'Gratis'}</strong>
          </li>))}</ul>
        </details>}
      </ReviewGroup>
    </div>
    <aside className="pc-review-preview" aria-label="Vista previa de la carta">
      <h3>Vista previa en la carta</h3>
      <div className="pc-review-visual">
        {photo ? <img src={photo} alt="" /> : <ImageOff size={25} strokeWidth={1.6} aria-hidden="true" />}
      </div>
      <div className="pc-review-preview-copy">
        <span>{category?.name}</span><h4>{product.name}</h4>
        <div><strong>{formatProductPrice(product, products)}</strong><span className="pc-review-status" data-available={pricing.available}>{status}</span></div>
      </div>
      <button type="button" className="rp-button rp-secondary" onClick={onPreview} disabled={saving}><Eye size={17} aria-hidden="true" />Abrir vista previa interactiva</button>
    </aside>
  </div>;
}

function WizardStep({ index, current, id, issue, action, children }) {
  const { label, description } = steps[index];
  return <section className="pc-wizard-step" data-step-index={index} aria-labelledby={id} hidden={current !== index}>
    <header className="pc-wizard-heading" data-action={Boolean(action) || undefined}>
      <h2 id={id} tabIndex={-1}>{label}</h2>{action}<p>{description}</p>
    </header>
    {issue && <p className="pc-step-error" data-step-error role="alert" tabIndex={-1}><CircleAlert size={17} aria-hidden="true" />{issue}</p>}
    {children}
  </section>;
}

function DetailPreview({ product, category, products, menuData, close }) {
  const data = menuData || { restaurant: {}, design: {} };
  const graphic = data.design?.graphicDocument;
  const published = graphic || data.design?.document;
  const appearance = published?.appearance;
  const theme = resolveMenuTheme(data, published?.templateId, appearance, graphic
    ? { ...appearance, background: graphic.pages[0]?.background || appearance?.background }
    : appearance);
  return <div className={`theme-menu pc-detail-preview${graphic ? ' graph-menu' : ''}`}
    data-template={!graphic ? theme.template.id : undefined} style={theme.variables}>
    <DishDetail dish={product} category={category} products={products} settings={theme.settings} motion={{ preset: 'none' }}
      backLabel="Volver a revisión" close={close} />
  </div>;
}

export default function ProductForm({ dish, categories, products, menuData, allowedTypes, initialType = 'simple', initialFocus, onCancel, onSave, onSaveCategory }) {
  const tenant = useTenant();
  const restaurantId = tenant?.restaurant?.id;
  const startAt = initialFocus === 'variants' && dish?.type === 'variant' ? 2 : dish ? 1 : 0;
  const [draft, setDraft] = useState(() => {
    const type = Object.hasOwn(PRODUCT_TYPES, initialType) ? initialType : 'simple';
    const initial = dish ? normalizeProduct(dish) : { ...emptyProduct(type), id: newId(), categoryId: categories[0]?.id || '', price: '' };
    return { ...initial, video: initial.video || '' };
  });
  const [current, setCurrent] = useState(startAt);
  const [reached, setReached] = useState(startAt);
  const [touched, setTouched] = useState(() => new Set());
  const [attempted, setAttempted] = useState(() => new Set());
  const [variantPriceIssue, setVariantPriceIssue] = useState(null);
  const [uploads, setUploads] = useState(0);
  const [videoSelection, setVideoSelection] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [preview, setPreview] = useState(false);
  const [categoryDialog, setCategoryDialog] = useState(false);
  const [guide, setGuide] = useState(null);
  const form = useRef(null);
  const productTour = useRef(null);
  const requestedGuide = useRef(false);
  const variantSection = useRef(null);
  const frame = useRef(0);
  const product = prepareProduct(draft);
  const issues = wizardIssues(draft, product, categories, products);
  const category = categories.find(({ id }) => id === product.categoryId);
  const eligibleProducts = products.filter(({ id, type }) => id !== draft.id && type !== 'combo' && type !== 'promotion');
  const typeChoices = Object.keys(PRODUCT_TYPES).filter(type => !allowedTypes || allowedTypes.includes(type));
  const canGuide = !dish && (current > 0 || typeChoices.length > 0);
  const canAutoOpenGuide = canGuide && current === 0 && (initialType === 'simple' || initialType === 'variant') && (!tenant || Boolean(restaurantId));
  const activeGuide = canGuide && !categoryDialog && !preview && !saving ? guide : null;

  useEffect(() => {
    if (!canAutoOpenGuide) return;
    if (!restaurantId) {
      if (recordProductGuideVisit()) setGuide(previous => previous ?? {});
      return;
    }

    let active = true;
    Promise.all([import('../saas/firebase.js'), import('../saas/product-guide.js')])
      .then(([{ db }, { recordRestaurantProductGuideVisit }]) => active && recordRestaurantProductGuideVisit(db, restaurantId))
      .then((shouldOpen) => {
        if (active && shouldOpen && !requestedGuide.current) setGuide(previous => previous ?? {});
      })
      .catch(() => { /* The help button remains available while Firestore is unreachable. */ });
    return () => { active = false; };
  }, [canAutoOpenGuide, restaurantId]);

  useEffect(() => {
    if (initialFocus === 'variants') {
      frame.current = requestAnimationFrame(() => variantSection.current?.focus());
    }
    return () => cancelAnimationFrame(frame.current);
  }, [initialFocus]);

  useEffect(() => () => {
    if (videoSelection?.src) URL.revokeObjectURL(videoSelection.src);
  }, [videoSelection]);

  const change = useCallback((patch) => {
    setDraft((previous) => ({ ...previous, ...(typeof patch === 'function' ? patch(previous) : patch) }));
    setVariantPriceIssue(null);
    setSaveError('');
  }, []);

  useLayoutEffect(() => {
    if (!activeGuide) return;
    const editor = form.current;
    const onClose = () => {
      if (productTour.current !== tour) return;
      productTour.current = null;
      setGuide(null);
      editor.querySelector('.pc-guide-trigger')?.focus({ preventScroll: true });
    };
    const { tour, startAt } = current === 0 ? {
      tour: createProductTypeTour(editor, {
        onChoose(type) {
          change({ type });
          editor.requestSubmit();
        },
        onClose,
      }),
      startAt: 0,
    } : createProductWizardTour(editor, { step: current, type: draft.type, request: activeGuide, onClose });

    productTour.current = tour;
    tour.drive(startAt);
    return () => {
      if (productTour.current !== tour) return;
      productTour.current = null;
      tour.destroy();
    };
  }, [activeGuide, change, current, draft.type]);

  function markTouched(event) {
    const name = event.target.name;
    if (name && !touched.has(name)) setTouched((fields) => new Set(fields).add(name));
  }

  function error(index, name) {
    return (attempted.has(index) || touched.has(name)) ? issues[index]?.[name] : undefined;
  }

  function focusStep(index, field) {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const pane = form.current?.querySelector(`[data-step-index="${index}"]`);
      if (!pane) return;
      if (field) {
        const control = field === 'section' ? pane.querySelector('[data-step-error]') : form.current.elements.namedItem(field);
        (control || pane.querySelector('h2'))?.focus();
      } else {
        form.current.scrollIntoView({ block: 'start' });
        pane.querySelector('h2')?.focus({ preventScroll: true });
      }
    });
  }

  function validateThrough(target) {
    const invalid = issues.findIndex((fields, index) => index < target && Object.keys(fields).length);
    if (invalid < 0) return true;
    if (!guide) toast.warning('Revisa los campos señalados antes de continuar.');
    setAttempted((visited) => new Set(visited).add(invalid));
    setCurrent(invalid);
    const issue = issues[invalid];
    const first = Object.keys(issue)[0];
    const priceIssue = invalid === 2 && draft.type === 'variant' && first === 'section' ? getVariantPriceIssue(product) : null;
    const variantIssue = priceIssue?.message === issue.section ? priceIssue : null;
    if (variantIssue) setVariantPriceIssue(variantIssue);
    if (guide) setGuide({ field: variantIssue ? 'variant-price' : first, message: issue[first], variantIssue });
    else if (!variantIssue) focusStep(invalid, first);
    return false;
  }

  function navigate(target) {
    if (saving || target === current || target < 0 || target > reviewStep) return;
    if (target > current && (uploads > 0 || !validateThrough(target))) return;
    setReached((previous) => Math.max(previous, target));
    setCurrent(target);
    if (guide) setGuide({});
    else focusStep(target);
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    if (uploads > 0) {
      productTour.current?.nudge('Espera a que termine de procesarse el archivo.');
      return;
    }
    if (current < reviewStep) {
      navigate(current + 1);
      return;
    }
    if (!validateThrough(steps.length)) return;
    setGuide(null);
    setSaving(true);
    setSaveError('');
    try {
      let next = product;
      if (videoSelection) {
        const { uploadProductVideo } = await import('../saas/media.js');
        const area = product.type === 'promotion' ? 'promotions' : 'products';
        const videoUpload = await uploadProductVideo(videoSelection.file, restaurantId, area);
        // Keep the completed upload when the catalog save needs to be retried.
        next = { ...product, videoUpload };
        setDraft((previous) => ({ ...previous, videoUpload }));
        setVideoSelection(null);
      }
      await onSave(next);
    } catch (error) {
      setSaveError(error?.message || 'No se pudo guardar el producto. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  function trackUpload(started) {
    setUploads((count) => Math.max(0, count + (started ? 1 : -1)));
  }

  function showProductDialog(setOpen) {
    const field = productTour.current?.getActiveStep()?.data?.field;
    if (field) setGuide({ field });
    setOpen(true);
  }

  function openGuide() {
    requestedGuide.current = true;
    setGuide({});
  }

  const guideAction = canGuide && (
    <button type="button" className="rp-button rp-secondary pc-guide-trigger" aria-haspopup="dialog" onClick={openGuide} disabled={saving}>
      <CircleHelp size={17} aria-hidden="true" /> {current === 0 ? 'Guía para elegir' : 'Guía de este paso'}
    </button>
  );

  return <>
    <form ref={form} className="pc-editor" data-guide-active={Boolean(activeGuide) || undefined} noValidate onSubmit={submit} onBlurCapture={markTouched}>
      <WizardProgress current={current} reached={reached} attempted={attempted} issues={issues} onSelect={navigate} uploading={uploads > 0} saving={saving} />
      <div className="pc-wizard-content">
        <WizardStep id="pc-type" index={0} current={current} issue={error(0, 'section')} action={current === 0 && guideAction}>
          <ProductTypePicker types={typeChoices} value={draft.type} onChange={(type) => change({ type })} />
        </WizardStep>
        {reached >= 1 && <WizardStep id="pc-general" index={1} current={current} action={current === 1 && guideAction}>
          <GeneralFields draft={draft} categories={categories} onChange={change} error={(name) => error(1, name)}
            onCreateCategory={onSaveCategory ? () => showProductDialog(setCategoryDialog) : undefined} />
        </WizardStep>}
        {reached >= 2 && <WizardStep id="pc-prices" index={2} current={current} issue={variantPriceIssue ? undefined : error(2, 'section')} action={current === 2 && guideAction}>
          <PriceFields draft={draft} error={(name) => error(2, name)} onChange={change} />
          {draft.type === 'variant' && <div className="pc-variant-section" role="region" tabIndex={-1} ref={variantSection} aria-label="Variantes del producto">
            <VariantEditor draft={draft} priceIssue={variantPriceIssue} issue={error(2, 'section')} showErrors={attempted.has(2)} onChange={change} onUploadState={trackUpload} />
          </div>}
          {draft.type === 'combo' && <ComboRules draft={draft} products={eligibleProducts} onChange={change}
            issue={error(2, 'section')} showErrors={attempted.has(2)} />}
          {draft.type === 'promotion' && <PromotionRules draft={draft} products={eligibleProducts} onChange={change}
            issue={error(2, 'section')} showErrors={attempted.has(2)} />}
        </WizardStep>}
        {reached >= 3 && <WizardStep id="pc-media" index={3} current={current} issue={error(3, 'section')} action={current === 3 && guideAction}>
          <ProductMedia draft={draft} error={error(3, 'video')} onChange={change} onUploadState={trackUpload}
            active={current === 3} uploadEnabled={Boolean(restaurantId)} videoSelection={videoSelection}
            onVideoSelect={(video) => { setVideoSelection(video); setSaveError(''); }}
            onVideoRemove={() => { setVideoSelection(null); change({ videoUpload: '' }); }} />
          <ModifierRules draft={draft} onChange={change} showErrors={attempted.has(3)} />
        </WizardStep>}
        {current === reviewStep && <WizardStep id="pc-review" index={4} current={current} action={guideAction}>
          <ProductReview product={product} category={category} products={products} onEdit={navigate}
            onPreview={() => showProductDialog(setPreview)} saving={saving} videoSelection={videoSelection} />
        </WizardStep>}
      </div>
      <footer className="pc-editor-footer">
        {saveError && <p className="pc-step-error pc-save-error" role="alert"><CircleAlert size={17} aria-hidden="true" />{saveError}</p>}
        <button type="button" className="rp-button rp-text-button pc-wizard-cancel" onClick={onCancel} disabled={saving}>Cancelar</button>
        <div className="pc-footer-actions">
          {current > 0 && <button type="button" className="rp-button rp-secondary" onClick={() => navigate(current - 1)} disabled={saving}><ArrowLeft size={17} aria-hidden="true" />Atrás</button>}
          <button type="submit" className="rp-button rp-primary" data-product-guide="submit" disabled={saving || uploads > 0}>
            {saving ? (videoSelection ? 'Procesando video…' : 'Guardando producto…') : uploads > 0 ? 'Procesando archivos…' : current === reviewStep
              ? <><Check size={17} aria-hidden="true" />{dish ? 'Guardar cambios' : 'Guardar producto'}</>
              : <>Continuar<ArrowRight size={17} aria-hidden="true" /></>}
          </button>
        </div>
      </footer>
    </form>
    {categoryDialog && <CategoryDialog categories={categories} onCancel={() => setCategoryDialog(false)} onSave={(item) => {
      if (!onSaveCategory(item)) return false;
      change({ categoryId: item.id });
      setCategoryDialog(false);
      return true;
    }} />}
    {preview && <DetailPreview product={videoSelection ? { ...product, videoUpload: videoSelection.src } : product}
      category={category} products={products} menuData={menuData} close={() => setPreview(false)} />}
  </>;
}
