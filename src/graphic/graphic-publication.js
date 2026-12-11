export function graphicSnapshot(document, dishes) {
  return { ...document, catalogSnapshot: document.catalogSnapshot ?? dishes.map(({ id }) => id) }
}

export function storePublishedGraphic(data, graphicDocument) {
  return { ...data, design: { ...data.design, graphicDocument } }
}
