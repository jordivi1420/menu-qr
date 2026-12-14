import { useRef, useState } from 'react';
import { BadgePercent, Boxes, Gift, Layers, Trash2 } from 'lucide-react';
import DataTable, { TableActions } from '../admin/DataTable.jsx';
import { formatPrice, newId } from '../menu-data.js';
import { getProductPricing, getProductReference, getPromotionSchedule, getValidVariants, getVariantPricing, PROMOTION_TYPES, variantLabel } from '../product-model.js';
import { ModifierOptions } from '../templates/DishOptions.jsx';
import { AddButton, IconButton, numericEntry, ProductInput, ProductMoney, ProductNumber, ProductSection, ProductSelect } from './ProductFields.jsx';
import './product-rules.css';

const weekdays = [[1, 'Lun', 'Lunes'], [2, 'Mar', 'Martes'], [3, 'Mié', 'Miércoles'], [4, 'Jue', 'Jueves'], [5, 'Vie', 'Viernes'], [6, 'Sáb', 'Sábado'], [0, 'Dom', 'Domingo']];
const promotionHelp = {
  '2x1': 'El cliente recibe dos unidades del producto y paga una.',
  '3x2': 'El cliente recibe tres unidades del producto y paga dos.',
  percent: 'El porcentaje se descuenta del precio habitual del producto.',
  fixed: 'Se resta del precio habitual un valor fijo en pesos colombianos.',
  special: 'El producto se ofrece al precio que indiques durante la vigencia.',
  gift: 'El cliente recibe un segundo producto sin costo al elegir el producto vinculado.',
};

const labelOnly = (label) => <span className="rp-sr-only">{label}</span>;
const nameKey = (name) => name.trim().normalize('NFKC').toLocaleLowerCase('es');

function ProductReference({ products, value, onChange, label, variantField, error, showErrors, requireSelection }) {
  const current = products.find(({ id }) => id === value?.productId);
  const variants = current?.type === 'variant' ? getValidVariants(current) : [];
  const missingProduct = value?.productId ? !current : showErrors && requireSelection;
  const incompleteVariant = current?.type === 'variant' && (value.variantId ? !variants.some(({ id }) => id === value.variantId) : showErrors && requireSelection);

  return <div className="pc-rule-reference">
    <ProductSelect label={label} value={value?.productId} error={missingProduct ? 'Selecciona un producto del catálogo.' : error} onChange={(productId) => onChange({ productId, variantId: '' })}>
      <option value="">Selecciona un producto</option>
      {value?.productId && !current && <option value={value.productId}>Producto eliminado</option>}
      {products.map(({ id, name, available }) => <option key={id} value={id}>{name}{available === false ? ' · Agotado' : ''}</option>)}
    </ProductSelect>
    {current?.type === 'variant' && <ProductSelect label={variantField} value={value.variantId}
      error={incompleteVariant ? 'Selecciona una variante válida.' : undefined} onChange={(variantId) => onChange({ variantId })}>
      <option value="">Selecciona una variante</option>
      {value.variantId && !variants.some(({ id }) => id === value.variantId) && <option value={value.variantId}>Variante eliminada</option>}
      {variants.map((variant) => {
        const { price, available } = getVariantPricing(variant);
        return <option key={variant.id} value={variant.id}>{variantLabel(current, variant) || variant.id} · {formatPrice(price)}{available ? '' : ' · Agotada'}</option>;
      })}
    </ProductSelect>}
  </div>;
}

const comboOption = () => ({ id: newId(), productId: '', variantId: '' });

function ComboPreview({ items, products, price }) {
  const total = numericEntry(price);
  return <section className="pc-rule-preview pc-rule-combo-preview" aria-label="Vista previa del combo">
    <div className="pc-rule-preview-heading">
      <Boxes size={19} aria-hidden="true" />
      <h3>Así aparece el combo</h3>
      <div className="pc-rule-total"><span>Precio total</span><strong>{Number.isFinite(total) ? formatPrice(total) : 'Pendiente'}</strong></div>
    </div>
    {items.length ? <ul className="pc-rule-combo-summary">
      {items.map(({ id, quantity, options }) => {
        const names = options.map(({ productId, variantId }) => getProductReference(products, productId, variantId)?.name).filter(Boolean);
        return <li key={id}><span className="pc-rule-quantity-badge">{numericEntry(quantity) || '–'} ×</span>
          <div>{options.length > 1 && <small>El cliente elige una opción</small>}<strong>{names.join(' o ') || 'Selecciona un producto'}</strong></div></li>;
      })}
    </ul> : <p>Los productos que incluyas aparecerán aquí.</p>}
  </section>;
}

export function ComboRules({ draft, products, onChange, showErrors = false, issue }) {
  const omittedChoices = useRef(new Map());

  function updateItem(id, change) {
    onChange((current) => ({ comboItems: current.comboItems.map((item) => item.id === id ? change(item) : item) }));
  }

  function addItem() {
    const item = { id: newId(), quantity: 1, options: [comboOption()] };
    onChange((current) => ({ comboItems: [...current.comboItems, item] }));
  }

  function switchMode(item, mode) {
    if (mode === 'fixed') {
      omittedChoices.current.set(item.id, item.options.slice(1));
      updateItem(item.id, (entry) => ({ ...entry, options: [entry.options[0] || comboOption()] }));
    } else {
      const alternatives = omittedChoices.current.get(item.id) || [comboOption()];
      updateItem(item.id, (entry) => ({ ...entry, options: [entry.options[0] || comboOption(), ...alternatives] }));
    }
  }

  function removeItem(id) {
    omittedChoices.current.delete(id);
    onChange((current) => ({ comboItems: current.comboItems.filter((item) => item.id !== id) }));
  }

  const rows = draft.comboItems.map((item, index) => ({ ...item, position: index + 1 }));
  const columns = [
    { id: 'mode', header: 'Componente', width: '164px', mobile: 'primary', cell: (item) =>
      <ProductSelect label={labelOnly(`Modalidad del componente ${item.position}`)} value={item.options.length > 1 ? 'choice' : 'fixed'}
        onChange={(mode) => switchMode(item, mode)}><option value="fixed">Producto fijo</option><option value="choice">A elegir</option></ProductSelect> },
    { id: 'quantity', header: 'Cantidad', width: '94px', cell: (item) => {
      const value = numericEntry(item.quantity);
      const error = (showErrors || String(item.quantity ?? '') !== '') && !(value >= 1 && value <= 999)
        ? 'Indica una cantidad de 1 a 999.' : undefined;
      return <ProductNumber label={labelOnly(`Cantidad del componente ${item.position}`)} value={item.quantity} maxLength={3} error={error}
        onChange={(quantity) => updateItem(item.id, (entry) => ({ ...entry, quantity }))} />;
    } },
    { id: 'products', header: 'Productos incluidos', mobile: 'stack', cell: (item) => <div className="pc-rule-choice-list">
      {item.options.map((option, index) => {
        const duplicate = option.productId && item.options.some((other, position) => position < index && other.productId === option.productId && (other.variantId || '') === (option.variantId || ''));
        const updateOption = (patch) => updateItem(item.id, (entry) => ({
          ...entry, options: entry.options.map((candidate) => candidate.id === option.id ? { ...candidate, ...patch } : candidate),
        }));
        return <div className="pc-rule-choice" key={option.id}>
          <ProductReference products={products} value={option}
            label={item.options.length === 1 ? labelOnly(`Producto del componente ${item.position}`) : `Opción ${index + 1} del componente ${item.position}`}
            variantField={`Variante de la opción ${index + 1} del componente ${item.position}`}
            showErrors={showErrors} requireSelection error={duplicate ? 'Esta opción ya está en el componente.' : undefined}
            onChange={updateOption} />
          {item.options.length > 2 && <IconButton icon={Trash2} danger label={`Quitar opción ${index + 1} del componente ${item.position}`}
            onClick={() => updateItem(item.id, (entry) => ({ ...entry, options: entry.options.filter(({ id }) => id !== option.id) }))} />}
        </div>;
      })}
      {item.options.length > 1 && <AddButton label="Añadir opción" disabled={!products.length} onClick={() => {
        const option = comboOption();
        updateItem(item.id, (entry) => ({ ...entry, options: [...entry.options, option] }));
      }} />}
    </div> },
  ];

  return <ProductSection title="Contenido del combo" className="pc-rule-section"
    description="Agrega los productos incluidos. Usa «A elegir» si el cliente puede escoger, por ejemplo, entre dos gaseosas.">
    <DataTable label="Componentes del combo" rows={rows} columns={columns} pagination={false}
      rowLabel={(item) => `Componente ${item.position}`} rowProps={() => ({ 'data-product-guide': 'combo-component' })}
      actions={(item) => <TableActions label={`Acciones del componente ${item.position}`}
        items={[{ label: 'Eliminar componente', icon: Trash2, danger: true, onSelect: () => removeItem(item.id) }]} />}
      emptyState={<p>{products.length ? 'Agrega el primer producto que incluye el combo.' : 'Crea un producto simple o con variantes para incluirlo en el combo.'}</p>}
      toolbar={<AddButton label="Añadir componente" onClick={addItem} disabled={!products.length} data-product-guide="add-component" />} />
    {showErrors && !rows.length && <p className="rp-field-error" role="alert">{issue || 'Agrega al menos un componente.'}</p>}
    <ComboPreview items={draft.comboItems} products={products} price={draft.price} />
  </ProductSection>;
}

const extraOption = () => ({ id: newId(), name: '', price: 0, available: true });
const extraGroup = () => ({ id: newId(), name: '', min: 0, max: 1, options: [extraOption()] });

function ExtraGroup({ group, position, change, remove, showErrors }) {
  const [editingMaximum, setEditingMaximum] = useState(false);
  const maximum = numericEntry(group.max);
  const minimum = numericEntry(group.min);
  const count = group.options.length;
  const multiple = editingMaximum || maximum !== 1;
  const required = group.min === '' || minimum > 0;
  const eligible = group.options.filter((option) => option.available !== false).length;
  const settingError = Number.isFinite(maximum) && maximum > count ? 'El máximo no puede superar el número de complementos.'
    : Number.isFinite(minimum) && Number.isFinite(maximum) && minimum > maximum ? 'El mínimo no puede superar el máximo.'
      : showErrors && !(maximum >= 1) ? 'Indica cuántos complementos se pueden elegir.' : undefined;

  function editOption(id, patch) {
    change((current) => ({ ...current, options: current.options.map((option) => option.id === id ? { ...option, ...patch } : option) }));
  }

  const columns = [
    { id: 'name', header: 'Complemento', mobile: 'primary', cell: (option) => {
      const label = nameKey(option.name);
      const repeated = label && group.options.filter((entry) => nameKey(entry.name) === label).length > 1;
      return <ProductInput label={labelOnly(`Nombre del complemento ${option.position}`)} value={option.name} placeholder="Ej. Queso adicional" maxLength={60}
        error={repeated ? 'Este nombre ya existe en el grupo.' : showErrors && !label ? 'Escribe el nombre del complemento.' : undefined}
        onChange={(name) => editOption(option.id, { name })} />;
    } },
    { id: 'price', header: 'Precio (COP)', width: '145px', align: 'right', cell: (option) => <ProductMoney
      label={labelOnly(`Precio extra ${option.position} (COP)`)} value={option.price} placeholder="0"
      error={(showErrors || option.price !== '') && !(numericEntry(option.price) >= 0) ? 'Usa 0 si es gratuito.' : undefined}
      onChange={(price) => editOption(option.id, { price })} /> },
    { id: 'stock', header: 'Estado', width: '150px', cell: (option) => <label className="pc-rule-stock">
      <input type="checkbox" checked={option.available !== false} aria-label={`Disponibilidad de ${option.name || 'complemento ' + option.position}`}
        onChange={(event) => editOption(option.id, { available: event.target.checked })} />
      <span>{option.available === false ? 'Agotado' : 'Disponible'}</span>
    </label> },
  ];

  return <fieldset className="pc-rule-panel">
    <legend>{group.name.trim() || `Grupo de extras ${position}`}</legend>
    <div className="pc-rule-heading-row">
      <ProductInput label={`Nombre del grupo ${position}`} value={group.name} maxLength={60} placeholder="Ej. Salsas adicionales"
        error={showErrors && !group.name.trim() ? 'Escribe el nombre del grupo.' : undefined}
        onChange={(name) => change((current) => ({ ...current, name }))} />
      <IconButton icon={Trash2} danger label={`Eliminar grupo de extras ${position}`} onClick={remove} />
    </div>
    <div className="pc-rule-choice-settings">
      <ProductSelect label="Tipo de selección" value={required ? 'required' : 'optional'}
        onChange={(value) => change((current) => ({ ...current, min: value === 'optional' ? 0 : Math.max(1, numericEntry(current.min) || 0) }))}>
        <option value="optional">Opcional</option><option value="required">Obligatoria</option>
      </ProductSelect>
      <ProductSelect label="Opciones que puede elegir" value={multiple ? 'many' : 'one'}
        onChange={(value) => change((current) => {
          if (value === 'one') return { ...current, min: Number(current.min) > 0 ? 1 : 0, max: 1 };
          const options = [...current.options];
          while (options.length < 2) options.push(extraOption());
          return { ...current, options, max: Math.max(2, numericEntry(current.max) || 0) };
        })}>
        <option value="one">Una opción</option><option value="many">Varias opciones</option>
      </ProductSelect>
      {multiple && required && <ProductNumber label="Cantidad mínima" value={group.min} maxLength={3} error={showErrors && !Number.isFinite(minimum) ? 'Indica el mínimo.' : undefined}
        onChange={(min) => change((current) => ({ ...current, min }))} />}
      {multiple && <ProductNumber label="Cantidad máxima" value={group.max} maxLength={3} error={settingError}
        onFocus={() => setEditingMaximum(true)} onBlur={() => setEditingMaximum(false)}
        onChange={(max) => change((current) => ({ ...current, max }))} />}
    </div>
    {count > 0 && minimum > eligible && <p className="rp-field-hint">Hay menos complementos disponibles que los que el cliente debe elegir.</p>}
    <DataTable label={`Complementos del grupo ${position}`} rows={group.options.map((option, index) => ({ ...option, position: index + 1 }))}
      columns={columns} pagination={false} rowLabel={(option) => option.name || `Complemento ${option.position}`}
      actions={(option) => <TableActions label={`Acciones de ${option.name || 'complemento ' + option.position}`}
        items={[{ label: 'Quitar complemento', icon: Trash2, danger: true, onSelect: () => change((current) => ({
          ...current, options: current.options.filter(({ id }) => id !== option.id),
        })) }]} />}
      emptyState={<p>{showErrors ? 'Añade al menos un complemento a este grupo.' : 'Añade el primer complemento del grupo.'}</p>}
      toolbar={<AddButton label="Añadir complemento" onClick={() => {
        const option = extraOption();
        change((current) => ({ ...current, options: [...current.options, option] }));
      }} />} />
  </fieldset>;
}

export function ModifierRules({ draft, onChange, showErrors = false, issue }) {
  const parkedGroups = useRef(null);
  const enabled = draft.modifierGroups.length > 0;

  function toggleGroups(checked) {
    if (!checked) parkedGroups.current = draft.modifierGroups;
    onChange({ modifierGroups: checked ? parkedGroups.current || [extraGroup()] : [] });
  }

  const sample = draft.modifierGroups.map((group) => {
    const options = group.options.filter((option) => option.name.trim() && Number.isFinite(numericEntry(option.price)))
      .map((option) => ({ ...option, price: numericEntry(option.price) }));
    const max = Math.min(options.length, Math.max(1, numericEntry(group.max) || 1));
    return { ...group, options, min: Math.min(max, numericEntry(group.min) || 0), max };
  }).filter((group) => group.name.trim() && group.options.length);

  return <ProductSection title="Complementos y extras" className="pc-rule-section"
    description="Puedes agrupar extras como queso y tocineta, o permitir que el cliente elija una salsa.">
    <label className="rp-form-checkbox pc-rule-extras-toggle">
      <input type="checkbox" checked={enabled} onChange={(event) => toggleGroups(event.target.checked)} />El cliente puede elegir extras
    </label>
    {draft.modifierGroups.map((group, index) => <ExtraGroup key={group.id} group={group} position={index + 1} showErrors={showErrors}
      change={(update) => onChange((current) => ({ modifierGroups: current.modifierGroups.map((item) => item.id === group.id ? update(item) : item) }))}
      remove={() => onChange((current) => ({ modifierGroups: current.modifierGroups.filter(({ id }) => id !== group.id) }))} />)}
    {enabled && <AddButton label="Añadir grupo de extras" onClick={() => {
      const group = extraGroup();
      onChange((current) => ({ modifierGroups: [...current.modifierGroups, group] }));
    }} />}
    {enabled && <section className="pc-rule-preview pc-rule-extra-preview" aria-label="Vista previa de complementos">
      <div className="pc-rule-preview-heading"><Layers size={19} aria-hidden="true" /><h3>Así aparecen los extras</h3></div>
      {sample.length ? <ModifierOptions groups={sample} /> : <p>Completa un grupo para probar aquí sus opciones.</p>}
    </section>}
    {showErrors && issue && <p className="rp-field-error" role="alert">{issue}</p>}
  </ProductSection>;
}

export function PromotionRules({ draft, products, onChange, showErrors = false }) {
  const rule = draft.promotion;
  const schedule = getPromotionSchedule(draft);
  const reference = getProductReference(products, rule.productId, rule.variantId);
  const amountLabel = { percent: 'Porcentaje de descuento', fixed: 'Valor de descuento (COP)', special: 'Precio especial (COP)' }[rule.kind];
  const amount = numericEntry(rule.amount);
  const checkAmount = showErrors || String(rule.amount ?? '') !== '';
  let amountError;
  if (checkAmount && rule.kind === 'percent' && !(amount >= 1 && amount <= 100)) amountError = 'Indica un porcentaje entero de 1 a 100.';
  if (checkAmount && rule.kind === 'fixed' && (!(amount > 0) || reference && amount > reference.price)) amountError = 'El descuento debe ser positivo y no superar el precio habitual.';
  if (checkAmount && rule.kind === 'special' && (!(amount >= 0) || reference && amount >= reference.price)) amountError = 'Ingresa un precio menor que el habitual.';
  const totals = (!amountLabel || Number.isFinite(amount) && !amountError) ? getProductPricing({ ...draft, promotion: { ...rule, amount } }, products) : null;
  const dateError = rule.startDate && rule.endDate && rule.endDate < rule.startDate ? 'La fecha final debe ser posterior o igual a la inicial.' : undefined;
  const timeError = rule.startTime && rule.startTime === rule.endTime ? 'La hora final debe ser distinta a la inicial.' : undefined;

  function update(patch) {
    onChange((current) => ({ promotion: { ...current.promotion, ...patch } }));
  }

  const Amount = rule.kind === 'percent' ? ProductNumber : ProductMoney;
  return <ProductSection title="Reglas de la promoción" className="pc-rule-section"
    description="Elige el beneficio y vincula el producto sobre el que se aplica.">
    {!products.length && <p className="pc-inline-note">Crea un producto simple o con variantes para poder incluirlo en la promoción.</p>}
    <div className="pc-rule-promotion-mode">
      <ProductSelect label="Modalidad" value={rule.kind} onChange={(kind) => update({ kind, amount: '' })}>
        {Object.entries(PROMOTION_TYPES).map(([kind, title]) => <option key={kind} value={kind}>{title}</option>)}
      </ProductSelect>
      <p className="pc-rule-how"><BadgePercent size={18} aria-hidden="true" />{promotionHelp[rule.kind]}</p>
    </div>
    <ProductReference products={products} value={rule} label="Producto en promoción" variantField="Variante en promoción"
      showErrors={showErrors} requireSelection onChange={update} />
    {amountLabel && <Amount label={amountLabel} name="promotionAmount" value={rule.amount} error={amountError} onChange={(amount) => update({ amount })} />}
    {rule.kind === 'gift' && <fieldset className="pc-rule-panel" data-product-guide="promotion-gift"><legend><Gift size={16} aria-hidden="true" /> Producto de regalo</legend>
      <ProductReference products={products} value={{ productId: rule.giftProductId, variantId: rule.giftVariantId }} label="Producto gratuito"
        variantField="Variante gratuita" showErrors={showErrors} requireSelection onChange={({ productId, variantId }) => update({
          ...(productId !== undefined && { giftProductId: productId }), ...(variantId !== undefined && { giftVariantId: variantId }),
        })} />
    </fieldset>}
    {totals?.priceAvailable && totals.originalPrice != null && <div className="pc-rule-promo-total" role="status">
      <span><small>Precio habitual</small><s>{formatPrice(totals.originalPrice)}</s></span>
      <span><small>Precio promocional</small><strong>{formatPrice(totals.price)}</strong></span>
      <span><small>Ahorro</small><strong>{formatPrice(totals.originalPrice - totals.price)}</strong></span>
    </div>}
    <fieldset className="pc-rule-panel pc-rule-schedule">
      <legend>Vigencia</legend>
      <p className="rp-field-hint">Indica fechas y horarios si la oferta tiene un límite. Las horas corresponden a Colombia.</p>
      <div className="pc-rule-date-grid">
        <ProductInput label="Fecha de inicio" value={rule.startDate} type="date" onChange={(startDate) => update({ startDate })} />
        <ProductInput label="Fecha de fin" value={rule.endDate} type="date" error={dateError} onChange={(endDate) => update({ endDate })} />
        <ProductInput label="Hora de inicio" value={rule.startTime} type="time" onChange={(startTime) => update({ startTime })} />
        <ProductInput label="Hora de fin" value={rule.endTime} type="time" error={timeError} onChange={(endTime) => update({ endTime })} />
      </div>
      <fieldset className="pc-rule-weekdays">
        <legend>Días de la semana</legend>
        <div>{weekdays.map(([value, short, label]) => <label key={value}>
          <input type="checkbox" aria-label={label} checked={rule.days.includes(value)} onChange={(event) => update({
            days: event.target.checked ? [...rule.days, value] : rule.days.filter((day) => day !== value),
          })} />{short}
        </label>)}</div>
      </fieldset>
      <p className="rp-field-hint">{schedule || 'Si no seleccionas días, se aplica todos los días.'}</p>
    </fieldset>
  </ProductSection>;
}
