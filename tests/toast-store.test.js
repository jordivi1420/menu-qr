import assert from 'node:assert/strict'
import test from 'node:test'
import { createToastStore } from '../src/ui/toast-store.js'

test('publishes all supported tones with suitable lifetimes', () => {
  const store = createToastStore()
  for (const type of ['success', 'error', 'warning', 'info']) store.publish({ type, text: type })
  const items = store.getSnapshot()
  assert.deepEqual(items.map(({ type }) => type), ['success', 'error', 'warning', 'info'])
  assert.ok(items[1].duration > items[0].duration)
})

test('ignores empty messages and repeated active toasts', () => {
  const store = createToastStore()
  const initial = store.getSnapshot()
  assert.equal(store.publish(null), null)
  assert.equal(store.publish({ text: '  ' }), null)
  assert.equal(store.getSnapshot(), initial)
  const id = store.publish({ type: 'success', text: 'Saved' })
  const snapshot = store.getSnapshot()
  assert.equal(store.publish({ type: 'success', text: 'Saved' }), id)
  assert.equal(store.getSnapshot(), snapshot)
  store.dismiss(id)
  assert.notEqual(store.publish({ type: 'success', text: 'Saved' }), id)
})

test('limits visible notifications and removes the dismissed toast', () => {
  const store = createToastStore(2)
  store.publish({ text: 'first' })
  const second = store.publish({ text: 'second' })
  store.publish({ text: 'third' })
  assert.deepEqual(store.getSnapshot().map(({ text }) => text), ['second', 'third'])
  store.dismiss(second)
  assert.deepEqual(store.getSnapshot().map(({ text }) => text), ['third'])
})

test('subscribers are notified only when the visible snapshot changes', () => {
  const store = createToastStore()
  let updates = 0
  const unsubscribe = store.subscribe(() => updates++)
  const id = store.publish({ type: 'unknown', text: 'Message' })
  assert.equal(store.getSnapshot()[0].type, 'info')
  store.publish({ text: 'Message' })
  store.dismiss(-1)
  store.dismiss(id)
  assert.equal(updates, 2)
  unsubscribe()
  store.publish({ text: 'Another' })
  assert.equal(updates, 2)
})
