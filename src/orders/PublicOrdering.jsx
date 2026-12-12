import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, ShoppingBag } from 'lucide-react'
import { formatPrice } from '../menu-data.js'
import { invoke } from '../saas/firebase.js'
import { useOrderCart } from './cart-context.js'
import OrderCartProvider from './OrderCartProvider.jsx'
import './orders-public.css'

const OrderCheckout = lazy(() => import('./OrderCheckout.jsx'))

function CartBar() {
  const cart = useOrderCart()
  if (!cart?.quantity) return null
  return <div className="order-cart-bar">
    <button type="button" onClick={cart.openCheckout}>
      <span className="order-cart-bar-count"><ShoppingBag size={19} aria-hidden="true" />{cart.quantity}</span>
      <span>Ver carrito</span>
      <strong>{formatPrice(cart.total)}</strong>
      <ArrowRight size={17} aria-hidden="true" />
    </button>
  </div>
}

function CheckoutLoading() {
  return <p className="order-checkout-status" role="status">Preparando tu pedido…</p>
}

export default function PublicOrdering({ slug, restaurant, checkout, children }) {
  const [options, setOptions] = useState(null)
  const [atCheckout, setAtCheckout] = useState(checkout)
  const menuPath = `/menu/${slug}`

  useEffect(() => {
    let active = true
    invoke('getTableOrderOptions', { slug }, { timeout: 15_000 }).then(result => {
      if (active) setOptions(result)
    }, () => { if (active) setOptions({ acceptsOrders: false }) })
    return () => { active = false }
  }, [slug])

  useEffect(() => {
    const sync = () => setAtCheckout(window.location.pathname.replace(/\/+$/, '') === `${menuPath}/checkout`)
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [menuPath])

  useEffect(() => {
    document.title = `${atCheckout ? 'Tu pedido · ' : ''}${restaurant.name} · CartaViva`
  }, [atCheckout, restaurant.name])

  function navigate(href) {
    window.history.pushState(null, '', href)
    setAtCheckout(window.location.pathname === `${menuPath}/checkout`)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const enabled = options?.acceptsOrders === true
  const menuHref = `${menuPath}${window.location.search}`
  const checkoutContent = atCheckout ? <section className="order-checkout" data-menu-checkout aria-label="Pedido a la mesa">
    <div className="order-checkout-toolbar">
      <a className="order-return" href={menuHref} onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        navigate(menuHref)
      }}><ArrowLeft size={17} aria-hidden="true" /> Volver a la carta</a>
    </div>
    {enabled ? <Suspense fallback={<CheckoutLoading />}><OrderCheckout /></Suspense>
      : options ? <div className="order-empty">
        <ShoppingBag size={28} aria-hidden="true" /><h1 tabIndex={-1}>Pedidos desde la carta no disponibles</h1>
        <p>Consulta con el equipo del restaurante para solicitar tu pedido.</p>
      </div> : <CheckoutLoading />}
  </section> : null

  return <OrderCartProvider slug={slug} navigate={navigate} enabled={enabled}>
    {children({ checkoutContent, cartBar: enabled && !atCheckout ? <CartBar /> : null })}
  </OrderCartProvider>
}
