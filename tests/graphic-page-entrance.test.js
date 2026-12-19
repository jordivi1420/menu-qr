import assert from 'node:assert/strict'
import test from 'node:test'
import { GRAPHIC_COLLECTION } from '../src/graphic/graphic-collection.js'
import { graphicEntranceGroup, graphicEntranceLayer, observeGraphicLayerEntrance, playGraphicLayerEntrance } from '../src/graphic/graphic-page-entrance.js'

const motion = { preset: 'layer-rise', duration: 1380, intensity: 72, stagger: 75, direction: 'auto' }

function layer({ kind = 'text', group, top = 0, left = 0, children = [] } = {}) {
  const animations = []
  return {
    dataset: { graphicEntranceLayer: kind, graphicEntranceGroup: group },
    animations,
    closest: () => null,
    querySelectorAll: () => children,
    getBoundingClientRect: () => ({ top, left, width: 100, height: 24 }),
    animate(frames, timing) {
      const animation = {
        timing, frames,
        finished: new Promise(() => {}),
        cancel() { this.cancelled = true },
      }
      animations.push(animation)
      return animation
    },
  }
}

function viewport(t, layers) {
  const observed = new Set()
  let intersectionCallback
  let mutationCallback
  const originalIntersection = globalThis.IntersectionObserver
  const originalMutation = globalThis.MutationObserver
  globalThis.IntersectionObserver = class {
    constructor(callback) { intersectionCallback = callback }
    observe(element) { observed.add(element) }
    unobserve(element) { observed.delete(element) }
    disconnect() { observed.clear() }
  }
  globalThis.MutationObserver = class {
    constructor(callback) { mutationCallback = callback }
    observe() {}
    disconnect() {}
  }
  t.after(() => {
    globalThis.IntersectionObserver = originalIntersection
    globalThis.MutationObserver = originalMutation
  })

  return {
    observed,
    host: {
      closest: () => null,
      querySelector: () => null,
      querySelectorAll: () => layers,
      offsetWidth: 1016,
      getBoundingClientRect: () => ({ width: 453 }),
    },
    enter(elements) {
      intersectionCallback(elements.map(target => ({ target, isIntersecting: true })))
    },
    mutate() { mutationCallback([]) },
  }
}

test('the Urban Burger menu animates every visible layer even when there are more than 36', t => {
  const categories = Array.from({ length: 6 }, (_, index) => ({ id: `c${index}`, name: `Categoria ${index}` }))
  const dishes = categories.flatMap(({ id }) => Array.from({ length: 2 }, (_, index) => ({
    id: `${id}-${index}`, categoryId: id, name: 'Plato de la casa', description: 'Ingredientes del plato',
    type: 'simple', price: 20000, available: true,
  })))
  const { pages: [page] } = GRAPHIC_COLLECTION.find(template => template.id === 'urban-burger').create({
    restaurant: { name: 'Sabor Guajiro' }, categories, dishes,
  })
  const layers = page.objects.flatMap(object => {
    const kind = graphicEntranceLayer(object, page)
    return kind ? [layer({ kind, group: graphicEntranceGroup(object), top: object.y, left: object.x })] : []
  })
  const view = viewport(t, layers)
  const entrance = observeGraphicLayerEntrance(view.host, motion)
  t.after(entrance.stop)
  assert.ok(layers.length > 36)
  view.enter(layers)
  assert.ok(layers.every(element => element.animations.length === 1))
  assert.equal(view.observed.size, 0)
})

test('offscreen layers animate on later viewport entries, with synchronized product pieces and no replay', t => {
  const name = layer({ group: 'dish:chivo' })
  const description = layer({ group: 'dish:chivo', top: 30 })
  const price = layer({ group: 'dish:chivo', left: 300 })
  const stamp = layer({ kind: 'decoration', group: 'dish:chivo' })
  const later = layer({ top: 900 })
  const layers = [name, description, price, stamp, later]
  const view = viewport(t, layers)
  const entrance = observeGraphicLayerEntrance(view.host, motion)
  t.after(entrance.stop)

  view.enter([name])
  const parts = [name, description, price, stamp]
  assert.ok(parts.every(element => element.animations.length === 1))
  assert.ok(parts.every(element => element.animations[0].timing.delay === name.animations[0].timing.delay))
  assert.equal(later.animations.length, 0)

  entrance.cancelActive()
  assert.ok(parts.every(element => element.animations[0].cancelled))
  assert.equal(view.observed.has(later), true)
  view.enter([later])
  view.enter(layers)
  assert.ok(layers.every(element => element.animations.length === 1))
})

test('catalogue rows and new products are observed separately and retain their revealed state', t => {
  const heading = layer()
  const row = layer({ top: 40 })
  const footer = layer({ top: 900 })
  const children = [heading, row, footer]
  const catalogue = layer({ kind: 'catalog', children })
  const view = viewport(t, [catalogue])
  const revealed = new WeakSet()
  const entrance = observeGraphicLayerEntrance(view.host, motion, revealed)
  view.enter([heading, row])
  assert.equal(catalogue.animations.length, 0)
  assert.equal(footer.animations.length, 0)

  const added = layer({ top: 500 })
  children.push(added)
  view.mutate()
  assert.equal(view.observed.has(added), true)
  entrance.stop()

  const resumed = observeGraphicLayerEntrance(view.host, motion, revealed)
  t.after(resumed.stop)
  assert.deepEqual([...view.observed], [footer, added])
  view.enter([heading, row, footer, added])
  assert.ok(children.every(element => element.animations.length === 1))
})

test('a catalogue that grows beyond the authored sheet is never classified as a background', () => {
  const page = { width: 940, height: 665 }
  const large = { width: 848, height: 827, props: { section: 'catalog' } }
  assert.equal(graphicEntranceLayer({ ...large, type: 'catalog' }, page), 'catalog')
  assert.equal(graphicEntranceLayer({ ...large, type: 'text' }, page), 'text')
  assert.equal(graphicEntranceLayer({ ...large, type: 'image' }, page), 'art')
  assert.equal(graphicEntranceLayer({ ...large, type: 'shape' }, page), undefined)
  assert.equal(graphicEntranceLayer({ ...large, type: 'catalog', hidden: true }, page), undefined)
})

test('explicit canvas playback animates all rows, including offscreen ones, and can replay', t => {
  const heading = layer()
  const row = layer({ top: 900 })
  const catalogue = layer({ kind: 'catalog', children: [heading, row] })
  const art = layer({ kind: 'art' })
  const visual = layer({ kind: 'art' })
  art.querySelector = () => visual
  const view = viewport(t, [catalogue, art])
  const first = playGraphicLayerEntrance(view.host, motion)
  assert.equal(first.count, 3)
  assert.equal(view.observed.size, 0)
  assert.equal(heading.animations.length, 1)
  assert.equal(row.animations.length, 1)
  assert.equal(art.animations.length, 0)
  assert.equal(visual.animations.length, 1)
  first.stop()
  assert.ok([heading, row, visual].every(element => element.animations[0].cancelled))
  const second = playGraphicLayerEntrance(view.host, motion)
  t.after(second.stop)
  assert.ok([heading, row, visual].every(element => element.animations.length === 2))
})

test('layer playback does not overwrite the saved individual rotation or scale', t => {
  const row = layer()
  row.ownerDocument = { defaultView: { getComputedStyle: () => ({ transform: 'matrix(1, 0, 0, 1, 8, 4)', opacity: '.6' }) } }
  const view = viewport(t, [row])
  const playback = playGraphicLayerEntrance(view.host, { ...motion, preset: 'layer-zoom' })
  t.after(playback.stop)
  const frames = row.animations[0].frames
  assert.match(frames[0].transform, /^matrix.* scale\(/)
  assert.equal(frames.at(-1).transform, 'matrix(1, 0, 0, 1, 8, 4)')
  assert.equal(frames.at(-1).opacity, .6)
  assert.ok(frames.every(frame => !Object.hasOwn(frame, 'scale') && !Object.hasOwn(frame, 'rotate')))
})
