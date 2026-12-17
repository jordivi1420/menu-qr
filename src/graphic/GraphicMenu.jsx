import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { List, PanelsTopLeft } from 'lucide-react'
import { useVisibleCategories } from '../analytics/PublicMenuAnalytics.jsx'
import { formatPrice, formatProductPrice } from '../menu-data.js'
import { getProductPhoto, getProductPricing } from '../product-model.js'
import { usePublicCatalog } from '../usePublicCatalog.js'
import { DishAction, InlineMenuDetails, MenuInteractionHint, SoldOutStamp, openDishFromRow, useMenuEntrance } from '../MenuInteraction.jsx'
import { menuMotionStyle, resolveMenuMotion, resolvePageMotion } from '../menu-motion.js'
import { resolveMenuTheme } from '../template-registry.js'
import { IntegratedDishDetail } from '../templates/MenuParts.jsx'
import { usePublicDishNavigation } from '../usePublicDishNavigation.js'
import { CanvasElement } from './CanvasElement.jsx'
import { GraphicDishTargets } from './GraphicDishTargets.jsx'
import { graphicFont } from './graphic-fonts.js'
import { graphicBrandData } from './graphic-brand.js'
import { graphicEntranceGroup, graphicEntranceLayer } from './graphic-page-entrance.js'
import { resolveGraphicPage, syncGraphicCatalogue } from './graphic-model.js'
import { graphicPageStyle } from './graphic-media.js'
import { getGraphicCover } from './graphic-sections.js'
import { placeGraphicCatalogueLayer, useGraphicCatalogueLayout } from './useGraphicCatalogueLayout.js'
import { useGraphicPageEntrance } from './useGraphicPageEntrance.js'
import './graphic-menu.css'

export const GraphicArtboard = memo(function GraphicArtboard({ page, data, thumbnail = false, onDishOpen, maxHeight = Infinity, photos = true, coverOnly = false }) {
  const host = useRef(null)
  const board = useRef(null)
  const [width, setWidth] = useState(0)
  const catalogueLayout = useGraphicCatalogueLayout(board, page, !coverOnly)

  useLayoutEffect(() => {
    const element = host.current
    const measure = () => setWidth(element.clientWidth)
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(element)
    return () => observer.disconnect()
  }, [page.width])

  const height = page.height + catalogueLayout.growth
  const scale = Math.min(1, (width || page.width) / page.width, maxHeight / height)
  const section = coverOnly ? getGraphicCover(page) : null
  const visible = page.objects.filter((object) => !object.hidden)
  const cover = onDishOpen && visible.find((object) => object.type === 'image' && !object.binding
    && object.width >= page.width * .22 && object.height >= page.width * .105
    && object.width * object.height < page.width * page.height * .67)

  return (
    <div ref={host} className="graph-artboard-host" aria-hidden={thumbnail || undefined}>
      <div className="graph-artboard-size" style={{ width: page.width * scale, height: (section?.height ?? height) * scale }}>
        <div ref={board} className="graph-artboard" style={{
          width: page.width, height, transform: `scale(${scale})`,
          ...graphicPageStyle(page),
        }}>
          {visible.map((object) => {
            const placed = placeGraphicCatalogueLayer(object, catalogueLayout.growth)
            const inCatalog = section && (object.y >= section.height || section.catalogIds.has(object.id))
            return (
              <div className="graph-artboard__object" data-graphic-object={object.id} key={object.id}
                data-graphic-catalog-layer={object.type === 'catalog' ? object.id : undefined}
                data-graphic-entrance-layer={graphicEntranceLayer(object, page)}
                data-graphic-entrance-group={graphicEntranceGroup(object)}
                data-menu-index={inCatalog || undefined} hidden={inCatalog || undefined}
                data-analytics-category={object.binding?.kind === 'category' && object.binding.field === 'name' ? object.binding.id : undefined}
                data-menu-reveal={onDishOpen ? (object === cover ? 'cover' : object.binding?.kind === 'category' ? 'category'
                  : object.binding?.kind === 'dish' && object.type !== 'video' ? 'dish'
                    : object.props?.semantic === 'heading' ? 'heading' : undefined) : undefined} style={{
                left: placed.x, top: placed.y, width: placed.width, height: placed.height,
                transform: `rotate(${object.rotation || 0}deg)`,
              }}>
                <CanvasElement object={object} data={data} thumbnail={thumbnail} pdfInk={page.pdfInk}
                  showStockStamps={Boolean(onDishOpen)} onDishOpen={object.type === 'catalog' ? onDishOpen : undefined} />
              </div>
            )
          })}
          {onDishOpen && <div data-menu-index hidden={coverOnly}>
            <GraphicDishTargets page={page} objects={visible} data={data} scale={scale} onDishOpen={onDishOpen} photos={photos} />
          </div>}
        </div>
      </div>
    </div>
  )
})

function ReadingMenu({ data, dishes, title, onDishOpen, photos }) {
  return (
    <section className="graph-reading" aria-label={title}>
      <h2>{title}</h2>
      {data.categories.map((category) => {
        const items = dishes.filter(({ categoryId }) => categoryId === category.id)
        if (!items.length) return null
        return (
          <section key={category.id} aria-label={category.name}>
            <h3 data-menu-reveal="category" data-analytics-category={category.id}>{category.name}</h3>
            <ul>{items.map((dish) => {
              const pricing = getProductPricing(dish, data.dishes)
              const photo = getProductPhoto(dish, pricing)
              return <li key={dish.id} data-menu-dish={dish.id} data-menu-reveal="dish">
                <div><DishAction dish={{ ...dish, photo }} photos={photos} soldOut={!pricing.available} open={onDishOpen}>{dish.name}</DishAction><p>{dish.description}</p></div>
                <span className="graph-reading__price">{formatProductPrice(dish, data.dishes)}
                  {pricing.originalPrice != null && dish.type === 'promotion' && <del>{formatPrice(pricing.originalPrice)}</del>}
                </span>
                {!pricing.available && <SoldOutStamp />}
              </li>
            })}</ul>
          </section>
        )
      })}
      {!dishes.length && <p>La carta aún no tiene platos.</p>}
    </section>
  )
}

function GraphicMenuPage({ page, index, motion, detailOpen, reading, data, onDishOpen, photos }) {
  const host = useRef(null)
  useGraphicPageEntrance(host, motion, 0, { autoplay: true, enabled: !detailOpen && !reading })

  return <section ref={host} className="graph-menu__page" id={`grafico-${page.id}`} aria-label={page.name || `Página ${index + 1}`}
    data-graphic-page-motion={motion?.intensity === 0 ? 'none' : motion?.preset} data-menu-index hidden={detailOpen && index > 0}
    style={motion && menuMotionStyle(motion)}>
    <GraphicArtboard page={page} data={data} onDishOpen={onDishOpen} photos={photos} coverOnly={detailOpen && index === 0} />
  </section>
}

export default function GraphicMenu({ data: catalog, document: source, device, preview = false, checkoutContent, cartBar }) {
  const { data, now } = usePublicCatalog(catalog)
  const document = useMemo(() => syncGraphicCatalogue(source, catalog), [source, catalog])
  const artworkData = useMemo(() => graphicBrandData(document, data), [document.appearance, data])
  const host = useRef(null)
  const [width, setWidth] = useState(typeof window === 'undefined' ? 1000 : window.innerWidth)
  const [reading, setReading] = useState(false)
  const viewport = device || (width < 580 ? 'mobile' : width < 900 ? 'tablet' : 'desktop')
  const graphicAppearance = document.appearance || {}
  const motion = resolveMenuMotion(document.motion, document.templateId)
  const checkoutOpen = Boolean(checkoutContent)
  const navigation = usePublicDishNavigation(true, data.dishes, motion.preset === 'none', checkoutOpen)
  const pages = useMemo(() => document.pages.map((page) => resolveGraphicPage(page, viewport, document.mode)), [document.pages, viewport, document.mode])
  const firstPage = pages[0]
  const theme = resolveMenuTheme(data, document.templateId, graphicAppearance, {
    ...graphicAppearance,
    background: firstPage?.background || graphicAppearance.background,
  })
  const coverFont = checkoutOpen && firstPage?.objects.find(({ binding, hidden }) => !hidden
    && binding?.kind === 'restaurant' && binding.field === 'name')?.style?.font
  const activeDish = data.dishes.find((dish) => dish.id === navigation.dishId)
  const detailOpen = checkoutOpen || Boolean(activeDish)
  const known = new Set(document.catalogSnapshot || [])
  const catalogCategories = new Set()
  for (const { objects } of pages) for (const { binding, type, props, hidden } of objects) {
    if (binding?.kind === 'dish') known.add(binding.id)
    if (type === 'catalog' && !hidden) catalogCategories.add(props?.categoryId ?? '')
  }
  const supplemental = document.catalogSnapshot && !catalogCategories.has('')
    ? data.dishes.filter(({ id, categoryId }) => !known.has(id) && !catalogCategories.has(categoryId)) : []
  const readingSwitch = !preview && viewport === 'mobile' && document.mode === 'free' && document.pages.some((page) => page.width > 500 && !page.variants?.mobile)
  const textList = reading && readingSwitch
  const dishIds = new Set(data.dishes.map(({ id }) => id))
  const hasDishActions = data.dishes.length > 0 && ((reading && readingSwitch) || supplemental.length > 0 || pages.some(({ objects }) => objects.some(({ type, binding, hidden, props }) => !hidden && (
    (type === 'catalog' && (!props?.categoryId || data.dishes.some(({ categoryId }) => categoryId === props.categoryId)))
    || (binding?.kind === 'dish' && type !== 'video' && !props?.url && dishIds.has(binding.id))
  ))))
  useMenuEntrance(host, motion, `${viewport}:${reading}`)
  useVisibleCategories(host, data.categories)

  useLayoutEffect(() => {
    const element = host.current
    const measure = () => setWidth(element.clientWidth)
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const detail = activeDish && <IntegratedDishDetail key={activeDish.id} dish={activeDish} products={data.dishes} date={now}
    category={data.categories.find(category => category.id === activeDish.categoryId)} settings={theme.settings}
    motion={motion} close={navigation.closeDish} detailRef={navigation.detailRef} />

  return (
    <InlineMenuDetails.Provider value>
      <div ref={host} className={`theme-menu graph-menu${preview ? ' graph-menu--preview' : ''}`} data-graphic-template={document.templateId} data-graphic-device={viewport}
        data-menu-motion={motion.preset} data-menu-motion-profile={motion.profile} data-menu-detail-open={detailOpen || undefined}
        onClick={event => { navigation.handleCoverLink(event); openDishFromRow(event) }} style={{
          ...theme.variables,
          ...(graphicAppearance.detailFont && { '--theme-font': graphicFont(graphicAppearance.detailFont) }),
          ...menuMotionStyle(motion),
        }}>
        {hasDishActions && <MenuInteractionHint />}
        {readingSwitch && <div className="graph-menu__switch"><button type="button" aria-pressed={reading} disabled={detailOpen} onClick={() => setReading(value => !value)}>
          {reading ? <PanelsTopLeft size={17} aria-hidden="true" /> : <List size={17} aria-hidden="true" />}{reading ? 'Ver diseño original' : 'Leer carta en texto'}
        </button></div>}
        {readingSwitch && textList && <div data-menu-index hidden={detailOpen}>
          <ReadingMenu data={data} dishes={data.dishes} title={data.restaurant.name} onDishOpen={navigation.openDish} photos={theme.settings.showPhotos} />
        </div>}
        <main className="graph-menu__pages" aria-label={`Carta de ${data.restaurant.name}`} data-menu-index hidden={textList && !detailOpen}
          style={firstPage ? {
            '--menu-content-width': `${firstPage.width}px`,
            '--order-display': coverFont ? graphicFont(coverFont) : undefined,
          } : undefined}>
          {pages.length > 1 && <nav className="graph-menu__pages-nav" aria-label="Páginas de la carta"
            inert={detailOpen || undefined} aria-hidden={detailOpen || undefined} style={{ visibility: detailOpen ? 'hidden' : undefined }}>
            {pages.map(({ id, name }, index) => <a href={`#grafico-${id}`} key={id}>{name || `Página ${index + 1}`}</a>)}
          </nav>}
          {pages.map((page, index) => <GraphicMenuPage key={page.id} page={page} index={index}
            motion={page.motion && resolvePageMotion(page, document)} detailOpen={detailOpen} reading={textList}
            data={artworkData} onDishOpen={navigation.openDish} photos={theme.settings.showPhotos} />)}
          {supplemental.length > 0 && <div data-menu-index hidden={detailOpen}>
            <ReadingMenu data={data} dishes={supplemental} title="Más de la carta" onDishOpen={navigation.openDish} photos={theme.settings.showPhotos} />
          </div>}
          {checkoutContent || detail}
        </main>
        {cartBar}
      </div>
    </InlineMenuDetails.Provider>
  )
}
