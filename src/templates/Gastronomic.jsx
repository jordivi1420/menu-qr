import { useRef, useState } from 'react'
import { useCategoryAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import {
  ArrowDown, MapPin, Utensils,
} from 'lucide-react'
import { DishAction, SoldOutStamp } from '../MenuInteraction.jsx'
import { getProductListing, ProductOfferLabel } from './DishOptions.jsx'
import { DishPhoto, MenuLogo } from './MenuParts.jsx'
import './Gastronomic.css'

function DishCard({ dish, products, date, settings, open }) {
  const item = getProductListing(dish, products, date)
  return (
    <article className="menu-dish" data-menu-dish={dish.id} data-menu-reveal="dish">
      {settings.showPhotos && (
        <div className="menu-photo"><DishPhoto src={item.lead} fallback /></div>
      )}
      <div className="menu-dish__body">
        <h3>
          <DishAction dish={item.actionDish} photos={settings.showPhotos} soldOut={!item.available} open={open}>{dish.name}</DishAction>
        </h3>
        {settings.showDescriptions && dish.description && <p>{dish.description}</p>}
        <div className="menu-dish__meta">
          <span className="menu-price">{item.priceText}</span>
          <ProductOfferLabel label={item.offer} />
        </div>
      </div>
      {!item.available && <SoldOutStamp />}
    </article>
  )
}

export default function Gastronomic({ data, date, settings, coverImage, onDishOpen, detail }) {
  const trackCategory = useCategoryAnalytics()
  const { restaurant, categories, dishes } = data
  const categoriesAnchor = useRef(null)
  const [categoryId, setCategoryId] = useState(null)
  const selected = categories.find((category) => category.id === categoryId)
  const visibleCategories = selected ? [selected] : categories
  const usingDemoCover = !settings.cover

  function chooseCategory(id) {
    if (id !== categoryId) trackCategory(categories.find(category => category.id === id))
    setCategoryId(id)
    if (categoriesAnchor.current.getBoundingClientRect().top < 0) {
      categoriesAnchor.current.scrollIntoView()
    }
  }

  return (
    <div className="public-menu">
      <header className="public-masthead">
        <div className="public-shell public-masthead__inner">
          <div className="public-restaurant">
            <MenuLogo className="public-mark" size={26} restaurant={restaurant} />
            <span>{restaurant.name}</span>
          </div>
          <span className="public-location"><MapPin size={15} aria-hidden="true" /> La Guajira, Colombia</span>
        </div>
      </header>

      <main>
        <div className="public-shell">
          <section className="public-hero" aria-labelledby="public-hero-title">
            <div className="public-hero__copy" data-menu-reveal="heading">
              <h1 id="public-hero-title">La Guajira <em>a la mesa.</em></h1>
              <p>Cocina guajira, entre mar y tierra.</p>
              <a className="public-hero__link" href="#carta">
                Explorar la carta <ArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
            <img
              className="public-hero__image"
              data-menu-reveal="cover"
              src={coverImage}
              alt={usingDemoCover ? 'Pargo frito con arroz de coco, patacones y limón' : ''}
              width="1500"
              height="1000"
              fetchPriority="high"
            />
          </section>
        </div>

        <div id="carta" ref={categoriesAnchor} data-menu-index hidden={Boolean(detail)} />
        {detail}
        <div className="public-categories" data-menu-index hidden={Boolean(detail)}>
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

        <div className="public-shell public-menu__sections" data-menu-index hidden={Boolean(detail)}>
          {visibleCategories.length
            ? visibleCategories.map((category) => {
              const items = dishes.filter((dish) => dish.categoryId === category.id)
              return (
                <section className="menu-section" key={category.id} aria-labelledby={`menu-section-${category.id}`}>
                  <div className="menu-section__header">
                    <h2 id={`menu-section-${category.id}`} data-menu-reveal="category">{category.name}</h2>
                  </div>
                  {items.length ? (
                    <div className="menu-section__grid">
                      {items.map((dish) => <DishCard key={dish.id} dish={dish} products={dishes} date={date} settings={settings} open={onDishOpen} />)}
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

      <footer className="public-footer" data-menu-index hidden={Boolean(detail)}>
        <div className="public-shell public-footer__inner">
          <span>{restaurant.name}</span>
          <span>Precios en pesos colombianos (COP)</span>
        </div>
      </footer>
    </div>
  )
}

