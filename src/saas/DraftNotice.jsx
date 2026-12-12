import { useRef, useState } from 'react'
import { toast } from '../ui/toast-store.js'
import { useTenant } from './TenantContext.js'
import './subscription.css'

export default function DraftNotice({ publicationInHeader }) {
  const tenant = useTenant()
  const status = tenant.pending ? 'Guardando cambios…' : tenant.writeError ? 'Un cambio quedó sin guardar.'
    : !tenant.isPublished ? 'La carta está pendiente de publicación.' : null

  if (!status) return null
  return <aside className="tenant-draft-notice">
    <span role="status">{status}</span>
    {!tenant.isPublished && !publicationInHeader && <PublishMenuButton />}
  </aside>
}

export function PublishMenuButton() {
  const tenant = useTenant()
  const dialog = useRef(null)
  const [publishing, setPublishing] = useState(false)

  async function publish() {
    if (publishing) return
    setPublishing(true)
    try {
      await tenant.publish()
      toast.success('Carta publicada. El enlace y el código QR siguen activos.')
      dialog.current?.close()
    } catch (error) {
      toast.error(error.message || 'No se pudo publicar la carta.')
    } finally {
      setPublishing(false)
    }
  }
  if (!tenant.canPublish || (!tenant.needsPublication && !publishing)) return null
  return <>
    <button className="rp-button rp-primary" type="button" onClick={() => dialog.current.showModal()}>Publicar carta</button>
    <dialog className="tenant-publish-dialog" ref={dialog} aria-labelledby="tenant-publish-title">
      <h2 id="tenant-publish-title">Publicar los cambios</h2>
      <p>La carta pública mostrará el catálogo y el diseño guardados. Tu enlace y código QR seguirán abriendo la misma dirección.</p>
      <div className="tenant-page-actions">
        <button type="button" className="rp-button rp-secondary" onClick={() => dialog.current.close()}>Cancelar</button>
        <button type="button" className="rp-button rp-primary" disabled={publishing} onClick={publish}>{publishing ? 'Publicando…' : 'Confirmar publicación'}</button>
      </div>
    </dialog>
  </>
}
