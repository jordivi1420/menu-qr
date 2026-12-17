import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Hand, LockKeyhole, Move, RotateCw } from 'lucide-react'
import { CanvasElement } from './CanvasElement.jsx'
import { GraphicDishTargets } from './GraphicDishTargets.jsx'
import InlineCanvasText from './InlineCanvasText.jsx'
import { anchor, center, measureCatalogueFrame, resizeFrame, rotate } from './canvas-geometry.js'
import { CATALOGUE_PART_SCALE, cataloguePartOffset, cataloguePartTransform, catalogueTextElement } from './graphic-catalogue-parts.js'
import { graphicEntranceGroup, graphicEntranceLayer } from './graphic-page-entrance.js'
import { graphicPageStyle } from './graphic-media.js'
import { getGraphicText, getGraphicTextCapabilities } from './graphic-text.js'
import { pdfInkAppearance } from './pdf-import-layout.js'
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
const rotationSides = [
  { side: 'top', x: 0, y: -1 }, { side: 'bottom', x: 0, y: 1 },
  { side: 'right', x: 1, y: 0 }, { side: 'left', x: -1, y: 0 },
]
const textInput = 'input, textarea, select, [contenteditable], [data-canvas-edit]'

function catalogueHit(object, element) {
  const target = element.closest('[data-graphic-catalog-part]')
  return target && { target, part: {
    objectId: object.id, key: target.dataset.graphicCatalogPart, label: target.dataset.graphicCatalogPartLabel,
  } }
}

function cataloguePartAt(object, layer, point) {
  for (const element of layer.ownerDocument.elementsFromPoint(point.x, point.y)) {
    if (!layer.contains(element)) continue
    const hit = catalogueHit(object, element)
    if (hit) return hit.part
  }
}

function canvasPiecesAt(artwork, objects, point) {
  if (!artwork) return []
  const pieces = new Map()
  for (const element of artwork.ownerDocument.elementsFromPoint(point.x, point.y)) {
    const layer = element.closest('[data-object-id]')
    if (!layer || !artwork.contains(layer)) continue
    const object = objects.get(layer.dataset.objectId)
    if (!object) continue
    const hit = catalogueHit(object, element)
    const piece = hit?.part || { objectId: object.id, label: object.name || 'Objeto' }
    const key = JSON.stringify([piece.objectId, piece.key])
    if (!pieces.has(key)) pieces.set(key, piece)
  }
  return [...pieces.values()]
}

function canvasCataloguePart(board, { objectId, key }) {
  return board?.querySelector(`[data-object-id="${CSS.escape(objectId)}"] [data-graphic-catalog-part="${CSS.escape(key)}"]`)
}

function clearCatalogueDrag(session) {
  if (session?.kind !== 'catalogue-part') return
  for (const property of ['x', 'y', 'rotation', 'scale']) session.target.style.removeProperty(`--catalog-part-drag-${property}`)
  session.target.removeAttribute('data-graphic-part-preview')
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

function rotationControlSide(frame, others, scale) {
  const pivot = center(frame)
  const gap = 29 / scale
  const radius = 16 / scale
  let best = 'top'
  let leastOverlap = Infinity
  for (const { side, x, y } of rotationSides) {
    const offset = rotate({ x: x * (frame.width / 2 + gap), y: y * (frame.height / 2 + gap) }, frame.rotation || 0)
    const hit = { x: pivot.x + offset.x - radius, y: pivot.y + offset.y - radius, width: radius * 2, height: radius * 2 }
    const overlaps = others.filter(object => intersects(hit, object)).length
    if (!overlaps) return side
    if (overlaps < leastOverlap) {
      leastOverlap = overlaps
      best = side
    }
  }
  return best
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
  const { frame, handle, objects, resizeText } = session
  const [first] = objects
  const size = resizeText ? first.style?.size || first.style?.textSize || 20 : 0
  const next = resizeFrame(frame, handle, delta, {
    proportional: proportional || objects.length > 1 || first.type === 'text' || first.keepRatio || first.style?.lockAspect,
    minFactor: size ? Math.min(6 / size, 1) : 0,
    maxFactor: size ? Math.max(420 / size, 1) : Infinity,
  })
  const { x, y, width } = next
  const factor = width / frame.width
  if (objects.length === 1) {
    const style = size && factor !== 1 && {
      size: round(size * factor),
      ...(Number.isFinite(first.style?.letterSpacing) && { letterSpacing: round(first.style.letterSpacing * factor) }),
    }
    return { [first.id]: { ...geometry(next), ...(style && { style }) } }
  }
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

function TransformControls({ frame, angle, rotationSide, catalogue, onStart, onResizeKey, onRotateKey }) {
  const moveLabel = catalogue ? 'Mover pieza seleccionada' : 'Mover selección'
  return (
    <div className="gc-transform" style={cssRect(frame)} data-rotation-side={rotationSide}
      data-catalogue-transform={catalogue || undefined} aria-label="Controles de transformación">
      <div className="gc-rotation-stem" aria-hidden="true" />
      <button
        type="button" className="gc-rotation" aria-label="Girar selección" title="Girar selección"
        onPointerDown={event => onStart(event, 'rotate')}
        onKeyDown={onRotateKey}
      ><RotateCw size={14} aria-hidden="true" /></button>
      <button type="button" className="gc-piece-grip" aria-label={moveLabel} title={moveLabel}
        onPointerDown={event => onStart(event, 'move')}><Move size={14} aria-hidden="true" /></button>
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
  cataloguePart, onSelectCataloguePart, onTransformCataloguePart, onEditCatalogueTextCommit,
  revealSelection, editorPane, onCanvasPieces, onEditCanvasPiece,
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
  const [partFrame, setPartFrame] = useState(null)
  const catalogueLayout = useGraphicCatalogueLayout(board, page)
  const originals = useMemo(() => new Map(page?.objects?.filter(object => !object.hidden).map(object => [object.id, object])), [page?.objects])
  const objects = useMemo(() => [...originals.values()].map(object => placeGraphicCatalogueLayer(object, catalogueLayout.growth,
    catalogueLayout.heights.get(object.id))), [originals, catalogueLayout])
  const pageWidth = Math.max(1, page?.width || 1)
  const designHeight = Math.max(1, page?.height || 1)
  const pageHeight = designHeight + catalogueLayout.growth
  const { scale, desk, sheet, documentPoint, zoomAt, scrollTo } = useCanvasViewport({
    workspace, board, pageWidth, pageHeight, designHeight, pageKey: page ? `${page.id}:${device}` : null,
    zoom, fitMode, onZoomChange, onScaleChange, recenterKey,
  })
  const draftObjects = preview?.patches ? objects.map(object => {
    const patch = preview.patches[object.id]
    return patch ? { ...object, ...patch, style: { ...object.style, ...patch.style } } : object
  }) : objects
  const selected = draftObjects.filter(object => selectedIds.includes(object.id))
  const movable = selected.filter(object => !object.locked)
  const selectionFrame = preview?.frame || (cataloguePart ? partFrame : movable.length > 1 ? bounds(movable) : movable[0])
  const rotationSide = selectionFrame && (operation.current?.rotationSide
    || rotationControlSide(selectionFrame, objects.filter(object => !selectedIds.includes(object.id)), scale))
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

  useEffect(() => () => clearCatalogueDrag(operation.current), [])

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

  useEffect(() => {
    if (revealSelection?.pageKey !== `${page?.id}:${device}`) return
    const target = revealSelection.partKey
      ? canvasCataloguePart(board.current, { objectId: revealSelection.objectId, key: revealSelection.partKey })
      : board.current?.querySelector(`[data-object-id="${CSS.escape(revealSelection.objectId)}"]`)
    if (target?.getClientRects().length) target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [revealSelection, page?.id, device, editorPane])

  useLayoutEffect(() => {
    const target = cataloguePart && !edit ? canvasCataloguePart(board.current, cataloguePart) : null
    if (!target) {
      setPartFrame(null)
      return
    }
    const scroller = target.closest('.graph-element__catalog')
    function measure() {
      if (operation.current?.target === target) return
      const next = measureCatalogueFrame(target, board.current, scale)?.frame || null
      setPartFrame(previous => previous && next && Object.keys(next).every(key => next[key] === previous[key]) ? previous : next)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(target)
    scroller?.addEventListener('scroll', measure)
    measure()
    return () => {
      observer.disconnect()
      scroller?.removeEventListener('scroll', measure)
    }
  }, [cataloguePart?.objectId, cataloguePart?.key, edit, editorPane, page, data, scale, catalogueLayout.growth])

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

  function startObjectMove(event, subjects, clickSelection, touchSelection = null) {
    const subjectIds = new Set(subjects.map(object => object.id))
    const targets = objects.filter(item => !subjectIds.has(item.id)).map(item => bounds([item]))
    const guides = {
      x: [0, pageWidth / 2, pageWidth, ...targets.flatMap(box => pointsFor(box, 'x'))],
      y: [0, pageHeight / 2, pageHeight, ...targets.flatMap(box => pointsFor(box, 'y'))],
    }
    start(event, { kind: 'move', objects: subjects, bounds: bounds(subjects), guides, touchSelection, clickSelection })
  }

  function partGesture(part, target, action, handle) {
    const object = originals.get(part.objectId)
    const measured = measureCatalogueFrame(target, board.current, scale)
    if (!object || object.locked || !measured) return null
    return {
      ...measured, kind: 'catalogue-part', action, part, target, handle, rotationSide,
      offset: cataloguePartOffset(object, part.key), initialTransform: cataloguePartTransform(object, part.key),
    }
  }

  function startPartGesture(event, part, target, action, handle) {
    const session = partGesture(part, target, action, handle)
    if (!session) return
    start(event, { ...session, lastAngle: pointerAngle(coordinates(event), session.frame), angleChange: 0 })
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
    if (onCanvasPieces && !additive) onCanvasPieces(canvasPiecesAt(artwork.current, originals, clientPoint(event)))
    const hit = !additive && !event.altKey && catalogueHit(object, event.target)
    if (hit && onSelectCataloguePart && !object.locked) {
      const { target, part } = hit
      const { key } = part
      if (touch && (cataloguePart?.objectId !== object.id || cataloguePart.key !== key)) {
        startPan(event, true, part)
        return
      }
      onSelectCataloguePart(part)
      startPartGesture(event, part, target, 'move')
      return
    }
    if (additive && object.locked) return
    const previouslySelected = selectedIds.includes(object.id)
    const isolated = object.locked || event.altKey || (!additive && previouslySelected && selectedIds.length === 1)
    const relatives = isolated ? [object.id] : groupExpand(objects, [object.id], true)
    const groupSelected = relatives.some(id => selectedIds.includes(id))
    const ids = additive
      ? groupSelected ? selectedIds.filter(id => !relatives.includes(id)) : [...new Set([...selectedIds, ...relatives])]
      : !isolated && previouslySelected ? selectedIds : relatives
    const clickSelection = additive ? ids : previouslySelected ? [object.id] : relatives
    if (!touch) onSelect?.(ids)
    const subjects = objects.filter(item => ids.includes(item.id) && !item.locked)
    const browsingCatalogue = touch && !previouslySelected && catalogueLayout.heights.has(object.id)
    if (browsingCatalogue || !ids.includes(object.id) || object.locked || subjects.length === 0) {
      if (touch) startPan(event, true, clickSelection)
      return
    }
    startObjectMove(event, subjects, touch || clickSelection !== ids ? clickSelection : null, touch ? ids : null)
  }

  function backgroundDown(event) {
    if (!board.current || operation.current || event.target.closest(textInput)) return
    if (startPan(event, event.pointerType === 'touch')) return
    if (event.button !== 0 || editPendingChoice()) return
    if (!addSelection(event)) onCanvasPieces?.([])
    workspace.current.focus({ preventScroll: true })
    start(event, { kind: 'marquee', initial: addSelection(event) ? selectedIds : [] })
  }

  function startTransform(event, kind, handle) {
    if (event.button !== 0 || !selectionFrame || operation.current || editPendingChoice()) return
    event.stopPropagation()
    if (startPan(event)) return
    if (cataloguePart) return startPartGesture(event, cataloguePart, canvasCataloguePart(board.current, cataloguePart), kind, handle)
    if (kind === 'move') return startObjectMove(event, movable, null)
    const frame = selectionFrame
    const initialAngle = pointerAngle(coordinates(event), frame)
    start(event, { kind, ...resizeSelection(frame, handle), lastAngle: initialAngle, angleChange: 0, rotationSide })
  }

  function resizeSelection(frame, handle) {
    const object = movable[0]
    const crop = object.props?.pdfInk
    const originalInk = crop && page.pdfInk?.id === crop.pageId && crop.appearance === pdfInkAppearance(object.style)
      && crop.text === getGraphicText(object, data)
    return { frame, handle, objects: movable, resizeText: movable.length === 1 && object.type === 'text' && !originalInk }
  }

  function partChange(session, delta, angle) {
    const { action, initialTransform, frame, handle, offset, parentInverse } = session
    if (action === 'rotate') {
      return { frame: { ...frame, rotation: angle }, patch: { rotation: initialTransform.rotation + angle - frame.rotation } }
    }
    const next = action === 'resize' ? resizeFrame(frame, handle, delta, {
      proportional: true, minimumSize: 0,
      minFactor: CATALOGUE_PART_SCALE.min / initialTransform.scale, maxFactor: CATALOGUE_PART_SCALE.max / initialTransform.scale,
    }) : { ...frame, x: frame.x + delta.x, y: frame.y + delta.y }
    const from = center(frame)
    const to = center(next)
    const local = parentInverse.transformPoint({ x: to.x - from.x, y: to.y - from.y })
    const patch = { x: offset.x + local.x, y: offset.y + local.y }
    if (action === 'resize') patch.scale = initialTransform.scale * next.width / frame.width
    return { frame: next, patch }
  }

  function turnedAngle(session, point, snapAngle) {
    const current = pointerAngle(point, session.frame)
    session.angleChange += normalizedAngle(current - session.lastAngle)
    session.lastAngle = current
    const angle = (session.frame.rotation || 0) + session.angleChange
    return snapAngle ? Math.round(angle / 15) * 15 : angle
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
      const angle = session.action === 'rotate' ? turnedAngle(session, point, event.shiftKey) : null
      const { frame, patch } = partChange(session, delta, angle)
      session.patch = patch
      session.target.setAttribute('data-graphic-part-preview', '')
      if (patch.x !== undefined) {
        session.target.style.setProperty('--catalog-part-drag-x', `${patch.x - session.offset.x}px`)
        session.target.style.setProperty('--catalog-part-drag-y', `${patch.y - session.offset.y}px`)
      }
      if (patch.rotation !== undefined) session.target.style.setProperty('--catalog-part-drag-rotation', `${patch.rotation}deg`)
      if (patch.scale !== undefined) session.target.style.setProperty('--catalog-part-drag-scale', patch.scale)
      return previewTransform({ frame, angle })
    }
    if (session.kind === 'marquee') return setMarquee(rectangle(session.point, point))
    if (session.kind === 'move') return previewTransform(moveObjects(session, delta, snap && !event.altKey ? 6 / scale : 0))
    if (session.kind === 'resize') return previewTransform({ patches: resizeObjects(session, delta, event.shiftKey) })
    const angle = turnedAngle(session, point, event.shiftKey)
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
    if (!cancel && !session.moved && session.clickSelection) onSelect?.(session.clickSelection)
    if (!cancel && session.kind === 'pan' && session.touchSelection && !session.moved) {
      if (Array.isArray(session.touchSelection)) onSelect?.(session.touchSelection)
      else onSelectCataloguePart?.(session.touchSelection)
    }
    if (session.kind === 'catalogue-part') {
      clearCatalogueDrag(session)
      setPartFrame(measureCatalogueFrame(session.target, board.current, scale)?.frame || null)
      if (!cancel && session.patch) onTransformCataloguePart?.(session.part.objectId, session.part.key, session.patch)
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
      if (!next.style && !Object.keys(next).some(key => next[key] !== previous[key])) return []
      const box = geometry({
        ...next,
        y: original.y + next.y - previous.y,
        height: Math.max(1, original.height + next.height - previous.height),
      })
      return [[object.id, { ...box, ...(next.style && { style: next.style }) }]]
    }))
    if (Object.keys(edits).length) onTransform?.(edits)
  }

  function editPendingChoice() {
    return Boolean(editDraft.current?.bound && editDraft.current.text !== editDraft.current.initial)
  }

  function activatePiece(object, point, part) {
    if (editPendingChoice() || object.hidden || object.locked) return
    const element = part ? catalogueTextElement(object, part.key) : object
    const capabilities = getGraphicTextCapabilities(element, data)
    if (element?.type === 'text' && (capabilities.canLocal || capabilities.canOriginal || capabilities.canRestore || !onEditCanvasPiece)) {
      editText(object, point, part)
    } else onEditCanvasPiece?.(part || { objectId: object.id, label: object.name })
  }

  function activateAtPoint(event, object) {
    if (event.target.closest(textInput)) return
    event.stopPropagation()
    const point = clientPoint(event)
    activatePiece(object, point, cataloguePartAt(object, event.currentTarget, point))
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
    if (cataloguePart) {
      const session = partGesture(cataloguePart, canvasCataloguePart(board.current, cataloguePart), 'resize', handle)
      if (session) {
        const step = event.shiftKey ? 10 : 1
        const { patch } = partChange(session, { x: delta.x * step, y: delta.y * step })
        onTransformCataloguePart?.(cataloguePart.objectId, cataloguePart.key, patch)
      }
      return
    }
    commitTransforms(resizeObjects(resizeSelection(selectionFrame, handle), delta, event.shiftKey), movable)
  }

  function rotateByKey(event) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    const degrees = (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 15 : 1)
    if (cataloguePart) {
      const object = originals.get(cataloguePart.objectId)
      const { rotation } = cataloguePartTransform(object, cataloguePart.key)
      onTransformCataloguePart?.(cataloguePart.objectId, cataloguePart.key, { rotation: rotation + degrees })
      return
    }
    commitTransforms(spinObjects({ frame: selectionFrame, objects: movable }, degrees), movable)
  }

  return (
    <div
      className={`gc-workspace${panning || readyToPan ? ' gc-workspace--pan' : ''}${panning ? ' gc-workspace--panning' : ''}`}
      ref={workspace} data-device={device} data-scale={scale} tabIndex={0} role="region" aria-label="Lienzo gráfico"
      onPointerEnter={() => { pointerOver.current = true }}
      onPointerLeave={() => { pointerOver.current = false }}
      onContextMenu={event => {
        if (!onCanvasPieces || event.target.closest(textInput) || editPendingChoice()) return
        const point = clientPoint(event)
        const pieces = canvasPiecesAt(artwork.current, originals, point)
        if (!pieces.length) return
        event.preventDefault()
        onCanvasPieces(pieces, point)
      }}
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
                      onDoubleClick={event => activateAtPoint(event, object)}
                      onKeyDown={event => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          event.stopPropagation()
                          onSelect?.(event.altKey ? [object.id] : groupExpand(objects, [object.id]))
                        }
                        if (event.key === 'F2' && !object.locked) {
                          event.preventDefault()
                          event.stopPropagation()
                          activatePiece(object, undefined, cataloguePart?.objectId === object.id ? cataloguePart : undefined)
                        }
                      }}
                    >
                      <div className="gc-layer-content"><LiveElement object={object} data={data} editing showStockStamps pdfInk={page.pdfInk} onDishOpen={onDishOpen}
                        editableCatalogue={Boolean(onSelectCataloguePart)} selectedCataloguePart={cataloguePart?.objectId === object.id ? cataloguePart.key : undefined}
                        catalogueTextEditor={textEditor} /></div>
                      {frame && corners.map(({ key }) => <span className={`gc-frame-edge gc-frame-edge--${key}`} key={key} aria-hidden="true" />)}
                    </div>
                  )
                })}
                <GraphicDishTargets page={page} objects={page.objects} data={data} scale={scale} editing selectedPart={cataloguePart}
                  onStockDown={objectDown} onStockOpen={activateAtPoint} />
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
                  frame={selectionFrame} angle={preview?.angle ?? null} rotationSide={rotationSide} catalogue={Boolean(cataloguePart)} onStart={startTransform}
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
