import { memo, useEffect, useRef, useState } from 'react'
import { Hand, LockKeyhole, RotateCw } from 'lucide-react'
import { CanvasElement } from './CanvasElement.jsx'
import InlineCanvasText from './InlineCanvasText.jsx'
import { cataloguePartOffset, catalogueTextElement } from './graphic-catalogue-parts.js'
import { graphicEntranceGroup, graphicEntranceLayer } from './graphic-page-entrance.js'
import { graphicPageStyle } from './graphic-media.js'
import { getGraphicText } from './graphic-text.js'
import useCanvasViewport from './useCanvasViewport.js'
import { placeGraphicCatalogueLayer, useGraphicCatalogueLayout } from './useGraphicCatalogueLayout.js'
import { useGraphicPageEntrance } from './useGraphicPageEntrance.js'
import './canvas-editor.css'

const mime = 'application/x-menuqr-object'
const LiveElement = memo(CanvasElement)
const corners = [
  { key: 'nw', x: -1, y: -1, label: 'superior izquierda' },
  { key: 'ne', x: 1, y: -1, label: 'superior derecha' },
  { key: 'se', x: 1, y: 1, label: 'inferior derecha' },
  { key: 'sw', x: -1, y: 1, label: 'inferior izquierda' },
]
const textInput = 'input, textarea, select, [contenteditable], [data-canvas-edit]'

function catalogueHit(object, element) {
  const target = element.closest('[data-graphic-catalog-part]')
  return target && { target, part: {
    objectId: object.id, key: target.dataset.graphicCatalogPart, label: target.dataset.graphicCatalogPartLabel,
  } }
}

function catalogueTextAt(object, layer, point) {
  for (const element of layer.ownerDocument.elementsFromPoint(point.x, point.y)) {
    if (!layer.contains(element)) continue
    const hit = catalogueHit(object, element)
    if (hit && catalogueTextElement(object, hit.part.key)) return hit.part
  }
}

function clearCatalogueDrag(session) {
  if (session?.kind !== 'catalogue-part') return
  session.target.style.removeProperty('--catalog-part-drag-x')
  session.target.style.removeProperty('--catalog-part-drag-y')
}

function rotate({ x, y }, degrees) {
  const angle = degrees * Math.PI / 180
  const sine = Math.sin(angle)
  const cosine = Math.cos(angle)
  return { x: x * cosine - y * sine, y: x * sine + y * cosine }
}

function center(box) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

function anchor(box, corner) {
  const midpoint = center(box)
  const offset = rotate({ x: corner.x * box.width / 2, y: corner.y * box.height / 2 }, box.rotation || 0)
  return { x: midpoint.x + offset.x, y: midpoint.y + offset.y }
}

function bounds(boxes) {
  const points = boxes.flatMap(box => corners.map(corner => anchor(box, corner)))
  const x = Math.min(...points.map(point => point.x))
  const y = Math.min(...points.map(point => point.y))
  return {
    x, y, rotation: 0,
    width: Math.max(...points.map(point => point.x)) - x,
    height: Math.max(...points.map(point => point.y)) - y,
  }
}

function rectangle(first, second) {
  return {
    x: Math.min(first.x, second.x), y: Math.min(first.y, second.y), rotation: 0,
    width: Math.abs(first.x - second.x), height: Math.abs(first.y - second.y),
  }
}

function overlaps(first, second) {
  return first.x <= second.x + second.width && first.x + first.width >= second.x
    && first.y <= second.y + second.height && first.y + first.height >= second.y
}

function intersects(area, object) {
  if (!overlaps(area, bounds([object]))) return false
  if (!object.rotation) return true
  const pivot = center(object)
  const points = corners.map((corner) => {
    const point = anchor(area, corner)
    return rotate({ x: point.x - pivot.x, y: point.y - pivot.y }, -object.rotation)
  })
  return ['x', 'y'].every((axis) => {
    const edge = (axis === 'x' ? object.width : object.height) / 2
    return Math.min(...points.map((point) => point[axis])) <= edge && Math.max(...points.map((point) => point[axis])) >= -edge
  })
}

const clientPoint = (event) => ({ x: event.clientX, y: event.clientY })
const addSelection = (event) => event.shiftKey || event.ctrlKey || event.metaKey

function pinchGeometry(touches) {
  const [a, b] = touches.values()
  if (!a || !b) return null
  return { client: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
}

function groupExpand(objects, ids, skipLocked = false) {
  const groups = new Set(objects.filter(object => ids.includes(object.id)).map(object => object.groupId).filter(Boolean))
  return objects
    .filter(object => !object.hidden && (!skipLocked || !object.locked) && (ids.includes(object.id) || groups.has(object.groupId)))
    .map(object => object.id)
}

function round(value) {
  return Math.round(value * 100) / 100
}

function normalizedAngle(value) {
  return ((value + 180) % 360 + 360) % 360 - 180
}

function geometry({ x, y, width, height, rotation }) {
  return { x: round(x), y: round(y), width: round(width), height: round(height), rotation: round(normalizedAngle(rotation || 0)) }
}

function cssRect(box) {
  return { left: box.x, top: box.y, width: box.width, height: box.height, transform: `rotate(${box.rotation || 0}deg)` }
}

function pointsFor(box, axis) {
  const size = axis === 'x' ? 'width' : 'height'
  return [box[axis], box[axis] + box[size] / 2, box[axis] + box[size]]
}

function align(points, targets, threshold) {
  let match
  for (const point of points) {
    for (const target of targets) {
      const offset = target - point
      if (Math.abs(offset) <= threshold && (!match || Math.abs(offset) < Math.abs(match.offset))) match = { offset, target }
    }
  }
  return match
}

function moveObjects(session, delta, snapPx) {
  const moving = { ...session.bounds, x: session.bounds.x + delta.x, y: session.bounds.y + delta.y }
  const x = snapPx && align(pointsFor(moving, 'x'), session.guides.x, snapPx)
  const y = snapPx && align(pointsFor(moving, 'y'), session.guides.y, snapPx)
  return {
    guides: { x: x ? x.target : null, y: y ? y.target : null },
    patches: Object.fromEntries(session.objects.map(object => [object.id, geometry({
      ...object, x: object.x + delta.x + (x ? x.offset : 0), y: object.y + delta.y + (y ? y.offset : 0),
    })])),
  }
}

function resizeObjects(session, delta, proportional) {
  const { frame, handle, objects } = session
  const rotation = frame.rotation || 0
  const fixed = anchor(frame, { x: -handle.x, y: -handle.y })
  const initial = anchor(frame, handle)
  const local = rotate({ x: initial.x + delta.x - fixed.x, y: initial.y + delta.y - fixed.y }, -rotation)
  const minWidth = Math.min(12, frame.width)
  const minHeight = Math.min(12, frame.height)
  let width = Math.max(minWidth, local.x * handle.x)
  let height = Math.max(minHeight, local.y * handle.y)
  if (proportional || objects.length > 1 || objects[0].keepRatio || objects[0].style?.lockAspect) {
    const projected = (width * frame.width + height * frame.height) / (frame.width ** 2 + frame.height ** 2)
    const factor = Math.max(minWidth / frame.width, minHeight / frame.height, projected)
    width = frame.width * factor
    height = frame.height * factor
  }
  const offset = rotate({ x: handle.x * width / 2, y: handle.y * height / 2 }, rotation)
  const x = fixed.x + offset.x - width / 2
  const y = fixed.y + offset.y - height / 2
  if (objects.length === 1) return { [objects[0].id]: geometry({ x, y, width, height, rotation }) }
  const factor = width / frame.width
  return Object.fromEntries(objects.map(object => [object.id, geometry({
    ...object,
    x: x + (object.x - frame.x) * factor,
    y: y + (object.y - frame.y) * factor,
    width: object.width * factor,
    height: object.height * factor,
  })]))
}

function spinObjects(session, delta) {
  const pivot = center(session.frame)
  return Object.fromEntries(session.objects.map(object => {
    const midpoint = center(object)
    const offset = rotate({ x: midpoint.x - pivot.x, y: midpoint.y - pivot.y }, delta)
    return [object.id, geometry({
      ...object,
      x: pivot.x + offset.x - object.width / 2,
      y: pivot.y + offset.y - object.height / 2,
      rotation: (object.rotation || 0) + delta,
    })]
  }))
}

function pointerAngle(point, frame) {
  const pivot = center(frame)
  return Math.atan2(point.y - pivot.y, point.x - pivot.x) * 180 / Math.PI
}

function TransformControls({ frame, angle, onStart, onResizeKey, onRotateKey }) {
  return (
    <div className="gc-transform" style={cssRect(frame)} aria-label="Controles de transformación">
      <div className="gc-rotation-stem" aria-hidden="true" />
      <button
        type="button" className="gc-rotation" aria-label="Girar selección" title="Girar selección"
        onPointerDown={event => onStart(event, 'rotate')}
        onKeyDown={onRotateKey}
      ><RotateCw size={14} aria-hidden="true" /></button>
      {corners.map(corner => (
        <button
          key={corner.key} type="button" className={`gc-handle gc-handle--${corner.key}`}
          aria-label={`Redimensionar esquina ${corner.label}`} title={`Redimensionar esquina ${corner.label}`}
          onPointerDown={event => onStart(event, 'resize', corner)}
          onKeyDown={event => onResizeKey(event, corner)}
        />
      ))}
      {angle !== null && <span className="gc-angle" aria-hidden="true">{Math.round(angle)}°</span>}
    </div>
  )
}

export default function CanvasEditor({
  page, data, selectedIds = [], onSelect, onTransform, onInsert, onEditText,
  onEditTextCommit, onTextDraftChange, inlineRequest,
  zoom = null, onZoomChange, onScaleChange, recenterKey, coverGuide,
  showGrid = false, snap = true, device = 'desktop', fitMode = 'contain', onDishOpen,
  entranceMotion, entranceRevision = 0,
  cataloguePart, onSelectCataloguePart, onMoveCataloguePart, onEditCatalogueTextCommit,
}) {
  const workspace = useRef(null)
  const board = useRef(null)
  const artwork = useRef(null)
  useGraphicPageEntrance(artwork, entranceMotion, entranceRevision)
  const operation = useRef(null)
  const pending = useRef(null)
  const space = useRef(false)
  const pointerOver = useRef(false)
  const touches = useRef(new Map())
  const pinch = useRef(null)
  const editDraft = useRef(null)
  const lastInlineRequest = useRef(null)
  const [preview, setPreview] = useState(null)
  const [marquee, setMarquee] = useState(null)
  const [panning, setPanning] = useState(false)
  const [readyToPan, setReadyToPan] = useState(false)
  const [dropping, setDropping] = useState(false)
  const [edit, setEdit] = useState(null)
  const catalogueLayout = useGraphicCatalogueLayout(board, page)
  const originals = new Map(page?.objects?.filter(object => !object.hidden).map(object => [object.id, object]))
  const objects = [...originals.values()].map(object => placeGraphicCatalogueLayer(object, catalogueLayout.growth, catalogueLayout.heights.get(object.id)))
  const pageWidth = Math.max(1, page?.width || 1)
  const designHeight = Math.max(1, page?.height || 1)
  const pageHeight = designHeight + catalogueLayout.growth
  const { scale, desk, sheet, documentPoint, zoomAt, scrollTo } = useCanvasViewport({
    workspace, board, pageWidth, pageHeight, designHeight, pageKey: page ? `${page.id}:${device}` : null,
    zoom, fitMode, onZoomChange, onScaleChange, recenterKey,
  })
  const draftObjects = objects.map(object => preview?.patches?.[object.id] ? { ...object, ...preview.patches[object.id] } : object)
  const selected = draftObjects.filter(object => selectedIds.includes(object.id))
  const movable = selected.filter(object => !object.locked)
  const selectionFrame = !cataloguePart && (preview?.frame || (movable.length > 1 ? bounds(movable) : movable[0]))
  const editParent = draftObjects.find((object) => object.id === edit?.id)
  const editingObject = edit?.part ? null : editParent
  const editingCatalogue = edit?.part ? catalogueTextElement(editParent, edit.part.key) : null

  useEffect(() => {
    clearCatalogueDrag(operation.current)
    operation.current = null
    pending.current = null
    touches.current.clear()
    pinch.current = null
    if (editDraft.current) {
      editDraft.current = null
      onTextDraftChange?.(null)
    }
    setPreview(null)
    setMarquee(null)
    setEdit(null)
    setPanning(false)
  }, [page?.id, device])

  useEffect(() => {
    function hold(event) {
      const target = event.target
      if (!board.current || event.code !== 'Space' || event.ctrlKey || event.metaKey || event.altKey
        || target?.closest?.(textInput) || target?.closest?.('button, a, [role="menuitem"]')
        || (!pointerOver.current && !workspace.current?.contains(target))) return
      event.preventDefault()
      if (space.current) return
      space.current = true
      setReadyToPan(true)
    }
    function release(event) {
      if (event.type === 'keyup' && event.code !== 'Space') return
      space.current = false
      setReadyToPan(false)
    }
    window.addEventListener('keydown', hold)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', hold)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', release)
    }
  }, [])

  useEffect(() => {
    if (!inlineRequest || lastInlineRequest.current === inlineRequest.key) return
    lastInlineRequest.current = inlineRequest.key
    const object = page?.objects.find((entry) => entry.id === inlineRequest.id)
    if (!object) return
    const layer = board.current?.querySelector(`[data-object-id="${CSS.escape(object.id)}"]`)
    const target = inlineRequest.part ? layer?.querySelector(`[data-graphic-catalog-part="${CSS.escape(inlineRequest.part.key)}"]`) : layer
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    editText(object, undefined, inlineRequest.part)
  }, [inlineRequest])

  function coordinates(event) {
    return documentPoint(clientPoint(event))
  }

  function start(event, partial) {
    if (operation.current) return
    event.preventDefault()
    const capture = event.currentTarget
    capture.setPointerCapture(event.pointerId)
    operation.current = {
      ...partial, capture, pointerId: event.pointerId, point: coordinates(event),
      client: clientPoint(event), startScale: scale, moved: false,
    }
  }

  function startPan(event, touch = false, touchSelection = null) {
    if (!board.current || (!touch && event.button !== 1 && !space.current)) return false
    start(event, {
      kind: 'pan', left: workspace.current.scrollLeft, top: workspace.current.scrollTop,
      clientX: event.clientX, clientY: event.clientY, touchSelection,
      clearOnTap: touch && !touchSelection && !addSelection(event),
    })
    setPanning(true)
    return true
  }

  function objectDown(event, object) {
    if (event.button !== 0 || editingObject?.id === object.id || operation.current) return
    event.stopPropagation()
    if (startPan(event)) return
    if (editPendingChoice()) return
    event.preventDefault()
    const touch = event.pointerType === 'touch'
    if (!touch) event.currentTarget.focus({ preventScroll: true })
    const additive = addSelection(event)
    const hit = !additive && !event.altKey && catalogueHit(object, event.target)
    if (hit && onSelectCataloguePart && !object.locked) {
      const { target, part } = hit
      const { key } = part
      if (touch && (cataloguePart?.objectId !== object.id || cataloguePart.key !== key)) {
        startPan(event, true, part)
        return
      }
      onSelectCataloguePart(part)
      start(event, { kind: 'catalogue-part', part, target, offset: cataloguePartOffset(object, key), rotation: object.rotation || 0 })
      return
    }
    if (additive && object.locked) return
    const relatives = object.locked ? [object.id] : groupExpand(objects, [object.id], true)
    const previouslySelected = relatives.some(id => selectedIds.includes(id))
    const ids = additive
      ? previouslySelected ? selectedIds.filter(id => !relatives.includes(id)) : [...new Set([...selectedIds, ...relatives])]
      : previouslySelected ? groupExpand(objects, selectedIds) : relatives
    if (!touch) onSelect?.(ids)
    const subjects = objects.filter(item => ids.includes(item.id) && !item.locked)
    const browsingCatalogue = touch && !previouslySelected && catalogueLayout.heights.has(object.id)
    if (browsingCatalogue || !ids.includes(object.id) || object.locked || subjects.length === 0) {
      if (touch) startPan(event, true, ids)
      return
    }
    const targets = objects.filter(item => !ids.includes(item.id)).map(item => bounds([item]))
    const guides = {
      x: [0, pageWidth / 2, pageWidth, ...targets.flatMap(box => pointsFor(box, 'x'))],
      y: [0, pageHeight / 2, pageHeight, ...targets.flatMap(box => pointsFor(box, 'y'))],
    }
    start(event, { kind: 'move', objects: subjects, bounds: bounds(subjects), guides, touchSelection: touch ? ids : null })
  }

  function backgroundDown(event) {
    if (!board.current || operation.current || event.target.closest(textInput)) return
    if (startPan(event, event.pointerType === 'touch')) return
    if (event.button !== 0 || editPendingChoice()) return
    workspace.current.focus({ preventScroll: true })
    start(event, { kind: 'marquee', initial: addSelection(event) ? selectedIds : [] })
  }

  function startTransform(event, kind, handle) {
    if (event.button !== 0 || !selectionFrame || operation.current) return
    event.stopPropagation()
    if (startPan(event)) return
    const frame = selectionFrame
    const initialAngle = pointerAngle(coordinates(event), frame)
    start(event, { kind, handle, frame, objects: movable, lastAngle: initialAngle, angleChange: 0 })
  }

  function previewTransform(next) {
    pending.current = next
    setPreview(next)
  }

  function beginPinch() {
    const geometry = pinchGeometry(touches.current)
    if (!geometry) return
    pinch.current = { ...geometry, scale, point: documentPoint(geometry.client) }
  }

  function registerTouch(event) {
    if (!board.current || event.pointerType !== 'touch' || event.target.closest(textInput)) return
    touches.current.set(event.pointerId, clientPoint(event))
    if (touches.current.size < 2) return
    event.preventDefault()
    event.stopPropagation()
    if (pinch.current) {
      workspace.current.setPointerCapture(event.pointerId)
      return
    }
    const session = operation.current
    operation.current = null
    clearCatalogueDrag(session)
    if (session?.capture.hasPointerCapture(session.pointerId)) session.capture.releasePointerCapture(session.pointerId)
    for (const pointerId of touches.current.keys()) workspace.current.setPointerCapture(pointerId)
    pending.current = null
    setPreview(null)
    setMarquee(null)
    setPanning(true)
    beginPinch()
  }

  function pointerMove(event) {
    if (touches.current.has(event.pointerId)) {
      touches.current.set(event.pointerId, clientPoint(event))
      const activePinch = pinch.current
      if (activePinch) {
        const next = pinchGeometry(touches.current)
        if (next) zoomAt(activePinch.scale * next.distance / activePinch.distance, next.client, activePinch.point)
        return
      }
    }
    const session = operation.current
    if (!session || event.pointerId !== session.pointerId) return
    if (session.kind === 'pan') {
      const deltaX = session.clientX - event.clientX
      const deltaY = session.clientY - event.clientY
      if (!session.moved && Math.hypot(deltaX, deltaY) < 3) return
      session.moved = true
      scrollTo(session.left + deltaX, session.top + deltaY)
      return
    }
    const point = session.kind === 'marquee' ? coordinates(event) : {
      x: session.point.x + (event.clientX - session.client.x) / session.startScale,
      y: session.point.y + (event.clientY - session.client.y) / session.startScale,
    }
    const delta = { x: point.x - session.point.x, y: point.y - session.point.y }
    if (!session.moved && Math.hypot(delta.x, delta.y) * scale < 3) return
    if (!session.moved && session.kind === 'move' && session.touchSelection) onSelect?.(session.touchSelection)
    session.moved = true
    if (session.kind === 'catalogue-part') {
      const movement = rotate(delta, -session.rotation)
      session.position = { x: session.offset.x + movement.x, y: session.offset.y + movement.y }
      session.target.style.setProperty('--catalog-part-drag-x', `${movement.x}px`)
      session.target.style.setProperty('--catalog-part-drag-y', `${movement.y}px`)
      return
    }
    if (session.kind === 'marquee') return setMarquee(rectangle(session.point, point))
    if (session.kind === 'move') return previewTransform(moveObjects(session, delta, snap && !event.altKey ? 6 / scale : 0))
    if (session.kind === 'resize') return previewTransform({ patches: resizeObjects(session, delta, event.shiftKey) })
    const current = pointerAngle(point, session.frame)
    session.angleChange += normalizedAngle(current - session.lastAngle)
    session.lastAngle = current
    const raw = (session.frame.rotation || 0) + session.angleChange
    const angle = event.shiftKey ? Math.round(raw / 15) * 15 : raw
    const difference = angle - (session.frame.rotation || 0)
    previewTransform({
      patches: spinObjects(session, difference),
      frame: { ...session.frame, rotation: angle },
      angle: normalizedAngle(angle),
    })
  }

  function finishTouch(event, cancel) {
    if (!touches.current.delete(event.pointerId) || !pinch.current) return false
    if (touches.current.size >= 2) {
      beginPinch()
      return true
    }
    pinch.current = null
    const remaining = touches.current.entries().next().value
    if (remaining && !cancel) {
      const [pointerId, client] = remaining
      const capture = workspace.current
      operation.current = {
        kind: 'pan', capture, pointerId, clientX: client.x, clientY: client.y,
        left: capture.scrollLeft, top: capture.scrollTop, moved: true,
      }
    } else setPanning(false)
    return true
  }

  function pointerEnd(event, cancel = false) {
    if (finishTouch(event, cancel)) return
    const session = operation.current
    if (!session || session.pointerId !== event.pointerId) return
    operation.current = null
    if (session.capture.hasPointerCapture(event.pointerId)) session.capture.releasePointerCapture(event.pointerId)
    if (!cancel && session.kind === 'marquee') {
      const area = rectangle(session.point, coordinates(event))
      const hits = session.moved ? objects.filter(object => !object.locked && intersects(area, object)).map(object => object.id) : []
      onSelect?.([...new Set([...session.initial, ...groupExpand(objects, hits, true)])])
    }
    if (!cancel && session.kind === 'pan' && session.clearOnTap && !session.moved) onSelect?.([])
    if (!cancel && session.touchSelection && !session.moved) {
      if (Array.isArray(session.touchSelection)) onSelect?.(session.touchSelection)
      else onSelectCataloguePart?.(session.touchSelection)
    }
    if (session.kind === 'catalogue-part') {
      clearCatalogueDrag(session)
      if (!cancel && session.position) onMoveCataloguePart?.(session.part.objectId, session.part.key, session.position)
    }
    if (!cancel && pending.current?.patches) commitTransforms(pending.current.patches, session.objects)
    pending.current = null
    setPreview(null)
    setMarquee(null)
    setPanning(false)
  }

  function commitTransforms(patches, startingObjects) {
    // Catalogue height and offsets are rendered from the live data, not stored in the design.
    const edits = Object.fromEntries(startingObjects.flatMap(object => {
      const next = patches[object.id]
      const original = originals.get(object.id)
      if (!next || !original) return []
      const previous = geometry(object)
      if (!Object.keys(next).some(key => next[key] !== previous[key])) return []
      return [[object.id, geometry({
        ...next,
        y: original.y + next.y - previous.y,
        height: Math.max(1, original.height + next.height - previous.height),
      })]]
    }))
    if (Object.keys(edits).length) onTransform?.(edits)
  }

  function editPendingChoice() {
    return Boolean(editDraft.current?.bound && editDraft.current.text !== editDraft.current.initial)
  }

  function editText(object, initialPoint, part) {
    const textObject = part ? catalogueTextElement(object, part.key) : object
    const canCommit = part ? onEditCatalogueTextCommit : onEditTextCommit || onEditText
    if (textObject?.type !== 'text' || object.locked || object.hidden || !canCommit || editPendingChoice()) return
    const text = getGraphicText(textObject, data)
    editDraft.current = { initial: text, text, height: textObject.height, bound: Boolean(textObject.binding) }
    if (part) onSelectCataloguePart?.(part)
    else onSelect?.([object.id])
    setEdit({ id: object.id, initialPoint, part })
  }

  function updateTextDraft(change) {
    if (editDraft.current) editDraft.current = { ...editDraft.current, ...change }
    if (!edit?.part) onTextDraftChange?.(change)
  }

  function closeText() {
    const restoreFocus = document.activeElement?.closest('[data-canvas-edit]')
    editDraft.current = null
    onTextDraftChange?.(null)
    setEdit(null)
    if (restoreFocus) requestAnimationFrame(() => workspace.current?.focus({ preventScroll: true }))
  }

  function commitText(change) {
    let result = true
    if (edit?.part) {
      result = onEditCatalogueTextCommit(edit.id, edit.part.key, { mode: change.mode, text: change.text })
    } else if (editDraft.current?.bound || change.text !== editDraft.current?.initial || change.height > (editingObject?.height || 0)) {
      if (onEditTextCommit) result = onEditTextCommit(change)
      else onEditText?.(change.id, change.text)
    }
    if (result === true || result?.ok === true) closeText()
    return result
  }

  const catalogueTextEditor = editingCatalogue && {
    key: edit.part.key,
    content: <InlineCanvasText key={`${edit.id}:${edit.part.key}`} object={{ ...editingCatalogue, id: edit.id, name: edit.part.label }}
      data={data} initialPoint={edit.initialPoint} onDraftChange={updateTextDraft} onCommit={commitText} onCancel={closeText} inFlow />,
  }

  function drop(event) {
    if (!event.dataTransfer.types.includes(mime)) return
    event.preventDefault()
    setDropping(false)
    try {
      const payload = JSON.parse(event.dataTransfer.getData(mime))
      if (typeof payload?.type !== 'string') return
      const point = coordinates(event)
      onInsert?.(payload.type, {
        x: round(Math.min(pageWidth, Math.max(0, point.x))),
        y: round(Math.min(pageHeight, Math.max(0, point.y))),
      }, payload)
    } catch {
      // Ignore drag payloads outside the graphic library's format.
    }
  }

  function resizeByKey(event, handle) {
    const offsets = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } }
    const delta = offsets[event.key]
    if (!delta) return
    event.preventDefault()
    event.stopPropagation()
    commitTransforms(resizeObjects({ frame: selectionFrame, handle, objects: movable }, delta, event.shiftKey), movable)
  }

  function rotateByKey(event) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    commitTransforms(spinObjects({ frame: selectionFrame, objects: movable }, (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 15 : 1)), movable)
  }

  return (
    <div
      className={`gc-workspace${panning || readyToPan ? ' gc-workspace--pan' : ''}${panning ? ' gc-workspace--panning' : ''}`}
      ref={workspace} data-device={device} data-scale={scale} tabIndex={0} role="region" aria-label="Lienzo gráfico"
      onPointerEnter={() => { pointerOver.current = true }}
      onPointerLeave={() => { pointerOver.current = false }}
      onPointerDownCapture={registerTouch} onPointerDown={backgroundDown} onPointerMove={pointerMove} onPointerUp={pointerEnd}
      onPointerCancel={event => pointerEnd(event, true)}
      onLostPointerCapture={event => {
        if (event.target === operation.current?.capture) pointerEnd(event, true)
      }}
    >
      {readyToPan && <div className="gc-pan-hud"><span className="gc-pan-note"><Hand size={16} aria-hidden="true" /> Arrastra para desplazarte</span></div>}
      {page ? (
        <div className="gc-desk" style={desk}>
          <div className={`gc-sheet${dropping ? ' gc-sheet--drop' : ''}`} style={sheet}>
            <div
              className="gc-board" ref={board} data-page-id={page.id}
              style={{ width: pageWidth, height: pageHeight, transform: `scale(${scale})`, '--gc-unit': `${1 / scale}px` }}
              onDragOver={event => {
                if (!event.dataTransfer.types.includes(mime)) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'copy'
                setDropping(true)
              }}
              onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDropping(false) }}
              onDrop={drop}
            >
              <div className="gc-artwork" ref={artwork} style={graphicPageStyle(page)}>
                {draftObjects.map((object, index) => {
                  const active = selectedIds.includes(object.id)
                  if (editingObject?.id === object.id) return null
                  const textEditor = edit?.id === object.id ? catalogueTextEditor : undefined
                  const canEdit = object.type === 'text' && !object.locked
                  const ornament = object.type === 'ornament'
                  const frame = ornament && ['frame', 'frame-double'].includes(object.props?.variant)
                  return (
                    <div
                      className={`gc-layer${object.locked ? ' gc-layer--locked' : ''}${ornament ? ' gc-layer--ornament' : ''}`}
                      key={object.id} data-object-id={object.id} style={cssRect(object)}
                      data-graphic-catalog-layer={object.type === 'catalog' ? object.id : undefined}
                      data-graphic-entrance-layer={graphicEntranceLayer(object, page)}
                      data-graphic-entrance-group={graphicEntranceGroup(object)}
                      role={textEditor ? undefined : 'button'} aria-pressed={textEditor ? undefined : active}
                      aria-label={textEditor ? undefined : `${object.name || 'Objeto'}${object.locked ? ', bloqueado' : ''}`}
                      tabIndex={!textEditor && (index === 0 || active) ? 0 : -1}
                      onPointerDown={event => objectDown(event, object)}
                      onDoubleClick={event => {
                        event.stopPropagation()
                        const point = clientPoint(event)
                        const part = object.type === 'catalog' ? catalogueTextAt(object, event.currentTarget, point) : undefined
                        editText(object, point, part)
                      }}
                      onKeyDown={event => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          event.stopPropagation()
                          onSelect?.(groupExpand(objects, [object.id]))
                        }
                        if (event.key === 'F2' && canEdit) {
                          event.preventDefault()
                          event.stopPropagation()
                          editText(object)
                        }
                      }}
                    >
                      <div className="gc-layer-content"><LiveElement object={object} data={data} editing pdfInk={page.pdfInk} onDishOpen={onDishOpen}
                        editableCatalogue={Boolean(onSelectCataloguePart)} selectedCataloguePart={cataloguePart?.objectId === object.id ? cataloguePart.key : undefined}
                        catalogueTextEditor={textEditor} /></div>
                      {frame && corners.map(({ key }) => <span className={`gc-frame-edge gc-frame-edge--${key}`} key={key} aria-hidden="true" />)}
                    </div>
                  )
                })}
              </div>
              {editingObject && <div className="gc-layer gc-layer--editing" key={editingObject.id} data-object-id={editingObject.id}
                style={cssRect({ ...editingObject, height: Math.max(editingObject.height, editDraft.current?.height || 0) })}>
                <InlineCanvasText object={editingObject} data={data} initialPoint={edit.initialPoint} onDraftChange={updateTextDraft}
                  onCommit={commitText} onCancel={closeText} />
              </div>}
              {showGrid && <div className="gc-grid" aria-hidden="true" />}
              {Number.isFinite(coverGuide) && coverGuide >= 0 && coverGuide <= pageHeight && (
                <div className="gc-cover-guide" style={{ top: coverGuide }} aria-hidden="true"><span>Fin de portada</span></div>
              )}
              {selected.length > 1 || selected[0]?.locked ? selected.map(object => (
                <div key={object.id} className={`gc-outline${object.locked ? ' gc-outline--locked' : ''}`} style={cssRect(object)} aria-hidden="true">
                  {object.locked && <LockKeyhole size={14} />}
                </div>
              )) : null}
              {selectionFrame && !edit && (
                <TransformControls
                  frame={selectionFrame} angle={preview?.angle ?? null} onStart={startTransform}
                  onResizeKey={resizeByKey} onRotateKey={rotateByKey}
                />
              )}
              {preview?.guides?.x != null && <div className="gc-guide gc-guide--x" style={{ left: preview.guides.x }} aria-hidden="true" />}
              {preview?.guides?.y != null && <div className="gc-guide gc-guide--y" style={{ top: preview.guides.y }} aria-hidden="true" />}
              {marquee && <div className="gc-marquee" style={cssRect(marquee)} aria-hidden="true" />}
            </div>
          </div>
          <p className="gc-sheet-size" style={{ left: sheet.left, top: sheet.top + sheet.height + 10, width: sheet.width }} aria-hidden="true">{pageWidth} × {pageHeight} px</p>
        </div>
      ) : <p className="gc-no-page">Agrega una página para comenzar.</p>}
    </div>
  )
}
