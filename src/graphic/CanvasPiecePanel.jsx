import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { formatPrice } from '../menu-data.js'
import { getValidVariants, getVariantPricing, variantLabel } from '../product-model.js'
import { Action, Group, IconAction, SelectField, TextField } from './editor-controls.jsx'

export function CanvasPiecePanel({ stage, mode, point, title, choices, selection, onChoose, onClose, children }) {
  const panel = useRef(null)
  const focus = useRef(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const element = panel.current
    const reposition = () => {
      const bounds = stage.current?.getBoundingClientRect()
      const toolbar = stage.current?.querySelector('.ge-contextbar') || stage.current?.querySelector('.ge-stage-tools')
      const inspector = mode === 'edit' && stage.current?.parentElement?.querySelector('.ge-inspector-body')
      const dock = inspector && inspector.getClientRects().length ? inspector.getBoundingClientRect() : null
      const area = dock || bounds
      const compact = mode === 'edit' && window.innerWidth <= 600
      const width = Math.min(mode === 'edit' ? 350 : 300, window.innerWidth - 16, (area?.width || window.innerWidth) - 16)
      const x = point ? point.x : (area?.right || window.innerWidth) - width - 8
      const y = point ? point.y : (dock?.top ?? toolbar?.getBoundingClientRect().bottom ?? bounds?.top ?? 0) + 8
      const top = Math.max(8, Math.min(y, window.innerHeight - 205))
      const bottom = Math.min(dock?.bottom || window.innerHeight, window.innerHeight) - 8
      Object.assign(element.style, {
        left: `${Math.max(8, Math.min(x, window.innerWidth - width - 8))}px`,
        top: compact ? 'auto' : `${top}px`,
        bottom: compact ? '8px' : 'auto',
        width: `${width}px`,
        maxHeight: compact ? 'min(54dvh, 416px)' : `${Math.max(100, bottom - top)}px`,
      })
    }
    reposition()
    if (!element.matches(':popover-open')) {
      focus.current = document.activeElement
      element.showPopover()
      element.querySelector(mode === 'pick' ? '.ge-piece-option' : '.ge-piece-close')?.focus({ preventScroll: true })
    }
    window.addEventListener('resize', reposition)
    return () => window.removeEventListener('resize', reposition)
  }, [stage, mode, point])

  useEffect(() => {
    const outside = event => {
      if (!panel.current?.contains(event.target) && !event.target.closest?.('[data-piece-panel-trigger]')) onClose()
    }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [onClose])

  function dismiss() {
    onClose()
    if (focus.current?.isConnected && focus.current !== document.body) focus.current.focus({ preventScroll: true })
    else stage.current?.querySelector('.gc-workspace')?.focus({ preventScroll: true })
  }

  return <section ref={panel} popover="manual" className="ge-canvas-piece-panel" role="dialog" aria-labelledby={titleId}
    onKeyDown={event => {
      if (event.key !== 'Escape' || event.target.closest('[popover]:popover-open') !== panel.current) return
      event.preventDefault()
      event.stopPropagation()
      dismiss()
    }}>
    <header className="ge-piece-heading">
      <h2 id={titleId}>{title}</h2>
      <IconAction label="Cerrar edición en el lienzo" icon={X} className="ge-piece-close" onClick={dismiss} />
    </header>
    <div className="ge-piece-body">
      {mode === 'pick' ? <ul className="ge-piece-options">
        {choices.map(choice => {
          const active = selection?.objectId === choice.objectId && selection.key === choice.key
          return <li key={JSON.stringify([choice.objectId, choice.key])}><button type="button" className="ge-piece-option" aria-pressed={active}
            onClick={() => {
              onChoose(choice)
              stage.current?.querySelector('.gc-workspace')?.focus({ preventScroll: true })
            }}>
            <span>{choice.label}</span>{active && <Check size={16} aria-hidden="true" />}
          </button></li>
        })}
      </ul> : children}
    </div>
  </section>
}

function VariantPriceInput({ product, variant, onEditPrice }) {
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState('')
  const price = formatPrice(getVariantPricing(variant).price)
  const value = draft ?? price
  return <>
    <TextField label="Precio de la presentación" value={value} change={text => { setDraft(text); setError('') }} maxLength={18} />
    {error && <p className="ge-inline-error" role="alert">{error}</p>}
    <Action disabled={value === price} onClick={() => {
      const result = onEditPrice(product.id, variant.id, value)
      if (result.ok) { setDraft(null); setError('') }
      else setError(result.error || 'No se pudo actualizar el precio.')
    }}>Guardar precio</Action>
  </>
}

export function VariantPrices({ product, onEditPrice }) {
  const [selected, setSelected] = useState('')
  const variants = getValidVariants(product)
  const variant = variants.find(item => item.id === selected) || variants[0]
  if (!variant) return <p className="ge-muted">Este producto todavía no tiene presentaciones disponibles para editar.</p>
  return <Group title="Precios por presentación" open>
    <SelectField label="Presentación" value={variant.id} change={setSelected}
      options={variants.map(item => ({ value: item.id, label: variantLabel(product, item) || item.id }))} />
    <VariantPriceInput key={variant.id} product={product} variant={variant} onEditPrice={onEditPrice} />
  </Group>
}
