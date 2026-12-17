import assert from 'node:assert/strict'
import test from 'node:test'
import { aficheDefinition, afiches } from '../scripts/catalogue/afiches/definitions.mjs'
import { referenciaDefinition, referencias } from '../scripts/catalogue/referencias/definitions.mjs'
import {
  cataloguePartAppearance, cataloguePartOffset, cataloguePartTransform, catalogueTextElement,
  graphicCataloguePartTree, graphicCatalogueProduct, transformCataloguePart, writeCataloguePartAppearance,
} from '../src/graphic/graphic-catalogue-parts.js'
import { anchor, resizeFrame, rotate } from '../src/graphic/canvas-geometry.js'
import { seedMenu } from '../src/menu-data.js'

function flatten(items) {
  return items.flatMap(item => [item.key, ...flatten(item.children || [])])
}

test('the catalogue layers expose the same components across poster and reference layouts on every device', () => {
  const definitions = [
    ...afiches.map(({ id }) => aficheDefinition(id, '/images/pargo.webp')),
    ...referencias.map(({ id, assets }) => referenciaDefinition(id, Object.fromEntries(assets.map(asset => [asset, '/images/pargo.webp'])))),
  ]
  const dish = seedMenu.dishes[0]
  const soldOut = seedMenu.dishes.find(dish => !dish.available)
  for (const definition of definitions) {
    const [page] = definition.pages
    for (const board of [page, ...Object.values(page.variants || {})]) {
      const catalogue = board.objects.find(object => object.type === 'catalog' && object.props?.section === 'catalog')
      assert.ok(catalogue, definition.templateId)
      const parts = flatten(graphicCataloguePartTree(catalogue, seedMenu))
      for (const key of [
        `section:${dish.categoryId}`, `heading:${dish.categoryId}`, `row:${dish.id}`,
        `name:${dish.id}`, `description:${dish.id}`, `price:${dish.id}`, `sold-out:${soldOut.id}`, 'currency:',
      ]) assert.ok(parts.includes(key), `${definition.templateId}: ${key}`)
    }
  }
})

test('individual catalogue layers respect visible media, prices, descriptions and category filters', () => {
  const [dish] = seedMenu.dishes
  const catalogue = { type: 'catalog', props: { categoryId: dish.categoryId, showPrices: false, showDescriptions: false } }
  const parts = flatten(graphicCataloguePartTree(catalogue, seedMenu))
  assert.ok(parts.includes(`name:${dish.id}`))
  assert.ok(parts.includes(`photo:${dish.id}`))
  assert.ok(!parts.includes(`price:${dish.id}`))
  assert.ok(!parts.includes(`description:${dish.id}`))
  assert.ok(!parts.includes(`heading:${dish.categoryId}`))
  assert.ok(!parts.includes('currency:'))
  assert.ok(seedMenu.dishes.filter(item => item.categoryId !== dish.categoryId).every(item => !parts.includes(`row:${item.id}`)))
})

test('the first category on the cover is individually selectable and linked', () => {
  const definition = aficheDefinition('costa-crujiente', '/images/pargo.webp')
  const cover = definition.pages[0].objects.find(object => object.id === 'cover-category')
  const [part] = graphicCataloguePartTree(cover, seedMenu)
  assert.equal(part.key, 'cover-label:entradas')
  assert.deepEqual(catalogueTextElement(cover, part.key).binding, { kind: 'category', id: 'entradas', field: 'name' })
  const [empty] = graphicCataloguePartTree(cover, { ...seedMenu, dishes: [] })
  assert.equal(catalogueTextElement(cover, empty.key).props.text, 'Carta')
})

test('individual styles and photos stay with the design and reset without losing positions or text', () => {
  const [baseDish] = seedMenu.dishes
  const photoUrl = 'https://firebasestorage.googleapis.com/v0/b/cartaviva/o/plato.webp?alt=media'
  const dish = { ...baseDish, photo: photoUrl, photos: [photoUrl] }
  const title = `name:${dish.id}`
  const photo = `photo:${dish.id}`
  const original = {
    type: 'catalog', props: {
      catalogueOffsets: { [title]: { x: 10, y: 5 } },
      catalogueTexts: { [title]: 'Especial de la casa' },
    },
  }
  const styled = writeCataloguePartAppearance(original, title, { color: '#0c7669', size: 24, src: '/images/unused.webp' })
  const replaced = writeCataloguePartAppearance(styled, photo, { src: '/images/pargo.webp', fit: 'contain', width: 84, height: -15 })
  assert.deepEqual(cataloguePartAppearance(replaced, title), { color: '#0c7669', size: 24 })
  assert.deepEqual(cataloguePartAppearance(replaced, photo), { src: '/images/pargo.webp', fit: 'contain', width: 84 })
  assert.equal(writeCataloguePartAppearance(replaced, photo, { src: 'javascript:void(0)' }), replaced)
  assert.equal(graphicCatalogueProduct(replaced, dish, seedMenu.dishes).photo, '/images/pargo.webp')
  const restored = writeCataloguePartAppearance(replaced, photo, null)
  assert.equal(graphicCatalogueProduct(restored, dish, seedMenu.dishes).photo, photoUrl)
  assert.deepEqual(writeCataloguePartAppearance(restored, title, null), original)
})

test('a component keeps its original catalog binding and stores size, rotation and position together', () => {
  const key = 'price:limonada'
  const sibling = 'description:limonada'
  const object = { type: 'catalog', props: { catalogueOffsets: { [key]: { x: 18, y: 4 }, [sibling]: { x: 2, y: 3 } } } }
  assert.deepEqual(cataloguePartTransform(object, key), { scale: 1, rotation: 0 })
  const resized = transformCataloguePart(object, key, { x: 33, y: 9, scale: 1.4 })
  const rotated = transformCataloguePart(resized, key, { rotation: 392 })
  assert.deepEqual(cataloguePartTransform(rotated, key), { scale: 1.4, rotation: 32 })
  assert.deepEqual(cataloguePartOffset(rotated, key), { x: 33, y: 9 })
  assert.deepEqual(cataloguePartOffset(rotated, sibling), { x: 2, y: 3 })
  assert.deepEqual(catalogueTextElement(rotated, key).binding, catalogueTextElement(object, key).binding)
  const reset = transformCataloguePart(rotated, key, { x: 18, y: 4, scale: 1, rotation: 0 })
  assert.deepEqual(reset, object)
})

test('automatic stamps can be transformed on the bound layer and respect locks', () => {
  const layer = { type: 'text', binding: { kind: 'dish', id: 'limonada', field: 'name' } }
  const key = 'sold-out:limonada'
  const changed = transformCataloguePart(layer, key, { rotation: -415, scale: 2 })
  assert.deepEqual(cataloguePartTransform(changed, key), { rotation: -55, scale: 2 })
  assert.deepEqual(changed.binding, layer.binding)
  assert.equal(transformCataloguePart(layer, 'name:limonada', { scale: 2 }), layer)
  assert.equal(transformCataloguePart(layer, 'sold-out:otra', { scale: 2 }), layer)
  const locked = { ...layer, locked: true }
  assert.equal(transformCataloguePart(locked, key, { scale: 2 }), locked)
})

test('resizing a rotated piece keeps the opposite corner fixed and preserves proportions', () => {
  const frame = { x: 34, y: 55, width: 160, height: 38, rotation: -31 }
  const corner = { x: 1, y: 1 }
  const fixed = { x: -1, y: -1 }
  const delta = rotate({ x: frame.width / 2, y: frame.height / 2 }, frame.rotation)
  const resized = resizeFrame(frame, corner, delta, { proportional: true })
  assert.ok(Math.abs(resized.width - 240) < .0001)
  assert.ok(Math.abs(resized.height - 57) < .0001)
  assert.ok(Math.abs(anchor(resized, fixed).x - anchor(frame, fixed).x) < .0001)
  assert.ok(Math.abs(anchor(resized, fixed).y - anchor(frame, fixed).y) < .0001)
})
