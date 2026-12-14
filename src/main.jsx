import '@fontsource-variable/dm-sans'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource-variable/cormorant-garamond'
import '@fontsource-variable/cormorant-garamond/wght-italic.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/barlow-condensed/800.css'
import './index.css'
import ToastViewport from './ui/ToastViewport.jsx'
import { PanelLoading, MenuLoading } from './admin/LoadingSkeleton.jsx'

import { lazy, StrictMode, Suspense, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { APP_NAME } from './app-brand.js'
import { DESIGN_EDITOR_PATH, PREVIEW_PATH } from './app-routes.js'
import { PublicMenuAnalytics } from './analytics/PublicMenuAnalytics.jsx'
import { MENU_PATH, readMenu, STORAGE_KEY } from './menu-data.js'
const ThemeRenderer = lazy(() => import('./ThemeRenderer.jsx'))
const MenuPreviewPage = lazy(() => import('./MenuPreview.jsx').then(({ MenuPreviewPage }) => ({ default: MenuPreviewPage })))
const DesignEditor = lazy(() => import('./design/DesignEditor.jsx'))
const GraphicEditor = lazy(() => import('./graphic/GraphicEditor.jsx'))
const AdminEditorShell = lazy(() => import('./admin/AdminEditorShell.jsx'))
const RestaurantPanel = lazy(() => import('./RestaurantPanel.jsx'))
const SaasApp = lazy(() => import('./saas/SaasApp.jsx'))
const BLOCK_EDITOR_PATH = `${DESIGN_EDITOR_PATH}/bloques`

const route = window.location.pathname.replace(/\/+$/, '')
const cloudMode = import.meta.env.MODE === 'saas' || import.meta.env.VITE_FIREBASE_EMULATORS === 'true'
  || Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID)
if (!route) window.history.replaceState(null, '', '/panel')

function App() {
  const [data, setData] = useState(readMenu)

  useEffect(() => {
    function refreshFromStorage(event) {
      if (event.key === STORAGE_KEY || event.key === null) setData(readMenu())
    }
    function refreshOnPageShow(event) {
      if (event.persisted) setData(readMenu())
    }
    window.addEventListener('storage', refreshFromStorage)
    window.addEventListener('pageshow', refreshOnPageShow)
    return () => {
      window.removeEventListener('storage', refreshFromStorage)
      window.removeEventListener('pageshow', refreshOnPageShow)
    }
  }, [])

  const updateData = useCallback((updater) => {
    try {
      const next = updater(readMenu())
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setData(next)
      return true
    } catch {
      return false
    }
  }, [])

  useEffect(() => {
    const isMenu = route === MENU_PATH
    const page = isMenu ? data.restaurant.name : route.startsWith(DESIGN_EDITOR_PATH) ? 'Editor visual' : 'Panel'
    if (route && route !== '/panel') document.title = `${page} · ${APP_NAME}`
    if (isMenu) {
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f9f3e7')
      document.querySelector('meta[name="description"]')?.setAttribute('content', `Carta digital de ${data.restaurant.name}.`)
    }
  }, [data.restaurant.name])

  if (route === MENU_PATH) return (
    <Suspense fallback={<MenuLoading />}>
      <PublicMenuAnalytics><ThemeRenderer data={data} /></PublicMenuAnalytics>
    </Suspense>
  )
  if (route === DESIGN_EDITOR_PATH || route === BLOCK_EDITOR_PATH) return (
    <Suspense fallback={<PanelLoading editor />}>
      <AdminEditorShell data={data}>
        {route === BLOCK_EDITOR_PATH ? <DesignEditor data={data} updateData={updateData} /> : <GraphicEditor data={data} updateData={updateData}
          templateId={new URLSearchParams(window.location.search).get('plantilla')} returnToGallery={new URLSearchParams(window.location.search).get('desde') === 'biblioteca'} />}
      </AdminEditorShell>
    </Suspense>
  )
  if (!route || route === '/panel') return (
    <Suspense fallback={<PanelLoading />}>
      <RestaurantPanel data={data} updateData={updateData} />
    </Suspense>
  )

  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-6">
      <h1 className="text-3xl font-bold">Página no encontrada</h1>
      <p>Abre la carta de {data.restaurant.name} o vuelve al panel.</p>
      <a className="w-fit underline" href={MENU_PATH}>Ver carta</a>
      <a className="w-fit underline" href="/panel">Volver al panel</a>
    </main>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>{route === PREVIEW_PATH
    ? <Suspense fallback={<MenuLoading label="Cargando vista previa" />}><MenuPreviewPage /></Suspense>
    : cloudMode || ['/admin', '/acceso', '/solicitar-acceso'].includes(route)
      ? <Suspense fallback={route.startsWith('/menu/') ? <MenuLoading /> : <PanelLoading />}><SaasApp route={route} /></Suspense>
      : <App />}<ToastViewport /></StrictMode>,
)
