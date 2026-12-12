import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, Monitor, Pencil, Smartphone, Tablet, X } from 'lucide-react'
import MenuPreview from '../MenuPreview.jsx'
import GraphicMenu from './GraphicMenu.jsx'
import { hasGraphicRecipeUpdate } from './graphic-editions.js'
import { createGraphicTemplate, currentGraphic, isGraphicDocument } from './graphic-model.js'
import './graphic-gallery-preview.css'

const devices = [
  { id: 'desktop', label: 'Escritorio', icon: Monitor, width: 1280 },
  { id: 'tablet', label: 'Tablet', icon: Tablet, width: 768 },
  { id: 'mobile', label: 'Celular', icon: Smartphone, width: 360 },
]

export default function GraphicGalleryPreview({ item, data, active, draftOnly, onCustomize, onApply, onClose }) {
  const dialog = useRef(null)
  const scroll = useRef(null)
  const confirm = useRef(null)
  const applyButton = useRef(null)
  const [device, setDevice] = useState(() => window.innerWidth < 600 ? devices[2] : window.innerWidth < 960 ? devices[1] : devices[0])
  const [confirmation, setConfirmation] = useState(false)
  const [failed, setFailed] = useState(false)
  const [remote, setRemote] = useState(null)
  const hasUpdate = active && !item.custom && (item.versionId
    ? item.versionId !== data.design?.graphicDocument?.templateVersion : hasGraphicRecipeUpdate(item.id, data.design?.graphicDocument))
  const showPublished = active && !hasUpdate
  const legacy = showPublished && !isGraphicDocument(data.design?.graphicDocument)
  const graphic = useMemo(() => {
    if (showPublished) return currentGraphic(data, { draft: false })
    if (item.versionId) return remote?.versionId === item.versionId ? remote.document : null
    return createGraphicTemplate(data, item.id)
  }, [showPublished, data, item.id, item.versionId, remote])

  useEffect(() => {
    if (showPublished || !item.versionId) return
    let current = true
    import('../saas/catalogue.js').then(({ loadRemoteTemplate }) => loadRemoteTemplate(item))
      .then(document => { if (current) setRemote({ versionId: item.versionId, document }) })
      .catch(() => { if (current) setRemote({ versionId: item.versionId, document: null }) })
    return () => { current = false }
  }, [item, showPublished])

  useLayoutEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  useLayoutEffect(() => {
    if (confirmation) confirm.current?.focus()
  }, [confirmation])

  function apply() {
    if (!graphic) return
    if (onApply(graphic)) dialog.current.close()
    else setFailed(true)
  }

  function cancelPublication() {
    setConfirmation(false)
    setFailed(false)
    requestAnimationFrame(() => applyButton.current?.focus())
  }

  return <dialog ref={dialog} className="graphic-preview" aria-labelledby="graphic-preview-title" onClose={onClose}
    onClick={(event) => { if (event.target === event.currentTarget) dialog.current.close() }}>
    <div className="graphic-preview__layout">
      <header className="graphic-preview__header">
        <div>
          <h2 id="graphic-preview-title">{item.name}</h2>
          <p>{[item.restaurantType || item.cuisine, item.gastronomy, item.orientation].filter(Boolean).join(' · ')}</p>
          {item.description && <p className="graphic-preview__description">{item.description}</p>}
          {hasUpdate && <p className="graphic-preview__update">Versión renovada</p>}
        </div>
        <button type="button" className="graphic-preview__close" autoFocus aria-label="Cerrar vista previa"
          onClick={() => dialog.current.close()}><X size={21} aria-hidden="true" /></button>
      </header>
      <div className="graphic-preview__devices" role="group" aria-label="Dispositivo de la vista previa">
        {devices.map((option) => <button type="button" key={option.id} aria-pressed={device.id === option.id}
          onClick={() => { setDevice(option); scroll.current?.scrollTo(0, 0) }}>
          <option.icon size={16} aria-hidden="true" /> {option.label}
        </button>)}
      </div>
      <div className="graphic-preview__scroll" ref={scroll} tabIndex={0} aria-label="Vista previa de la carta">
        <div className="graphic-preview__pages" style={{ '--preview-page-width': `${device.width}px` }}>
          {legacy ? <MenuPreview data={data} width={device.width} />
            : graphic ? <GraphicMenu key={device.id} data={data} document={graphic} device={device.id} preview />
              : <p role="status">{item.versionId && remote?.versionId !== item.versionId ? 'Cargando la definición…' : 'Este diseño ya no está disponible.'}</p>}
        </div>
      </div>
      <footer className="graphic-preview__footer">
        {confirmation ? <>
          <p className="graphic-preview__decision">
            {failed ? <span role="alert">No se pudo aplicar la plantilla. Vuelve a intentarlo.</span>
              : draftOnly ? 'El diseño se guardará en el borrador. Podrás publicar la carta cuando esté lista.'
                : 'La carta publicada se actualizará en la misma dirección.'}
          </p>
          <div className="graphic-preview__actions">
            <button type="button" className="graphic-preview__secondary" onClick={cancelPublication}>Cancelar</button>
            <button ref={confirm} type="button" className="graphic-catalogue__blank" onClick={apply}>{draftOnly ? 'Confirmar plantilla' : 'Confirmar publicación'}</button>
          </div>
        </> : <>
          {showPublished && <span className="graphic-preview__published"><Check size={15} aria-hidden="true" /> {draftOnly ? 'Borrador' : 'Publicado'}</span>}
          <div className="graphic-preview__actions">
            {onCustomize && <button type="button" className="graphic-preview__secondary" onClick={() => onCustomize(hasUpdate)}><Pencil size={15} aria-hidden="true" /> Personalizar diseño</button>}
            {onApply && !showPublished && <button ref={applyButton} type="button" className="graphic-catalogue__blank" disabled={!graphic}
              onClick={() => setConfirmation(true)}>Aplicar plantilla</button>}
          </div>
        </>}
      </footer>
    </div>
  </dialog>
}
