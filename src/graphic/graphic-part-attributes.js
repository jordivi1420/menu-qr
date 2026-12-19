import { cataloguePartAppearance, cataloguePartDescriptor, cataloguePartOffset, cataloguePartTransform } from './graphic-catalogue-parts.js'
import { graphicFont } from './graphic-fonts.js'

export function cataloguePartAttributes(object, kind, id, name, editable, selectedKey) {
  const { key, label } = cataloguePartDescriptor(kind, id, name)
  const { x, y } = cataloguePartOffset(object, key)
  const { scale, rotation } = cataloguePartTransform(object, key)
  const appearance = cataloguePartAppearance(object, key)
  const transformed = Boolean(x || y || rotation || scale !== 1)
  const positioned = editable || transformed
  const styled = Object.keys(appearance).length > 0
  if (!positioned && !styled) return undefined

  const { font, size, weight, color, background, width, height, radius, fit } = appearance
  const visual = styled && Object.fromEntries(Object.entries({
    fontFamily: font ? graphicFont(font) : undefined, fontSize: size, fontWeight: weight,
    color, backgroundColor: background, width, height, borderRadius: radius, objectFit: fit,
  }).filter(([, value]) => value !== undefined))
  return {
    'data-graphic-catalog-position': positioned || undefined,
    'data-graphic-catalog-part': editable ? key : undefined,
    'data-graphic-catalog-part-label': editable ? label : undefined,
    'data-graphic-catalog-selected': editable && (key === selectedKey || selectedKey?.has?.(key)) || undefined,
    'data-graphic-part-transformed': transformed || undefined,
    style: {
      ...(positioned && { '--catalog-part-x': `${x}px`, '--catalog-part-y': `${y}px` }),
      ...(rotation && { '--catalog-part-rotation': `${rotation}deg` }),
      ...(scale !== 1 && { '--catalog-part-scale': scale }),
      ...visual,
    },
  }
}
