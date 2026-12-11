import { useEffect, useId, useRef, useState } from 'react'
import {
  ArrowDown, ArrowDownUp, ArrowUp, ChevronDown, ChevronLeft, ChevronRight,
  Ellipsis, ListFilter, LoaderCircle, Search, X,
} from 'lucide-react'
import './data-table.css'

const collator = new Intl.Collator('es-CO', { numeric: true, sensitivity: 'base' })
const number = new Intl.NumberFormat('es-CO')
const defaultSizes = [10, 20, 50]
const defaultKey = (row) => row.id

function searchable(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim()
}

function columnValue(row, column) {
  return column.value ? column.value(row) : row[column.id]
}

function columnLabel(column) {
  return column.label || (typeof column.header === 'string' ? column.header : column.id)
}

function compareValues(left, right) {
  if (typeof left === 'number' && typeof right === 'number') return left - right
  return collator.compare(String(left ?? ''), String(right ?? ''))
}

function FilterSelect({ label, value, options, onChange, placeholder = 'Todos' }) {
  return <label className="dt-filter-select">
    <span>{label}</span>
    <span className="dt-select">
      <select aria-label={label} value={value || ''} onChange={(event) => onChange(event.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden="true" />
    </span>
  </label>
}

function SelectPage({ visibleIds, checked, onChange, label, text }) {
  const chosen = visibleIds.filter((id) => checked.has(id))
  const all = visibleIds.length > 0 && chosen.length === visibleIds.length
  const partial = chosen.length > 0 && !all
  return <label className="dt-check-hit" data-with-text={Boolean(text) || undefined}>
    <input ref={(input) => { if (input) input.indeterminate = partial }} type="checkbox" aria-label={label}
      checked={all} disabled={!visibleIds.length} onChange={(event) => {
        const next = new Set(checked)
        for (const id of visibleIds) {
          if (event.target.checked) next.add(id)
          else next.delete(id)
        }
        onChange([...next])
      }} />
    {text && <span aria-hidden="true">{text}</span>}
  </label>
}

export function TableActions({ label = 'Acciones', items }) {
  const id = useId()
  const menu = useRef(null)

  function place(event) {
    const target = event.currentTarget.getBoundingClientRect()
    const height = items.length * 40 + 12
    const width = Math.min(210, window.innerWidth - 16)
    const right = Math.max(8, Math.min(window.innerWidth - width - 8, window.innerWidth - target.right))
    const above = window.innerHeight - target.bottom < height && target.top > window.innerHeight - target.bottom
    menu.current.style.setProperty('--dt-action-right', `${right}px`)
    menu.current.style.setProperty('--dt-action-top', above ? 'auto' : `${target.bottom + 5}px`)
    menu.current.style.setProperty('--dt-action-bottom', above ? `${window.innerHeight - target.top + 5}px` : 'auto')
  }

  return <div className="dt-row-action">
    <button className="dt-icon-button" type="button" aria-label={label} title={label}
      popoverTarget={id} onClick={place}><Ellipsis size={18} aria-hidden="true" /></button>
    <div ref={menu} id={id} className="dt-action-menu" popover="auto" role="group" aria-label={label}>
      {items.map(({ label: title, icon: Icon, onSelect, disabled, danger, ariaLabel }) =>
        <button key={title} type="button" data-danger={danger || undefined} disabled={disabled} aria-label={ariaLabel}
          onClick={() => { menu.current.hidePopover(); onSelect() }}>
          {Icon && <Icon size={15} aria-hidden="true" />}{title}
        </button>,
      )}
    </div>
  </div>
}

export function TableStatus({ tone = 'neutral', dot = false, children, className = '' }) {
  return <span className={`dt-status${className ? ` ${className}` : ''}`} data-tone={tone} data-dot={dot || undefined}>{children}</span>
}

export default function DataTable({
  label, rows, columns, rowKey = defaultKey, rowLabel, rowProps, search, filters = [], filterValues, onFilterChange,
  sort, onSortChange, defaultSort, selection, actions, actionWidth = 78, toolbar,
  pageSizes = defaultSizes, defaultPageSize, pagination = true, mobileSort = true, revealRowId, onRevealRow,
  loading = false, emptyState, className = '', recordLabel = ['registro', 'registros'],
}) {
  const table = useRef(null)
  const lastRevealed = useRef(null)
  const [localQuery, setLocalQuery] = useState('')
  const [localFilters, setLocalFilters] = useState({})
  const [localSort, setLocalSort] = useState(defaultSort)
  const [localSelection, setLocalSelection] = useState([])
  const [size, setSize] = useState(defaultPageSize || pageSizes[0] || 10)
  const [paging, setPaging] = useState({ criteria: '', page: 0 })
  const searchOptions = search === true ? {} : search
  const query = searchOptions?.value ?? localQuery
  const queryKey = searchable(query)
  const values = filterValues ?? localFilters
  const order = sort ?? localSort
  const checked = new Set(selection?.ids ?? localSelection)
  const sortable = columns.filter((column) => column.sort)
  const columnFilters = columns.filter((column) => column.filter).map((column) => ({
    ...column.filter, id: column.id, label: column.filter.label || columnLabel(column),
    match: column.filter.match || ((row, value) => String(columnValue(row, column)) === value),
  }))
  const allFilters = [...filters, ...columnFilters]
  const activeFilters = allFilters.filter(({ id }) => values[id])
  const criteria = JSON.stringify([queryKey, order?.id, order?.direction, activeFilters.map(({ id }) => [id, values[id]])])
  const filtered = Boolean(queryKey || activeFilters.length)
  const matches = rows.filter((row) => (!queryKey || (searchOptions?.match
    ? searchOptions.match(row, queryKey)
    : columns.some((column) => searchable(columnValue(row, column)).includes(queryKey))))
    && activeFilters.every(({ id, match }) => match ? match(row, values[id]) : String(row[id]) === values[id]))
  const orderedColumn = sortable.find(({ id }) => id === order?.id)
  if (orderedColumn) {
    const { direction } = order
    const compare = typeof orderedColumn.sort === 'function' ? orderedColumn.sort : (first, second) =>
      compareValues(columnValue(first, orderedColumn), columnValue(second, orderedColumn))
    matches.sort((first, second) => compare(first, second, direction) * (direction === 'desc' ? -1 : 1))
  }
  const nextSize = pagination ? Math.max(1, size) : Math.max(1, matches.length)
  const pageCount = Math.max(1, Math.ceil(matches.length / nextSize))
  const page = paging.criteria === criteria ? paging.page : 0
  const currentPage = Math.min(page, pageCount - 1)
  const first = currentPage * nextSize
  const visible = matches.slice(first, first + nextSize)
  const visibleIds = visible.map(rowKey)
  const activeIds = rows.map(rowKey).filter((id) => checked.has(id))
  const labelAll = selection?.allLabel || 'Seleccionar todos los registros visibles'
  const primary = columns.find(({ mobile }) => mobile === 'primary')?.id || columns.find(({ mobile }) => mobile !== 'hide')?.id

  function setPage(next) {
    setPaging({ criteria, page: next })
  }

  function changeQuery(value) {
    (searchOptions?.onChange ?? setLocalQuery)(value)
    setPage(0)
  }

  function changeFilters(next) {
    (onFilterChange ?? setLocalFilters)(next)
    setPage(0)
  }

  function changeOrder(next) {
    (onSortChange ?? setLocalSort)(next)
    setPage(0)
  }

  function changeSelection(next) {
    (selection?.onChange ?? setLocalSelection)(next)
  }

  function reset() {
    if (query !== '') changeQuery('')
    if (activeFilters.length) changeFilters({})
  }

  if (paging.criteria !== criteria || currentPage !== page) setPage(currentPage)

  useEffect(() => {
    if (revealRowId == null) {
      lastRevealed.current = null
      return
    }
    if (loading || lastRevealed.current === revealRowId) return
    const index = matches.findIndex((entry) => rowKey(entry) === revealRowId)
    if (index < 0) {
      if (filtered && rows.some((entry) => rowKey(entry) === revealRowId)) reset()
      return
    }
    const targetPage = Math.floor(index / nextSize)
    if (currentPage !== targetPage) {
      setPage(targetPage)
      return
    }
    const frame = requestAnimationFrame(() => {
      const row = [...(table.current?.querySelectorAll('tbody tr[data-row-id]') || [])]
        .find((item) => item.dataset.rowId === String(revealRowId))
      if (row) {
        lastRevealed.current = revealRowId
        if (onRevealRow) onRevealRow(row)
        else row.scrollIntoView({ block: 'nearest' })
      }
    })
    return () => cancelAnimationFrame(frame)
  })

  const searchVisible = search && searchOptions?.visible !== false
  const hasControls = Boolean(searchVisible || allFilters.length || toolbar || filtered)
  const showMobileSort = mobileSort && sortable.length > 0
  const recordCount = pagination && pageCount > 1 ? `${number.format(first + 1)}–${number.format(first + visible.length)} de ${number.format(matches.length)}` : number.format(matches.length)
  const records = matches.length === 1 ? recordLabel[0] : recordLabel[1]
  const availableSizes = [...new Set([size, ...pageSizes])].sort((left, right) => left - right)

  return <div className={`dt ${className}`}>
    <div className="dt-surface" aria-busy={loading || undefined}>
      {(hasControls || showMobileSort || selection) && <div className="dt-controls"
        data-mobile-only={!hasControls && !activeIds.length || undefined}>
        {searchVisible && <label className="dt-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" aria-label={searchOptions?.label || 'Buscar registros'} placeholder={searchOptions?.placeholder || 'Buscar registros'}
            value={query} onChange={(event) => changeQuery(event.target.value)} />
        </label>}
        {allFilters.length > 0 && <details className="dt-filters">
          <summary className="dt-button"><ListFilter size={16} aria-hidden="true" />Filtros{activeFilters.length > 0 && <span className="dt-filter-count">{activeFilters.length}</span>}<ChevronDown className="dt-details-arrow" size={14} aria-hidden="true" /></summary>
          <div className="dt-filter-panel">
            {allFilters.map(({ id, label: filterLabel, options, placeholder }) => <FilterSelect key={id} label={filterLabel}
              value={values[id]} options={options} placeholder={placeholder} onChange={(value) => changeFilters({ ...values, [id]: value })} />)}
          </div>
        </details>}
        {toolbar && <div className="dt-extra-tools">{toolbar}</div>}
        {filtered && <button type="button" className="dt-clear" onClick={reset}>Limpiar filtros</button>}
        {showMobileSort && <label className="dt-mobile-sort">
          <span>Ordenar</span><span className="dt-select">
            <select aria-label="Ordenar registros" value={orderedColumn ? `${orderedColumn.id}:${order.direction}` : ''}
              onChange={(event) => {
                const [id, direction] = event.target.value.split(':')
                changeOrder(id ? { id, direction } : { id: '', direction: 'asc' })
              }}>
              {!orderedColumn && <option value="">Sin ordenar</option>}
              {sortable.flatMap((column) => ['asc', 'desc'].map((direction) => <option key={`${column.id}:${direction}`} value={`${column.id}:${direction}`}>
                {columnLabel(column)} · {direction === 'asc' ? 'ascendente' : 'descendente'}
              </option>))}
            </select><ChevronDown size={14} aria-hidden="true" />
          </span>
        </label>}
        {selection && visible.length > 0 && <div className="dt-mobile-selection">
          <SelectPage visibleIds={visibleIds} checked={checked} onChange={changeSelection} label={labelAll} text="Seleccionar página" />
        </div>}
      </div>}
      {selection && activeIds.length > 0 && <div className="dt-bulk" aria-label="Acciones de selección" role="group">
        <strong aria-live="polite">{number.format(activeIds.length)} {activeIds.length === 1 ? 'seleccionado' : 'seleccionados'}</strong>
        {selection.renderActions?.(activeIds, rows.filter((row) => checked.has(rowKey(row))))}
        <button type="button" className="dt-icon-button" aria-label="Limpiar selección" title="Limpiar selección" onClick={() => changeSelection([])}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>}
      {loading ? <div className="dt-empty" role="status"><LoaderCircle size={20} aria-hidden="true" className="dt-loading-icon" />Cargando registros…</div>
        : !visible.length ? <div className="dt-empty">{typeof emptyState === 'function' ? emptyState({ filtered, reset })
          : emptyState || <p>{filtered ? 'No hay registros que coincidan con los filtros.' : 'Todavía no hay registros.'}</p>}</div>
          : <table ref={table} className="dt-table" aria-label={label} role="table">
            <colgroup>
              {selection && <col className="dt-selection-col" />}
              {columns.map(({ id, width }) => <col key={id} style={width ? { width } : undefined} />)}
              {actions && <col style={{ width: actionWidth }} />}
            </colgroup>
            <thead role="rowgroup"><tr role="row">
              {selection && <th scope="col" role="columnheader" className="dt-selection-cell">
                <SelectPage visibleIds={visibleIds} checked={checked} onChange={changeSelection} label={labelAll} />
              </th>}
              {columns.map((column) => {
                const current = orderedColumn?.id === column.id
                const SortIcon = current ? order.direction === 'desc' ? ArrowDown : ArrowUp : ArrowDownUp
                return <th key={column.id} scope="col" role="columnheader" data-align={column.align}
                  aria-sort={current ? order.direction === 'desc' ? 'descending' : 'ascending' : undefined}>
                  {column.sort ? <button className="dt-sort" type="button" aria-label={`Ordenar por ${columnLabel(column).toLocaleLowerCase('es')}`}
                    onClick={() => changeOrder({ id: column.id, direction: current && order.direction === 'asc' ? 'desc' : 'asc' })}>
                    <span>{column.header}</span><SortIcon size={13} aria-hidden="true" />
                  </button> : column.header}
                </th>
              })}
              {actions && <th className="dt-actions-head" scope="col" role="columnheader" data-align="right">Acciones</th>}
            </tr></thead>
            <tbody role="rowgroup">
              {visible.map((row) => {
                const id = rowKey(row)
                const name = rowLabel?.(row) || String(id)
                const meta = rowProps?.(row) || {}
                const { className: rowClass, ...attributes } = meta
                return <tr key={id} role="row" {...attributes} data-row-id={id}
                  data-selected={checked.has(id) || undefined} className={`dt-row${rowClass ? ` ${rowClass}` : ''}`}>
                  {selection && <td role="cell" className="dt-selection-cell">
                    <label className="dt-check-hit"><input type="checkbox" aria-label={`Seleccionar ${name}`}
                      checked={checked.has(id)} onChange={(event) => {
                        const next = new Set(checked)
                        if (event.target.checked) next.add(id)
                        else next.delete(id)
                        changeSelection([...next])
                      }} /></label>
                  </td>}
                  {columns.map((column) => <td key={column.id} role="cell" className={column.className}
                    data-mobile={column.mobile || (primary === column.id ? 'primary' : undefined)} data-align={column.align}>
                    <span className="dt-mobile-label">{columnLabel(column)}</span>
                    <div className="dt-cell-value">{column.cell ? column.cell(row) : columnValue(row, column) ?? '—'}</div>
                  </td>)}
                  {actions && <td role="cell" className="dt-action-cell" data-mobile="actions" data-align="right">{actions(row)}</td>}
                </tr>
              })}
            </tbody>
          </table>}
      {pagination && <footer className="dt-footer">
        <p className="dt-count" aria-live="polite">{recordCount} {records}</p>
        <div className="dt-page-controls">
          <label className="dt-size"><span>Por página</span><span className="dt-select">
            <select aria-label="Registros por página" value={size} disabled={loading} onChange={(event) => { setSize(Number(event.target.value)); setPage(0) }}>
              {availableSizes.map((option) => <option key={option} value={option}>{option}</option>)}
            </select><ChevronDown size={13} aria-hidden="true" />
          </span></label>
          <div className="dt-pages" role="group" aria-label={`Páginas de ${label}`}>
            <button className="dt-icon-button" type="button" aria-label="Página anterior" disabled={loading || currentPage === 0} onClick={() => setPage(currentPage - 1)}>
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <span>{number.format(currentPage + 1)} / {number.format(pageCount)}</span>
            <button className="dt-icon-button" type="button" aria-label="Página siguiente" disabled={loading || currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>}
    </div>
  </div>
}
