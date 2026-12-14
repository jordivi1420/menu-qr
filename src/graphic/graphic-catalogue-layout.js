const designs = new Set([
  'smash-bands', 'pizza-ledger', 'grill-columns', 'street-blocks', 'coast-spaced',
  'night-dots', 'candela-bands', 'arepera-signs', 'plantain-split', 'deli-rules',
  'illustrated-snack', 'pastry-frame', 'smoke-medallions', 'ink-cafe', 'fruit-press', 'golden-tables',
])

export function graphicCatalogueLayout(object) {
  if (object.type !== 'catalog' || object.props?.categoryId) return null
  const effect = object.style?.effect
  return designs.has(effect) ? effect : null
}
