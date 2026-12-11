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
