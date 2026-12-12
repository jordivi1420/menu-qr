import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createGraphicTemplate, currentGraphic, getGraphicTemplates, graphicBinding, resolveGraphicPage, syncGraphicCatalogue,
} from '../src/graphic/graphic-model.js'
import { extendCollectionDocument } from '../src/graphic/graphic-collection-kit.js'

const restaurant = { name: 'La Comelona' }
const categories = [
  { id: 'burgers', name: 'Hamburguesas' },
  { id: 'pizza', name: 'Pizzas' },
  { id: 'drinks', name: 'Bebidas' },
]
const devices = ['desktop', 'tablet', 'mobile']

function dish(id, name, categoryId) {
  return {
    id, name, categoryId, type: 'simple', price: 22000, available: true, photo: '/images/hero.webp',
    description: 'Una preparación artesanal, hecha al momento.',
  }
}

const initial = {
  restaurant, categories, dishes: [
    dish('burger', 'Hamburguesa de la casa', 'burgers'),
    dish('hawaiian', 'Pizza hawaiana', 'pizza'),
    dish('lemonade', 'Limonada', 'drinks'),
  ],
}
const pepperoni = {
  ...dish('pepperoni', 'Pizza pepperoni', 'pizza'), type: 'variant', price: null,
  attributeGroups: [{ id: 'size', name: 'Tamaño', values: [{ id: 'small', name: 'Personal' }, { id: 'large', name: 'Familiar' }] }],
  variants: [
    { id: 'pepperoni-small', values: { size: 'small' }, price: 26000, available: true },
    { id: 'pepperoni-large', values: { size: 'large' }, price: 48000, available: true },
  ],
}
const updated = { ...initial, dishes: [...initial.dishes, pepperoni] }

function productObjects(document, device, id, field) {
  return document.pages.flatMap(page => resolveGraphicPage(page, device, document.mode).objects
    .filter(({ hidden, binding }) => !hidden && binding?.kind === 'dish' && binding.id === id && binding.field === field)
    .map(object => ({ page: page.id, object })))
}

function assertProductLayout(document, reference, data, item = pepperoni) {
  for (const device of devices) {
    const matched = productObjects(document, device, item.id, 'price')
    const pristine = productObjects(reference, device, item.id, 'price')
    assert.equal(pristine.length, 1, `${device} has an original template position`)
    assert.equal(matched.length, 1, `${device} shows one copy of the new price`)
    assert.equal(matched[0].page, pristine[0].page, `${device} uses the original template page`)
    const board = resolveGraphicPage(document.pages.find(page => page.id === matched[0].page), device, document.mode)
    assert.ok(board.objects.some(({ binding }) => binding?.kind === 'category' && binding.id === item.categoryId), `${device} displays the product category`)
    for (const edge of ['x', 'y', 'width', 'height']) {
      assert.ok(Math.abs(matched[0].object[edge] - pristine[0].object[edge]) < 0.01, `${device} preserves the native ${edge}`)
    }
    assert.deepEqual(matched[0].object.style, pristine[0].object.style, `${device} preserves the native price style`)
    const price = graphicBinding(matched[0].object, data)
    assert.match(price, item.id === pepperoni.id ? /26[.,]000/ : /12[.,]000/)
    assert.equal(price, graphicBinding(pristine[0].object, data))
  }
}

const library = getGraphicTemplates(initial)
test('the catalogue suite covers all 63 built-in templates exactly once', () => {
  assert.equal(library.length, 63)
  assert.equal(new Set(library.map(({ id }) => id)).size, 63)
})

for (const { id } of library) {
  test(`${id} places a newly saved product within the original category layout`, () => {
    const source = createGraphicTemplate(initial, id)
    const native = createGraphicTemplate(updated, id)
    const customization = {
      id: 'private-bistro-caption', type: 'text', x: 14, y: 16, width: 160, height: 27,
      rotation: 0, props: { text: 'Personalización del restaurante' }, style: { color: '#292018' }, binding: null,
    }
    const titleIndex = source.pages[0].objects.findIndex(({ binding }) => binding?.kind === 'restaurant' && binding.field === 'name')
    const title = source.pages[0].objects[titleIndex]
    const customTitle = { ...title, rotation: 4, props: { ...title.props, textOverride: 'Comelona de la plaza' } }
    source.pages[0].objects[titleIndex] = customTitle
    source.pages[0].objects.push(customization)

    const live = syncGraphicCatalogue(source, updated)
    const preview = currentGraphic({ ...updated, design: { graphicDocument: source } }, { draft: false })
    assert.equal(live.templateId, id)
    assert.equal(live.pages.length, native.pages.length)
    assert.deepEqual(preview, live)
    assert.deepEqual(live.pages[0].objects.find(object => object.id === customization.id), customization)
    assert.deepEqual(live.pages[0].objects.find(object => object.id === customTitle.id), customTitle)
    assertProductLayout(live, native, updated)
    const reopened = syncGraphicCatalogue(live, updated)
    assertProductLayout(reopened, native, updated)
  })
}

test('a category already on a continuation page gains its new item there without a duplicate page', () => {
  const large = { ...initial, dishes: [
    ...Array.from({ length: 10 }, (_, index) => dish(`burger-${index}`, `Hamburguesa ${index}`, 'burgers')),
    ...initial.dishes.slice(1),
  ] }
  const source = createGraphicTemplate(large, 'lima-cevicheria')
  assert.equal(source.pages.length, 2)
  const next = { ...large, dishes: [...large.dishes, pepperoni] }
  const native = createGraphicTemplate(next, source.templateId)
  const live = syncGraphicCatalogue(source, next)
  assert.equal(live.pages.length, native.pages.length)
  assertProductLayout(live, native, next)
})

test('a restaurant-owned copy retains its own identity and reflows using its original template', () => {
  const source = createGraphicTemplate(initial, 'nordic-table')
  const copyId = 'comelona-nordica'
  const saved = { ...source, name: 'Comelona nórdica' }
  const custom = { ...updated, designEditor: { graphicTemplates: [{ id: copyId, name: saved.name, document: saved }] } }
  const native = createGraphicTemplate(updated, source.templateId)
  const preview = createGraphicTemplate(custom, copyId)
  assert.ok(preview)
  const live = syncGraphicCatalogue(preview, custom)
  assert.equal(live.originId, copyId)
  assert.equal(live.name, saved.name)
  assertProductLayout(live, native, updated)
})

test('an older automatic overflow page is absorbed into its original category when it fits', () => {
  for (const id of ['lima-cevicheria', 'pop-art-burger', 'seoul-street']) {
    const source = createGraphicTemplate(initial, id)
    const olderRelease = extendCollectionDocument(source, updated)
    assert.equal(olderRelease.pages.length, 2)
    const native = createGraphicTemplate(updated, id)
    const live = syncGraphicCatalogue(olderRelease, updated)
    assert.equal(live.pages.length, 1, id)
    assertProductLayout(live, native, updated)
  }
})

test('a personalized overflow canvas is retained and its product is represented once', () => {
  const source = createGraphicTemplate(initial, 'royal-masala')
  const olderRelease = extendCollectionDocument(source, updated)
  const continuation = olderRelease.pages[1]
  const ornament = {
    id: 'restaurant-special-seal', type: 'shape', x: 14, y: 16, width: 70, height: 27,
    props: { shape: 'ellipse' }, style: { fill: '#a34a37' },
  }
  continuation.objects.push(ornament)
  const live = syncGraphicCatalogue(olderRelease, updated)
  const custom = live.pages.find(page => page.id === continuation.id)
  assert.deepEqual(custom.objects.find(({ id }) => id === ornament.id), ornament)
  for (const device of devices) assert.equal(productObjects(live, device, pepperoni.id, 'price').length, 1, device)
})

test('an extensive native catalogue updates without dropping existing pages or duplicating product prices', () => {
  const large = { ...initial, dishes: [
    ...Array.from({ length: 15 }, (_, index) => dish(`burger-${index}`, `Hamburguesa ${index}`, 'burgers')),
    ...Array.from({ length: 9 }, (_, index) => dish(`pizza-${index}`, `Pizza ${index}`, 'pizza')),
    ...Array.from({ length: 6 }, (_, index) => dish(`drink-${index}`, `Bebida ${index}`, 'drinks')),
  ] }
  const next = { ...large, dishes: [...large.dishes, pepperoni] }
  for (const id of ['lima-cevicheria', 'manga-ramen', 'brutalist-food', 'royal-masala']) {
    const source = createGraphicTemplate(large, id)
    assert.equal(source.pages.length, 3, id)
    const result = syncGraphicCatalogue(source, next)
    assert.equal(result.pages.length, 3, id)
    for (const device of devices) {
      for (const { id: dishId } of next.dishes) {
        assert.equal(productObjects(result, device, dishId, 'price').length, 1, `${id} ${device} ${dishId}`)
      }
      const added = productObjects(result, device, pepperoni.id, 'price')[0]
      const board = resolveGraphicPage(result.pages.find(page => page.id === added.page), device, result.mode)
      assert.ok(board.objects.some(({ binding }) => binding?.kind === 'category' && binding.id === 'pizza'), `${id} ${device}`)
    }
  }
})

test('a moved product follows its new category and a removed product has no graphic bindings', () => {
  const moved = { ...pepperoni, categoryId: 'burgers' }
  const next = { ...initial, dishes: [initial.dishes[0], initial.dishes[2], moved] }
  for (const id of ['chalk-and-soul', 'urban-burger', 'gastronomic']) {
    const source = createGraphicTemplate(updated, id)
    const native = createGraphicTemplate(next, id)
    const live = syncGraphicCatalogue(source, next)
    assertProductLayout(live, native, next, moved)
    for (const device of devices) assert.equal(productObjects(live, device, 'hawaiian', 'price').length, 0, `${id} ${device}`)
  }
})

test('a newly created category and its first product adopt the active template layout', () => {
  const iceCream = { ...dish('ice-cream', 'Helado de vainilla', 'desserts'), price: 12000 }
  const next = {
    ...initial, categories: [...initial.categories, { id: 'desserts', name: 'Postres' }], dishes: [...initial.dishes, iceCream],
  }
  for (const id of ['lima-cevicheria', 'urban-burger', 'gastronomic']) {
    const source = createGraphicTemplate(initial, id)
    const native = createGraphicTemplate(next, id)
    assertProductLayout(syncGraphicCatalogue(source, next), native, next, iceCream)
  }
})
