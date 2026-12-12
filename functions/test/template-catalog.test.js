import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareTemplatePublication, templateOperations } from '../templates.js'

test('an imported template retains its base version, thumbnail and original ID through administrative changes', async () => {
  const templateId = 'guajira-ancestral'
  const template = {
    builtin: true,
    baseVersionId: 'builtin-v1',
    status: 'published',
    name: 'Guajira Ancestral',
    description: '',
    style: 'Editorial',
    cuisine: 'Colombiana',
    gastronomy: 'Caribeña',
    orientation: 'Vertical',
    thumbnail: { src: '/template-thumbnails/guajira-ancestral.webp', width: 540, height: 571 },
  }
  const catalogueRef = `templates/${templateId}`
  const draftRef = `templateDrafts/${templateId}`
  const versionRef = `${catalogueRef}/versions/builtin-v1`
  const version = { kind: 'builtin', recipeId: templateId, document: { pages: [{ id: 'base-page' }] } }
  const records = new Map([[catalogueRef, template], [versionRef, version]])
  const snapshot = ref => ({ exists: records.has(ref), data: () => records.get(ref) })
  const context = {
    db: { collection: path => ({ doc: id => `${path}/${id}` }) },
    tx: {
      get: async ref => snapshot(ref),
      getAll: async (...refs) => refs.map(snapshot),
      update(ref, changes) { records.set(ref, { ...records.get(ref), ...changes }) },
    },
    now: Date.now(),
  }
  const input = { templateId, name: '  Cocina Guajira  ', description: 'Sabores de la península', style: 'Regional',
    cuisine: 'Colombiana', orientation: 'Horizontal', thumbnail: { src: '/otra-imagen.webp' } }

  assert.equal((await templateOperations.archiveTemplate(context, { templateId })).status, 'archived')
  const edited = await templateOperations.updateBuiltinTemplate(context, input)
  assert.equal(edited.status, 'archived')
  assert.deepEqual(edited.details.fields, ['name', 'description', 'style', 'orientation'])
  assert.equal((await templateOperations.archiveTemplate(context, { templateId, archived: false })).status, 'published')
  assert.equal((await templateOperations.archiveTemplate(context, { templateId, archived: false })).skipAudit, true)
  assert.equal((await templateOperations.updateBuiltinTemplate(context, input)).skipAudit, true)
  const restored = records.get(catalogueRef)
  assert.equal(restored.name, 'Cocina Guajira')
  assert.equal(restored.gastronomy, template.gastronomy)
  assert.equal(restored.baseVersionId, template.baseVersionId)
  assert.equal(restored.versionId, undefined)
  assert.deepEqual(restored.thumbnail, template.thumbnail)
  assert.deepEqual(records.get(versionRef), version)
  assert.equal(records.has(draftRef), false)

  await assert.rejects(templateOperations.updateBuiltinTemplate(context, { ...input, orientation: 'Libre' }), { code: 'invalid-argument' })
  await assert.rejects(prepareTemplatePublication(context, { templateId }), { code: 'failed-precondition' })
})
