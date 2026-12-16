import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, Link2, RotateCcw, X } from 'lucide-react'
import { inlineGraphicTextStyle } from './CanvasElement.jsx'
import { rawGraphicBinding } from './graphic-model.js'
import { getGraphicText, getGraphicTextCapabilities } from './graphic-text.js'
import './inline-canvas-text.css'

function moveCaret(element, point) {
  const doc = element.ownerDocument
  const selection = doc.getSelection()
  if (!selection) return
  let range
  if (point) {
    const position = doc.caretPositionFromPoint?.(point.x, point.y)
    if (position && element.contains(position.offsetNode)) {
      range = doc.createRange()
      range.setStart(position.offsetNode, position.offset)
    } else {
      const fallback = doc.caretRangeFromPoint?.(point.x, point.y)
      if (fallback && element.contains(fallback.startContainer)) range = fallback
    }
  }
  if (!range) {
    range = doc.createRange()
    range.selectNodeContents(element)
    range.collapse(false)
  } else {
    range.collapse(true)
  }
  selection.removeAllRanges()
  selection.addRange(range)
}

function editableValue(element) {
  if (element.childNodes.length === 1 && element.firstChild.nodeName === 'BR') return ''
  const transform = element.style.textTransform
  const transformed = getComputedStyle(element).textTransform !== 'none'
  if (transformed) element.style.textTransform = 'none'
  const text = element.innerText.replace(/\r\n?/g, '\n')
  if (transformed) element.style.textTransform = transform
  return text
}

function useScopePosition(editable, panel, visible) {
  const [point, setPoint] = useState(null)

  useLayoutEffect(() => {
    if (!visible) return
    const target = editable.current
    const popup = panel.current
    if (!target || !popup) return
    let frame

    function place() {
      const anchor = target.getBoundingClientRect()
      const viewport = window.visualViewport
      const width = viewport?.width || window.innerWidth
      const height = viewport?.height || window.innerHeight
      const offsetX = viewport?.offsetLeft || 0
      const offsetY = viewport?.offsetTop || 0
      const margin = 10
      const { offsetWidth, offsetHeight } = popup
      const left = Math.round(Math.min(offsetX + width - offsetWidth - margin, Math.max(offsetX + margin, anchor.left)))
      const below = anchor.bottom + margin
      const above = anchor.top - offsetHeight - margin
      const bottom = offsetY + height - offsetHeight - margin
      const top = Math.round(Math.max(offsetY + margin, below <= bottom ? below : above >= offsetY + margin ? above : bottom))
      setPoint(current => current?.left === left && current?.top === top ? current : { left, top })
    }

    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(place)
    }

    place()
    const resize = new ResizeObserver(schedule)
    resize.observe(popup)
    resize.observe(target)
    const mutations = new MutationObserver(schedule)
    for (let ancestor = target.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
      mutations.observe(ancestor, { attributes: true, attributeFilter: ['style', 'class'] })
    }
    window.addEventListener('scroll', schedule, true)
    window.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('scroll', schedule)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      mutations.disconnect()
      window.removeEventListener('scroll', schedule, true)
      window.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('scroll', schedule)
    }
  }, [editable, panel, visible])

  return point
}

export default function InlineCanvasText({ object, data, initialPoint, onDraftChange, onCommit, onCancel, inFlow = false }) {
  const editable = useRef(null)
  const panel = useRef(null)
  const initial = useRef(getGraphicText(object, data))
  const live = useRef(null)
  const [value, setValue] = useState(initial.current)
  const [error, setError] = useState('')
  const capabilities = getGraphicTextCapabilities(object, data)
  const isBound = capabilities.kind !== 'free'
  const writable = capabilities.canLocal || capabilities.canOriginal
  const showPanel = inFlow || isBound || Boolean(error)
  const point = useScopePosition(editable, panel, showPanel)
  const changed = value !== initial.current
  const Editable = inFlow ? 'span' : 'div'
  const product = object.binding?.kind === 'dish' ? data.dishes.find(item => item.id === object.binding.id) : null

  function readDraft() {
    const element = editable.current
    return { id: object.id, text: editableValue(element), height: element.scrollHeight }
  }

  function report() {
    const next = readDraft()
    if (live.current?.text === next.text && live.current?.height === next.height) return
    live.current = next
    setValue(next.text)
    onDraftChange?.(next)
  }

  useLayoutEffect(() => {
    const element = editable.current
    element.innerText = initial.current
    element.focus({ preventScroll: true })
    moveCaret(element, initialPoint)
    report()
    const resize = new ResizeObserver(report)
    resize.observe(element)
    return () => resize.disconnect()
  }, [])

  function commit(mode) {
    const next = readDraft()
    if (mode === 'restore' && !inFlow) {
      const element = editable.current
      const measure = element.cloneNode(false)
      measure.style.visibility = 'hidden'
      measure.removeAttribute('tabindex')
      measure.removeAttribute('contenteditable')
      measure.setAttribute('aria-hidden', 'true')
      measure.innerText = String(rawGraphicBinding(object, data) ?? '')
      element.parentElement.appendChild(measure)
      next.height = measure.scrollHeight
      measure.remove()
    }
    const result = onCommit?.({ ...next, mode })
    const reason = typeof result === 'string' ? result : result?.error
    if (reason || result === false || result?.ok === false) {
      setError(reason || 'No se pudo guardar el texto. Vuelve a intentarlo.')
      editable.current?.focus({ preventScroll: true })
      return
    }
    setError('')
  }

  function focusAction() {
    const action = panel.current?.querySelector('.gi-inline-scope__actions button:not(:disabled), .gi-inline-scope__actions a[href]')
      || panel.current?.querySelector('.gi-inline-scope__close')
    if (action) action.focus({ preventScroll: true })
    return Boolean(action)
  }

  function handleKeys(event) {
    event.stopPropagation()
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel?.()
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      if (isBound) focusAction()
      else commit('local')
    } else if (event.key === 'Tab' && showPanel && !event.shiftKey && focusAction()) {
      event.preventDefault()
    }
  }

  const overlay = showPanel && createPortal(
    <div ref={panel} className="gi-inline-scope" data-canvas-edit role="group" aria-label="Acciones del texto"
      style={point ? { ...point, visibility: 'visible' } : undefined}
      onPointerDown={event => event.stopPropagation()}
      onKeyDown={event => {
        event.stopPropagation()
        if (event.key === 'Escape') { event.preventDefault(); onCancel?.() }
      }}>
      <header className="gi-inline-scope__header">
        <div>{isBound && <Link2 size={16} aria-hidden="true" />}<strong>{isBound ? 'Texto vinculado' : 'Editar texto'}</strong></div>
        <button type="button" className="gi-inline-scope__close" aria-label="Cancelar edición de texto" onClick={onCancel}><X size={17} aria-hidden="true" /></button>
      </header>
      {capabilities.note && <p>{capabilities.note}</p>}
      {error && <p role="alert" className="gi-inline-scope__error">{error}</p>}
      <div className="gi-inline-scope__actions">
        {capabilities.canOriginal && <button type="button" className="gi-inline-scope__primary" disabled={!changed} onClick={() => commit('original')}>
          {inFlow ? 'Actualizar catálogo' : 'Actualizar dato original'}
        </button>}
        {capabilities.canLocal && (isBound || inFlow) && <button type="button" disabled={!changed} onClick={() => commit('local')}>
          {inFlow ? 'Guardar en el diseño' : 'Personalizar en este diseño'}
        </button>}
        {(capabilities.canRestore || isBound && capabilities.canLocal && changed) && <button type="button" onClick={() => capabilities.canRestore ? commit('restore') : onCancel?.()}>
          <RotateCcw size={14} aria-hidden="true" /> Restaurar valor vinculado
        </button>}
        {capabilities.kind === 'derived' && product && <a href={`/panel?section=products&q=${encodeURIComponent(product.name)}`} target="_blank" rel="noreferrer">
          Abrir Productos <ArrowUpRight size={14} aria-hidden="true" />
        </a>}
        {!inFlow && !isBound && error && <button type="button" className="gi-inline-scope__primary" onClick={() => commit('local')}>Guardar texto</button>}
      </div>
    </div>,
    document.body,
  )

  return <>
    <Editable ref={editable} className={`gi-inline-text${inFlow ? ' gi-inline-text--catalogue' : ''}`} data-canvas-edit
      data-placeholder={writable ? 'Escribe aquí' : 'Sin texto vinculado'}
      role="textbox" aria-label={`Editar ${object.name || 'texto'}`} aria-multiline={capabilities.kind !== 'editable' || capabilities.canLocal} aria-readonly={!writable}
      aria-invalid={error ? true : undefined} tabIndex={0} contentEditable={writable ? 'plaintext-only' : false} spellCheck={writable}
      style={inFlow ? undefined : { ...inlineGraphicTextStyle(object, initial.current), minHeight: object.height }}
      onPointerDown={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}
      onInput={() => { setError(''); report() }}
      onBlur={event => {
        if (panel.current?.contains(event.relatedTarget)) return
        if (!isBound) commit('local')
        else if (editableValue(event.currentTarget) === initial.current) onCancel?.()
      }}
      onKeyDown={handleKeys} />
    {overlay}
  </>
}
