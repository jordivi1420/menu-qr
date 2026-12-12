import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateTemplateDefinition } from '../functions/contract/template-format.js'
import { resolveEntitlements } from '../src/saas/permissions.js'

const example = JSON.parse(readFileSync(new URL('../public/examples/plantilla-carta.json', import.meta.url)))

test('the example imports as an editable template with a linked menu and validates again after saving', () => {
  const document = validateTemplateDefinition(example)
  assert.deepEqual(validateTemplateDefinition(document), document)
  assert.ok(document.pages[0].objects.some(object => object.type === 'catalog'))
  assert.ok(document.pages[0].objects.some(object => object.binding?.kind === 'restaurant'))
})

test('template definitions strip executable markup and reject unsafe image URLs and bindings to a specific catalog', () => {
  const input = structuredClone(example)
  const element = input.document.pages[0].objects[1]
  element.props.onClick = 'doSomething()'
  assert.equal(validateTemplateDefinition(input).pages[0].objects[1].props.onClick, undefined)
  element.binding = { kind: 'dish', field: 'name', id: 'private-product' }
  assert.throws(() => validateTemplateDefinition(input), /grupo de productos/)
  delete element.binding
  element.type = 'image'
  element.props.src = 'data:image/svg+xml;base64,PHN2Zy8+'
  assert.throws(() => validateTemplateDefinition(input), /imagen/)
})

test('an override supersedes a plan only within a valid active subscription', () => {
  const active = { status: 'active', startsAt: 100, endsAt: 200, overrides: { products: false, designs: true } }
  const plan = { modules: ['products', 'qr'], archived: true }
  const live = resolveEntitlements(active, plan, 150)
  assert.deepEqual([...live.modules], ['designs', 'qr'])
  assert.equal(resolveEntitlements(active, plan, 200).status, 'expired')
  assert.equal(resolveEntitlements(active, plan, 99).status, 'scheduled')
  assert.deepEqual([...resolveEntitlements({ ...active, status: 'suspended' }, plan, 150).modules], [])
})
