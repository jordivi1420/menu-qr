import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { doc, onSnapshot, writeBatch } from 'firebase/firestore'
import { toast } from '../ui/toast-store.js'
import { normalizeProduct } from '../product-model.js'
import { db, invoke } from './firebase.js'
import { hydrateBrandDraft, hydrateMedia, storeMedia } from './media.js'

const areaModules = {
  products: 'products', promotions: 'promotions', categories: 'categories', profile: 'brand',
  designs: 'designs', editor: 'editor', brand: 'brand',
}
const reads = {
  products: ['products', 'promotions', 'categories', 'designs', 'editor'],
  promotions: ['products', 'promotions', 'categories', 'designs', 'editor'],
  categories: ['products', 'promotions', 'categories', 'designs', 'editor'],
  profile: ['brand', 'products', 'promotions', 'categories', 'designs', 'editor', 'qr'],
  designs: ['designs', 'editor'],
  editor: ['editor', 'designs'],
  brand: ['brand', 'editor'],
}

function split(data) {
  const { brand, ...designEditor } = data.designEditor || {}
  return {
    products: { dishes: data.dishes.filter(dish => dish.type !== 'promotion') },
    promotions: { dishes: data.dishes.filter(dish => dish.type === 'promotion') },
    categories: { categories: data.categories },
    profile: { restaurant: data.restaurant },
    designs: { design: data.design || {} },
    editor: { designEditor },
    brand: { brand: brand || null },
  }
}

function assemble(restaurant, records) {
  return {
    restaurant: records.profile?.restaurant || { name: restaurant.name, logo: null, color: '#914631' },
    dishes: [...(records.products?.dishes || []), ...(records.promotions?.dishes || [])].map(normalizeProduct),
    categories: records.categories?.categories || [],
    design: records.designs?.design || {},
    designEditor: { ...records.editor?.designEditor, ...(records.brand?.brand && { brand: records.brand.brand }) },
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function draftWriteMessage(error) {
  switch (error?.code) {
    case 'cartaviva/missing-media-reference': return error.message
    case 'storage/unauthorized': return 'Firebase rechazó la carga de una foto. Revisa el acceso al almacenamiento y vuelve a intentarlo.'
    case 'storage/retry-limit-exceeded': return 'La carga de una foto tardó demasiado. Revisa tu conexión y vuelve a intentarlo.'
    case 'permission-denied': return 'Tu cuenta no tiene permiso para guardar este cambio. Revisa los módulos de tu suscripción.'
    case 'unauthenticated':
    case 'storage/unauthenticated': return 'Tu sesión expiró. Vuelve a iniciar sesión para guardar los cambios.'
    case 'invalid-argument': return 'Firebase no pudo guardar los datos de este cambio.'
    case 'unavailable': return 'Firebase no está disponible en este momento. Intenta guardar de nuevo.'
    default: return 'El cambio no se guardó en Firebase. Vuelve a intentarlo.'
  }
}

export function useCloudDraft(restaurant, modules) {
  const id = restaurant.id
  const key = Object.keys(reads).filter(area => reads[area].some(module => modules.has(module))).join(',')
  const [synced, setSynced] = useState({})
  const [optimistic, setOptimistic] = useState({})
  const [writeError, setWriteError] = useState(false)
  const overlay = useRef({})
  const queue = useRef(Promise.resolve())
  const publishId = useRef(null)
  const migration = useRef(null)

  useEffect(() => {
    const areas = key ? key.split(',') : []
    const catalogKey = `${id}:${key}`
    return combine(areas.map(area => {
      let version = 0
      return stopAware(stop => onSnapshot(doc(db, 'restaurants', id, 'draft', area), async snapshot => {
        const item = ++version
        const raw = snapshot.exists() ? snapshot.data() : null
        const value = await (area === 'brand' ? hydrateBrandDraft(raw) : hydrateMedia(raw))
        if (stop() || item !== version) return
        setSynced(previous => ({ ...previous, [area]: { key: catalogKey, value, ...((area === 'profile' || area === 'designs') && { raw }) } }))
      }, () => {
        if (stop()) return
        setSynced(previous => ({ ...previous, [area]: { key: catalogKey, error: true } }))
      }))
    }))
  }, [id, key])

  const byArea = useMemo(() => {
    const catalogKey = `${id}:${key}`
    return Object.fromEntries((key ? key.split(',') : []).filter(area => synced[area]?.key === catalogKey)
      .map(area => [area, optimistic[area]?.value || synced[area].value]))
  }, [id, key, optimistic, synced])
  const data = useMemo(() => assemble(restaurant, byArea), [restaurant, byArea])
  const view = useRef(data)
  view.current = data
  const rights = useRef(modules)
  rights.current = modules

  const updateData = useCallback((updater, { waitForCommit = false } = {}) => {
    let next, changes
    try {
      next = updater(view.current)
      const previous = split(view.current)
      changes = Object.entries(split(next)).filter(([area, value]) => !same(previous[area], value))
    } catch { return false }
    if (!changes.length) return true
    const canWrite = area => rights.current.has(areaModules[area]) || area === 'designs' && rights.current.has('editor')
    if (!changes.every(([area]) => canWrite(area))) return false
    const token = Symbol()
    for (const [area, value] of changes) overlay.current[area] = { value, token }
    view.current = next
    setOptimistic({ ...overlay.current })
    setWriteError(false)
    publishId.current = null

    const write = async () => {
      try {
        const serialized = await Promise.all(changes.map(async ([area, value]) => [area, await storeMedia(value, id, areaModules[area])]))
        const batch = writeBatch(db)
        for (const [area, value] of serialized) batch.set(doc(db, 'restaurants', id, 'draft', area), value)
        await batch.commit()
      } catch (error) {
        setWriteError(true)
        const message = draftWriteMessage(error)
        if (!waitForCommit) toast.error(message)
        throw new Error(message, { cause: error })
      } finally {
        for (const [area] of changes) if (overlay.current[area]?.token === token) delete overlay.current[area]
        setOptimistic({ ...overlay.current })
      }
    }
    queue.current = queue.current.catch(() => {}).then(write)
    queue.current.catch(() => {})
    return waitForCommit ? queue.current.then(() => true) : true
  }, [id])

  const publish = useCallback(async () => {
    await queue.current
    publishId.current ??= crypto.randomUUID()
    const result = await invoke('publishMenu', { restaurantId: id, requestId: publishId.current }, { timeout: 125_000 })
    publishId.current = null
    return result
  }, [id])

  const migrate = useCallback(async legacy => {
    if (!migration.current) {
      const requestId = crypto.randomUUID()
      try {
        const saved = await Promise.all(Object.entries(split(legacy)).map(async ([area, value]) =>
          [area, await storeMedia(value, id, areaModules[area])]))
        migration.current = { restaurantId: id, requestId, data: assemble(restaurant, Object.fromEntries(saved)) }
      } catch (error) {
        migration.current = null
        throw error
      }
    }
    return invoke('migrateMenu', migration.current, { timeout: 125_000 })
  }, [id, restaurant])

  const areas = key ? key.split(',') : []
  const publicationDraft = {
    design: areas.includes('designs') && synced.designs?.key === `${id}:${key}` ? synced.designs.raw?.design ?? {} : undefined,
    profile: areas.includes('profile') && synced.profile?.key === `${id}:${key}` ? synced.profile.raw?.restaurant ?? null : undefined,
  }
  return { data, updateData, publish, migrate, publicationDraft, pending: Object.keys(optimistic).length > 0, writeError,
    error: areas.some(area => synced[area]?.key === `${id}:${key}` && synced[area]?.error),
    loading: areas.some(area => synced[area]?.key !== `${id}:${key}`),
  }
}

function stopAware(subscribe) {
  let stopped = false
  const stop = subscribe(() => stopped)
  return () => { stopped = true; stop() }
}

function combine(stops) { return () => stops.forEach(stop => stop()) }
