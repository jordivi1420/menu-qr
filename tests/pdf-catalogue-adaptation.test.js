import assert from 'node:assert/strict'
import test from 'node:test'
import { image, shape, text } from '../src/graphic/graphic-collection-kit.js'
import { graphicBinding, syncGraphicCatalogue } from '../src/graphic/graphic-model.js'
import { adaptPdfCatalogue } from '../src/graphic/pdf-catalogue-adaptation.js'
import { pdfLinkRows } from '../src/graphic/pdf-import-layout.js'

const appearance = { background: '#372f2f', ink: '#fffbf6', primary: '#fffbf6', font: 'dm-sans' }
const style = { color: appearance.ink, size: 22, font: appearance.font }
const artwork = [
  shape('background', 'Fondo', 'rectangle', 0, 0, 960, 1240, appearance.background),
  image('gradient', 'Degradado', '', 500, 61, 460, 1080),
  image('burger-photo', 'Foto', '', 528, 306, 432, 650),
  text('headline', 'Título', 'MENÚ', 96, 45, 380, 128, { ...style, size: 99 }),
  text('old-category', 'Título de categoría', 'H A M B U R G U E S A S', 96, 205, 360, 45, { ...style, size: 32 }),
  text('old-name', 'Producto', 'Clásica Burger', 96, 280, 150, 28, style),
  text('old-price', 'Precio', '$ 18.000', 400, 280, 90, 28, style),
  text('old-description', 'Descripción', 'Carne y queso', 96, 315, 230, 27, { ...style, size: 15 }),
  text('old-second-name', 'Producto', 'Burger Suprema', 96, 395, 158, 28, style),
  text('old-second-price', 'Precio', '$ 23.000', 400, 395, 90, 28, style),
  text('footer', 'Contacto', 'Domicilios al 212-3456', 96, 1110, 310, 45, style),
]
const pdf = { version: 2, templateId: 'pdf-import', mode: 'free', name: 'Carta importada', importedPdf: true, appearance,
  pages: [{ id: 'pdf-1', width: 960, height: 1240, objects: artwork, background: appearance.background }] }
const data = {
  restaurant: { name: 'La Comelona' }, categories: [{ id: 'pizzas', name: 'Pizzas' }],
  dishes: [{ id: 'pizza', categoryId: 'pizzas', name: 'Pizza hawaiana', description: 'Mozzarella y piña.', price: 24000, available: true }],
}

test('a PDF adaptation replaces the source menu and keeps the title, photographs and graphics editable', () => {
  const rows = pdfLinkRows(pdf, data.dishes)
  assert.equal(rows.length, 2)
  const adapted = adaptPdfCatalogue(pdf, rows, data)
  const objects = adapted.pages[0].objects
  for (const retained of artwork.filter(layer => !layer.id.startsWith('old-'))) assert.ok(objects.includes(retained))
  assert.equal(objects.some(layer => layer.id.startsWith('old-')), false)
  assert.deepEqual(adapted.catalogSnapshot, ['pizza'])
  assert.equal(adapted.pages.length, 1)
  const changed = { ...data, dishes: [{ ...data.dishes[0], price: 27500, available: false }] }
  const binding = field => objects.find(layer => layer.binding?.id === 'pizza' && layer.binding.field === field)
  assert.equal(graphicBinding(binding('price'), changed), '$ 27.500')
  assert.equal(graphicBinding(binding('description'), changed), 'Mozzarella y piña.')
  assert.equal(graphicBinding(binding('available'), changed), 'Agotado')
  assert.equal(pdf.pages[0].objects, artwork)
})

test('a PDF adaptation places overflow and later additions in readable pages without duplicating dishes', () => {
  const dishes = Array.from({ length: 25 }, (_, index) => ({ ...data.dishes[0], id: `pizza-${index}` }))
  const catalog = { ...data, dishes }
  const adapted = adaptPdfCatalogue(pdf, pdfLinkRows(pdf, dishes), catalog)
  assert.ok(adapted.pages.length > 1)
  const added = { ...data.dishes[0], id: 'new-pizza' }
  const updated = syncGraphicCatalogue(adapted, { ...catalog, dishes: [...dishes, added] })
  const bindings = updated.pages.flatMap(page => page.objects).filter(layer => layer.binding?.kind === 'dish'
    && layer.binding.field === 'name').map(layer => layer.binding.id)
  assert.equal(bindings.length, 26)
  assert.equal(new Set(bindings).size, 26)
  assert.equal(bindings.at(-1), added.id)
})
