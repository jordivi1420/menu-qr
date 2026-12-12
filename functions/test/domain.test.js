import assert from 'node:assert/strict'
import test from 'node:test'
import { DAY, activationWindow, addCalendarMonths, allowedModule, keyOf, localDay, renewalWindow } from '../domain.js'
import { imageType, ownedRestaurantAsset } from '../media.js'
import { migrationPayload, publicPayload } from '../menu-payload.js'
import { validateTemplateDefinition } from '../contract/template-format.js'

const January = Date.parse('2026-01-31T12:20:00.000Z')

test('the business date is Bogotá midnight and the selected end date is inclusive', () => {
  const window = activationWindow({ startsOn: '2026-01-31', endsOn: '2026-02-28' }, January, 1)
  assert.equal(window.startsAt, Date.parse('2026-01-31T05:00:00.000Z'))
  assert.equal(window.endsAt, Date.parse('2026-03-01T05:00:00.000Z'))
  assert.equal(addCalendarMonths(January, 1), Date.parse('2026-02-28T12:20:00.000Z'))
  assert.throws(() => localDay('2026-02-29', 'Fecha'), /fecha válida/)
})

test('an early renewal extends the current end and an expired renewal uses the selected reactivation date', () => {
  const restaurant = { startsAt: January - 20 * DAY, endsAt: January + DAY }
  const early = renewalWindow(restaurant, { periods: 2 }, January, 1)
  assert.equal(early.startsAt, restaurant.startsAt)
  assert.equal(early.endsAt, addCalendarMonths(restaurant.endsAt, 2))
  const expired = renewalWindow(restaurant, { startsOn: '2026-02-11', endsOn: '2026-03-10' }, January + 9 * DAY, 1)
  assert.deepEqual(expired, { startsAt: localDay('2026-02-11', 'Inicio'), endsAt: localDay('2026-03-11', 'Fin') })
  assert.throws(() => renewalWindow(restaurant, { endsOn: '2026-01-20' }, January, 1), /extender/)
})

test('module exceptions never override suspension, a not-yet-active date or expiration', () => {
  const plan = { modules: ['products', 'categories'], archived: true }
  const restaurant = { status: 'active', startsAt: January, endsAt: January + DAY, overrides: { products: false, designs: true } }
  assert.equal(allowedModule(restaurant, plan, 'categories', January), true)
  assert.equal(allowedModule(restaurant, plan, 'products', January), false)
  assert.equal(allowedModule(restaurant, plan, 'designs', January), true)
  assert.equal(allowedModule(restaurant, plan, 'designs', January + DAY), false)
  assert.equal(allowedModule(restaurant, plan, 'designs', January - 1), false)
  assert.equal(allowedModule({ ...restaurant, status: 'suspended' }, plan, 'designs', January), false)
})

test('operation fingerprints are independent of field order and distinguish changed inputs', () => {
  assert.equal(keyOf('uid', { planId: 'a', overrides: { brand: true, editor: false } }), keyOf('uid', { overrides: { editor: false, brand: true }, planId: 'a' }))
  assert.notEqual(keyOf('uid', { amount: 20_000 }), keyOf('uid', { amount: 20_001 }))
})

test('public data includes the menu and selected design, not private restaurant and editor fields', () => {
  const local = {
    restaurant: { name: 'Sabor Guajiro', color: '#a44730', email: 'privado@example.invalid' },
    categories: [{ id: 'entrada', name: 'Entradas' }],
    dishes: [{ id: 'pargo', categoryId: 'entrada', name: 'Pargo', price: 18000, privateCost: 100 }],
    design: { templateId: 'classic', configurations: { classic: { showPhotos: true }, old: { showPhotos: false } } },
    designEditor: { brand: { colors: ['#a44631'] }, artwork: { draft: 'solo privado' } },
  }
  const published = publicPayload(local)
  assert.deepEqual(published.restaurant, { name: 'Sabor Guajiro', color: '#a44730', logo: null })
  assert.equal(published.dishes[0].privateCost, undefined)
  assert.equal(published.designEditor, undefined)
  assert.deepEqual(Object.keys(published.design.configurations), ['classic'])
  const migration = migrationPayload(local)
  assert.deepEqual(migration.data, published)
  assert.deepEqual(migration.drafts.brand.brand, local.designEditor.brand)
  assert.deepEqual(migration.drafts.editor.designEditor, { artwork: local.designEditor.artwork })
  assert.throws(() => publicPayload({ ...local, restaurant: { ...local.restaurant, logo: 'javascript:alert(1)' } }), /recursos/)
})

test('owned draft references and asset MIME checks reject arbitrary or foreign files', () => {
  assert.deepEqual(ownedRestaurantAsset('cv-storage:restaurants/uno/products/plato.webp', 'uno'), { area: 'products', file: 'plato.webp' })
  assert.equal(ownedRestaurantAsset('cv-storage:restaurants/dos/products/plato.webp', 'uno'), null)
  assert.equal(ownedRestaurantAsset('cv-storage:restaurants/uno/products', 'uno'), null)
  assert.equal(imageType(Buffer.from('RIFFxxxxWEBP')), 'image/webp')
  assert.equal(imageType(Buffer.from('<svg onload="alert(1)">')), null)
})

test('a remote template is normalized into inert objects with dynamic restaurant catalogue', () => {
  const definition = { schemaVersion: 1, document: { version: 2, pages: [{ id: 'main', width: 360, height: 800,
    objects: [{ id: 'catalog', type: 'catalog', x: 0, y: 30, width: 330, height: 730, props: { showPhotos: true, html: '<script>1</script>' } }],
  }] } }
  const normalized = validateTemplateDefinition(definition)
  assert.deepEqual(normalized.pages[0].objects[0].props, { showPhotos: true })
  assert.deepEqual(validateTemplateDefinition(normalized), normalized)
  assert.throws(() => validateTemplateDefinition({ ...definition, schemaVersion: 0 }), /schemaVersion/)
})
