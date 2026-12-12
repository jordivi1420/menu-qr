import { lazy, Suspense, useEffect, useState } from 'react'
import { Building2, ClipboardList, CreditCard, History, LayoutDashboard, LogOut, Palette, PanelsTopLeft, Tag } from 'lucide-react'
import BrandLogo from '../../admin/BrandLogo.jsx'
import '../../admin/admin-tokens.css'
import { ApplicationsAdmin, OverviewAdmin, PlansAdmin } from './AccessAdmin.jsx'
import { ActivityAdmin, PaymentsAdmin, RestaurantAdminDetail, RestaurantsAdmin } from './AccountsAdmin.jsx'
import { Button, ErrorNotice, Loading } from './AdminControls.jsx'
import { loadAdminPlans, useAdminData } from './admin-data.js'
import './platform-admin.css'

const TemplatesAdmin = lazy(() => import('./TemplatesAdmin.jsx'))
const sections = {
  overview: ['Resumen', LayoutDashboard],
  applications: ['Solicitudes de acceso', ClipboardList],
  restaurants: ['Restaurantes', Building2],
  plans: ['Planes y módulos', Tag],
  subscriptions: ['Suscripciones', PanelsTopLeft],
  payments: ['Pagos', CreditCard],
  templates: ['Plantillas de CartaViva', Palette],
  activity: ['Actividad administrativa', History],
}

function readLocation() {
  const query = new URLSearchParams(window.location.search)
  const selected = query.get('section')
  return {
    section: Object.hasOwn(sections, selected) ? selected : 'overview',
    options: Object.fromEntries([...query.entries()].filter(([key]) => key !== 'section')),
  }
}

function urlFor(section, options = {}) {
  const query = new URLSearchParams({ section })
  for (const [key, value] of Object.entries(options)) if (value) query.set(key, value)
  return `/admin?${query}`
}

export default function PlatformAdmin({ session, onSignOut }) {
  const [location, setLocation] = useState(readLocation)
  const [revision, setRevision] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [signOutError, setSignOutError] = useState(null)
  const planResult = useAdminData(loadAdminPlans, [revision])
  const { section, options } = location
  const plans = planResult.data || []
  const needsPlans = ['applications', 'restaurants', 'subscriptions', 'payments'].includes(section)
  const changed = () => setRevision((value) => value + 1)

  useEffect(() => {
    const restore = () => setLocation(readLocation())
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  function navigate(next, filters = {}) {
    const url = urlFor(next, filters)
    if (`${window.location.pathname}${window.location.search}` !== url) window.history.pushState(null, '', url)
    setLocation(readLocation())
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  async function leave() {
    setLeaving(true)
    setSignOutError(null)
    try { await (onSignOut || session?.signOut)?.() }
    catch (error) { setSignOutError(error) }
    finally { setLeaving(false) }
  }

  const openRestaurant = (restaurant) => navigate('restaurants', { restaurant, from: section })
  const props = { revision, changed, navigate, plans, openRestaurant, initial: options }
  const userEmail = session?.user?.email || session?.email

  let screen
  if (needsPlans && planResult.loading && !revision) screen = <Loading>Cargando planes disponibles…</Loading>
  else if (needsPlans && planResult.error) screen = <ErrorNotice error={planResult.error} retry={planResult.retry} />
  else if (section === 'overview') screen = <OverviewAdmin {...props} />
  else if (section === 'applications') screen = <ApplicationsAdmin {...props} />
  else if (section === 'plans') screen = <PlansAdmin {...props} />
  else if (section === 'payments') screen = <PaymentsAdmin {...props} />
  else if (section === 'activity') screen = <ActivityAdmin {...props} />
  else if (section === 'templates') screen = <Suspense fallback={<Loading>Cargando biblioteca…</Loading>}><TemplatesAdmin {...props} /></Suspense>
  else if (section === 'restaurants' && options.restaurant) screen = <RestaurantAdminDetail {...props} id={options.restaurant}
    back={() => navigate(Object.hasOwn(sections, options.from) ? options.from : 'restaurants')} />
  else screen = <RestaurantsAdmin {...props} renewals={section === 'subscriptions'} />

  return <div className="platform-admin admin-panel">
    <header className="pa-topbar">
      <a href="/admin" className="pa-brand" aria-label="Resumen de CartaViva" onClick={(event) => { event.preventDefault(); navigate('overview') }}><BrandLogo /></a>
      <div className="pa-account">{userEmail && <span>{userEmail}</span>}
        <Button onClick={leave} disabled={leaving}><LogOut size={16} aria-hidden="true" />{leaving ? 'Saliendo…' : 'Cerrar sesión'}</Button>
      </div>
    </header>
    <div className="pa-shell">
      <nav className="pa-nav" aria-label="Administración de CartaViva">
        <label className="pa-nav-mobile"><span>Sección</span><select value={section} onChange={(event) => navigate(event.target.value)}>
          {Object.entries(sections).map(([key, [title]]) => <option key={key} value={key}>{title}</option>)}
        </select></label>
        <ul>{Object.entries(sections).map(([key, [title, Icon]]) => <li key={key}>
          <a href={urlFor(key)} aria-current={section === key ? 'page' : undefined} onClick={(event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
            event.preventDefault(); navigate(key)
          }}><Icon size={18} aria-hidden="true" />{title}</a>
        </li>)}</ul>
      </nav>
      <main className="pa-main">
        <h1>{options.restaurant && section === 'restaurants' ? 'Ficha del restaurante' : sections[section][0]}</h1>
        {signOutError && <ErrorNotice error={signOutError} retry={leave} />}
        <div className="pa-screen" key={`${section}:${JSON.stringify(options)}`}>{screen}</div>
      </main>
    </div>
  </div>
}
