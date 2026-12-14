import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { PanelLoading, MenuLoading } from '../admin/LoadingSkeleton.jsx'
import { DESIGN_EDITOR_PATH } from '../app-routes.js'
import { PublicMenuAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import { hasLocalProductGuideVisit } from '../products/product-guide-preference.js'
import AccessPage, { AccountFrame } from './AccessPage.jsx'
import { db, firebaseEnabled } from './firebase.js'
import { useDocument, useSession } from './session.js'
import { TenantContext } from './TenantContext.js'
import { resolveEntitlements, toMillis } from './permissions.js'
import { useCloudDraft } from './drafts.js'
import { recordRestaurantProductGuideVisit } from './product-guide.js'
import { usePublicationState } from './publication-state.js'
import { loadRemoteTemplate, useRemoteCatalogue } from './catalogue.js'
import { hydrateMedia, releaseMedia } from './media.js'
import PublicOrdering from '../orders/PublicOrdering.jsx'

const PlatformAdmin = lazy(() => import('./admin/PlatformAdmin.jsx'))
const ThemeRenderer = lazy(() => import('../ThemeRenderer.jsx'))
const RestaurantPanel = lazy(() => import('../RestaurantPanel.jsx'))
const GraphicEditor = lazy(() => import('../graphic/GraphicEditor.jsx'))
const DesignEditor = lazy(() => import('../design/DesignEditor.jsx'))
const EditorShell = lazy(() => import('../admin/AdminEditorShell.jsx'))

function Loading({ publicMenu = false }) { return publicMenu ? <MenuLoading /> : <PanelLoading /> }

function PublicMenu({ slug, checkout }) {
  const result = useDocument(['publicMenus', slug])
  const raw = result.value?.data
  const [hydrated, setHydrated] = useState(null)
  useEffect(() => {
    if (!raw) return
    let current = true
    hydrateMedia(raw).then(data => { if (current) setHydrated(data) })
    return () => { current = false }
  }, [raw])
  if (result.loading) return <Loading publicMenu />
  if (!raw) return <AccountFrame title="Carta no disponible"><p>Consulta con el equipo del restaurante por su carta digital.</p></AccountFrame>
  return <PublicOrdering slug={slug} restaurant={raw.restaurant} checkout={checkout}>
    {ordering => !hydrated ? <Loading publicMenu /> : <Suspense fallback={<Loading publicMenu />}><PublicMenuAnalytics>
      <ThemeRenderer data={hydrated} {...ordering} />
    </PublicMenuAnalytics></Suspense>}
  </PublicOrdering>
}

function useAccessClock(restaurant) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const upcoming = [toMillis(restaurant.startsAt), toMillis(restaurant.endsAt)].filter(date => date > Date.now())
    const next = Math.min(...upcoming, Date.now() + 30_000)
    const timer = setTimeout(refresh, Math.max(10, next - Date.now() + 20))
    window.addEventListener('focus', refresh)
    return () => { clearTimeout(timer); window.removeEventListener('focus', refresh) }
  }, [restaurant.startsAt, restaurant.endsAt, now])
  return now
}

function Editor({ route, data, updateData, catalogue }) {
  const params = new URLSearchParams(window.location.search)
  const id = params.get('plantilla')
  const remote = catalogue.find(item => item.id === id && item.versionId)
  const [loaded, setLoaded] = useState(null)
  useEffect(() => {
    if (!remote) return
    let current = true
    loadRemoteTemplate(remote).then(value => { if (current) setLoaded({ id, value }) },
      () => { if (current) setLoaded({ id, error: true }) })
    return () => { current = false }
  }, [id, remote])
  if (remote && loaded?.id !== id) return <PanelLoading editor />
  if (remote && !loaded.value) return <AccountFrame title="Plantilla no disponible"><a className="saas-link" href="/panel?section=designs">Volver a Diseños y plantillas</a></AccountFrame>
  const source = remote ? { ...data, remoteDefinitions: { [id]: loaded.value } } : data
  return <EditorShell data={source}>
    {route.endsWith('/bloques') ? <DesignEditor data={source} updateData={updateData} /> :
      <GraphicEditor data={source} updateData={updateData} templateId={id} returnToGallery={params.get('desde') === 'biblioteca'} />}
  </EditorShell>
}

function Workspace({ restaurant, plan, route, session }) {
  const now = useAccessClock(restaurant)
  const entitlements = useMemo(() => resolveEntitlements(restaurant, plan, now), [restaurant, plan, now])
  const cloud = useCloudDraft(restaurant, entitlements.modules)
  const editor = route.startsWith(DESIGN_EDITOR_PATH)
  const catalogue = useRemoteCatalogue(entitlements.modules.has('designs') || entitlements.modules.has('editor'))
  const canCreateProducts = entitlements.modules.has('products')
  const menuPath = `/menu/${restaurant.slug}`
  const canPublish = ['editor', 'designs', 'qr'].some(id => entitlements.modules.has(id))
  const publication = usePublicationState(restaurant, cloud.publicationDraft, canPublish)
  const tenant = { ...cloud, ...publication, catalogue, restaurant, plan, entitlements, menuPath, canPublish, signOut: session.signOut }

  useEffect(() => {
    if (canCreateProducts && hasLocalProductGuideVisit(restaurant.id)) {
      recordRestaurantProductGuideVisit(db, restaurant.id).catch(() => { /* A later visit can retry the migration. */ })
    }
  }, [canCreateProducts, restaurant.id])

  if (editor && !entitlements.modules.has('editor')) return <AccountFrame title="Editor sin acceso" footer={<a className="saas-link" href="/panel?section=subscription">Consultar mi suscripción</a>}>
    <p>El editor visual no está habilitado para esta cuenta.</p>
  </AccountFrame>
  if (cloud.loading || editor && catalogue === null) return <PanelLoading editor={editor} />
  if (cloud.error) return <AccountFrame title="No pudimos cargar el borrador" footer={<a className="saas-link" href="/panel?section=subscription">Consultar mi suscripción</a>}><p>Revisa tu conexión y actualiza la página.</p></AccountFrame>
  return <TenantContext.Provider value={{ ...tenant, catalogue: catalogue || [] }}><Suspense fallback={<PanelLoading editor={editor} />}>
    {editor ? <Editor route={route} data={cloud.data} updateData={cloud.updateData} catalogue={catalogue} />
      : <RestaurantPanel data={cloud.data} updateData={cloud.updateData} />}
  </Suspense></TenantContext.Provider>
}

function RestaurantAccess({ id, route, session }) {
  const restaurant = useDocument(['restaurants', id])
  const member = useDocument(['restaurants', id, 'members', session.user.uid])
  const plan = useDocument(restaurant.value?.planId && ['plans', restaurant.value.planId])
  if (restaurant.loading || member.loading || plan.loading) return <Loading />
  if (!restaurant.value || !member.value?.active) return <AccountFrame title="Cuenta sin acceso" footer={<button type="button" className="saas-link" onClick={session.signOut}>Cerrar sesión</button>}>
    <p>Tu usuario no dispone de una membresía activa para este restaurante.</p>
  </AccountFrame>
  return <Workspace key={id} restaurant={restaurant.value} plan={plan.value} route={route} session={session} />
}

function SignedRoutes({ route }) {
  const session = useSession()
  const uid = session.verified && session.user.uid
  const profile = useDocument(uid && !session.platformAdmin && ['users', uid])
  const application = useDocument(uid && !session.platformAdmin && !profile.value?.restaurantId && ['applications', uid])
  const accessPage = route === '/acceso' || route === '/solicitar-acceso'
  const target = accessPage && (session.platformAdmin ? '/admin' : profile.value?.restaurantId ? '/panel' : null)

  useEffect(() => {
    if (target) window.location.replace(target)
  }, [target])
  useEffect(() => {
    if (!session.loading && !session.user) releaseMedia()
  }, [session.loading, session.user])

  if (session.loading || profile.loading || application.loading || target) return <Loading />
  if (session.error) return <AccountFrame title="Sesión no disponible"><p role="alert">{session.error}</p></AccountFrame>
  if (!session.verified) return <AccessPage session={session} requested={route === '/solicitar-acceso'} administrator={route === '/admin'} />
  if (route === '/admin') return session.platformAdmin
    ? <Suspense fallback={<Loading />}><PlatformAdmin session={session} onSignOut={session.signOut} /></Suspense>
    : <AccountFrame title="Acceso a la plataforma pendiente">
      <p>El correo de esta cuenta ya está verificado. Para entrar al panel central, CartaViva debe asignarle permisos administrativos.</p>
      <details className="saas-account__identity"><summary>Identificador de esta cuenta</summary><code>{session.user.uid}</code></details>
      <a className="saas-link" href="/acceso">Abrir mi cuenta</a>
      <button className="saas-link" type="button" onClick={session.signOut}>Cerrar sesión</button>
    </AccountFrame>
  if (session.platformAdmin) return <AccountFrame title="Administración de CartaViva"><a className="saas-link" href="/admin">Abrir panel central</a><button className="saas-link" type="button" onClick={session.signOut}>Cerrar sesión</button></AccountFrame>
  if (profile.error || application.error) return <AccountFrame title="No pudimos consultar tu cuenta">
    <p>El acceso a los datos de tu cuenta no está disponible en este momento.</p>
    <div className="saas-account__actions">
      <button className="saas-primary" type="button" onClick={() => window.location.reload()}>Volver a intentar</button>
      <button className="saas-link" type="button" onClick={session.signOut}>Cerrar sesión</button>
    </div>
  </AccountFrame>
  if (profile.value?.restaurantId) return <RestaurantAccess id={profile.value.restaurantId} route={route} session={session} />
  return <AccessPage session={session} application={application.value} requested />
}

export default function SaasApp({ route }) {
  if (!firebaseEnabled) return <AccountFrame title="Firebase por configurar"><p>Inicia CartaViva con los emuladores o configura un proyecto de Firebase para acceder a este panel.</p><a className="saas-link" href="/panel">Abrir la demo local</a></AccountFrame>
  const publicRoute = /^\/menu\/([a-z0-9-]{1,80})(\/checkout)?$/.exec(route)
  if (publicRoute) return <PublicMenu key={publicRoute[1]} slug={publicRoute[1]} checkout={Boolean(publicRoute[2])} />
  if (!route || ['/panel', '/acceso', '/solicitar-acceso', '/admin', DESIGN_EDITOR_PATH, `${DESIGN_EDITOR_PATH}/bloques`].includes(route)) {
    return <SignedRoutes route={route} />
  }
  return <AccountFrame title="Página no encontrada"><a className="saas-link" href="/panel">Volver al panel</a></AccountFrame>
}
