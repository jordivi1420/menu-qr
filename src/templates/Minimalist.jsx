import { useRef, useState } from 'react'
import { useCategoryAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import { ChevronDown } from 'lucide-react'
import { DishAction, SoldOutStamp } from '../MenuInteraction.jsx'
import { getProductListing, ProductOfferLabel } from './DishOptions.jsx'
import { DishPhoto, MenuLogo } from './MenuParts.jsx'
import './minimalist.css'

export default function Minimalist({ data, date, settings, coverImage, onDishOpen, detail }) {
  const trackCategory = useCategoryAnalytics()
  const { restaurant, categories, dishes } = data
  const [categoryId, setCategoryId] = useState(null)
  const listRef = useRef(null)
  const activeCategory = categories.find(category => category.id === categoryId)
  const shownCategories = activeCategory ? [activeCategory] : categories

  function chooseCategory(id) {
    if (id !== categoryId) trackCategory(categories.find(category => category.id === id))
    setCategoryId(id)
    if (listRef.current.getBoundingClientRect().top < 0) listRef.current.scrollIntoView()
  }

  return (
    <div className="minimalist">
      <header className="minimalist__mast minimalist__shell">
        <div className="minimalist__identity" data-menu-reveal="heading">
          <MenuLogo restaurant={restaurant} size={32} className="minimalist__logo" />
          <div>
            <h1>{restaurant.name}</h1>
            <p>Carta digital</p>
          </div>
        </div>
        {coverImage && (
          <DishPhoto src={coverImage} className="minimalist__cover" alt="" eager reveal="cover" />
        )}
      </header>

      {detail && <main>{detail}</main>}
      <main className="minimalist__index minimalist__shell" ref={listRef} data-menu-index hidden={Boolean(detail)}>
        {categories.length > 0 && (
          <>
            <nav className="minimalist__nav" aria-label="Categorías de la carta">
              <button type="button" aria-pressed={!activeCategory} onClick={() => chooseCategory(null)}>Toda la carta</button>
              {categories.map(category => (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={activeCategory?.id === category.id}
                  onClick={() => chooseCategory(category.id)}
                >
                  {category.name}
                </button>
              ))}
            </nav>
            <label className="minimalist__select">
              <span>Categoría</span>
              <span className="minimalist__select-control">
                <select value={activeCategory?.id || ''} onChange={event => chooseCategory(event.target.value || null)}>
                  <option value="">Toda la carta</option>
                  {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </label>
          </>
        )}

        <div className="minimalist__sections">
          {!shownCategories.length && <p className="minimalist__empty">La carta aún no tiene platos.</p>}
          {shownCategories.map(category => {
            const items = dishes.filter(dish => dish.categoryId === category.id).map(dish => ({
              dish, item: getProductListing(dish, dishes, date),
            }))
            return (
              <section key={category.id} aria-labelledby={`minimal-heading-${category.id}`} className="minimalist__section">
                <h2 id={`minimal-heading-${category.id}`} data-menu-reveal="category">{category.name}</h2>
                {items.length ? (
                  <div className="minimalist__lines">
                    {items.map(({ dish, item }) => (
                      <article key={dish.id} className="minimalist__item" data-menu-dish={dish.id} data-menu-reveal="dish">
                        {settings.showPhotos && item.lead && (
                          <DishPhoto src={item.lead} alt="" className="minimalist__photo" fallback={false} />
                        )}
                        <div className="minimalist__item-copy">
                          <h3>
                            <DishAction dish={item.actionDish} photos={settings.showPhotos} soldOut={!item.available} open={onDishOpen}>{dish.name}</DishAction>
                          </h3>
                          {settings.showDescriptions && dish.description && <p>{dish.description}</p>}
                        </div>
                        <div className="minimalist__amount">
                          <span>{item.priceText}</span>
                          <ProductOfferLabel label={item.offer} />
                        </div>
                        {!item.available && <SoldOutStamp />}
                      </article>
                    ))}
                  </div>
                ) : <p className="minimalist__empty">Esta categoría aún no tiene platos.</p>}
              </section>
            )
          })}
        </div>
      </main>

      <footer className="minimalist__footer minimalist__shell" data-menu-index hidden={Boolean(detail)}>Precios en pesos colombianos (COP).</footer>
    </div>
  )
}
