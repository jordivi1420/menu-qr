import { notifyToast } from './ui/toast-store.js'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, FileUp, Plus } from 'lucide-react'
import { DESIGN_EDITOR_PATH } from './app-routes.js'
import AdminShell, { panelHref, panelSections } from './admin/AdminShell.jsx'
import { GallerySkeleton, OverviewSkeleton, SectionSkeleton } from './admin/LoadingSkeleton.jsx'
import AdminContextPanel from './admin/AdminContextPanel.jsx'
import AdminPreferences from './admin/AdminPreferences.jsx'
import { AdminDigitalMenu, MenuOperations } from './admin/AdminOverview.jsx'
import { notifyAdmin, useAdminActivity } from './admin/admin-activity.js'
import { AdminCategories, CategoryDialog, DeleteDialog } from './admin/AdminSettings.jsx'
import useAdminPreference from './admin/useAdminPreference.js'
import useMenuQR from './admin/useMenuQR.js'
import { graphicSnapshot, storePublishedGraphic } from './graphic/graphic-publication.js'
import { getCustomGraphics, isGraphicDocument } from './graphic/graphic-model.js'
import { newId } from './menu-data.js'
import { findProductDependents, validateProduct } from './product-model.js'
import ProductInspector from './products/ProductInspector.jsx'
import ProductInventory from './products/ProductInventory.jsx'
import './admin/admin-tokens.css'
import './restaurant-panel.css'
import { useTenant } from './saas/TenantContext.js'
import { canOpenSection } from './saas/permissions.js'
import { samePublicDesign } from './saas/publication-design.js'

const AnalyticsOverview = lazy(() => import('./admin/AnalyticsOverview.jsx'))
const GraphicGallery = lazy(() => import('./graphic/GraphicGallery.jsx'))
const PdfImportDialog = lazy(() => import('./graphic/PdfImportDialog.jsx'))
const BrandIdentity = lazy(() => import('./design/BrandIdentity.jsx'))
const RestaurantProfileSettings = lazy(() => import('./admin/RestaurantProfileSettings.jsx'))
const ProductForm = lazy(() => import('./products/ProductForm.jsx'))
const RestaurantOrders = lazy(() => import('./orders/RestaurantOrders.jsx'))
const Subscription = lazy(() => import('./saas/Subscription.jsx'))
const DraftNotice = lazy(() => import('./saas/DraftNotice.jsx'))
const PublishMenuButton = lazy(() => import('./saas/DraftNotice.jsx').then(module => ({ default: module.PublishMenuButton })))

function openGalleryEditor(id) {
  const params = new URLSearchParams({ desde: 'biblioteca' })
  if (id) params.set('plantilla', id)
  window.location.assign(`${DESIGN_EDITOR_PATH}?${params}`)
}

const headings = {
  overview: 'Actividad y rendimiento de tu carta digital.',
  orders: 'Gestiona los pedidos de las mesas y el estado de cada pago.',
  dishes: 'Administra los productos, sus precios y su disponibilidad.',
  categories: 'Agrupa los productos y cambia el orden de las categorías.',
  campaigns: 'Configura combos y programa ofertas para tu carta.',
  designs: 'Explora diseños editables con los productos de tu carta.',
  brand: 'Administra los recursos de marca que utilizas en tus diseños.',
  restaurant: 'Personaliza cómo se identifica tu restaurante en la carta digital.',
  qr: 'Consulta la carta publicada y comparte su código QR.',
  settings: 'Personaliza cómo se abre el catálogo y el espacio que ocupan los paneles.',
  subscription: 'Consulta tu plan, vigencia y pagos.',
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
  const tenant = useTenant()
  const [route, setRoute] = useState(getRoute)
  const [editor, setEditor] = useState(null)
  const [pdfImport, setPdfImport] = useState(false)
  const pdfImportButton = useRef(null)
  const [categoryDialog, setCategoryDialog] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [contextOpen, setContextOpen] = useState(false)
  const [query, setQuery] = useState(route.query)
  const activity = useAdminActivity()
  const [contextCollapsed, setContextCollapsed] = useAdminPreference('cartaviva:context:collapsed', false, [true, false])
  const [view, setView] = useAdminPreference('cartaviva:catalog:view', 'grid', ['grid', 'table'])
  const closeContext = useCallback(() => setContextOpen(false), [])
  const heading = useRef(null)
  const restoreHeading = useRef(false)
  const deletingButton = useRef(null)
  const { availability } = route
  const section = tenant ? canOpenSection(route.section, tenant.entitlements.modules) ? route.section : 'subscription'
    : ['subscription', 'orders'].includes(route.section) ? 'overview' : route.section
  const { restaurant, categories, dishes } = data
  const inProducts = section === 'dishes' || section === 'campaigns'
  const visibleTypes = tenant ? [
    ...(tenant.entitlements.modules.has('products') ? ['simple', 'variant', 'combo'] : []),
    ...(tenant.entitlements.modules.has('promotions') ? ['promotion'] : []),
  ] : undefined
  const qr = useMenuQR((type, text) => notifyToast({ type, text }), tenant?.menuPath)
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
      setCategoryDialog(null)
      setDeleteTarget(null)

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

  useEffect(() => {
    if (!tenant || route.section === section) return
    setEditor(null)
    setCategoryDialog(null)
    setDeleteTarget(null)
    setSelectedId(null)
    setContextOpen(false)
  }, [route.section, section, tenant?.restaurant.id])

  function navigate(next, filter = '', search = '') {
    if (tenant && !canOpenSection(next, tenant.entitlements.modules)) return
    if (next === section && filter === availability && !editor) return
    const target = new URL(panelHref(next), window.location.origin)
    if (filter) target.searchParams.set('availability', filter)
    if (search) target.searchParams.set('q', search)
    if (next !== section || filter !== availability) window.history.pushState(null, '', target.pathname + target.search)
    window.scrollTo(0, 0)
    restoreHeading.current = true
    setRoute({ section: next, availability: filter })
    setEditor(null)
    setCategoryDialog(null)

    setContextOpen(false)
    setSelectedId(null)
    setQuery(search)
  }

  function selectDish(dish) {
    setSelectedId(dish.id)
    if (contextCollapsed) setContextCollapsed(false)
    setContextOpen(true)
  }

  const save = useCallback((updater, message, options) => {
    let issue = ''
    const saved = updateData((current) => {
      try { return updater(current) }
      catch (error) {
        if (error instanceof PanelError) issue = error.message
        throw error
      }
    }, options)
    function notify(result) {
      if (result) {
        if (!options?.inlineFeedback) notifyToast({ type: 'success', text: message })
        notifyAdmin(message)
      } else {
        if (options?.waitForCommit) throw new Error(issue || options.failureMessage || 'No se pudo guardar el producto. Vuelve a intentarlo.')
        notifyToast({ type: 'error', text: issue || 'No se pudo guardar el cambio. Revisa si el navegador tiene espacio disponible y vuelve a intentarlo.' })
      }
      return result
    }
    return saved instanceof Promise ? saved.then(notify) : notify(saved)
  }, [updateData])

  const applyGalleryTemplate = useCallback((document) => save(
    (current) => storePublishedGraphic(current, graphicSnapshot(document, current.dishes)),
    tenant ? 'Plantilla aplicada al borrador. Publica la carta para mostrarla.' : 'Plantilla aplicada. La carta publicada se ha actualizado.',
  ), [save, Boolean(tenant)])

  async function savePdfImport({ document, thumbnail }) {
    const id = `pdf-${newId()}`
    const graphicDraft = { ...document, originId: id }
    const record = { id, name: document.name, document: graphicDraft, thumbnail }
    const saved = await updateData(current => {
      const previous = current.designEditor?.graphicDraft
      const published = current.design?.graphicDocument
      const templates = getCustomGraphics(current)
      const matches = candidate => samePublicDesign({ graphicDocument: previous }, { graphicDocument: candidate })
      if (isGraphicDocument(previous) && !matches(published) && !templates.some(item => matches(item.document))) {
        const name = `Borrador anterior · ${previous.name || 'Carta'}`.slice(0, 65)
        templates.unshift({ id: `personal-${newId()}`, name, document: { ...previous, name } })
      }
      return { ...current, designEditor: { ...current.designEditor, graphicDraft, graphicTemplates: [record, ...templates] } }
    }, { waitForCommit: true })
    if (!saved) throw new Error('No pudimos guardar el diseño. Revisa el espacio disponible o tus permisos de edición.')
    openGalleryEditor()
  }

  function openEditor(item = null, initialFocus) {
    restoreHeading.current = true
    setEditor({ item, initialFocus })

    setContextOpen(false)
  }

  function createProduct(type = 'simple') {
    if (visibleTypes && !visibleTypes.includes(type)) return
    if (!inProducts) navigate('dishes')
    restoreHeading.current = true
    setEditor({ item: null, initialType: type })

    setContextOpen(false)
  }

  function closeEditor() {
    restoreHeading.current = true
    setEditor(null)

  }

  function saveCategory(item, editing = false) {
    return save((current) => {
      if (editing && !current.categories.some(({ id }) => id === item.id)) throw new PanelError('Esta categoría ya no está disponible.')
      if (current.categories.some(({ id, name }) => id !== item.id && name.localeCompare(item.name, 'es', { sensitivity: 'base' }) === 0)) {
        throw new PanelError('Ya existe una categoría con ese nombre.')
      }
      return { ...current, categories: editing ? current.categories.map((entry) => entry.id === item.id ? item : entry) : [...current.categories, item] }
    }, 'Categoría guardada.')
  }

  async function saveItem(item) {
    const editing = Boolean(editor.item)
    const saved = await save((current) => {
      if (editing && !current.dishes.some(({ id }) => id === item.id)) throw new PanelError('Este registro ya no está disponible para editar.')
      const error = validateProduct(item, current.dishes)
      if (error) throw new PanelError(error)
      if (!current.categories.some(({ id }) => id === item.categoryId)) throw new PanelError('La categoría ya no está disponible. Elige otra categoría.')
      return {
        ...current, dishes: editing ? current.dishes.map((entry) => entry.id === item.id ? item : entry) : [...current.dishes, item],
      }
    }, 'Producto guardado.', { waitForCommit: true })
    if (saved) {
      restoreHeading.current = true
      setEditor((current) => current === editor ? null : current)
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
      notifyToast({ type: 'error', text: error })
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
  const editorHeading = editor?.item ? 'Editar producto' : newLabels[editor?.initialType || 'simple']
  const title = editor ? editorHeading : panelSections[section].title
  const qrProps = { ...qr, openSection: () => navigate('qr') }
  const deleteCount = deleteTarget?.type === 'category' ? dishes.filter(({ categoryId }) => categoryId === deleteTarget.item.id).length : 0
  const inspectable = dishes.filter(({ type }) => (section !== 'campaigns' || type === 'combo' || type === 'promotion')
    && (!visibleTypes || visibleTypes.includes(type || 'simple')))
  const selectedDish = inspectable.find(({ id }) => id === selectedId)
    || inspectable.reduce((first, dish) => !first || dish.name.localeCompare(first.name, 'es') < 0 ? dish : first, null)
  const hasContext = inProducts && !editor
  const publicationInHeader = tenant?.canPublish && !editor && ['designs', 'restaurant', 'qr'].includes(section)
  const canImportPdf = !editor && section === 'designs' && (!tenant || tenant.entitlements.modules.has('editor'))
  const layout = `admin-board${hasContext ? ' admin-board-context' : ''}${contextCollapsed ? ' admin-board-context-collapsed' : ''}`

  return <AdminShell restaurant={restaurant} section={section} editing={Boolean(editor)} onNavigate={navigate}
    query={query} onQueryChange={setQuery} activity={tenant ? [] : activity}
    onSearch={() => { if (section !== 'dishes' || editor) navigate('dishes', '', query) }}>
    <div className={`admin-content admin-content-${section} ${layout}${inProducts && editor ? ' admin-content-product-editor' : ''}`}>
      <div className="admin-main-column">
      {tenant && section !== 'subscription' && section !== 'brand' && !editor && <Suspense fallback={null}><DraftNotice publicationInHeader={publicationInHeader} /></Suspense>}
      {editor && <button className="rp-back" type="button" onClick={closeEditor}><ArrowLeft size={17} aria-hidden="true" />Volver a {panelSections[section].title.toLocaleLowerCase('es')}</button>}
      {!['overview', 'brand', 'restaurant'].includes(section) && <header className="admin-page-header">
        <div><h1 ref={heading} tabIndex={-1}>{title}</h1>{!editor && <p>{headings[section]}</p>}</div>
        {!editor && section === 'dishes' && <div className="admin-page-actions">
          <button type="button" className="rp-button rp-primary" onClick={() => createProduct()}><Plus size={18} aria-hidden="true" /> Nuevo producto</button>
        </div>}
        {!editor && section === 'categories' && <button type="button" className="rp-button rp-primary" onClick={() => setCategoryDialog({ item: null })}>
          <Plus size={18} aria-hidden="true" /> Nueva categoría
        </button>}
        {(canImportPdf || publicationInHeader) && <div className="admin-page-actions">
          {canImportPdf && <button ref={pdfImportButton} className="rp-button rp-secondary" type="button" aria-haspopup="dialog" onClick={() => setPdfImport(true)}>
            <FileUp size={17} aria-hidden="true" /> Importar PDF
          </button>}
          {publicationInHeader && <Suspense fallback={null}><PublishMenuButton /></Suspense>}
        </div>}
      </header>}

      {section === 'overview' && <Suspense fallback={<OverviewSkeleton />}>
        <AnalyticsOverview data={data} heading={overviewHeading}>
          <MenuOperations data={data} qr={qrProps} onNavigate={navigate} />
        </AnalyticsOverview>
      </Suspense>}
      {inProducts && <div hidden={Boolean(editor)}><ProductInventory key={`${section}:${availability}`} dishes={dishes} categories={categories}
        mode={section === 'campaigns' ? 'campaigns' : 'products'} visibleTypes={visibleTypes} initialAvailability={availability} onCreate={createProduct}
        query={query} onQueryChange={setQuery} view={view} onViewChange={setView} selectedId={selectedDish?.id} onSelect={selectDish}
        onEdit={openEditor} onDelete={(dish) => confirmDelete('dish', dish)} onToggle={toggleDish} onBulkAvailability={bulkAvailability} onQuickPrice={quickPrice} /></div>}
      {inProducts && editor && <Suspense fallback={<SectionSkeleton />}>
        <ProductForm dish={editor.item} categories={categories} products={dishes} menuData={data} allowedTypes={visibleTypes} initialType={editor.initialType} initialFocus={editor.initialFocus} onCancel={closeEditor} onSave={saveItem}
          onSaveCategory={!tenant || tenant.entitlements.modules.has('categories') ? saveCategory : undefined} />
      </Suspense>}
      {section === 'orders' && <Suspense fallback={<SectionSkeleton />}><RestaurantOrders restaurantId={tenant.restaurant.id} /></Suspense>}
      {section === 'categories' && <AdminCategories categories={categories} dishes={dishes} onReorder={reorderCategory}
        onEdit={(item) => setCategoryDialog({ item })} onDelete={(category) => confirmDelete('category', category)} onCreate={() => setCategoryDialog({ item: null })} />}
      {section === 'designs' && <Suspense fallback={<GallerySkeleton />}>
        <GraphicGallery data={data} onOpenEditor={tenant && !tenant.entitlements.modules.has('editor') ? undefined : openGalleryEditor}
          onChoose={tenant && !tenant.entitlements.modules.has('editor') ? undefined : openGalleryEditor} onApply={applyGalleryTemplate} />
      </Suspense>}
      {canImportPdf && pdfImport && <Suspense fallback={null}>
        <PdfImportDialog data={data} onImport={savePdfImport} onClose={() => {
          setPdfImport(false)
          requestAnimationFrame(() => pdfImportButton.current?.focus())
        }} />
      </Suspense>}
      {section === 'brand' && <Suspense fallback={<SectionSkeleton />}><BrandIdentity data={data} save={save}
        canApply={!tenant || tenant.entitlements.modules.has('editor')} headingRef={overviewHeading} /></Suspense>}
      {section === 'restaurant' && <Suspense fallback={<SectionSkeleton />}>
        <RestaurantProfileSettings data={data} save={save} title={title} description={headings.restaurant} headingRef={overviewHeading}
          brandHref={!tenant || canOpenSection('brand', tenant.entitlements.modules) ? panelHref('brand') : null}
          onOpenBrand={() => navigate('brand')}
          publicationAction={publicationInHeader ? <Suspense fallback={null}><PublishMenuButton /></Suspense> : null} />
      </Suspense>}
      {section === 'qr' && <AdminDigitalMenu data={data} qr={qrProps} onNavigate={navigate} />}
      {tenant && section === 'subscription' && <Suspense fallback={<SectionSkeleton />}><Subscription /></Suspense>}
      {section === 'settings' && <AdminPreferences view={view} setView={setView}
        contextCollapsed={contextCollapsed} setContextCollapsed={setContextCollapsed} />}
      </div>
      {hasContext && <AdminContextPanel key={section} title="Detalle del producto"
        collapsed={contextCollapsed} onCollapse={() => setContextCollapsed(!contextCollapsed)} mobileOpen={contextOpen} onMobileClose={closeContext}>
        <ProductInspector key={selectedDish?.id} dish={selectedDish} dishes={dishes} categories={categories} onEdit={openEditor} onToggle={toggleDish} onQuickPrice={quickPrice} />
      </AdminContextPanel>}
    </div>
    {categoryDialog && <CategoryDialog category={categoryDialog.item} categories={categories} onCancel={() => setCategoryDialog(null)}
      onSave={(item) => {
        if (!saveCategory(item, Boolean(categoryDialog.item))) return false
        setCategoryDialog(null)
        return true
      }} />}
    {deleteTarget && <DeleteDialog target={deleteTarget} count={deleteCount} onCancel={cancelDelete} onConfirm={deleteItem} />}
  </AdminShell>
}
