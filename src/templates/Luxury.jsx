import { useRef, useState } from 'react'
import { useCategoryAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import { ArrowDown, Play } from 'lucide-react'
import { DishAction } from '../MenuInteraction.jsx'
import { getProductListing, ProductOfferLabel } from './DishOptions.jsx'
import { DishPhoto, MenuLogo } from './MenuParts.jsx'
import './Luxury.css'

function LuxuryDish({ dish, products, date, settings, onDishOpen }) {
  const item = getProductListing(dish, products, date)
  return (
    <article className="luxury-dish" data-menu-dish={dish.id} data-menu-reveal="dish">
      {settings.showPhotos && item.lead && (
        <DishPhoto src={item.lead} alt="" className="luxury-dish__image" />
      )}
      <div className="luxury-dish__body">
        <div className="luxury-dish__title">
          <h3>
            <DishAction dish={item.actionDish} photos={settings.showPhotos} open={onDishOpen}>{dish.name}</DishAction>
          </h3>
          <span className="luxury-dish__price">{item.priceText}</span>
        </div>
        {settings.showDescriptions && dish.description && <p>{dish.description}</p>}
        {(!item.available || item.video || item.offer) && (
          <div className="luxury-dish__status">
            {!item.available && <span className="luxury-unavailable">Agotado</span>}
            <ProductOfferLabel label={item.offer} />
            {item.video && <span className="luxury-video"><Play size={13} aria-hidden="true" /> Video</span>}
          </div>
        )}
      </div>
    </article>
  )
}

export default function Luxury({ data, date, settings, coverImage, onDishOpen, detail }) {
  const trackCategory = useCategoryAnalytics()
  const { restaurant, categories, dishes } = data
  const content = useRef(null)
  const [categoryId, setCategoryId] = useState(null)
  const selected = categories.find((category) => category.id === categoryId)

  function chooseCategory(id) {
    if (id !== categoryId) trackCategory(categories.find(category => category.id === id))
    setCategoryId(id)
    if (content.current.getBoundingClientRect().top < 0) content.current.scrollIntoView()
  }

  return (
    <div className="luxury-template">
      <header className="luxury-cover">
        <img className="luxury-cover__photo" src={coverImage} alt="" fetchPriority="high" data-menu-reveal="cover" />
        <div className="luxury-cover__copy" data-menu-reveal="heading">
          <MenuLogo restaurant={restaurant} size={58} className="luxury-mark" />
          <h1>{restaurant.name}</h1>
          <a className="luxury-cover__link" href="#luxury-menu">
            Explorar la carta <ArrowDown size={17} aria-hidden="true" />
          </a>
        </div>
      </header>

      {detail && <main>{detail}</main>}
      <div id="luxury-menu" className="luxury-content" ref={content} data-menu-index hidden={Boolean(detail)}>
        {categories.length > 0 && (
          <nav className="luxury-navigation" aria-label="Categorías de la carta">
            <button type="button" aria-pressed={!selected} onClick={() => chooseCategory(null)}>Todo</button>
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
        )}

        <main className="luxury-menu">
          {categories.length === 0 && <p className="luxury-empty">La carta aún no tiene platos.</p>}
          {(selected ? [selected] : categories).map((category) => {
            const categoryDishes = dishes.filter((dish) => dish.categoryId === category.id)
            const headingId = `luxury-category-${category.id}`

            return (
              <section className="luxury-category" key={category.id} aria-labelledby={headingId}>
                <div className="luxury-category__header">
                  <h2 id={headingId} data-menu-reveal="category">{category.name}</h2>
                </div>
                {categoryDishes.length > 0 ? (
                  <div className={`luxury-dishes${settings.showPhotos ? ' luxury-dishes--photo' : ''}`}>
                    {categoryDishes.map((dish) => (
                      <LuxuryDish key={dish.id} dish={dish} products={dishes} date={date} settings={settings} onDishOpen={onDishOpen} />
                    ))}
                  </div>
                ) : <p className="luxury-empty">Esta categoría aún no tiene platos.</p>}
              </section>
            )
          })}
        </main>
      </div>

      <footer className="luxury-footer" data-menu-index hidden={Boolean(detail)}>Precios en pesos colombianos (COP)</footer>
    </div>
  )
}
