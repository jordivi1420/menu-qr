import assert from 'node:assert/strict'
import test from 'node:test'
import { createGraphicTemplate, currentGraphic, resolveGraphicPage, syncGraphicCatalogue } from '../src/graphic/graphic-model.js'

const restaurant = { name: 'La Comelona' }
const categories = [{ id: 'burgers', name: 'Hamburguesas' }, { id: 'pizza', name: 'Pizzas' }, { id: 'drinks', name: 'Bebidas' }]
const dish = (id, name, categoryId, price = 22000) => ({
  id, name, categoryId, type: 'simple', price, available: true,
  description: 'Salsa de tomate, mozzarella y masa artesanal.',
})
const initial = { restaurant, categories, dishes: [
  dish('burger', 'Hamburguesa de la casa', 'burgers'), dish('hawaiian', 'Pizza hawaiana', 'pizza'), dish('cola', 'Gaseosa', 'drinks'),
] }

test('Pop Art updates its category panels and keeps personalized artwork and text on every device', () => {
  const source = createGraphicTemplate(initial, 'pop-art-burger')
  source.pages[0].objects = source.pages[0].objects.map(object => {
    if (object.id === 'hero-burger') return { ...object, rotation: 11 }
    if (object.id === 'dish-hawaiian-name') return { ...object, y: object.y + 4, props: { ...object.props, textOverride: 'Hawaiana de la casa' } }
    return object
  }).filter(object => object.id !== 'panel-art-pizza')
  const next = { ...initial, dishes: [...initial.dishes, dish('pepperoni', 'Pizza de pepperoni', 'pizza', 26000)] }
  const synchronized = currentGraphic({ ...next, design: { graphicDocument: source } }, { draft: false })
  assert.equal(synchronized.pages.length, 1)
  assert.deepEqual(synchronized.catalogSnapshot, ['burger', 'hawaiian', 'cola', 'pepperoni'])
  assert.equal(syncGraphicCatalogue(synchronized, next), synchronized)
  assert.equal(synchronized.pages[0].objects.find(({ id }) => id === 'hero-burger').rotation, 11)
  assert.equal(synchronized.pages[0].objects.find(({ id }) => id === 'dish-hawaiian-name').props.textOverride, 'Hawaiana de la casa')
  assert.equal(synchronized.pages[0].objects.some(({ id }) => id === 'panel-art-pizza'), false)

  for (const device of ['desktop', 'tablet', 'mobile']) {
    const board = resolveGraphicPage(synchronized.pages[0], device)
    const generated = resolveGraphicPage(createGraphicTemplate(next, 'pop-art-burger').pages[0], device)
    const find = (id) => board.objects.find(object => object.id === id)
    const panel = find('panel-pizza')
    const first = find('dish-hawaiian-panel')
    const second = find('dish-pepperoni-panel')
    assert.equal(first.y, second.y)
    assert.ok(first.x + first.width < second.x)
    assert.ok(panel.y < second.y && panel.y + panel.height > second.y + second.height)
    assert.ok(find('panel-drinks').y > panel.y + panel.height)
    assert.equal(board.objects.filter(({ binding }) => binding?.id === 'pepperoni' && binding.field === 'price').length, 1)
    assert.equal(find('dish-hawaiian-name').y, generated.objects.find(({ id }) => id === 'dish-hawaiian-name').y + (device === 'desktop' ? 4 : 0))
  }
})

test('Pop Art removes the empty-category label when a product arrives and removes its panel when deleted', () => {
  const data = { ...initial, dishes: initial.dishes.filter(item => item.categoryId !== 'pizza') }
  const source = createGraphicTemplate(data, 'pop-art-burger')
  const filled = syncGraphicCatalogue(source, initial)
  assert.ok(filled.pages[0].objects.some(({ id }) => id === 'dish-hawaiian-panel'))
  assert.ok(!filled.pages[0].objects.some(({ id }) => id === 'empty-pizza'))
  const deleted = syncGraphicCatalogue(filled, data)
  assert.ok(!deleted.pages[0].objects.some(({ id }) => id === 'dish-hawaiian-panel'))
  assert.ok(deleted.pages[0].objects.some(({ id }) => id === 'empty-pizza'))
})
