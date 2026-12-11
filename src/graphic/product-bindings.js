import { getValidVariants, variantLabel } from '../product-model.js'

const text = { type: 'text', width: 260, height: 55 }
const price = { ...text, width: 210, height: 45, style: { size: 25, weight: 720 } }
const image = { type: 'image', width: 230, height: 164 }
const list = { ...text, width: 370, style: { size: 15, lineHeight: 1.4 }, multiline: true }

export const PRODUCT_BINDINGS = {
  name: { ...text, label: 'Nombre' },
  price: { ...price, label: 'Precio inicial' },
  description: { ...text, label: 'Descripción', width: 320, multiline: true, style: { size: 17 } },
  photo: { ...image, label: 'Fotografía' },
  video: { type: 'video', label: 'Video', width: 270, height: 152 },
  available: { ...text, label: 'Disponibilidad', width: 182, height: 43, variant: 'optional' },
  variantPrice: { ...price, label: 'Precio de variante', variant: 'required' },
  variants: { ...list, label: 'Lista de variantes', types: ['variant'] },
  variantPhoto: { ...image, label: 'Fotografía de variante', variant: 'required' },
  promoPrice: { ...price, label: 'Precio promocional', types: ['promotion', 'variant'], variant: 'optional' },
  promoLabel: { ...text, label: 'Etiqueta de promoción', types: ['promotion', 'variant'], variant: 'optional', width: 230, height: 44, style: { size: 20, weight: 750 } },
  comboContent: { ...list, label: 'Contenido del combo', types: ['combo'] },
}

export function graphicProductFields(product, objectType) {
  return Object.entries(PRODUCT_BINDINGS).filter(([, spec]) => {
    if (objectType && spec.type !== objectType) return false
    if (spec.variant === 'required' && product?.type !== 'variant') return false
    return !spec.types || spec.types.includes(product?.type)
  })
}

export function graphicVariantOptions(product) {
  if (product?.type !== 'variant') return []
  return getValidVariants(product).map((variant) => ({
    value: variant.id,
    label: `${variantLabel(product, variant)}${variant.available === false ? ' · Agotado' : ''}`,
  }))
}

export function graphicProductLink(product, field, variantId) {
  const spec = PRODUCT_BINDINGS[field]
  return {
    kind: 'dish', id: product.id, field,
    ...(product.type === 'variant' && spec?.variant && variantId ? { variantId } : {}),
  }
}
