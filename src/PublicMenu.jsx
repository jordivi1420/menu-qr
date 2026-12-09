import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown, ArrowUpRight, ExternalLink, ImageOff, MapPin, Play, Utensils, X,
} from 'lucide-react'
import { formatPrice, videoSource } from './menu-data.js'
import { BrandMark } from './shared.jsx'
import './public-menu.css'

function readableAccent(color) {
  const hex = /^#[0-9a-f]{6}$/i.test(color) ? color : '#a44730'
  for (let factor = 1; factor >= 0; factor -= 0.08) {
    const rgb = [1, 3, 5].map((start) => Math.round(parseInt(hex.slice(start, start + 2), 16) * factor))
    const light = rgb.map((channel) => {
      const value = channel / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    })
    if (light[0] * 0.2126 + light[1] * 0.7152 + light[2] * 0.0722 <= 0.143) {
      return `rgb(${rgb.join(' ')})`
    }
  }
  return '#2a3324'
}

function RestaurantMark({ logo }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className="public-mark" aria-hidden="true">
      {logo && !failed
        ? <img src={logo} alt="" onError={() => setFailed(true)} />
        : <BrandMark size={26} />}
    </span>
  )
}

function MenuPhoto({ src, detail = false }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className={detail ? 'menu-photo menu-photo--detail' : 'menu-photo'}>
      {src && !failed
        ? <img src={src} alt="" loading={detail ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} />
        : <ImageOff size={24} strokeWidth={1.5} aria-hidden="true" />}
    </div>
  )
}

function DishCard({ dish, open }) {
  return (
    <article className="menu-dish">
      <MenuPhoto key={dish.photo} src={dish.photo} />
      <div className="menu-dish__body">
        <h3>
          <button type="button" onClick={() => open(dish.id)} aria-haspopup="dialog">
            {dish.name}
            <span className="menu-dish__arrow"><ArrowUpRight size={16} aria-hidden="true" /></span>
          </button>
        </h3>
        {dish.description && <p>{dish.description}</p>}
        <div className="menu-dish__meta">
          <span className="menu-price">{formatPrice(dish.price)}</span>
          {!dish.available && <span className="menu-sold-out">Agotado</span>}
        </div>
      </div>
    </article>
  )
}

function DishDetail({ dish, category, close }) {
  const dialog = useRef(null)
  const [play, setPlay] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const source = videoSource(dish.video)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="menu-detail"
      onClose={close}
      aria-labelledby="dish-detail-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current.close()
      }}
    >
      <div className="menu-detail__inner">
        <button type="button" className="menu-detail__close" aria-label="Cerrar detalle" onClick={() => dialog.current.close()} autoFocus>
          <X size={20} aria-hidden="true" />
        </button>
        {dish.photo && <MenuPhoto key={dish.photo} src={dish.photo} detail />}
        <div className="menu-detail__copy">
          <h2 id="dish-detail-title">{dish.name}</h2>
          {category && <p className="menu-detail__category">{category.name}</p>}
          {dish.description && <p className="menu-detail__description">{dish.description}</p>}
          <div className="menu-detail__meta">
            <span className="menu-price">{formatPrice(dish.price)}</span>
            {!dish.available && <span className="menu-sold-out">Agotado</span>}
          </div>
          {source?.type === 'link' && (
            <a className="menu-video-action" href={source.url} target="_blank" rel="noreferrer">
              <ExternalLink size={17} aria-hidden="true" /> Abrir video
            </a>
          )}
          {source && source.type !== 'link' && (
            <button
              type="button"
              className="menu-video-action"
              aria-expanded={play}
              onClick={() => {
                setPlay(!play)
                setVideoFailed(false)
              }}
            >
              {play
                ? <><X size={17} aria-hidden="true" /> Ocultar video</>
                : <><Play size={17} aria-hidden="true" /> Reproducir video</>}
            </button>
          )}
          {play && source?.type === 'embed' && (
            <iframe
              className="menu-video"
              src={source.url}
              title={`Video de ${dish.name}`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}
          {play && source?.type === 'video' && !videoFailed && (
            <video
              className="menu-video"
              src={source.url}
              controls
              playsInline
              autoPlay
              aria-label={`Video de ${dish.name}`}
              onError={() => setVideoFailed(true)}
            />
          )}
          {videoFailed && (
            <p className="menu-video-feedback" role="status">No se pudo reproducir el video en este navegador.</p>
          )}
          {play && (source?.type === 'embed' || (videoFailed && source?.type === 'video')) && (
            <a className="menu-video-source" href={dish.video} target="_blank" rel="noreferrer">
              Abrir video en otra pestaña <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </dialog>
  )
}

export default function PublicMenu({ data }) {
  const { restaurant, categories, dishes } = data
  const categoriesAnchor = useRef(null)
  const [categoryId, setCategoryId] = useState(null)
  const [dishId, setDishId] = useState(null)
  const selected = categories.find((category) => category.id === categoryId)
  const visibleCategories = selected ? [selected] : categories
  const activeDish = dishes.find((dish) => dish.id === dishId)

  function chooseCategory(id) {
    setCategoryId(id)
    if (categoriesAnchor.current.getBoundingClientRect().top < 0) {
      categoriesAnchor.current.scrollIntoView()
    }
  }

  return (
    <div
      className="public-menu"
      style={{
        '--menu-brand': restaurant.color,
        '--menu-accent': readableAccent(restaurant.color),
      }}
    >
      <header className="public-masthead">
        <div className="public-shell public-masthead__inner">
          <div className="public-restaurant">
            <RestaurantMark key={restaurant.logo} logo={restaurant.logo} />
            <span>{restaurant.name}</span>
          </div>
          <span className="public-location"><MapPin size={15} aria-hidden="true" /> La Guajira, Colombia</span>
        </div>
      </header>

      <main>
        <div className="public-shell">
          <section className="public-hero" aria-labelledby="public-hero-title">
            <div className="public-hero__copy">
              <h1 id="public-hero-title">La Guajira <em>a la mesa.</em></h1>
              <p>Cocina guajira, entre mar y tierra.</p>
              <a className="public-hero__link" href="#carta">
                Explorar la carta <ArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
            <img
              className="public-hero__image"
              src="/images/hero.webp"
              alt="Pargo frito con arroz de coco, patacones y limón"
              width="1500"
              height="1000"
              fetchPriority="high"
            />
          </section>
        </div>

        <div id="carta" ref={categoriesAnchor} />
        <div className="public-categories">
          <div className="public-shell">
            <nav aria-label="Categorías de la carta" className="public-categories__nav">
              <button type="button" aria-pressed={!selected} onClick={() => chooseCategory(null)}>
                Todos
              </button>
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  aria-pressed={selected?.id === category.id}
                  onClick={() => chooseCategory(category.id)}
                >
                  {category.name}
                </button>
              ))}
            </nav>
          </div>
        </div>

        <div className="public-shell public-menu__sections">
          {visibleCategories.length
            ? visibleCategories.map((category) => {
              const items = dishes.filter((dish) => dish.categoryId === category.id)
              return (
                <section className="menu-section" key={category.id} aria-labelledby={`menu-section-${category.id}`}>
                  <div className="menu-section__header">
                    <h2 id={`menu-section-${category.id}`}>{category.name}</h2>
                  </div>
                  {items.length ? (
                    <div className="menu-section__grid">
                      {items.map((dish) => <DishCard key={dish.id} dish={dish} open={setDishId} />)}
                    </div>
                  ) : <p className="menu-empty">Esta categoría aún no tiene platos.</p>}
                </section>
              )
            })
            : (
              <section className="menu-empty menu-empty--standalone" aria-label="Estado de la carta">
                <Utensils size={26} aria-hidden="true" />
                <p>La carta aún no tiene platos.</p>
              </section>
            )}
        </div>
      </main>

      <footer className="public-footer">
        <div className="public-shell public-footer__inner">
          <span>{restaurant.name}</span>
          <span>Precios en pesos colombianos (COP)</span>
        </div>
      </footer>
      {activeDish && (
        <DishDetail
          key={activeDish.id}
          dish={activeDish}
          category={categories.find((category) => category.id === activeDish.categoryId)}
          close={() => setDishId(null)}
        />
      )}
    </div>
  )
}
