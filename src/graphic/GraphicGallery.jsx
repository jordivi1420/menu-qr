import { toast } from '../ui/toast-store.js'
import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Eye, Folder, LayoutTemplate, Pencil, Plus, Search, Star } from 'lucide-react'
import { getCustomGalleryItems, useCustomGalleryImage } from './gallery-custom-thumbnails.js'
import { graphicTemplateMetadata } from './template-metadata.js'
import './graphic-gallery.css'
import { MenuLoading } from '../admin/LoadingSkeleton.jsx'
import { useTenant } from '../saas/TenantContext.js'

const GalleryPreview = lazy(() => import('./GraphicGalleryPreview.jsx'))
const normalize = (text) => String(text || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')
const filterFields = [
  ['style', 'Estilo'],
  ['restaurantType', 'Tipo de restaurante'],
  ['orientation', 'Orientación'],
  ['color', 'Color'],
  ['gastronomy', 'Gastronomía'],
]
const emptyFilters = { style: '', restaurantType: '', orientation: '', color: '', gastronomy: '', favorites: false, personal: false }
const returnKey = 'cartaviva:template-library:return'
const favoriteKey = 'cartaviva:template-library:favorites'

function readPreference(storage, key, fallback) {
  try {
    return JSON.parse(window[storage].getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

function writePreference(storage, key, value) {
  try {
    window[storage].setItem(key, JSON.stringify(value))
  } catch {
    // The library still works if the browser blocks storage.
  }
}

function colorFamily(value) {
  if (!/^#[\da-f]{6}$/i.test(value || '')) return value || 'Neutro'
  const [red, green, blue] = value.slice(1).match(/../g).map((channel) => parseInt(channel, 16))
  const highest = Math.max(red, green, blue)
  const lowest = Math.min(red, green, blue)
  if (highest < 65 && highest - lowest < 24) return 'Oscuro'
  if (highest - lowest < 28) return highest > 180 ? 'Claro' : 'Neutro'
  if (red >= green && red >= blue) {
    if (green > blue * 1.55) return 'Amarillo y tierra'
    if (green - blue > 24) return 'Crema y cálidos'
    return blue > green + 10 ? 'Rosa y morado' : 'Rojo'
  }
  return green > blue ? 'Verde' : 'Azul'
}

function galleryEntry(item) {
  const restaurantType = item.restaurantType || item.cuisine || 'Restaurante'
  return {
    ...item,
    restaurantType,
    colorFamily: colorFamily(item.color),
    searchable: normalize([item.name, item.description, item.style, restaurantType, item.gastronomy, item.collection].join(' ')),
  }
}

function getFilterValue(item, field) {
  return field === 'color' ? item.colorFamily : item[field]
}

function Thumbnail({ src, width, height, priority = false, waiting = false }) {
  const target = useRef(null)
  const [loaded, setLoaded] = useState(null)
  const [failed, setFailed] = useState(false)
  const stored = src?.startsWith('cv-storage:')
  useEffect(() => {
    if (!stored) return
    let current = true
    const load = () => import('../saas/media.js').then(({ hydrateMedia }) => hydrateMedia(src))
      .then(value => { if (current) setLoaded({ src, value }) })
    if (priority || !('IntersectionObserver' in window)) {
      load()
      return () => { current = false }
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      load()
    }, { rootMargin: '140px' })
    observer.observe(target.current)
    return () => { current = false; observer.disconnect() }
  }, [src, stored, priority])
  const resolved = stored ? loaded?.src === src && loaded.value : src
  const unavailable = !resolved || failed
  waiting ||= stored && loaded?.src !== src
  return (
    <span ref={target} className="graphic-catalogue-card__paper" data-loading={(waiting || !unavailable) || undefined}
      style={{ '--paper-ratio': width && height ? width / height : 0.76 }}>
      {unavailable ? !waiting && <LayoutTemplate size={23} strokeWidth={1.35} aria-hidden="true" /> :
        <img
          src={resolved}
          alt=""
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
          draggable={false}
          onLoad={(event) => event.currentTarget.parentElement.removeAttribute('data-loading')}
          onError={() => setFailed(true)}
        />}
    </span>
  )
}

function CustomThumbnail({ item, data, priority }) {
  const target = useRef(null)
  const [visible, setVisible] = useState(priority)
  useEffect(() => {
    if (visible) return
    if (!('IntersectionObserver' in window)) {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setVisible(true)
      observer.disconnect()
    }, { rootMargin: '140px' })
    observer.observe(target.current)
    return () => observer.disconnect()
  }, [visible])
  const { src, status } = useCustomGalleryImage(item, data, visible)
  return (
    <span className="graphic-catalogue-card__custom" ref={target}>
      <Thumbnail key={src || 'pending'} {...item.thumbnail} src={src} priority={priority}
        waiting={!src && (!visible || status === 'loading' || status === 'idle')} />
    </span>
  )
}

const GalleryCard = memo(function GalleryCard({ item, customData, active, activeLabel, favorite, priority, compact, onOpen, onPreview, onFavorite }) {
  return (
    <article className="graphic-catalogue-card" data-active={active || undefined}>
      <div className="graphic-catalogue-card__visual">
        <button className="graphic-catalogue-card__image" type="button"
          aria-label={compact ? `Abrir ${item.name} en el editor` : `Vista previa de ${item.name}`}
          onClick={() => (compact ? onOpen : onPreview)(item.id)}>
          {item.custom && !item.thumbnail?.src
            ? <CustomThumbnail item={item} data={customData} priority={priority} />
            : <Thumbnail {...item.thumbnail} priority={priority} />}
          {!compact && <span className="graphic-catalogue-card__view" aria-hidden="true"><Eye size={15} /> Vista previa</span>}
        </button>
      </div>
      <div className="graphic-catalogue-card__copy">
        <h3 title={item.name}>{item.name}</h3>
        {active && <span className="graphic-catalogue-card__status"><Check size={12} aria-hidden="true" /> {activeLabel}</span>}
      </div>
      <div className="graphic-catalogue-card__tools">
        {!compact && <button className="graphic-catalogue-card__action graphic-catalogue-card__touch-preview" type="button"
          aria-label={`Previsualizar ${item.name}`} title="Vista previa"
          onClick={() => onPreview(item.id)}><Eye size={16} aria-hidden="true" /></button>}
        <button className="graphic-catalogue-card__action graphic-catalogue-card__favorite" type="button"
          aria-label={`Favorito: ${item.name}`} title={favorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
          aria-pressed={favorite} onClick={() => onFavorite(item.id)}><Star size={17} aria-hidden="true" /></button>
        {!compact && onOpen && <button className="graphic-catalogue-card__action graphic-catalogue-card__open" type="button"
          aria-label={`Abrir ${item.name} en el editor`} title="Editar plantilla"
          onClick={() => onOpen(item.id)}><Pencil size={16} aria-hidden="true" /></button>}
      </div>
    </article>
  )
})

function NewDesignCard({ onOpen }) {
  return (
    <article className="graphic-catalogue-card graphic-catalogue-card--new">
      <button type="button" className="graphic-catalogue-card__new" onClick={() => onOpen('blank')}>
        <span className="graphic-catalogue-card__visual" aria-hidden="true">
          <span className="graphic-catalogue-card__blank-paper"><Plus size={26} strokeWidth={1.5} /></span>
        </span>
        <span className="graphic-catalogue-card__copy"><strong>Carta desde cero</strong></span>
      </button>
    </article>
  )
}

export default function GraphicGallery({ data, onChoose, onOpenEditor, onApply, compact = false }) {
  const tenant = useTenant()
  const catalogue = tenant?.catalogue
  const [savedView] = useState(() => compact ? null : readPreference('sessionStorage', returnKey, null))
  const [query, setQuery] = useState(savedView?.query || '')
  const [filters, setFilters] = useState(() => ({ ...emptyFilters, ...savedView?.filters }))
  const [page, setPage] = useState(savedView?.page || 0)
  const [previewId, setPreviewId] = useState(null)
  const [favorites, setFavorites] = useState(() => {
    const values = readPreference('localStorage', favoriteKey, [])
    return new Set(Array.isArray(values) ? values : [])
  })
  const restorePending = useRef(Boolean(savedView))
  const summary = useRef(null)
  const favoriteMatches = filters.favorites ? favorites : null
  const userGraphics = data.designEditor?.graphicTemplates
  const userBlocks = data.designEditor?.customTemplates
  const items = useMemo(() => {
    const remote = new Map((catalogue || []).map(item => [item.id, item]))
    const existing = graphicTemplateMetadata.flatMap(base => {
      const publishedBase = remote.get(base.id)
      if (publishedBase?.status === 'archived' || publishedBase?.versionId) return []
      return [galleryEntry({ ...base, ...publishedBase, thumbnail: publishedBase?.thumbnail || base.thumbnail })]
    })
    const published = [...remote.values()].filter(item => item.status === 'published' && item.versionId).map(galleryEntry)
    return [...getCustomGalleryItems(userGraphics, userBlocks).map(galleryEntry), ...published, ...existing]
  }, [userGraphics, userBlocks, catalogue])
  const options = useMemo(() => Object.fromEntries(filterFields.map(([field]) => [
    field,
    [...new Set(items.map((item) => getFilterValue(item, field)).filter(Boolean))].sort((left, right) => left.localeCompare(right, 'es')),
  ])), [items])
  const matching = useMemo(() => {
    const needle = normalize(query.trim())
    return items.filter((item) => item.searchable.includes(needle)
      && (!filters.personal || item.custom)
      && (!favoriteMatches || favoriteMatches.has(item.id))
      && filterFields.every(([field]) => !filters[field] || getFilterValue(item, field) === filters[field]))
  }, [items, query, filters, favoriteMatches])
  const pageSize = compact ? 8 : 24
  const lastPage = Math.max(0, Math.ceil(matching.length / pageSize) - 1)
  const index = Math.max(0, Math.min(page, lastPage))
  const visible = matching.slice(index * pageSize, (index + 1) * pageSize)
  const activeDocument = data.design?.graphicDocument || data.design?.document
  const activeId = activeDocument?.originId || activeDocument?.templateId || data.design?.templateId || 'gastronomic'
  const activeItem = items.find(({ id }) => id === activeId)
  const activeOnPage = visible.some(({ id }) => id === activeId)
  const previewItem = previewId && (items.find(({ id }) => id === previewId)
    || (previewId === activeId && activeDocument ? {
      id: activeId, name: activeDocument.name || 'Mi carta', restaurantType: 'Diseño propio',
      custom: true, source: activeDocument.version === 2 ? 'graphic' : 'blocks', document: activeDocument,
    } : null))
  const filtered = Boolean(query.trim() || Object.values(filters).some(Boolean))
  const actions = useRef(null)
  actions.current = { onChoose, onOpenEditor, activeId, compact, query, filters, index, favorites, items }

  useLayoutEffect(() => {
    if (!restorePending.current) return
    restorePending.current = false
    writePreference('sessionStorage', returnKey, null)
    if (Number.isFinite(savedView.scroll)) window.scrollTo({ top: savedView.scroll, behavior: 'instant' })
  }, [savedView])

  useEffect(() => {
    writePreference('localStorage', favoriteKey, [...favorites])
  }, [favorites])

  const openEditor = useCallback(async (id, useRecipe = false) => {
    const view = actions.current
    if (!view.compact) {
      writePreference('sessionStorage', returnKey, {
        query: view.query, filters: view.filters, page: view.index, scroll: window.scrollY,
      })
    }
    if (!view.compact && id !== 'blank' && id === view.activeId && view.onOpenEditor && !useRecipe) view.onOpenEditor()
    else {
      const remote = view.items.find(item => item.id === id && item.versionId)
      if (remote && view.compact) {
        try {
          const { loadRemoteTemplate } = await import('../saas/catalogue.js')
          const document = await loadRemoteTemplate(remote)
          if (!document) throw new Error()
          view.onChoose(id, document)
        } catch { toast.error('No se pudo abrir esta plantilla.') }
      } else view.onChoose?.(id)
    }
  }, [])

  const toggleFavorite = useCallback((id) => {
    const removing = actions.current.favorites.has(id)
    toast.info(removing ? 'Plantilla quitada de favoritos.' : 'Plantilla añadida a favoritos.')
    setFavorites((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  function setFilter(field, value) {
    setFilters((previous) => ({ ...previous, [field]: value }))
    setPage(0)
  }

  function clearFilters() {
    setQuery('')
    setFilters(emptyFilters)
    setPage(0)
  }

  function goToPage(next) {
    setPage(next)
    summary.current?.focus({ preventScroll: true })
    summary.current?.scrollIntoView({ block: 'center' })
  }

  return (
    <div className={`graphic-catalogue${compact ? ' graphic-catalogue--compact' : ''}`}>
      <div className="graphic-catalogue__controls">
        <label className="graphic-catalogue__search">
          <Search size={17} aria-hidden="true" />
          <input type="search" aria-label="Buscar plantillas gráficas" placeholder="Buscar por nombre" value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(0) }} />
        </label>
        <div className="graphic-catalogue__filters" role="group" aria-label="Filtrar plantillas">
          {filterFields.map(([field, label]) => (
            <span className="graphic-catalogue__select" key={field} data-selected={Boolean(filters[field])}>
              <select aria-label={label} value={filters[field]} onChange={(event) => setFilter(field, event.target.value)}>
                <option value="">{label}</option>
                {options[field].map((value) => <option key={value}>{value}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </span>
          ))}
          <button type="button" className="graphic-catalogue__filter" aria-pressed={filters.favorites}
            onClick={() => setFilter('favorites', !filters.favorites)}><Star size={15} aria-hidden="true" /> Favoritos</button>
          <button type="button" className="graphic-catalogue__filter" aria-pressed={filters.personal}
            onClick={() => setFilter('personal', !filters.personal)}><Folder size={15} aria-hidden="true" /> Personalizados</button>
        </div>
      </div>
      <div className="graphic-catalogue__results" ref={summary} tabIndex={-1}>
        <span role="status">{matching.length} {matching.length === 1 ? 'diseño' : 'diseños'}{filtered ? ` de ${items.length}` : ''}</span>
        {filtered && <button type="button" className="graphic-catalogue__clear" onClick={clearFilters}>Limpiar filtros</button>}
        {!compact && !activeOnPage && (activeItem || activeDocument) && <button type="button" className="graphic-catalogue__active" onClick={() => setPreviewId(activeId)}>
          <Check size={14} aria-hidden="true" /> {tenant ? 'Borrador' : 'Publicado'} <span>{activeItem?.name || activeDocument?.name || 'Mi carta'}</span>
        </button>}
      </div>
      {visible.length > 0 ? <div className="graphic-catalogue__grid">
        {!filtered && index === 0 && onChoose && <NewDesignCard onOpen={openEditor} />}
        {visible.map((item, position) => <GalleryCard key={item.id} item={item} customData={item.custom ? data : undefined}
          active={!compact && item.id === activeId} activeLabel={tenant ? 'Borrador' : 'Publicado'}
          favorite={favorites.has(item.id)} priority={position < (compact ? 2 : 4)}
          compact={compact} onOpen={onChoose ? openEditor : undefined} onPreview={setPreviewId} onFavorite={toggleFavorite} />)}
      </div> : <div className="graphic-catalogue__empty">
        <LayoutTemplate size={25} aria-hidden="true" />
        <h3>{filters.favorites && !favorites.size ? 'Todavía no tienes favoritos' : 'No encontramos diseños'}</h3>
        <p>{filters.favorites && !favorites.size ? 'Usa la estrella de una plantilla para guardarla aquí.' : 'Prueba con otro nombre o cambia los filtros.'}</p>
      </div>}
      {lastPage > 0 && <nav className="graphic-catalogue__pagination" aria-label="Páginas de la biblioteca">
        <button type="button" disabled={!index} onClick={() => goToPage(index - 1)} aria-label="Página anterior"><ArrowLeft size={17} aria-hidden="true" /></button>
        <span>{index + 1} de {lastPage + 1}</span>
        <button type="button" disabled={index === lastPage} onClick={() => goToPage(index + 1)} aria-label="Página siguiente"><ArrowRight size={17} aria-hidden="true" /></button>
      </nav>}
      {previewItem && <Suspense fallback={<div className="graphic-catalogue__preview-loading"><MenuLoading label="Abriendo vista previa" compact /></div>}>
        <GalleryPreview key={previewItem.id} item={previewItem} data={data} active={previewItem.id === activeId}
          draftOnly={Boolean(tenant)} onCustomize={onChoose ? (useRecipe) => openEditor(previewItem.id, useRecipe) : undefined}
          onApply={onApply} onClose={() => setPreviewId(null)} />
      </Suspense>}
    </div>
  )
}
