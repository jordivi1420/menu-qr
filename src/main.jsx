import '@fontsource-variable/dm-sans'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import './index.css'

import { StrictMode, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MENU_PATH, readMenu, STORAGE_KEY } from './menu-data.js'
import PublicMenu from './PublicMenu.jsx'
import RestaurantPanel from './RestaurantPanel.jsx'

const route = window.location.pathname.replace(/\/+$/, '')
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
    document.title = route === MENU_PATH ? `Carta · ${data.restaurant.name}` : `Panel · ${data.restaurant.name}`
  }, [data.restaurant.name])

  if (route === MENU_PATH) return <PublicMenu data={data} />
  if (!route || route === '/panel') return <RestaurantPanel data={data} updateData={updateData} />

  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-6">
      <h1 className="text-3xl font-bold">Página no encontrada</h1>
      <p>Abre la carta de Sabor Guajiro o vuelve al panel.</p>
      <a className="w-fit underline" href={MENU_PATH}>Ver carta</a>
      <a className="w-fit underline" href="/panel">Volver al panel</a>
    </main>
  )
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
