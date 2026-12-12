import { cloneElement, useEffect, useId, useRef, useState } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, X } from 'lucide-react'
import DataTable, { TableStatus } from '../../admin/DataTable.jsx'
import { toast } from '../../ui/toast-store.js'
import { errorMessage, statusText } from './admin-data.js'

export function Status({ status }) {
  const tone = { active: 'success', approved: 'success', confirmed: 'success', published: 'success', expiring: 'warning',
    pending: 'warning', expired: 'warning', scheduled: 'info', suspended: 'danger', rejected: 'danger', void: 'danger' }[status]
  return <TableStatus tone={tone || 'neutral'} dot>{statusText[status] || status}</TableStatus>
}

export function Button({ kind, className = '', children, ...props }) {
  return <button type="button" className={`pa-button${kind ? ` pa-button--${kind}` : ''}${className ? ` ${className}` : ''}`} {...props}>{children}</button>
}

export function Field({ label, children, hint, wide = false }) {
  const fieldId = useId()
  const id = children.props.id || fieldId
  const hintId = `${id}-hint`
  return <div className={`pa-field${wide ? ' pa-field--wide' : ''}`}>
    <label htmlFor={id}>{label}</label>
    {cloneElement(children, { id, ...(hint && { 'aria-describedby': hintId }) })}
    {hint && <small id={hintId}>{hint}</small>}
  </div>
}

export function ErrorNotice({ error, retry }) {
  return <div className="pa-error" role="alert"><AlertCircle size={17} aria-hidden="true" /><p>{errorMessage(error)}</p>
    {retry && <Button onClick={retry}>Reintentar</Button>}
  </div>
}

export function Loading({ children = 'Cargando información…' }) {
  return <div className="pa-loading" role="status">{children}</div>
}

export function PageTable({ label, result, columns, actions, empty }) {
  return <>
    {result.error ? <ErrorNotice error={result.error} retry={result.retry} /> : <DataTable label={label}
      rows={result.rows} columns={columns} actions={actions} loading={result.loading} pagination={false}
      emptyState={empty || <p>No hay registros. Prueba con otros filtros.</p>} />}
    {(result.previous || result.advance) && <div className="pa-pagination" aria-label={`Páginas de ${label}`}>
      <Button disabled={result.loading || !result.previous} onClick={result.previous} aria-label="Página anterior"><ChevronLeft size={18} /></Button>
      <span>Página {result.page}</span>
      <Button disabled={result.loading || !result.advance} onClick={result.advance} aria-label="Página siguiente"><ChevronRight size={18} /></Button>
    </div>}
  </>
}

export function ActionDialog({ title, description, label = 'Guardar', close, run, complete, children, dangerous = false, disabled = false, readOnly = false, wide = false, successMessage = 'Cambios guardados.' }) {
  const dialog = useRef(null)
  const titleId = useId()
  const descriptionId = useId()
  const resources = useRef(null)
  const running = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (running.current || disabled || readOnly) return
    running.current = true
    setPending(true)
    setError(null)
    const form = new FormData(event.currentTarget)
    try {
      const result = await run(form, crypto.randomUUID(), resources)
      toast.success(successMessage)
      complete?.(result)
      close()
    } catch (failure) {
      setError(failure)
    } finally {
      running.current = false
      setPending(false)
    }
  }

  return <dialog ref={dialog} className="pa-dialog" data-wide={wide || undefined} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
    onCancel={(event) => { event.preventDefault(); if (!running.current) close() }}>
    <form onSubmit={submit}>
      <div className="pa-dialog-head">
        <div><h2 id={titleId}>{title}</h2>{description && <p id={descriptionId}>{description}</p>}</div>
        <Button className="pa-close" aria-label="Cerrar" onClick={close} disabled={pending}><X size={19} /></Button>
      </div>
      <fieldset className="pa-dialog-fields" disabled={pending}>{children}</fieldset>
      {error && <ErrorNotice error={error} />}
      <div className="pa-dialog-actions">
        <Button onClick={close} disabled={pending}>{readOnly ? 'Cerrar' : 'Cancelar'}</Button>
        {!readOnly && <Button type="submit" kind={dangerous ? 'danger' : 'primary'} disabled={pending || disabled}>{pending ? 'Guardando…' : label}</Button>}
      </div>
    </form>
  </dialog>
}

export function Panel({ title, description, action, children }) {
  return <section className="pa-panel">
    {(title || action) && <header className="pa-panel-head">
      <div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>{action}
    </header>}
    {children}
  </section>
}
