import { useLayoutEffect, useState } from 'react'

const emptyLayout = { growth: 0, heights: new Map() }

export function useGraphicCatalogueLayout(board, page, enabled = true) {
  const [layout, setLayout] = useState(emptyLayout)

  useLayoutEffect(() => {
    if (!enabled || !page || !board.current) return
    const originals = new Map(page.objects.map(object => [object.id, object]))
    const catalogues = [...board.current.querySelectorAll('[data-graphic-catalog-flow]')].flatMap(element => {
      const layer = element.closest('[data-graphic-catalog-layer]')
      const object = originals.get(layer?.dataset.graphicCatalogLayer)
      return object ? [{ element, object }] : []
    })
    if (!catalogues.length) return

    function measure() {
      const heights = new Map(catalogues.map(({ element, object }) => [object.id, element.offsetHeight]))
      const growth = Math.max(0, ...catalogues.map(({ object }) => heights.get(object.id) - Math.round(object.height)))
      setLayout(current => current.page === page && current.growth === growth
        && current.heights.size === heights.size && [...heights].every(([id, height]) => current.heights.get(id) === height)
        ? current : { page, heights, growth })
    }

    const observer = new ResizeObserver(measure)
    catalogues.forEach(({ element }) => observer.observe(element))
    measure()
    return () => observer.disconnect()
  }, [board, page, enabled])

  return enabled && layout.page === page ? layout : emptyLayout
}

export function placeGraphicCatalogueLayer(object, growth, contentHeight = 0) {
  const section = object.props?.section
  const y = object.y + (section === 'catalog-foot' ? growth : 0)
  const height = Math.max(object.height + (section === 'catalog-frame' ? growth : 0), object.rotation ? 0 : contentHeight)
  return y === object.y && height === object.height ? object : { ...object, y, height }
}
