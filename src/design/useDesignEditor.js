import { notifyToast } from '../ui/toast-store.js'
import { useMemo, useRef, useState } from 'react'
import { notifyAdmin } from '../admin/admin-activity.js'
import { newId } from '../menu-data.js'
import { TEMPLATES } from '../template-registry.js'
import { useTenant } from '../saas/TenantContext.js'
import { samePublicDesign } from '../saas/publication-design.js'
import { BLOCKS } from './block-registry.js'
import {
  createDesign, getCustomTemplates, getDraftDesign, getOriginalDesign, getPublishedDesign,
  instantiateBlock, publishDocument, sameDesign, storeDraft,
} from './design-model.js'

const HISTORY_LIMIT = 60
const persistenceError = 'No se pudo guardar el diseño en este navegador. Revisa el espacio disponible o prueba una imagen más pequeña.'

export function useDesignEditor(data, updateData) {
  const tenant = useTenant()
  const [document, setDocument] = useState(() => getDraftDesign(data))
  const [selectedId, setSelectedId] = useState(null)
  const history = useRef({ past: [], future: [] })
  const current = useRef(document)
  const published = useMemo(() => getPublishedDesign(data), [data.design, data.restaurant.color])
  const dirty = Boolean(data.design?.graphicDocument) || !samePublicDesign({ document }, { document: published })
  const canPublish = tenant ? tenant.canPublish && (dirty || tenant.needsPublication) : dirty

  function writeDraft(next, message) {
    if (!updateData((latest) => storeDraft(latest, next))) {
      notifyToast({ type: 'error', text: persistenceError })
      return false
    }
    current.current = next
    setDocument(next)
    setSelectedId((id) => next.blocks.some((block) => block.id === id) ? id : null)
    if (message) notifyToast({ type: 'success', text: message })
    return true
  }

  function commit(next, message) {
    const previous = current.current
    if (next === previous) return false
    if (!writeDraft(next, message)) return false
    history.current.past = [...history.current.past.slice(1 - HISTORY_LIMIT), previous]
    history.current.future = []
    return true
  }

  function replaceBlocks(blocks) {
    return commit({ ...current.current, blocks })
  }

  function patchAppearance(patch) {
    const previous = current.current
    return commit({ ...previous, appearance: { ...previous.appearance, ...patch } })
  }

  function selectTemplate(id) {
    const custom = getCustomTemplates(data).find((record) => record.id === id)
    const template = TEMPLATES.find((record) => record.id === id)
    const next = custom ? { ...custom.document, originId: custom.id } : template && createDesign(template)
    if (!next || !commit(next, 'Plantilla cargada en el borrador.')) return false
    setSelectedId(null)
    return true
  }

  function addBlock(type, props) {
    if (!Object.hasOwn(BLOCKS, type)) return false
    const block = instantiateBlock(type, BLOCKS[type].defaults, props)
    const blocks = current.current.blocks
    const after = blocks.findIndex((item) => item.id === selectedId)
    const footer = blocks.findIndex((item) => item.type === 'footer')
    const index = after >= 0 ? after + 1 : footer >= 0 ? footer : blocks.length
    const next = [...blocks.slice(0, index), block, ...blocks.slice(index)]
    if (!replaceBlocks(next)) return false
    setSelectedId(block.id)
    return true
  }

  function patchBlock(id, patch) {
    const blocks = current.current.blocks
    const original = blocks.find((block) => block.id === id)
    if (!original || (original.locked && Object.keys(patch).some((key) => !['locked', 'hidden'].includes(key)))) return false
    const block = {
      ...original,
      ...patch,
      props: { ...original.props, ...patch.props },
      style: { ...original.style, ...patch.style },
      responsive: { ...original.responsive, ...patch.responsive },
    }
    if (sameDesign(block, original)) return false
    return replaceBlocks(blocks.map((item) => item.id === id ? block : item))
  }

  function moveBlock(sourceId, targetId) {
    const blocks = current.current.blocks
    const from = blocks.findIndex(({ id }) => id === sourceId)
    const to = blocks.findIndex(({ id }) => id === targetId)
    if (from < 0 || to < 0 || from === to || blocks[from].locked) return false
    const next = [...blocks]
    const [block] = next.splice(from, 1)
    next.splice(to, 0, block)
    return replaceBlocks(next)
  }

  function shiftBlock(id, direction) {
    const blocks = current.current.blocks
    const index = blocks.findIndex((block) => block.id === id)
    return moveBlock(id, blocks[index + direction]?.id)
  }

  function duplicateBlock(id) {
    const blocks = current.current.blocks
    const index = blocks.findIndex((block) => block.id === id)
    if (index < 0 || blocks[index].locked) return false
    const duplicate = { ...blocks[index], id: newId() }
    const next = [...blocks.slice(0, index + 1), duplicate, ...blocks.slice(index + 1)]
    if (!replaceBlocks(next)) return false
    setSelectedId(duplicate.id)
    return true
  }

  function removeBlock(id) {
    const blocks = current.current.blocks
    if (!blocks.some((block) => block.id === id && !block.locked)) return false
    return replaceBlocks(blocks.filter((block) => block.id !== id))
  }

  function undo() {
    const { past, future } = history.current
    const next = past.at(-1)
    const previous = current.current
    if (!next || !writeDraft(next)) return false
    past.pop()
    future.push(previous)
    return true
  }

  function redo() {
    const { past, future } = history.current
    const next = future.at(-1)
    const previous = current.current
    if (!next || !writeDraft(next)) return false
    future.pop()
    past.push(previous)
    return true
  }

  async function publish() {
    if (!updateData((latest) => publishDocument(latest, current.current))) {
      notifyToast({ type: 'error', text: persistenceError })
      return false
    }
    if (tenant) {
      try { await tenant.publish() }
      catch (error) { notifyToast({ type: 'error', text: error.message }); return false }
    }
    notifyToast({ type: 'success', text: 'Diseño publicado. La carta ya muestra los cambios.' })
    notifyAdmin('Se publicó el diseño de la carta digital.')
    return true
  }

  function saveCustom(value) {
    const name = value.trim().slice(0, 64)
    if (!name) {
      notifyToast({ type: 'error', text: 'Escribe un nombre para la plantilla.' })
      return false
    }
    const copy = { id: newId(), name, document: current.current }
    if (!updateData((latest) => ({
      ...latest,
      designEditor: { ...latest.designEditor, customTemplates: [...getCustomTemplates(latest), copy] },
    }))) {
      notifyToast({ type: 'error', text: persistenceError })
      return false
    }
    notifyToast({ type: 'success', text: `Plantilla «${name}» guardada.` })
    return true
  }

  return {
    document, selectedId, setSelectedId, patchAppearance, selectTemplate, addBlock,
    patchBlock, moveBlock, shiftBlock, duplicateBlock, removeBlock,
    canUndo: history.current.past.length > 0, canRedo: history.current.future.length > 0, undo, redo,
    saveDraft: () => writeDraft(current.current, 'Borrador guardado.'),
    restoreOriginal: () => commit(getOriginalDesign(data, current.current), 'Diseño original restaurado en el borrador.'),
    restorePublished: () => commit(getPublishedDesign(data), 'Versión publicada restaurada en el borrador.'),
    publish, saveCustom, dirty, canPublish,
  }
}
