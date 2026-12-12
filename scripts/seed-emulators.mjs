import { createRequire } from 'node:module'
import { seedMenu } from '../src/menu-data.js'

const projectId = 'demo-cartaviva'
const password = 'CartaVivaDemo2026!'
const DAY = 86400000

function localEndpoint(value, port) {
  const endpoint = value || `127.0.0.1:${port}`
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(endpoint)) throw new Error('La semilla solo opera contra emuladores locales.')
  return endpoint
}

if (process.env.GCLOUD_PROJECT && process.env.GCLOUD_PROJECT !== projectId) {
  throw new Error(`Los datos de prueba solo se pueden crear en ${projectId}.`)
}
process.env.FIREBASE_AUTH_EMULATOR_HOST = localEndpoint(process.env.FIREBASE_AUTH_EMULATOR_HOST, 9099)
process.env.FIRESTORE_EMULATOR_HOST = localEndpoint(process.env.FIRESTORE_EMULATOR_HOST, 8080)

const require = createRequire(new URL('../functions/package.json', import.meta.url))
const { deleteApp, initializeApp } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore, Timestamp } = require('firebase-admin/firestore')

const app = initializeApp({ projectId })
const auth = getAuth(app)
const firestore = getFirestore(app)
const now = Date.now()
const stamp = (value) => Timestamp.fromMillis(value)
const createdAt = stamp(now)
const planId = 'demo-plan-completo'
const platform = { uid: 'demo-admin', displayName: 'Administración CartaViva', email: 'admin@cartaviva.test' }
const applicant = { uid: 'demo-solicitud', displayName: 'Andrea Vargas', email: 'solicitud@cartaviva.test' }
const clients = [
  { id: 'demo-parador', uid: 'demo-owner-parador', displayName: 'Lucía Díaz', email: 'parador@cartaviva.test', name: 'Sabor Guajiro', slug: 'sabor-guajiro' },
  { id: 'demo-cafe', uid: 'demo-owner-cafe', displayName: 'Julián Pérez', email: 'cafe@cartaviva.test', name: 'Café de la Colina', slug: 'cafe-de-la-colina' },
]

async function ensureAccount({ uid, email, displayName }) {
  try {
    const account = await auth.getUser(uid)
    if (account.email !== email) throw new Error(`El UID de prueba ${uid} está asociado a otra cuenta.`)
    if (!account.emailVerified) await auth.updateUser(uid, { emailVerified: true })
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error
    await auth.createUser({ uid, email, password, displayName, emailVerified: true })
  }
}

function seedRestaurant({ id, uid, displayName, email, name, slug }, index) {
  const restaurant = { ...seedMenu.restaurant, name, color: index === 1 ? '#4b6648' : seedMenu.restaurant.color }
  const dishes = index === 1
    ? seedMenu.dishes.filter((dish) => ['bebidas', 'postres'].includes(dish.categoryId))
    : seedMenu.dishes
  const categoryIds = new Set(dishes.map(({ categoryId }) => categoryId))
  const categories = seedMenu.categories.filter(({ id: category }) => categoryIds.has(category))
  const design = { templateId: 'gastronomic' }
  const path = `restaurants/${id}`
  return {
    [`users/${uid}`]: { restaurantId: id, email, name: displayName },
    [path]: {
      name, slug, ownerUid: uid, responsibleName: displayName, email, planId, status: 'active', overrides: {},
      startsAt: stamp(now - 7 * DAY), endsAt: stamp(now + (index === 0 ? 60 : 16) * DAY),
      lastRenewalId: null, createdAt, updatedAt: createdAt,
    },
    [`${path}/members/${uid}`]: { uid, role: 'owner', active: true },
    [`${path}/draft/profile`]: { restaurant },
    [`${path}/draft/products`]: { dishes },
    [`${path}/draft/promotions`]: { dishes: [] },
    [`${path}/draft/categories`]: { categories },
    [`${path}/draft/designs`]: { design },
    [`menuSlugs/${slug}`]: { restaurantId: id },
    [`publicMenus/${slug}`]: { data: { restaurant, categories, dishes, design }, assetFiles: [], publishedAt: createdAt },
    [`payments/demo-initial-${id}`]: {
      restaurantId: id, restaurantName: name, planId, planName: 'Plan completo', amount: 79000, currency: 'COP',
      status: 'confirmed', paidAt: stamp(now - 5 * DAY), method: 'transfer', reference: 'DEMO', notes: 'Pago inicial de prueba',
      renewal: null, createdAt, actorUid: platform.uid,
    },
  }
}

try {
  await Promise.all([platform, applicant, ...clients].map(ensureAccount))
  await auth.setCustomUserClaims(platform.uid, { platformAdmin: true })
  const data = {
    [`plans/${planId}`]: {
      name: 'Plan completo', description: 'Acceso a todos los módulos para verificar los flujos de la plataforma.',
      price: 79000, periodMonths: 1, modules: ['overview', 'products', 'categories', 'promotions', 'designs', 'editor', 'brand', 'qr'],
      archived: false, createdAt, updatedAt: createdAt,
    },
    [`users/${platform.uid}`]: { email: platform.email, name: platform.displayName },
    [`users/${applicant.uid}`]: { email: applicant.email, name: applicant.displayName },
    [`applications/${applicant.uid}`]: {
      uid: applicant.uid, restaurantName: 'Comedor del Parque', responsibleName: applicant.displayName,
      email: applicant.email, status: 'pending', reason: '', restaurantId: null, createdAt, updatedAt: createdAt,
    },
    ...Object.assign({}, ...clients.map(seedRestaurant)),
  }
  await firestore.runTransaction(async (transaction) => {
    const entries = Object.entries(data)
    const documents = await transaction.getAll(...entries.map(([path]) => firestore.doc(path)))
    const existing = new Set(documents.filter((snapshot) => snapshot.exists).map(({ ref }) => ref.path))
    const alreadyCreatedMenus = new Set(clients.filter(({ id }) => existing.has(`restaurants/${id}`)).map(({ slug }) => `publicMenus/${slug}`))
    documents.forEach((snapshot, index) => {
      if (!snapshot.exists && !alreadyCreatedMenus.has(snapshot.ref.path)) transaction.create(snapshot.ref, entries[index][1])
    })
  })
  console.log(`Datos de prueba listos para ${projectId}. El administrador es ${platform.email}.`)
} finally {
  await deleteApp(app)
}
