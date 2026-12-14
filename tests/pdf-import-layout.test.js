import assert from 'node:assert/strict'
import test from 'node:test'
import { pdfAmount, pdfSplitLine, pdfLinkRows, linkPdfCatalogue } from '../src/graphic/pdf-import-layout.js'
import { graphicBinding } from '../src/graphic/graphic-model.js'

function label(id, text, x, y, width) {
  return { id, type: 'text', x, y, width, height: 17, props: { text } }
}

test('gets separate editable title and amount from a printed menu line', () => {
  const slots = pdfSplitLine('Pizza hawaiana   Desde $ 28.000', value => value.length)
  assert.deepEqual(slots.map(({ text }) => text), ['Pizza hawaiana', 'Desde $ 28.000'])
  assert.ok(slots[0].end < slots[1].start)
  assert.equal(pdfAmount('Horario 12:30'), false)
  assert.equal(pdfAmount('Precio especial'), false)
})

test('binds the closest name and price on each column and uses live product prices', () => {
  const document = { pages: [{ id: 'p1', objects: [
    label('n1', 'Pizza hawaiana', 10, 72, 125), label('p1', '$ 28.000', 164, 72, 61),
    label('n2', 'Limonada', 252, 72, 85), label('p2', '$ 8.000', 346, 72, 56),
  ] }] }
  const dishes = [{ id: 'pizza', name: 'Pizza Hawaiána', type: 'simple', price: 31000, available: true },
    { id: 'limon', name: 'Limonada', type: 'simple', price: 10000, available: true }]
  const rows = pdfLinkRows(document, dishes)
  assert.deepEqual(rows.map(({ nameId, priceId, suggested }) => [nameId, priceId, suggested]), [['n1', 'p1', 'pizza'], ['n2', 'p2', 'limon']])
  const linked = linkPdfCatalogue(document, rows, { 'p1/n1': 'pizza' }, dishes)
  const [name, price, other] = linked.pages[0].objects
  assert.equal(name.binding.field, 'name')
  assert.equal(other.binding, undefined)
  assert.equal(graphicBinding(price, { dishes }), '$ 31.000')
  assert.equal(graphicBinding(price, { dishes: [{ ...dishes[0], price: 35000 }] }), '$ 35.000')
  assert.equal(document.pages[0].objects[1].binding, undefined)
})

test('does not suggest a product when two catalog items have the same name', () => {
  const document = { pages: [{ id: 'p1', objects: [label('n1', 'Hamburguesa', 12, 50, 150), label('p1', '$ 9.000', 160, 50, 56)] }] }
  const rows = pdfLinkRows(document, [{ id: 'one', name: 'Hamburguesa' }, { id: 'two', name: 'Hamburguesa' }])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].suggested, '')
})
