import { useEffect, useMemo, useState } from 'react'
import { getProductPricing } from './product-model.js'

export function usePublicCatalog(data) {
  const [clock, setClock] = useState(0)
  const hasPromotions = data.dishes.some(({ type }) => type === 'promotion')

  useEffect(() => {
    if (!hasPromotions) return
    let timer
    function schedule() {
      clearTimeout(timer)
      timer = setTimeout(refresh, 60000 - Date.now() % 60000 + 25)
    }
    function refresh() {
      setClock(Date.now())
      schedule()
    }
    schedule()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [hasPromotions])

  return useMemo(() => {
    const now = new Date()
    if (!hasPromotions) return { data, now }
    const dishes = data.dishes.filter((dish) => dish.type !== 'promotion' || getProductPricing(dish, data.dishes, now).active)
    return { data: dishes.length === data.dishes.length ? data : { ...data, dishes }, now }
  }, [data, hasPromotions, clock])
}
