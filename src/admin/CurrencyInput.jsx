import { formatCopEdit, formatCopInput } from './currency.js'

export default function CurrencyInput({ value, onValueChange, ...inputProps }) {
  return <input
    type="text"
    inputMode="numeric"
    maxLength={24}
    {...inputProps}
    value={formatCopInput(value)}
    onChange={(event) => {
      const input = event.currentTarget
      const edit = formatCopEdit(input.value, input.selectionStart ?? input.value.length)
      // Match the controlled value immediately so React does not move the caret to the end.
      input.value = edit.display
      input.setSelectionRange(edit.caret, edit.caret)
      onValueChange(edit.value)
    }}
  />
}
