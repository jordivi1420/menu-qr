import assert from 'node:assert/strict'
import test from 'node:test'
import { syncPublishedCatalogue } from '../menus.js'

const slug = 'la-comelona'
const restaurantId = 'restaurant-id'
const draft = `restaurants/${restaurantId}/draft/`
const publicMenu = `publicMenus/${slug}`
const category = { id: 'pizza', name: 'Pizzas' }
const hawaiana = { id: 'hawaiana', name: 'Pizza hawaiana', price: 22000, categoryId: category.id }
const pepperoni = { id: 'pepperoni', name: 'Pizza de pepperoni', price: 26000, categoryId: category.id }
const offer = { id: 'pizzas-dos', name: 'Dos pizzas', type: 'promotion', price: 50000, categoryId: category.id }
const restaurant = { name: 'La Comelona', logo: `cv-storage:menuPublic/${slug}/logo.png` }
const design = { templateId: 'pop-art-burger', cover: `cv-storage:menuPublic/${slug}/cover.png` }

function database(modules = ['categories', 'products', 'promotions']) {
  const now = Date.now()
  const documents = new Map(Object.entries({
    [`restaurants/${restaurantId}`]: { slug, planId: 'plan', status: 'active', startsAt: now - 1000, endsAt: now + 60000 },
    [`menuSlugs/${slug}`]: { restaurantId },
    'plans/plan': { modules },
    [`${draft}categories`]: { categories: [category] },
    [`${draft}products`]: { dishes: [hawaiana, pepperoni] },
    [`${draft}promotions`]: { dishes: [] },
    [`${draft}profile`]: { restaurant: { name: 'Nombre en borrador' } },
    [`${draft}designs`]: { design: { templateId: 'otro' } },
    [publicMenu]: { data: { restaurant, design, categories: [category], dishes: [hawaiana, offer] }, publishedAt: now - 1000,
      assetFiles: ['retirada.png', 'cover.png', 'logo.png'] },
  }))
  const revisions = new Map()
  const get = path => documents.get(path)
  const set = (path, value) => {
    revisions.set(path, (revisions.get(path) ?? 0) + 1)
    documents.set(path, value)
  }
  function ref(path) {
    return { path, collection: name => ({ doc: key => ref(`${path}/${name}/${key}`) }), get: async () => snapshot(ref(path)) }
  }
  function snapshot(reference) {
    const { path } = reference
    const value = get(path)
    const version = revisions.get(path) ?? 0
    return { id: path.split('/').at(-1), ref: reference, exists: Boolean(value), data: () => value, get: key => value?.[key],
      updateTime: { version, isEqual: other => version === other.version } }
  }
  const getAll = async (...refs) => refs.map(snapshot)
  const db = {
    collection: name => ({ doc: key => ref(`${name}/${key}`) }),
    getAll,
    runTransaction: async callback => {
      const updates = []
      const result = await callback({ getAll, update: (target, patch) => updates.push([target.path, patch]) })
      for (const [path, patch] of updates) {
        const { data, ...existing } = get(path)
        const { 'data.categories': categories, 'data.dishes': dishes, ...fields } = patch
        set(path, { ...existing, ...fields, data: { ...data, categories, dishes } })
      }
      return result
    },
  }
  return { db, get, set }
}

test('an active catalogue updates publicly while disabled promotions and the published design and profile are preserved', async () => {
  const { db, get } = database(['products', 'categories'])
  const before = get(publicMenu)
  assert.deepEqual(await syncPublishedCatalogue(db, restaurantId, 'products'), { status: 'updated', productCount: 3 })
  const published = get(publicMenu)
  assert.deepEqual(published.data.dishes.map(dish => dish.id), ['hawaiana', 'pepperoni', 'pizzas-dos'])
  assert.deepEqual(published.data.design, before.data.design)
  assert.deepEqual(published.data.restaurant, before.data.restaurant)
  assert.equal(published.publishedAt, before.publishedAt)
  assert.deepEqual(published.assetFiles, ['cover.png', 'logo.png'])
  assert.deepEqual(await syncPublishedCatalogue(db, restaurantId, 'products'), { status: 'current' })
  assert.deepEqual(await syncPublishedCatalogue(db, restaurantId, 'promotions'), { status: 'ignored' })
})

test('catalogue events preserve activation and retry a newer catalogue instead of publishing outdated data', async () => {
  const { db, get, set } = database()
  const originalRestaurant = get(`restaurants/${restaurantId}`)
  set(`restaurants/${restaurantId}`, { ...originalRestaurant, status: 'suspended' })
  assert.deepEqual(await syncPublishedCatalogue(db, restaurantId, 'products'), { status: 'ignored' })

  set(`restaurants/${restaurantId}`, originalRestaurant)
  const transaction = db.runTransaction
  const latest = { ...pepperoni, price: 28000 }
  db.runTransaction = callback => {
    set(`${draft}products`, { dishes: [latest] })
    db.runTransaction = transaction
    return transaction(callback)
  }
  assert.deepEqual(await syncPublishedCatalogue(db, restaurantId, 'products'), { status: 'updated', productCount: 1 })
  assert.equal(get(publicMenu).data.dishes[0].price, latest.price)

  set(publicMenu, undefined)
  assert.deepEqual(await syncPublishedCatalogue(db, restaurantId, 'products'), { status: 'ignored' })
  assert.equal(get(publicMenu), undefined)
})
