import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, CircleAlert, Plus, X } from 'lucide-react'
import { DESIGN_EDITOR_PATH } from './app-routes.js'
import AdminShell, { panelHref, panelSections } from './admin/AdminShell.jsx'
import AdminContextPanel from './admin/AdminContextPanel.jsx'
import AdminPreferences from './admin/AdminPreferences.jsx'
import { AdminDigitalMenu, MenuOperations } from './admin/AdminOverview.jsx'
import { notifyAdmin, useAdminActivity } from './admin/admin-activity.js'
import { AdminCategories, CategoryForm, DeleteDialog, RestaurantForm } from './admin/AdminSettings.jsx'
import useAdminPreference from './admin/useAdminPreference.js'
import useMenuQR from './admin/useMenuQR.js'
import { graphicSnapshot, storePublishedGraphic } from './graphic/graphic-publication.js'
import { findProductDependents, validateProduct } from './product-model.js'
import ProductInspector from './products/ProductInspector.jsx'
import ProductInventory from './products/ProductInventory.jsx'
import './admin/admin-tokens.css'
import './restaurant-panel.css'

const AnalyticsOverview = lazy(() => import('./admin/AnalyticsOverview.jsx'))
const GraphicGallery = lazy(() => import('./graphic/GraphicGallery.jsx'))
const BrandIdentity = lazy(() => import('./design/BrandIdentity.jsx'))
const ProductForm = lazy(() => import('./products/ProductForm.jsx'))

function openGalleryEditor(id) {
  const params = new URLSearchParams({ desde: 'biblioteca' })
  if (id) params.set('plantilla', id)
  window.location.assign(`${DESIGN_EDITOR_PATH}?${params}`)
}

function SectionLoading() {
  return <p className="admin-loading-summary" role="status">Cargando sección…</p>
}

const headings = {
  overview: 'Actividad y rendimiento de tu carta digital.',
  dishes: 'Administra los productos, sus precios y su disponibilidad.',
  categories: 'Agrupa los productos y cambia el orden de las categorías.',
  campaigns: 'Configura combos y programa ofertas para tu carta.',
  designs: 'Explora diseños editables con los productos de tu carta.',
  brand: 'Administra los recursos de marca que utilizas en tus diseños.',
  restaurant: 'Configura la información general que identifica a tu restaurante.',
  qr: 'Consulta la carta publicada y comparte su código QR.',
  settings: 'Personaliza cómo se abre el catálogo y el espacio que ocupan los paneles.',
}

class PanelError extends Error {}

function getRoute() {
  const params = new URLSearchParams(window.location.search)
  const value = params.get('section')
  const section = value === 'products' ? 'dishes' : value === 'combos' ? 'campaigns' : value
  const availability = params.get('availability')
  return {
    section: Object.hasOwn(headings, section) ? section : 'overview',
    availability: ['available', 'unavailable'].includes(availability) ? availability : '',
    query: params.get('q') || '',
  }
}

function getDependencyError(catalog, type, item) {
  const affected = type === 'dish' ? [item.id] : catalog.filter(({ categoryId }) => categoryId === item.id).map(({ id }) => id)
  const dropping = new Set(affected)
  const dependents = [...new Set(affected.flatMap((id) => findProductDependents(catalog, id).filter((product) => !dropping.has(product.id)).map((product) => product.name)))]
  return dependents.length ? `No puedes eliminarlo porque se usa en ${dependents.map((name) => `«${name}»`).join(', ')}. Actualiza primero esos combos o promociones.` : ''
}

export default function RestaurantPanel({ data, updateData }) {
  const [route, setRoute] = useState(getRoute)
  const [editor, setEditor] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [notice, setNotice] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [contextOpen, setContextOpen] = useState(false)
  const [query, setQuery] = useState(route.query)
  const activity = useAdminActivity()
  // The existing sidebar preference remains readable after renaming the product.
  const [sidebarCollapsed, setSidebarCollapsed] = useAdminPreference('menuqr:sidebar:collapsed', false, [true, false])
  const [contextCollapsed, setContextCollapsed] = useAdminPreference('cartaviva:context:collapsed', false, [true, false])
  const [view, setView] = useAdminPreference('cartaviva:catalog:view', 'grid', ['grid', 'table'])
  const closeContext = useCallback(() => setContextOpen(false), [])
  const heading = useRef(null)
  const restoreHeading = useRef(false)
  const deletingButton = useRef(null)
  const { section, availability } = route
  const { restaurant, categories, dishes } = data
  const inProducts = section === 'dishes' || section === 'campaigns'
  const qr = useMenuQR((type, text) => setNotice({ type, text }))
  const focusPageHeading = useCallback((node) => {
    if (!node || !restoreHeading.current) return
    restoreHeading.current = false
    node.focus({ preventScroll: true })
    node.scrollIntoView({ block: 'nearest' })
  }, [])
  const overviewHeading = useCallback((node) => {
    heading.current = node
    focusPageHeading(node)
  }, [focusPageHeading])

  useEffect(() => {
    const pop = () => {
      restoreHeading.current = true
      const next = getRoute()
      setRoute(next)
      setEditor(null)
      setDeleteTarget(null)
      setNotice(null)
      setSelectedId(null)
      setQuery(next.query)
      setContextOpen(false)
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])

  useEffect(() => {
    if (editor?.initialFocus) restoreHeading.current = false
    else focusPageHeading(heading.current)
  }, [route, editor, focusPageHeading])

  function navigate(next, filter = '', search = '') {
    if (next === section && filter === availability && !editor) return
    const target = new URL(panelHref(next), window.location.origin)
    if (filter) target.searchParams.set('availability', filter)
    if (search) target.searchParams.set('q', search)
    if (next !== section || filter !== availability) window.history.pushState(null, '', target.pathname + target.search)
    window.scrollTo(0, 0)
    restoreHeading.current = true
    setRoute({ section: next, availability: filter })
    setEditor(null)
    setNotice(null)
    setContextOpen(false)
    setSelectedId(null)
    setQuery(search)
  }

  function selectDish(dish) {
    setSelectedId(dish.id)
    if (contextCollapsed) setContextCollapsed(false)
    setContextOpen(true)
  }

  const save = useCallback((updater, message) => {
    let issue = ''
    const saved = updateData((current) => {
      try { return updater(current) }
      catch (error) {
        if (error instanceof PanelError) issue = error.message
        throw error
      }
    })
    setNotice(saved ? { type: 'success', text: message } : {
      type: 'error', text: issue || 'No se pudo guardar el cambio. Revisa si el navegador tiene espacio disponible y vuelve a intentarlo.',
    })
    if (saved) notifyAdmin(message)
    return saved
  }, [updateData])

  const applyGalleryTemplate = useCallback((document) => save(
    (current) => storePublishedGraphic(current, graphicSnapshot(document, current.dishes)),
    'Plantilla aplicada. La carta publicada se ha actualizado.',
  ), [save])

  function openEditor(item = null, initialFocus) {
    restoreHeading.current = true
    setEditor({ item, initialFocus })
    setNotice(null)
    setContextOpen(false)
  }

  function createProduct(type = 'simple') {
    if (!categories.length) {
      navigate('categories')
      openEditor()
      return
    }
    if (!inProducts) navigate('dishes')
    restoreHeading.current = true
    setEditor({ item: null, initialType: type })
    setNotice(null)
    setContextOpen(false)
  }

  function closeEditor() {
    restoreHeading.current = true
    setEditor(null)
    setNotice(null)
  }

  function saveItem(item) {
    const editing = Boolean(editor.item)
    const collection = inProducts ? 'dishes' : 'categories'
    const noun = inProducts ? 'Producto guardado.' : 'Categoría guardada.'
    const saved = save((current) => {
      if (editing && !current[collection].some(({ id }) => id === item.id)) throw new PanelError('Este registro ya no está disponible para editar.')
      if (inProducts) {
        const error = validateProduct(item, current.dishes)
        if (error) throw new PanelError(error)
        if (!current.categories.some(({ id }) => id === item.categoryId)) throw new PanelError('La categoría ya no está disponible. Elige otra categoría.')
      } else if (current.categories.some(({ id, name }) => id !== item.id && name.localeCompare(item.name, 'es', { sensitivity: 'base' }) === 0)) {
        throw new PanelError('Ya existe una categoría con ese nombre.')
      }
      return {
        ...current, [collection]: editing ? current[collection].map((entry) => entry.id === item.id ? item : entry) : [...current[collection], item],
      }
    }, noun)
    if (saved) {
      restoreHeading.current = true
      setEditor(null)
    }
  }

  function toggleDish(dish) {
    return save((current) => {
      if (!current.dishes.some(({ id }) => id === dish.id)) throw new PanelError('El producto ya no está en el catálogo.')
      return { ...current, dishes: current.dishes.map((item) => item.id === dish.id ? { ...item, available: item.available === false } : item) }
    }, `Estado de «${dish.name}» actualizado.`)
  }

  function bulkAvailability(ids, available) {
    const selection = new Set(ids)
    if (!selection.size) return false
    return save((current) => ({ ...current, dishes: current.dishes.map((dish) => selection.has(dish.id) ? { ...dish, available } : dish) }),
      selection.size === 1 ? 'Disponibilidad actualizada.' : `Disponibilidad actualizada para ${selection.size} productos.`)
  }

  function quickPrice(dish, price) {
    return save((current) => {
      const product = current.dishes.find(({ id }) => id === dish.id)
      if (!product || !['simple', 'combo'].includes(product.type || 'simple')) throw new PanelError('Abre el editor del producto para cambiar sus precios.')
      if (!Number.isInteger(price) || price < 1 || price > 99999999) throw new PanelError('Ingresa un precio mayor que cero en pesos colombianos, sin decimales.')
      if (product.type !== 'combo' && product.promoPrice != null && price <= product.promoPrice) {
        throw new PanelError('El precio normal debe ser mayor que el precio promocional. Ajusta ambos en el editor del producto.')
      }
      return { ...current, dishes: current.dishes.map((item) => item.id === dish.id ? { ...item, price } : item) }
    }, `Precio de «${dish.name}» actualizado.`)
  }

  function reorderCategory(id, destination) {
    if (id === destination || !destination) return
    save((current) => {
      const from = current.categories.findIndex((category) => category.id === id)
      const to = current.categories.findIndex((category) => category.id === destination)
      if (from < 0 || to < 0) throw new PanelError('La lista de categorías cambió. Intenta moverla de nuevo.')
      const ordered = [...current.categories]
      const [category] = ordered.splice(from, 1)
      ordered.splice(to, 0, category)
      return { ...current, categories: ordered }
    }, 'Orden de categorías actualizado.')
  }

  function confirmDelete(type, item) {
    const error = getDependencyError(dishes, type, item)
    if (error) {
      setNotice({ type: 'error', text: error })
      return
    }
    deletingButton.current = document.activeElement
    setDeleteTarget({ type, item })
  }

  function cancelDelete() {
    setDeleteTarget(null)
    requestAnimationFrame(() => (deletingButton.current?.isConnected ? deletingButton.current : heading.current)?.focus({ preventScroll: true }))
  }

  function deleteItem() {
    const { type, item } = deleteTarget
    const isDish = type === 'dish'
    save((current) => {
      const error = getDependencyError(current.dishes, type, item)
      if (error) throw new PanelError(error)
      return isDish
        ? { ...current, dishes: current.dishes.filter(({ id }) => id !== item.id) }
        : { ...current, categories: current.categories.filter(({ id }) => id !== item.id), dishes: current.dishes.filter(({ categoryId }) => categoryId !== item.id) }
    }, isDish ? 'Producto eliminado de la carta.' : 'Categoría eliminada de la carta.')
    setDeleteTarget(null)
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }))
  }

  const newLabels = { simple: 'Nuevo producto', variant: 'Nuevo producto', combo: 'Nuevo combo', promotion: 'Nueva promoción' }
  const editorHeading = inProducts ? editor?.item ? 'Editar producto' : newLabels[editor?.initialType || 'simple'] : editor?.item ? 'Editar categoría' : 'Nueva categoría'
  const title = editor ? editorHeading : panelSections[section].title
  const qrProps = { ...qr, openSection: () => navigate('qr') }
  const deleteCount = deleteTarget?.type === 'category' ? dishes.filter(({ categoryId }) => categoryId === deleteTarget.item.id).length : 0
  const inspectable = section === 'campaigns' ? dishes.filter(({ type }) => type === 'combo' || type === 'promotion') : dishes
  const selectedDish = inspectable.find(({ id }) => id === selectedId)
    || inspectable.reduce((first, dish) => !first || dish.name.localeCompare(first.name, 'es') < 0 ? dish : first, null)
  const hasContext = inProducts && !editor
  const layout = `admin-board${hasContext ? ' admin-board-context' : ''}${contextCollapsed ? ' admin-board-context-collapsed' : ''}`

  return <AdminShell restaurant={restaurant} section={section} editing={Boolean(editor)} onNavigate={navigate}
    collapsed={sidebarCollapsed} setCollapsed={setSidebarCollapsed} query={query} onQueryChange={setQuery} activity={activity}
    onSearch={() => { if (section !== 'dishes' || editor) navigate('dishes', '', query) }}>
    <div className={`admin-content admin-content-${section} ${layout}`}>
      <div className="admin-main-column">
      {editor && <button className="rp-back" type="button" onClick={closeEditor}><ArrowLeft size={17} aria-hidden="true" />Volver a {panelSections[section].title.toLocaleLowerCase('es')}</button>}
      {section !== 'overview' && <header className="admin-page-header">
        <div><h1 ref={heading} tabIndex={-1}>{title}</h1>{!editor && <p>{headings[section]}</p>}</div>
        {!editor && section === 'dishes' && <div className="admin-page-actions">
          <button type="button" className="rp-button rp-primary" onClick={() => createProduct()}><Plus size={18} aria-hidden="true" /> Nuevo producto</button>
        </div>}
        {!editor && section === 'categories' && <button type="button" className="rp-button rp-primary" onClick={() => openEditor()}>
          <Plus size={18} aria-hidden="true" /> Nueva categoría
        </button>}
      </header>}

      {notice && <div className={`rp-notice rp-notice-${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
        {notice.type === 'error' ? <CircleAlert size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}
        <span>{notice.text}</span><button type="button" className="rp-icon-button" onClick={() => setNotice(null)} aria-label="Cerrar mensaje"><X size={17} aria-hidden="true" /></button>
      </div>}

      {section === 'overview' && <Suspense fallback={<p className="admin-loading-summary" role="status">Cargando el resumen…</p>}>
        <AnalyticsOverview data={data} heading={overviewHeading}>
          <MenuOperations data={data} qr={qrProps} onNavigate={navigate} />
        </AnalyticsOverview>
      </Suspense>}
      {inProducts && <div hidden={Boolean(editor)}><ProductInventory key={`${section}:${availability}`} dishes={dishes} categories={categories}
        mode={section === 'campaigns' ? 'campaigns' : 'products'} initialAvailability={availability} onCreate={createProduct}
        query={query} onQueryChange={setQuery} view={view} onViewChange={setView} selectedId={selectedDish?.id} onSelect={selectDish}
        onEdit={openEditor} onDelete={(dish) => confirmDelete('dish', dish)} onToggle={toggleDish} onBulkAvailability={bulkAvailability} onQuickPrice={quickPrice} /></div>}
      {inProducts && editor && <Suspense fallback={<SectionLoading />}>
        <ProductForm dish={editor.item} categories={categories} products={dishes} menuData={data} initialType={editor.initialType} initialFocus={editor.initialFocus} onCancel={closeEditor} onSave={saveItem} />
      </Suspense>}
      {section === 'categories' && (editor ? <CategoryForm category={editor.item} categories={categories} onCancel={closeEditor} onSave={saveItem} /> :
        <AdminCategories categories={categories} dishes={dishes} onReorder={reorderCategory} onEdit={openEditor} onDelete={(category) => confirmDelete('category', category)} onCreate={() => openEditor()} />)}
      {section === 'designs' && <Suspense fallback={<SectionLoading />}>
        <GraphicGallery data={data} onOpenEditor={openGalleryEditor} onChoose={openGalleryEditor} onApply={applyGalleryTemplate} />
      </Suspense>}
      {section === 'brand' && <Suspense fallback={<SectionLoading />}><BrandIdentity data={data} save={save} /></Suspense>}
      {section === 'restaurant' && <RestaurantForm restaurant={restaurant} onSave={(next) => save((current) => ({ ...current, restaurant: next }), 'Datos del restaurante guardados.')} />}
      {section === 'qr' && <AdminDigitalMenu data={data} qr={qrProps} onNavigate={navigate} />}
      {section === 'settings' && <AdminPreferences view={view} setView={setView} sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed}
        contextCollapsed={contextCollapsed} setContextCollapsed={setContextCollapsed} />}
      </div>
      {hasContext && <AdminContextPanel key={section} title="Detalle del producto"
        collapsed={contextCollapsed} onCollapse={() => setContextCollapsed(!contextCollapsed)} mobileOpen={contextOpen} onMobileClose={closeContext}>
        <ProductInspector key={selectedDish?.id} dish={selectedDish} dishes={dishes} categories={categories} onEdit={openEditor} onToggle={toggleDish} onQuickPrice={quickPrice} />
      </AdminContextPanel>}
    </div>
    {deleteTarget && <DeleteDialog target={deleteTarget} count={deleteCount} onCancel={cancelDelete} onConfirm={deleteItem} />}
  </AdminShell>
}
