import assert from 'node:assert/strict'
import test from 'node:test'
import { formatCopEdit, formatCopInput, parseCop } from '../src/admin/currency.js'

test('formats integer COP amounts as the user types', () => {
  for (const [raw, amount, display] of [
    ['1', 1, '$ 1'],
    ['1234', 1234, '$ 1.234'],
    ['$ 12.3456', 123456, '$ 123.456'],
    ['$ 3.000', 3000, '$ 3.000'],
    ['1234542323', 1234542323, '$ 1.234.542.323'],
    ['$ 0', 0, '$ 0'],
  ]) {
    assert.deepEqual(formatCopEdit(raw), { value: amount, display, caret: display.length })
    assert.equal(parseCop(formatCopInput(amount)), amount)
  }
})

test('keeps the cursor near the edited digits', () => {
  assert.deepEqual(formatCopEdit('$ 129.345', 5), { value: 129345, display: '$ 129.345', caret: 6 })
  assert.deepEqual(formatCopEdit('$ 12345', 4), { value: 12345, display: '$ 12.345', caret: 5 })
})

test('supports clearing optional prices and zero-priced extras', () => {
  assert.deepEqual(formatCopEdit('$ '), { value: '', display: '', caret: 0 })
  assert.equal(formatCopEdit('0').value, 0)
})

test('invalid decimal, negative and unsafe integer amounts remain invalid', () => {
  for (const raw of ['12,50', '-12', '12345678901234567890']) {
    const edit = formatCopEdit(raw)
    assert.ok(Number.isNaN(parseCop(edit.value)))
  }
})
