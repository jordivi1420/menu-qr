import assert from 'node:assert/strict'
import test from 'node:test'
import { combineCanvasSelection, containsCanvasRect, isCatalogueContainerPart, marqueeCanvasHits, orderedCanvasHits } from '../src/graphic/canvas-hit-testing.js'

const catalog = { id: 'catalog', type: 'catalog' }
const illustration = { id: 'ice-cream', type: 'image' }
const hit = (object, key) => ({ object, ...(key && { part: { key } }) })

test('individual product text, price and stamps take priority over their containers', () => {
  const name = hit(catalog, 'name:pizza')
  const price = hit(catalog, 'price:pizza')
  const soldOut = hit(catalog, 'sold-out:pizza')
  const row = hit(catalog, 'row:pizza')
  const section = hit(catalog, 'section:food')
  const block = hit(catalog)
  assert.deepEqual(orderedCanvasHits([block, row, name, section, price, soldOut, name]), [name, price, soldOut, row, section, block])
})

test('a decorative image under a catalogue section is directly selectable', () => {
  const art = hit(illustration)
  const section = hit(catalog, 'section:food')
  const row = hit(catalog, 'row:pizza')
  assert.deepEqual(orderedCanvasHits([section, row, hit(catalog), art])[0], art)
})

test('preserve front-to-back order of concrete overlapping elements but skip locked overlays', () => {
  const top = hit({ id: 'top', type: 'text' })
  const bottom = hit(illustration)
  const locked = hit({ id: 'locked', type: 'image', locked: true })
  assert.deepEqual(orderedCanvasHits([locked, top, bottom]), [top, bottom, locked])
  assert.deepEqual(orderedCanvasHits([locked]), [locked])
})

test('partial marquee overlap does not count as enclosing a flowing catalogue', () => {
  const catalogRect = { x: 32, y: 160, width: 720, height: 800 }
  assert.equal(containsCanvasRect({ x: 500, y: 500, width: 300, height: 500 }, catalogRect), false)
  assert.equal(containsCanvasRect({ x: 0, y: 0, width: 800, height: 1000 }, catalogRect), true)
})


test('marquee selects the name, description and price of products without selecting the catalogue owner', () => {
  const part = key => ({ objectId: 'catalog', key })
  const candidates = [
    { part: part('name:pizza'), frame: { x: 10, y: 100, width: 90, height: 14 } },
    { part: part('description:pizza'), frame: { x: 10, y: 120, width: 100, height: 36 } },
    { part: part('price:pizza'), frame: { x: 120, y: 100, width: 40, height: 14 } },
    { part: part('name:burger'), frame: { x: 10, y: 200, width: 100, height: 14 } },
    { id: 'background', frame: { x: 0, y: 0, width: 400, height: 600 }, enclosed: true },
    { id: 'illustration', frame: { x: 175, y: 120, width: 65, height: 65 } },
  ]
  const hits = marqueeCanvasHits({ x: 0, y: 90, width: 205, height: 100 }, candidates)
  assert.deepEqual(hits.map(hit => hit.part?.key || hit.id), ['name:pizza', 'description:pizza', 'price:pizza', 'illustration'])
  const selection = combineCanvasSelection(hits.flatMap(hit => hit.id ? [hit.id] : []), hits.flatMap(hit => hit.part ? [hit.part] : []))
  assert.deepEqual(selection.ids, ['illustration'])
  assert.equal(selection.parts.length, 3)
  assert.equal(isCatalogueContainerPart('row:pizza'), true)
  assert.equal(isCatalogueContainerPart('section:food'), true)
  assert.equal(isCatalogueContainerPart('price:pizza'), false)
})

test('multi-selection deduplicates parts and avoids moving a native layer and its owned stamp twice', () => {
  const stamp = { objectId: 'price-layer', key: 'sold-out:pizza' }
  const name = { objectId: 'catalog', key: 'name:pizza' }
  assert.deepEqual(combineCanvasSelection(['price-layer', 'price-layer'], [stamp, name, name, { objectId: 'catalog', key: 'row:pizza' }]), {
    ids: ['price-layer'], parts: [name],
  })
})
