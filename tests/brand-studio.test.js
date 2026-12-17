import assert from 'node:assert/strict'
import test from 'node:test'
import { publicPayload } from '../functions/menu-payload.js'
import { brandColorMap, brandIdentity, reorderBrandPalette } from '../src/design/brand-model.js'
import { graphicBrandData } from '../src/graphic/graphic-brand.js'
import { applySavedBrandToDraft, createGraphicTemplate, syncGraphicCatalogue } from '../src/graphic/graphic-model.js'
import { seedMenu } from '../src/menu-data.js'

test('legacy identity keeps stored colors, fonts, logo, and image references', () => {
  const logo = '/images/food-elements/empanadas.webp'
  const stored = {
    logo, colors: ['#112233', '#445566', '#778899', '#aabbcc'], primaryFont: 'cormorant',
    secondaryFont: 'barlow', buttonStyle: 'outline',
    images: [{ id: 'asset-1', name: 'Pargo', src: '/images/pargo.webp' }],
  }
  const brand = brandIdentity({ ...seedMenu, designEditor: { brand: stored } })
  assert.equal(brand.logos.primary.src, logo)
  assert.deepEqual(brandColorMap(brand.palette), {
    primary: '#112233', secondary: '#445566', accent: '#778899', background: '#f9f3e7', text: '#28231d', 'legacy-0': '#aabbcc',
  })
  assert.equal(brand.typography.heading.font, 'cormorant')
  assert.equal(brand.typography.description.font, 'barlow')
  assert.equal(brand.components.button, 'outline')
  assert.equal(brand.images[0].src, '/images/pargo.webp')
  const moved = reorderBrandPalette(brand.palette, 'legacy-0', 'primary')
  assert.equal(moved[0].id, 'legacy-0')
  assert.equal(brandColorMap(moved).primary, '#112233')
})

test('applying identity preserves custom layer styles and geometry, and publishes only resources used by the design', () => {
  const published = createGraphicTemplate(seedMenu, 'rustic')
  const draft = structuredClone(published)
  const firstPage = draft.pages[0]
  const title = firstPage.objects.find(object => object.binding?.kind === 'restaurant' && object.binding.field === 'name')
  assert.ok(title)
  title.x += 11
  title.style.color = '#305274'
  const brand = brandIdentity(seedMenu)
  brand.logos.primary = { name: 'Logotipo', src: 'cv-storage:restaurants/test/brand/logo.png' }
  brand.images = [{ id: 'asset-1', name: 'Privada', src: 'cv-storage:restaurants/test/brand/private.png' }]
  brand.typography.heading.font = 'playfair'
  brand.components.divider = 'dashed'
  brand.palette = brand.palette.map(swatch => swatch.id === 'primary' ? { ...swatch, color: '#204237' } : swatch)
  const data = {
    ...seedMenu, design: { graphicDocument: published }, designEditor: { graphicDraft: draft, brand },
  }
  const applied = applySavedBrandToDraft(data)
  const graphic = applied.designEditor.graphicDraft
  assert.equal(applied.design, data.design)
  const adaptedTitle = graphic.pages[0].objects.find(object => object.id === title.id)
  assert.equal(adaptedTitle.x, title.x)
  assert.equal(adaptedTitle.style.color, '#305274')
  assert.equal(adaptedTitle.style.font, 'playfair')
  assert.equal(graphicBrandData(graphic, data).restaurant.logo, brand.logos.primary.src)
  const publicMenu = publicPayload({ ...applied, design: { graphicDocument: graphic } })
  assert.equal(publicMenu.design.graphicDocument.appearance.primary, '#204237')
  assert.equal(publicMenu.design.graphicDocument.appearance.brandStyles.components.divider, 'dashed')
  assert.ok(!JSON.stringify(publicMenu).includes('private.png'))
})

test('new dishes follow an applied brand after public catalogue reflow', () => {
  const graphicDraft = createGraphicTemplate(seedMenu, 'rustic')
  const brand = brandIdentity(seedMenu)
  brand.typography.subtitle.font = 'playfair'
  const data = { ...seedMenu, designEditor: { graphicDraft, brand } }
  const branded = applySavedBrandToDraft(data).designEditor.graphicDraft
  const dish = { ...seedMenu.dishes[0], id: 'brand-dish', name: 'Nueva entrada' }
  const updated = syncGraphicCatalogue(branded, { ...data, dishes: [...data.dishes, dish] })
  for (const board of [updated.pages[0], updated.pages[0].variants.mobile]) {
    const layer = board.objects.find(object => object.binding?.id === dish.id && object.binding.field === 'name')
    assert.equal(layer?.style.font, 'playfair')
  }
})
