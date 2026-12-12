export const MODULES = Object.freeze({
  overview: 'Estadísticas',
  products: 'Productos',
  categories: 'Categorías',
  promotions: 'Promociones y combos',
  designs: 'Diseños y plantillas',
  editor: 'Editor visual',
  brand: 'Identidad de marca',
  qr: 'Carta y código QR',
})

const sectionModules = {
  overview: 'overview', dishes: 'products', products: 'products', categories: 'categories',
  campaigns: 'promotions', combos: 'promotions', orders: 'products', designs: 'designs', brand: 'brand',
  restaurant: 'brand', qr: 'qr',
}

export function toMillis(date) {
  if (date?.toMillis) return date.toMillis()
  if (typeof date?.seconds === 'number') return date.seconds * 1000
  if (typeof date === 'number') return date
  return date ? Date.parse(date) : NaN
}

export function accessStatus(restaurant, now = Date.now()) {
  if (!restaurant) return 'pending'
  if (restaurant.status !== 'active') return restaurant.status
  const startsAt = toMillis(restaurant.startsAt)
  if (!Number.isFinite(startsAt)) return 'expired'
  if (startsAt > now) return 'scheduled'
  return toMillis(restaurant.endsAt) > now ? 'active' : 'expired'
}

export function resolveEntitlements(restaurant, plan, now = Date.now()) {
  const status = accessStatus(restaurant, now)
  const information = Object.fromEntries(Object.keys(MODULES).map(id => {
    const override = restaurant?.overrides?.[id]
    const included = plan?.modules?.includes(id) ?? false
    return [id, {
      enabled: status === 'active' && (override ?? included) === true,
      source: status !== 'active' ? 'Cuenta sin acceso operativo' : override === true ? 'Habilitado para este restaurante'
        : override === false ? 'Deshabilitado para este restaurante' : included ? 'Incluido en el plan' : 'Fuera del plan',
    }]
  }))
  return { status, information, modules: new Set(Object.keys(information).filter(id => information[id].enabled)) }
}

export function canOpenSection(section, modules) {
  return section === 'subscription' || (section === 'settings' ? modules.size > 0 : modules.has(sectionModules[section]))
}

const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' })
export const formatDate = date => Number.isFinite(toMillis(date)) ? dateFormat.format(toMillis(date)) : '—'
export const statusLabels = {
  pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada', active: 'Activa',
  expired: 'Vencida', suspended: 'Suspendida', scheduled: 'Programada', archived: 'Archivada',
}
