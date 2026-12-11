import { useState } from 'react'
import { formatCopInput, parseCop } from './currency.js'

export default function CurrencyInput({ value, onValueChange, onFocus, onBlur, ...inputProps }) {
  const [editing, setEditing] = useState(null)
  return <input
    type="text"
    inputMode="numeric"
    maxLength={24}
    {...inputProps}
    value={editing ?? formatCopInput(value)}
    onFocus={(event) => {
      setEditing(event.currentTarget.value)
      onFocus?.(event)
    }}
    onChange={(event) => {
      const text = event.currentTarget.value
      setEditing(text)
      const amount = parseCop(text)
      onValueChange(Number.isFinite(amount) ? amount : text.trim() ? text : '')
    }}
    onBlur={(event) => {
      setEditing(null)
      onBlur?.(event)
    }}
  />
}
