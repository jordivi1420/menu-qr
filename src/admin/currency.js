const copNumber = new Intl.NumberFormat('es-CO', { useGrouping: 'always', maximumFractionDigits: 0 })

export function parseCop(value) {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : NaN
  const text = String(value ?? '').trim().replace(/^\$\s*/u, '')
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/u.test(text)) return NaN
  const amount = Number(text.replaceAll('.', ''))
  return Number.isSafeInteger(amount) ? amount : NaN
}

export function formatCopInput(value) {
  const amount = parseCop(value)
  return Number.isFinite(amount) ? `$ ${copNumber.format(amount)}` : String(value ?? '')
}

/** Normalize a live COP edit, keeping the caret at the same logical digit. */
export function formatCopEdit(value, selectionStart = value.length) {
  const text = String(value)
  const body = text.replace(/^\$\s*/u, '')
  // Keep invalid input visible rather than silently converting decimals or negatives.
  if (!/^[\d.\s]*$/u.test(body)) return { value: text, display: text, caret: selectionStart }
  const digits = body.replace(/\D/gu, '')
  if (!digits) return { value: '', display: '', caret: 0 }
  const amount = Number(digits)
  const valid = Number.isSafeInteger(amount)
  const display = valid ? formatCopInput(amount) : '$ ' + digits.replace(/\B(?=(\d{3})+(?!\d))/gu, '.')
  const remainingDigits = (text.slice(selectionStart).match(/\d/gu) || []).length
  let caret = display.length
  if (remainingDigits) {
    let remaining = remainingDigits
    while (caret > 2 && remaining > 0) {
      caret--
      if (/\d/u.test(display[caret])) remaining--
    }
  }
  return { value: valid ? amount : display, display, caret }
}
