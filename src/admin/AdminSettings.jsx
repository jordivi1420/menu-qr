import { useEffect, useId, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, GripVertical, Layers3, Pencil, Trash2, X } from 'lucide-react'
import { newId } from '../menu-data.js'
import DataTable, { TableActions } from './DataTable.jsx'

function FormActions({ onCancel, pending, label = 'Guardar cambios' }) {
  return <div className="rp-form-actions rp-span">
    {onCancel && <button type="button" className="rp-button rp-secondary" onClick={onCancel}>Cancelar</button>}
    <button type="submit" className="rp-button rp-primary" disabled={pending}><Check size={17} aria-hidden="true" /> {label}</button>
  </div>
}

export function CategoryForm({ category, categories, onCancel, onSave }) {
  const nameId = useId()
  const [name, setName] = useState(category?.name || '')
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    const trimmed = name.trim()
    const duplicate = categories.some((item) => item.id !== category?.id && item.name.localeCompare(trimmed, 'es', { sensitivity: 'base' }) === 0)
    if (!trimmed || duplicate) {
      setError(duplicate ? 'Ya existe una categoría con ese nombre.' : 'Escribe un nombre para la categoría.')
      event.currentTarget.elements.namedItem('name')?.focus()
      return
    }
    if (onSave({ ...category, id: category?.id || newId(), name: trimmed }) === false) {
      setError('No se pudo guardar la categoría. Revisa los datos e inténtalo de nuevo.')
    }
  }

  return <form onSubmit={submit} noValidate className="rp-form admin-category-form">
    <div className="rp-field rp-span">
      <label htmlFor={nameId}>Nombre de la categoría</label>
      <input id={nameId} name="name" required value={name} autoFocus onChange={(event) => { setName(event.target.value); setError('') }}
        maxLength={40} aria-invalid={Boolean(error)} aria-describedby={error ? nameId + '-error' : undefined} />
      {error && <span className="rp-field-error" id={nameId + '-error'} role="alert">{error}</span>}
    </div>
    <FormActions onCancel={onCancel} label={category ? 'Guardar cambios' : 'Guardar categoría'} />
  </form>
}

export function CategoryDialog({ category, categories, onCancel, onSave }) {
  const dialog = useRef(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const element = dialog.current
    const previousFocus = document.activeElement
    element.showModal()
    element.querySelector('input[name="name"]')?.focus()
    return () => {
      element.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true })
    }
  }, [])

  return <dialog ref={dialog} className="rp-category-dialog" aria-labelledby={titleId} aria-describedby={descriptionId}
    onCancel={(event) => { event.preventDefault(); onCancel() }}>
    <header className="rp-category-dialog-head">
      <span className="rp-category-dialog-icon"><Layers3 size={22} aria-hidden="true" /></span>
      <div><h2 id={titleId}>{category ? 'Editar categoría' : 'Nueva categoría'}</h2>
        <p id={descriptionId}>Organiza los productos que aparecen en tu carta.</p></div>
      <button type="button" className="rp-icon-button" aria-label="Cerrar modal" onClick={onCancel}><X size={19} aria-hidden="true" /></button>
    </header>
    <CategoryForm category={category} categories={categories} onCancel={onCancel} onSave={onSave} />
  </dialog>
}

export function AdminCategories({ categories, dishes, onReorder, onEdit, onDelete, onCreate }) {
  const from = useRef('')
  const [target, setTarget] = useState('')
  const counts = new Map()
  for (const { categoryId } of dishes) counts.set(categoryId, (counts.get(categoryId) || 0) + 1)

  const rows = categories.map((category, index) => ({ ...category, index, total: counts.get(category.id) || 0 }))
  const columns = [
    {
      id: 'category', header: 'Categoría', value: (row) => row.name, sort: true, mobile: 'primary',
      cell: (row) => <div className="admin-category-cell">
        <span className="admin-category-grip" draggable title={`Arrastrar ${row.name}`} aria-hidden="true"
          onDragStart={(event) => { from.current = row.id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', row.name) }}
          onDragEnd={() => { from.current = ''; setTarget('') }}><GripVertical size={17} /></span>
        <strong>{row.name}</strong>
      </div>,
    },
    { id: 'total', header: 'Productos', value: (row) => row.total, sort: true, align: 'right' },
    { id: 'position', header: 'Posición', value: (row) => row.index + 1, sort: true, align: 'right' },
  ]

  return <section className="admin-categories-table" aria-labelledby="admin-category-list-heading">
    <header className="admin-table-heading">
      <h2 id="admin-category-list-heading">Orden en la carta</h2>
      <p>Arrastra las categorías o abre sus acciones para cambiar la posición.</p>
    </header>
    <DataTable label="Categorías de la carta" rows={rows} columns={columns} defaultSort={{ id: 'position', direction: 'asc' }}
      search={{ label: 'Buscar categorías', placeholder: 'Buscar categorías' }}
      rowProps={(row) => ({
        'data-category-target': target === row.id || undefined,
        onDragOver: (event) => {
          if (!from.current || from.current === row.id) return
          event.preventDefault()
          event.dataTransfer.dropEffect = 'move'
          setTarget(row.id)
        },
        onDrop: (event) => {
          if (!from.current) return
          event.preventDefault()
          if (from.current !== row.id) onReorder(from.current, row.id)
          from.current = ''
          setTarget('')
        },
      })}
      actions={(row) => <TableActions label={`Acciones de ${row.name}`} items={[
        { label: 'Subir', ariaLabel: `Subir ${row.name}`, icon: ArrowUp, disabled: row.index === 0, onSelect: () => onReorder(row.id, categories[row.index - 1]?.id) },
        { label: 'Bajar', ariaLabel: `Bajar ${row.name}`, icon: ArrowDown, disabled: row.index === categories.length - 1, onSelect: () => onReorder(row.id, categories[row.index + 1]?.id) },
        { label: 'Editar', ariaLabel: `Editar ${row.name}`, icon: Pencil, onSelect: () => onEdit(categories[row.index]) },
        { label: 'Eliminar', ariaLabel: `Eliminar ${row.name}`, icon: Trash2, danger: true, onSelect: () => onDelete(categories[row.index]) },
      ]} />}
      emptyState={({ filtered, reset }) => filtered ? <>
        <p>No hay categorías que coincidan con la búsqueda.</p><button className="rp-button rp-secondary" type="button" onClick={reset}>Limpiar filtros</button>
      </> : <>
        <Layers3 size={22} aria-hidden="true" /><p>Crea una categoría para organizar la carta.</p>
        <button type="button" className="rp-button rp-primary" onClick={onCreate}>Crear categoría</button>
      </>}
    />
  </section>
}

export function DeleteDialog({ target, count, onCancel, onConfirm }) {
  const dialog = useRef(null)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  const title = target.type === 'dish' ? 'Eliminar producto' : 'Eliminar categoría'

  return <dialog ref={dialog} className="rp-delete-dialog" aria-labelledby="rp-delete-title" aria-describedby="rp-delete-message"
    onCancel={(event) => { event.preventDefault(); onCancel() }}>
    <span className="rp-delete-icon"><Trash2 size={22} aria-hidden="true" /></span>
    <h2 id="rp-delete-title">{title}</h2>
    <p id="rp-delete-message">Se eliminará <strong>«{target.item.name}»</strong> de la carta. {count > 0 && <>También se {count === 1 ? 'eliminará 1 producto' : `eliminarán ${count} productos`} de esta categoría. </>}Esta acción es permanente.</p>
    <div className="rp-dialog-actions">
      <button type="button" className="rp-button rp-secondary" onClick={onCancel} autoFocus>Cancelar</button>
      <button type="button" className="rp-button rp-danger" onClick={onConfirm}>{title}</button>
    </div>
  </dialog>
}
