import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ExternalLink, Play, ShoppingBag, X } from 'lucide-react'
import { productEventDetails, useAnalytics, useVideoAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import { formatPrice, videoSource } from '../menu-data.js'
import { useOrderCart } from '../orders/cart-context.js'
import { getProductPricing, getValidVariants, getVariantPricing, PRODUCT_TYPES, variantLabel } from '../product-model.js'
import { menuScroller, scrollWithinMenu } from '../usePublicDishNavigation.js'
import {
  ComboOptions, DishGallery, ModifierOptions, PromotionDetails, VariantOptions, resolveComboChoices, selectedDishVariant, selectedModifierOptions,
} from './DishOptions.jsx'
import { DishPricing, getDishPriceBreakdown } from './DishPricing.jsx'
import './menu-detail.css'
import './inline-dish-detail.css'

export { DishPhoto, MenuLogo } from './MenuMedia.jsx'

function detailMotion(motion) {
  const duration = motion?.preset === 'none' ? 0 : Math.max(0, motion?.duration ?? 280)
  const exitDuration = Math.round(duration * .68)
  const intensity = Math.max(0, Math.min(100, motion?.intensity ?? 45))
  return {
    duration, exitDuration,
    style: {
      '--detail-duration': `${duration}ms`,
      '--detail-exit-duration': `${exitDuration}ms`,
      '--detail-offset': `${intensity * .24}px`,
      '--detail-photo-scale': 1 + intensity * .00085,
    },
  }
}

export function DishDetail({ close, motion, ...content }) {
  const titleId = useId()
  const dialog = useRef(null)
  const opener = useRef(null)
  const leaving = useRef(false)
  const closeTimer = useRef(null)
  const [closing, setClosing] = useState(false)
  const { duration, exitDuration, style } = detailMotion(motion)

  const restoreView = useCallback(() => {
    const saved = opener.current
    if (!saved) return
    opener.current = null
    const { view, element, x, y, body } = saved
    body.style.removeProperty('--detail-scrollbar-gap')
    if (element?.isConnected && typeof element.focus === 'function') element.focus({ preventScroll: true })
    if (view.scrollX !== x || view.scrollY !== y) view.scrollTo({ left: x, top: y, behavior: 'instant' })
  }, [])

  useLayoutEffect(() => {
    const panel = dialog.current
    const page = panel.ownerDocument
    const view = page.defaultView

    if (!panel.open) {
      opener.current = { view, element: page.activeElement, x: view.scrollX, y: view.scrollY, body: page.body }
      page.body.style.setProperty('--detail-scrollbar-gap', `${Math.max(0, view.innerWidth - page.documentElement.clientWidth)}px`)
      panel.showModal()
    }

    return () => {
      view.clearTimeout(closeTimer.current)
      // React can replay effects while the native dialog remains mounted.
      queueMicrotask(() => {
        if (!panel.isConnected) restoreView()
      })
    }
  }, [restoreView])

  function finishClose() {
    const panel = dialog.current
    if (!panel?.open) return
    panel.ownerDocument.defaultView.clearTimeout(closeTimer.current)
    panel.close()
  }

  function requestClose() {
    const panel = dialog.current
    if (!panel?.open || leaving.current) return
    leaving.current = true
    const view = panel.ownerDocument.defaultView
    if (!exitDuration || view.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finishClose()
      return
    }
    const style = view.getComputedStyle(panel)
    panel.style.setProperty('--detail-exit-from-transform', style.transform)
    panel.style.setProperty('--detail-backdrop-from-opacity', view.getComputedStyle(panel, '::backdrop').opacity)
    setClosing(true)
    // CSS can skip animation if the motion preference changes during dismissal.
    closeTimer.current = view.setTimeout(finishClose, exitDuration + 75)
  }

  return (
    <dialog
      ref={dialog}
      className="menu-detail"
      data-closing={closing || undefined}
      data-motion-disabled={!duration || undefined}
      style={style}
      onClose={() => {
        restoreView()
        close()
      }}
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && event.animationName === 'menu-detail-exit') finishClose()
      }}
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) requestClose()
      }}
    >
      <DishDetailContent {...content} close={requestClose} titleId={titleId} dialog={dialog} />
    </dialog>
  )
}

export function IntegratedDishDetail({ detailRef, motion, ...content }) {
  const titleId = useId()
  const { duration, style } = detailMotion(motion)
  return (
    <section ref={detailRef} id="detalle-producto" className="menu-inline-detail" data-menu-dish-detail
      data-motion-disabled={!duration || undefined} style={style} aria-labelledby={titleId}>
      <DishDetailContent {...content} titleId={titleId} />
    </section>
  )
}

function MobileDetailTotal({ price, reference }) {
  const [totalInView, setTotalInView] = useState(false)

  useEffect(() => {
    const area = reference.current
    if (!area || typeof IntersectionObserver !== 'function') return
    const observer = new IntersectionObserver(([entry]) => {
      setTotalInView(entry.isIntersecting && entry.intersectionRatio === 1)
    }, { root: menuScroller(area), rootMargin: '0px 0px -72px', threshold: 1 })
    observer.observe(area)
    return () => observer.disconnect()
  }, [reference])

  return <div className="menu-inline-detail__total" data-pinned={!totalInView || undefined} aria-hidden="true">
    <span>Total</span><strong>{price}</strong>
  </div>
}

function DishOrderActions({ cart, dish, variant, combo, modifierChoices, available, breakdown }) {
  const statusId = useId()
  const [feedback, setFeedback] = useState(null)
  const groups = (dish.modifierGroups || []).map(group => ({ group, options: selectedModifierOptions([group], modifierChoices) }))
  const required = groups.find(({ group, options }) => options.length < group.min)?.group
  const modifiers = groups.filter(({ options }) => options.length).map(({ group, options }) => ({
    groupId: group.id, optionIds: options.map(({ id }) => id),
  }))
  const comboChoices = combo.flatMap(({ id, selected }) => selected ? [{ itemId: id, optionId: selected.id }] : [])
  const selection = JSON.stringify([variant?.id, modifiers, comboChoices, breakdown.total])
  const requiredMessage = required && (required.options.filter(({ available }) => available !== false).length < required.min
    ? `Faltan opciones disponibles en ${required.name}.`
    : `Elige ${required.min === required.max ? '' : 'al menos '}${required.min} ${required.min === 1 ? 'opción' : 'opciones'} en ${required.name}.`)
  const message = !breakdown.available ? 'Este producto no tiene un precio disponible.'
    : !available ? 'Esta selección está agotada.'
      : requiredMessage || (feedback?.selection === selection ? feedback.message : '')

  function addToCart() {
    const details = [
      variant && variantLabel(dish, variant),
      ...combo.map(({ quantity, selected }) => selected?.reference && `${quantity} × ${selected.reference.name}`),
      ...groups.flatMap(({ options }) => options.map(({ name }) => name)),
    ].filter(Boolean)
    const added = cart.add({
      productId: dish.id, ...(variant && { variantId: variant.id }), quantity: 1, modifiers, comboChoices,
      name: dish.name, unitPrice: breakdown.total, details,
    })
    setFeedback({ selection, message: added ? 'Agregado al carrito.' : 'Alcanzaste el límite del carrito para este pedido.' })
  }

  return <div className="menu-detail__order">
    <div className="menu-detail__order-actions">
      <button type="button" className="menu-detail__add" disabled={!available || !breakdown.available || Boolean(required)}
        aria-describedby={statusId} onClick={addToCart}>
        <span><ShoppingBag size={18} aria-hidden="true" /> Agregar al carrito</span>
        {breakdown.available && <strong>{breakdown.totalLabel}</strong>}
      </button>
      {cart.quantity > 0 && <button type="button" className="menu-detail__view-cart" onClick={cart.openCheckout}>
        Ver carrito <span>({cart.quantity})</span>
      </button>}
    </div>
    <p className="menu-detail__order-status" id={statusId} role="status">{message}</p>
  </div>
}

function DishDetailContent({ dish, category, settings, close, dialog, titleId, products = [], date, backLabel = 'Volver a la carta' }) {
  const cart = useOrderCart()
  const track = useAnalytics()
  const recorded = useRef(false)
  const videoAnalytics = useVideoAnalytics(productEventDetails(dish, category))
  const player = useRef(null)
  const totalRef = useRef(null)
  const playerId = useId()
  const [play, setPlay] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const [variantId, setVariantId] = useState(null)
  const [comboChoices, setComboChoices] = useState({})
  const [modifierChoices, setModifierChoices] = useState({})
  const variants = dish.type === 'variant' ? getValidVariants(dish) : []
  const variant = selectedDishVariant(variants, variantId)
  const pricing = getProductPricing(dish, products, date)
  const selected = variant ? getVariantPricing(variant) : pricing
  const combo = dish.type === 'combo' ? resolveComboChoices(dish.comboItems || [], products, comboChoices) : []
  const available = pricing.available && selected.available && combo.every(item => item.selected?.reference?.available)
  const outOfPeriod = dish.type === 'promotion' && !pricing.active
  const status = outOfPeriod ? 'Promoción no vigente' : available ? 'Disponible' : 'Agotado'
  const discount = pricing.priceAvailable && !outOfPeriod && selected.originalPrice > selected.price
  const extras = selectedModifierOptions(dish.modifierGroups, modifierChoices)
  const extraCost = extras.reduce((sum, option) => sum + option.price, 0)
  const breakdown = getDishPriceBreakdown({ pricing, selected, extraCost, outOfPeriod })
  const photos = settings.showPhotos ? [...new Set([
    variant?.photo, ...(dish.photos || []), dish.photo, pricing.reference?.photo,
  ].filter(Boolean))] : []
  const description = settings.showDescriptions && (variant?.description || dish.description)
  const source = videoSource(dish.video)
  const price = pricing.priceAvailable ? formatPrice(selected.price + extraCost) : 'Precio no disponible'
  const hasInfo = description || source || combo.length > 0 || dish.type === 'promotion' || dish.modifierGroups?.length > 0

  function chooseVariant(id) {
    const choice = variants.find(item => item.id === id)
    if (choice && id !== variant?.id) {
      track?.('variant_select', { ...productEventDetails(dish, category), variantId: id, variantName: variantLabel(dish, choice) })
    }
    setVariantId(id)
  }

  useLayoutEffect(() => {
    if (!track || recorded.current) return
    recorded.current = true
    track('product_open', productEventDetails(dish, category))
  }, [track, dish, category])

  useEffect(() => {
    if (!play || !player.current) return
    const panel = dialog?.current
    if (!panel) {
      scrollWithinMenu(player.current, { block: 'nearest' })
      return
    }
    const overflow = player.current.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom + 16
    if (overflow > 0) panel.scrollBy({ top: overflow })
  }, [dialog, play])

  const video = source && <div className="menu-detail__video">
    {source.type === 'link' ? (
      <a className="menu-video-action" href={source.url} target="_blank" rel="noreferrer" onClick={() => videoAnalytics.request('link')}>
        <ExternalLink size={17} aria-hidden="true" /> Abrir video
      </a>
    ) : (
      <>
        <button type="button" className="menu-video-action" aria-expanded={play} aria-controls={playerId}
          onClick={() => {
            if (play) videoAnalytics.reset()
            else videoAnalytics.request(source.type)
            setPlay(!play)
            setVideoFailed(false)
          }}>
          {play ? <><X size={17} aria-hidden="true" /> Ocultar video</> : <><Play size={17} aria-hidden="true" /> Reproducir video</>}
        </button>
        <div id={playerId} className="menu-detail__player" ref={player} hidden={!play}>
          {play && (source.type === 'embed' ? (
            <iframe className="menu-video" src={source.url} title={`Video de ${dish.name}`}
              allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          ) : !videoFailed && (
            <video className="menu-video" src={source.url} controls playsInline autoPlay aria-label={`Video de ${dish.name}`}
              onPlay={videoAnalytics.playNative} onError={() => setVideoFailed(true)} />
          ))}
          {videoFailed && <p className="menu-video-feedback" role="status">No se pudo reproducir el video en este navegador.</p>}
          {play && (source.type === 'embed' || videoFailed) && (
            <a className="menu-video-source" href={dish.video} target="_blank" rel="noreferrer" onClick={() => videoAnalytics.request('link')}>
              Abrir video en otra pestaña <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      </>
    )}
  </div>

  const toolbar = (
    <div className="menu-detail__toolbar">
      <button type="button" className="menu-detail__close" onClick={close} autoFocus={Boolean(dialog)}>
        <ArrowLeft size={18} aria-hidden="true" /> {backLabel}
      </button>
    </div>
  )
  const title = <h2 id={titleId} data-menu-detail-heading tabIndex={dialog ? undefined : -1}>{dish.name}</h2>
  const categoryLabel = category && <span className="menu-detail__category">{category.name}</span>
  const gallery = photos.length > 0 ? <DishGallery photos={photos} alt={dish.name}>{!dialog && video}</DishGallery>
    : !dialog && video && <div className="menu-detail__visual">{video}</div>
  const copy = description && <p className="menu-detail__description">{description}</p>
  const promotion = <PromotionDetails dish={dish} pricing={pricing} photos={settings.showPhotos} />
  const selections = <VariantOptions dish={dish} variants={variants} variant={variant} choose={chooseVariant}
    inline={!dialog} photos={settings.showPhotos} />
  const components = <ComboOptions items={combo} photos={settings.showPhotos} inline={!dialog}
    choose={(item, choice) => setComboChoices(previous => ({ ...previous, [item]: choice }))} />
  const modifiers = <ModifierOptions groups={dish.modifierGroups} selections={modifierChoices} onChange={setModifierChoices}
    basePrice={pricing.priceAvailable ? selected.price : undefined} inline={!dialog} photos={settings.showPhotos}
    showTotal={Boolean(dialog)} />
  const order = cart && <DishOrderActions cart={cart} dish={dish} variant={variant} combo={combo} modifierChoices={modifierChoices}
    available={available} breakdown={breakdown} />

  if (!dialog) return (
    <>
      {toolbar}
      <div className={`menu-inline-detail__layout${gallery ? ' menu-inline-detail__layout--media' : ''}`}>
        {gallery}
        <div className="menu-detail__body">
          <header className="menu-detail__summary">
            {categoryLabel}
            {title}
            <div className="menu-inline-detail__base">
              {breakdown.available && <span className="menu-inline-detail__base-label">Precio base</span>}
              <span className={`menu-detail__price${breakdown.available ? '' : ' menu-detail__price--pending'}`}>
                {breakdown.available ? formatPrice(breakdown.base) : breakdown.totalLabel}
              </span>
            </div>
            <div className="menu-inline-detail__facts">
              <span className="menu-detail__status" data-available={available || undefined}>{status}</span>
              <span>{PRODUCT_TYPES[dish.type] || PRODUCT_TYPES.simple}</span>
            </div>
          </header>
          {copy}
          {components}
          {promotion}
          {selections}
          {modifiers}
          <DishPricing breakdown={breakdown} totalRef={totalRef} />
          {order}
        </div>
      </div>
      {!cart && breakdown.available && <MobileDetailTotal price={breakdown.totalLabel} reference={totalRef} />}
    </>
  )

  return (
    <>
      {toolbar}
      <div className={`menu-detail__layout${photos.length ? ' menu-detail__layout--photo' : ''}`}>
        <header className="menu-detail__summary">
          {title}
          <div className="menu-detail__meta">
            {categoryLabel}
            <div className="menu-detail__cost" aria-live="polite" aria-atomic="true">
              <div className="menu-detail__pricing">
                {!available && <span className="menu-detail__status">{status}</span>}
                {discount && <del className="menu-detail__original"><span className="sr-only">Antes </span>{formatPrice(selected.originalPrice + extraCost)}</del>}
                <span className={`menu-detail__price${pricing.priceAvailable ? '' : ' menu-detail__price--pending'}`}>{price}</span>
              </div>
              {discount && <span className="menu-detail__savings">Ahorras {formatPrice(selected.originalPrice - selected.price)}</span>}
            </div>
          </div>
        </header>
        {gallery}
        {dish.type === 'variant' && (
          <div className="menu-detail__selection">
            {selections}
          </div>
        )}
        {(hasInfo || order) && <div className="menu-detail__info">
          {copy}
          {components}
          {promotion}
          {modifiers}
          {video}
          {order}
        </div>}
      </div>
    </>
  )
}


