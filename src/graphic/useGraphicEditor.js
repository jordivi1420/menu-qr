import { notifyToast } from '../ui/toast-store.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { notifyAdmin } from '../admin/admin-activity.js'
import { newId } from '../menu-data.js'
import { resolvePageMotion } from '../menu-motion.js'
import {
  applySavedBrand, blankGraphicPage, createGraphicTemplate, currentGraphic, duplicateGraphicPage,
  getCustomGraphics, makeGraphicObject, makeGraphicVariant, resolveGraphicPage, syncGraphicCatalogue,
} from './graphic-model.js'
import { applyGraphicTextCatalog, planGraphicTextEdit } from './graphic-text.js'
import { catalogueTextElement, placeCataloguePart, transformCataloguePart, writeCataloguePartAppearance, writeCataloguePartText } from './graphic-catalogue-parts.js'
import { graphicSnapshot, storePublishedGraphic } from './graphic-publication.js'
import { useTenant } from '../saas/TenantContext.js'
import { samePublicDesign } from '../saas/publication-design.js'

const HISTORY_SIZE = 50
const saveError = 'El navegador no pudo guardar el documento. Libera espacio o usa imágenes más livianas.'
const own = (value, key) => Object.hasOwn(value, key)

function storeGraphic(data, graphicDraft) {
  return { ...data, designEditor: { ...data.designEditor, graphicDraft } }
}

function equal(first, second) {
  return first === second || JSON.stringify(first) === JSON.stringify(second)
}

function patchElement(object, patch) {
  if (object.locked && Object.keys(patch).some((key) => !['name', 'locked', 'hidden'].includes(key))) return object
  return { ...object, ...patch, props: { ...object.props, ...patch.props }, style: { ...object.style, ...patch.style } }
}

function box(object) {
  const radians = (object.rotation || 0) * Math.PI / 180
  const dx = (Math.abs(Math.cos(radians)) * object.width + Math.abs(Math.sin(radians)) * object.height - object.width) / 2
  const dy = (Math.abs(Math.sin(radians)) * object.width + Math.abs(Math.cos(radians)) * object.height - object.height) / 2
  return { left: object.x - dx, right: object.x + object.width + dx, top: object.y - dy, bottom: object.y + object.height + dy }
}

export default function useGraphicEditor({ data, updateData, templateId }) {
  const tenant = useTenant()
  const [document, setDocument] = useState(() => createGraphicTemplate(data, templateId) || currentGraphic(data))
  const [pageId, setPageId] = useState(() => document.pages[0].id)
  const [device, setDevice] = useState(() => window.innerWidth < 680 ? 'mobile' : 'desktop')
  const [selectedIds, selectIds] = useState([])
  const current = useRef(document)
  const historyRef = useRef({ past: [], future: [] })
  const clipboard = useRef([])
  const initialTemplate = useRef(templateId)
  const lastWriteError = useRef('')
  const basePage = document.pages.find(({ id }) => id === pageId) || document.pages[0]
  const page = useMemo(() => resolveGraphicPage(basePage, device, document.mode), [basePage, device, document.mode])
  const published = useMemo(() => currentGraphic(data, { draft: false }), [data.design, data.restaurant, data.categories, data.dishes])
  const dirty = useMemo(() => !samePublicDesign({ graphicDocument: document }, { graphicDocument: published }), [document, published])
  const canPublish = tenant ? tenant.canPublish && (dirty || tenant.needsPublication) : dirty

  useEffect(() => {
    if (!initialTemplate.current) return
    initialTemplate.current = null
    if (!updateData((latest) => storeGraphic(latest, current.current))) {
      notifyToast({ type: 'error', text: saveError })
      return
    }
    const url = new URL(window.location.href)
    url.searchParams.delete('plantilla')
    window.history.replaceState(null, '', url)
  }, [updateData])

  useEffect(() => {
    const next = syncGraphicCatalogue(current.current, data)
    if (next !== current.current) {
      current.current = next
      setDocument(next)
    }
  }, [data])

  function write(next, targetPage, label, catalogChange, direction = 'forward') {
    next = syncGraphicCatalogue(next, data)
    lastWriteError.current = ''
    if (!updateData((latest) => {
      try {
        const updated = catalogChange ? applyGraphicTextCatalog(latest, catalogChange, direction) : latest
        return storeGraphic(updated, next)
      } catch (error) {
        lastWriteError.current = error.message
        throw error
      }
    })) {
      lastWriteError.current ||= saveError
      notifyToast({ type: 'error', text: lastWriteError.current })
      return false
    }
    current.current = next
    const active = next.pages.find(({ id }) => id === targetPage) || next.pages[0]
    setDocument(next)
    setPageId(active.id)
    const resolved = resolveGraphicPage(active, device, next.mode)
    selectIds((ids) => ids.filter((id) => resolved.objects.some((object) => object.id === id)))
    if (label) notifyToast({ type: 'success', text: label })
    return true
  }

  function commit(next, label, targetPage = pageId, message, catalogChange) {
    const previous = current.current
    if (!catalogChange && equal(next, previous)) return false
    if (!write(next, targetPage, message, catalogChange)) return false
    historyRef.current.past = [...historyRef.current.past.slice(1 - HISTORY_SIZE), { document: previous, pageId, label, catalogChange }]
    historyRef.current.future = []
    return true
  }

  function patchDocument(patch) {
    const previous = current.current
    return commit({ ...previous, ...patch, appearance: { ...previous.appearance, ...patch.appearance } }, 'Editar documento')
  }

  function updatePage(action, label, { baseOnly = false, catalogChange } = {}) {
    const previous = current.current
    const pages = previous.pages.map((item) => {
      if (item.id !== basePage.id) return item
      const writingVariant = !baseOnly && device !== 'desktop' && (own(item.variants || {}, device) || previous.mode === 'adaptive')
      if (!writingVariant) return action(item)
      const { variants, id, name, detailStartByDevice, motion, ...adapted } = resolveGraphicPage(item, device, previous.mode)
      return { ...item, variants: { ...item.variants, [device]: action(adapted) } }
    })
    return commit({ ...previous, pages }, label, pageId, undefined, catalogChange)
  }

  function editObjects(change, label) {
    return updatePage((item) => ({ ...item, objects: change(item.objects) }), label)
  }

  function select(ids, append = false) {
    const values = Array.isArray(ids) ? ids : ids ? [ids] : []
    selectIds((previous) => append ? [...new Set([...previous, ...values])] : values)
  }

  function changePage(id) {
    setPageId(id)
    selectIds([])
  }

  function changeDevice(value) {
    setDevice(value)
    selectIds([])
  }

  function patchPage(patch) {
    const pagePatch = { ...patch }
    const name = pagePatch.name
    delete pagePatch.name
    if (name !== undefined && Object.keys(pagePatch).length === 0) {
      return updatePage((item) => ({ ...item, name }), 'Renombrar página', { baseOnly: true })
    }
    return updatePage((item) => ({ ...item, ...pagePatch }), 'Editar página')
  }

  function setPageMotion(change, { all = false } = {}) {
    const previous = current.current
    const currentPage = previous.pages.find(({ id }) => id === basePage.id)
    const activeMotion = resolvePageMotion(currentPage, previous)
    const { preset, speed, intensity, profile, durationMs, stagger, direction } = resolvePageMotion({
      motion: { ...activeMotion, ...change },
    }, previous)
    const motion = {
      preset, speed, intensity, profile,
      ...(durationMs !== undefined && { durationMs }),
      ...(stagger !== undefined && { stagger, direction }),
    }
    const pages = previous.pages.map(item => {
      if (!all && item.id !== basePage.id) return item
      if (change !== null) return { ...item, motion }
      const { motion: removed, ...page } = item
      return page
    })
    return commit({ ...previous, pages }, all ? 'Cambiar animación de todas las páginas' : 'Cambiar animación de página')
  }

  function patchObject(id, patch) {
    return editObjects((objects) => objects.map((object) => object.id === id ? patchElement(object, patch) : object), 'Editar objeto')
  }

  function setCataloguePartOffset(id, key, position) {
    return editObjects(objects => objects.map(object => object.id === id ? placeCataloguePart(object, key, position) : object),
      'Mover componente del catálogo')
  }

  function setCataloguePartTransform(id, key, patch) {
    const label = patch.scale !== undefined ? 'Redimensionar pieza' : patch.rotation !== undefined ? 'Girar pieza' : 'Mover pieza'
    return editObjects(objects => objects.map(object => object.id === id ? transformCataloguePart(object, key, patch) : object), label)
  }

  function setCataloguePartAppearance(id, key, patch) {
    return editObjects(objects => objects.map(object => object.id === id ? writeCataloguePartAppearance(object, key, patch) : object),
      'Cambiar apariencia del componente')
  }

  function editVariantPrice(productId, variantId, text) {
    const element = { type: 'text', binding: { kind: 'dish', id: productId, variantId, field: 'variantPrice' } }
    const plan = planGraphicTextEdit(element, data, { mode: 'original', text })
    if (!plan.ok || !plan.catalogChange) return plan
    const saved = commit(current.current, 'Actualizar precio de presentación', pageId, undefined, plan.catalogChange)
    return saved ? { ok: true } : { ok: false, error: lastWriteError.current || saveError }
  }

  function patchCoverBoundary(detailStart) {
    return updatePage((item) => device === 'desktop'
      ? { ...item, detailStart }
      : { ...item, detailStartByDevice: { ...item.detailStartByDevice, [device]: detailStart } },
    'Ajustar límite de portada', { baseOnly: true })
  }

  function editText({ id, ...change }) {
    const object = page.objects.find((item) => item.id === id)
    if (!object || object.locked || object.type !== 'text') return { ok: false, error: 'Este texto ya no está disponible para editar.' }
    const plan = planGraphicTextEdit(object, data, change)
    if (!plan.ok) return plan
    lastWriteError.current = ''
    const label = plan.catalogChange ? 'Actualizar dato vinculado' : 'Editar texto en el lienzo'
    updatePage((item) => ({
      ...item,
      objects: item.objects.map((entry) => entry.id === id ? patchElement(entry, plan.patch) : entry),
    }), label, { catalogChange: plan.catalogChange })
    return lastWriteError.current ? { ok: false, error: lastWriteError.current } : { ok: true }
  }

  function editCatalogueText(objectId, key, change) {
    const object = page.objects.find(item => item.id === objectId)
    const textElement = catalogueTextElement(object, key)
    if (change.mode !== 'restore' && !change.text.trim()) return { ok: false, error: 'Escribe un valor para este componente.' }
    const plan = planGraphicTextEdit(textElement, data, change)
    if (!plan.ok) return plan
    if (!plan.patch.props && !plan.catalogChange) return { ok: true }
    lastWriteError.current = ''
    const label = plan.catalogChange ? 'Actualizar dato vinculado' : 'Editar texto del catálogo'
    const patch = plan.patch.props
    updatePage(item => ({
      ...item,
      objects: patch ? item.objects.map(entry => entry.id === objectId && !entry.locked
        ? writeCataloguePartText(entry, key, textElement.binding ? patch.textOverride : patch.text)
        : entry) : item.objects,
    }), label, { catalogChange: plan.catalogChange })
    return lastWriteError.current ? { ok: false, error: lastWriteError.current } : { ok: true }
  }

  function patchSelected(patch) {
    return editObjects((objects) => objects.map((object) => selectedIds.includes(object.id) ? patchElement(object, patch) : object), 'Editar selección')
  }

  function lockSelected(locked) {
    return editObjects((objects) => objects.map((object) => selectedIds.includes(object.id) ? { ...object, locked } : object),
      locked ? 'Bloquear selección' : 'Desbloquear selección')
  }

  function transform(patches, label = 'Transformar objetos') {
    return editObjects((objects) => objects.map((object) => own(patches, object.id) ? patchElement(object, patches[object.id]) : object), label)
  }

  function transformSelection(patches, partPatches) {
    const byOwner = new Map()
    for (const entry of partPatches) {
      if (!byOwner.has(entry.objectId)) byOwner.set(entry.objectId, [])
      byOwner.get(entry.objectId).push(entry)
    }
    return editObjects(objects => objects.map(object => {
      if (object.locked || object.hidden) return object
      if (own(patches, object.id)) return patchElement(object, patches[object.id])
      return (byOwner.get(object.id) || []).reduce((next, { key, patch }) =>
        transformCataloguePart(next, key, patch), object)
    }), 'Mover selección de componentes')
  }

  function addObject(type, input, point) {
    const next = makeGraphicObject(type, input, point, page)
    if (!next || !editObjects((objects) => [...objects, next], `Insertar ${next.name}`)) return false
    selectIds([next.id])
    return true
  }

  function activeObjects() {
    return page.objects.filter((object) => selectedIds.includes(object.id) && !object.locked)
  }

  function copy() {
    clipboard.current = structuredClone(activeObjects())
    if (!clipboard.current.length) return false
    notifyToast({ type: 'success', text: 'Selección copiada.' })
    return true
  }

  function insertCopies(objects, label) {
    const groups = new Map()
    const copies = objects.map((object) => {
      if (object.groupId && !groups.has(object.groupId)) groups.set(object.groupId, newId())
      return { ...object, id: newId(), groupId: groups.get(object.groupId), x: object.x + 16, y: object.y + 16 }
    })
    if (!copies.length || !editObjects((items) => [...items, ...copies], label)) return false
    selectIds(copies.map(({ id }) => id))
    return true
  }

  function group() {
    const objects = activeObjects()
    if (objects.length < 2) return false
    const id = newId()
    return transform(Object.fromEntries(objects.map((object) => [object.id, { groupId: id }])), 'Agrupar objetos')
  }

  function ungroup() {
    const grouped = new Set(activeObjects().map(({ groupId }) => groupId).filter(Boolean))
    return editObjects((items) => items.map((object) => grouped.has(object.groupId) && !object.locked ? { ...object, groupId: null } : object), 'Desagrupar objetos')
  }

  function align(direction) {
    const objects = activeObjects()
    const entries = objects.map((object) => ({ object, bounds: box(object) }))
    if (!entries.length) return false
    const left = objects.length === 1 ? 0 : Math.min(...entries.map(({ bounds }) => bounds.left))
    const right = objects.length === 1 ? page.width : Math.max(...entries.map(({ bounds }) => bounds.right))
    const top = objects.length === 1 ? 0 : Math.min(...entries.map(({ bounds }) => bounds.top))
    const bottom = objects.length === 1 ? page.height : Math.max(...entries.map(({ bounds }) => bounds.bottom))
    const patches = {}
    for (const { object, bounds } of entries) {
      const coordinates = {
        left: { x: object.x + left - bounds.left }, center: { x: object.x + (left + right - bounds.left - bounds.right) / 2 }, right: { x: object.x + right - bounds.right },
        top: { y: object.y + top - bounds.top }, middle: { y: object.y + (top + bottom - bounds.top - bounds.bottom) / 2 }, bottom: { y: object.y + bottom - bounds.bottom },
      }
      patches[object.id] = coordinates[direction] || {}
    }
    return transform(patches, 'Alinear objetos')
  }

  function distribute(axis) {
    const entries = activeObjects().map((object) => ({ object, bounds: box(object) }))
    if (entries.length < 3) return false
    const [coordinate, start, end] = axis === 'horizontal' ? ['x', 'left', 'right'] : ['y', 'top', 'bottom']
    entries.sort((first, second) => first.bounds[start] - second.bounds[start])
    const content = entries.reduce((sum, { bounds }) => sum + bounds[end] - bounds[start], 0)
    const gap = (entries.at(-1).bounds[end] - entries[0].bounds[start] - content) / (entries.length - 1)
    let cursor = entries[0].bounds[start]
    const patches = {}
    for (const { object, bounds } of entries) {
      patches[object.id] = { [coordinate]: object[coordinate] + cursor - bounds[start] }
      cursor += bounds[end] - bounds[start] + gap
    }
    return transform(patches, 'Distribuir objetos')
  }

  function layer(action) {
    const ids = new Set(activeObjects().map(({ id }) => id))
    if (!ids.size) return false
    return editObjects((objects) => {
      const selected = objects.filter(({ id }) => ids.has(id))
      const others = objects.filter(({ id }) => !ids.has(id))
      if (action === 'front') return [...others, ...selected]
      if (action === 'back') return [...selected, ...others]
      const next = [...objects]
      if (action === 'forward') {
        for (let index = next.length - 2; index >= 0; index -= 1) {
          if (ids.has(next[index].id) && !ids.has(next[index + 1].id)) [next[index], next[index + 1]] = [next[index + 1], next[index]]
        }
      } else if (action === 'backward') {
        for (let index = 1; index < next.length; index += 1) {
          if (ids.has(next[index].id) && !ids.has(next[index - 1].id)) [next[index], next[index - 1]] = [next[index - 1], next[index]]
        }
      }
      return next
    }, 'Cambiar orden de capas')
  }

  function reorder(sourceId, targetId) {
    const source = page.objects.find((object) => object.id === sourceId)
    if (!source || source.locked || sourceId === targetId) return false
    return editObjects((objects) => {
      const index = objects.findIndex(({ id }) => id === targetId)
      if (index < 0) return objects
      const next = objects.filter(({ id }) => id !== sourceId)
      next.splice(index, 0, source)
      return next
    }, 'Reordenar capa')
  }

  function addPage() {
    const previous = current.current
    const added = blankGraphicPage(previous.pages.length + 1, basePage)
    return commit({ ...previous, pages: [...previous.pages, added] }, 'Agregar página', added.id)
  }

  function duplicatePage() {
    const previous = current.current
    const added = duplicateGraphicPage(basePage)
    const pages = previous.pages.flatMap((item) => item.id === basePage.id ? [item, added] : [item])
    return commit({ ...previous, pages }, 'Duplicar página', added.id)
  }

  function removePage() {
    const previous = current.current
    if (previous.pages.length < 2) return false
    const index = previous.pages.findIndex(({ id }) => id === basePage.id)
    const pages = previous.pages.filter(({ id }) => id !== basePage.id)
    return commit({ ...previous, pages }, 'Eliminar página', pages[Math.max(0, index - 1)].id)
  }

  function movePage(direction) {
    const previous = current.current
    const index = previous.pages.findIndex(({ id }) => id === basePage.id)
    const target = index + (Number(direction) || (direction === 'up' ? -1 : 1))
    if (target < 0 || target >= previous.pages.length) return false
    const pages = [...previous.pages]
    ;[pages[index], pages[target]] = [pages[target], pages[index]]
    return commit({ ...previous, pages }, 'Reordenar página')
  }

  function chooseTemplate(id, remote) {
    const next = createGraphicTemplate(remote ? { ...data, remoteDefinitions: { [id]: remote } } : data, id)
    if (!next) return false
    return commit(next, 'Cambiar plantilla', next.pages[0].id, 'Plantilla cargada en el borrador.')
  }

  function restorePublished() {
    const next = currentGraphic(data, { draft: false })
    if (equal(next, current.current)) {
      notifyToast({ type: 'success', text: 'El borrador ya coincide con la carta publicada.' })
      return true
    }
    return commit(next, 'Restaurar versión publicada', next.pages[0].id, 'Versión publicada recuperada en el borrador.')
  }

  async function publish() {
    const next = current.current
    const snapshot = graphicSnapshot(next, data.dishes)
    if (!updateData((latest) => storePublishedGraphic(storeGraphic(latest, snapshot), snapshot))) {
      notifyToast({ type: 'error', text: saveError })
      return false
    }
    current.current = snapshot
    setDocument(snapshot)
    if (tenant) {
      try { await tenant.publish() }
      catch (error) { notifyToast({ type: 'error', text: error.message }); return false }
    }
    notifyToast({ type: 'success', text: 'Carta publicada. El enlace y el código QR siguen activos.' })
    notifyAdmin('Se publicó el diseño de la carta digital.')
    return true
  }

  function saveCustom(value) {
    const name = value.trim().slice(0, 65)
    if (!name) return false
    const record = { id: `personal-${newId()}`, name, document: { ...current.current, name } }
    if (!updateData((latest) => ({ ...latest, designEditor: { ...latest.designEditor, graphicTemplates: [...getCustomGraphics(latest), record] } }))) {
      notifyToast({ type: 'error', text: saveError })
      return false
    }
    notifyToast({ type: 'success', text: `Plantilla «${name}» guardada.` })
    return true
  }

  function createVariant() {
    if (device === 'desktop' || basePage.variants?.[device]) return false
    const variant = makeGraphicVariant(basePage, device, document.mode)
    return updatePage((item) => ({ ...item, variants: { ...item.variants, [device]: variant } }), 'Crear composición por dispositivo', { baseOnly: true })
  }

  function resetVariant() {
    if (device === 'desktop' || !basePage.variants?.[device]) return false
    return updatePage((item) => {
      const variants = { ...item.variants }
      delete variants[device]
      return { ...item, variants }
    }, 'Restaurar composición por dispositivo', { baseOnly: true })
  }

  function travel(direction) {
    const { past, future } = historyRef.current
    const source = direction === 'undo' ? past : future
    const destination = direction === 'undo' ? future : past
    const target = source.at(-1)
    const previous = current.current
    if (!target || !write(target.document, target.pageId, undefined, target.catalogChange, direction === 'undo' ? 'backward' : 'forward')) return false
    source.pop()
    destination.push({ document: previous, pageId, label: target.label, catalogChange: target.catalogChange })
    return true
  }

  return {
    document, page, pageId: basePage.id, device, selectedIds,
    setPageId: changePage, setDevice: changeDevice, select, patchPage, patchDocument, patchObject, patchSelected, patchCoverBoundary, setPageMotion,
    editText, editCatalogueText, editVariantPrice, lockSelected, transform, transformSelection, addObject, setCataloguePartOffset, setCataloguePartTransform, setCataloguePartAppearance,
    hasVariant: Boolean(basePage.variants?.[device]),
    duplicate: () => insertCopies(activeObjects(), 'Duplicar objetos'),
    remove: () => editObjects((items) => items.filter((item) => item.locked || !selectedIds.includes(item.id)), 'Eliminar objetos'),
    group, ungroup, copy, paste: () => insertCopies(clipboard.current, 'Pegar objetos'),
    align, distribute, layer, reorder, addPage, duplicatePage, removePage, movePage,
    restoreOriginal: () => chooseTemplate(current.current.originId || current.current.templateId),
    applyBrand: () => commit(applySavedBrand(current.current, data), 'Aplicar identidad', pageId, 'Identidad aplicada al borrador.'),
    restorePublished, saveDraft: () => write(current.current, pageId, 'Borrador guardado.'),
    publish, saveCustom, chooseTemplate,
    undo: () => travel('undo'), redo: () => travel('redo'),
    canUndo: historyRef.current.past.length > 0, canRedo: historyRef.current.future.length > 0,
    history: historyRef.current.past.map(({ label }, index, all) => ({ label, active: index === all.length - 1 })),
    dirty, canPublish, createVariant, resetVariant,
  }
}
