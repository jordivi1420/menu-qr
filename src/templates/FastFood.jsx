import { useRef, useState } from 'react'
import { useCategoryAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import { ArrowDown } from 'lucide-react'
import { DishAction, SoldOutStamp } from '../MenuInteraction.jsx'
import { getProductListing, ProductOfferLabel } from './DishOptions.jsx'
import { DishPhoto, MenuLogo } from './MenuParts.jsx'
import './fast-food.css'

export default function FastFood({ data, date, settings, coverImage, onDishOpen, detail }) {
  const trackCategory = useCategoryAnalytics()
  const { restaurant, categories, dishes } = data
  const [activeId, setActiveId] = useState(null)
  const menuRef = useRef(null)
  const selected = categories.find(category => category.id === activeId)
  const shownCategories = selected ? [selected] : categories

  function selectCategory(id) {
    if (id !== activeId) trackCategory(categories.find(category => category.id === id))
    setActiveId(id)
    if (menuRef.current.getBoundingClientRect().top < 0) menuRef.current.scrollIntoView()
  }

  return (
    <div className="fast-menu">
      <header>
        <div className="fast-menu__mast fast-menu__shell">
          <MenuLogo restaurant={restaurant} size={25} className="fast-menu__logo" />
          <a href="#fast-catalogue">Ver platos <ArrowDown size={17} aria-hidden="true" /></a>
        </div>
        <div className="fast-menu__banner">
          <DishPhoto
            src={coverImage}
            className="fast-menu__cover"
            alt={settings.cover ? '' : 'Patacones con hogao y empanadas costeñas'}
            eager
            reveal="cover"
            fallback={false}
          />
          <div className="fast-menu__banner-inner fast-menu__shell">
            <h1 data-menu-reveal="heading">{restaurant.name}</h1>
          </div>
        </div>
      </header>

      {detail && <main>{detail}</main>}
      <main className="fast-menu__catalogue fast-menu__shell" id="fast-catalogue" ref={menuRef} data-menu-index hidden={Boolean(detail)}>
        {categories.length > 0 && (
          <nav className="fast-menu__categories" aria-label="Categorías de la carta">
            <button type="button" aria-pressed={!selected} onClick={() => selectCategory(null)}>Todos</button>
            {categories.map(category => (
              <button key={category.id} type="button" aria-pressed={selected?.id === category.id} onClick={() => selectCategory(category.id)}>
                {category.name}
              </button>
            ))}
          </nav>
        )}

        {shownCategories.length === 0 && <p className="fast-menu__empty">La carta aún no tiene platos.</p>}
        {shownCategories.map(category => {
          const items = dishes.filter(dish => dish.categoryId === category.id).map(dish => ({
            dish, item: getProductListing(dish, dishes, date),
          }))
          return (
            <section className="fast-menu__section" key={category.id} aria-labelledby={`fast-heading-${category.id}`}>
              <h2 id={`fast-heading-${category.id}`} data-menu-reveal="category">{category.name}</h2>
              {items.length ? (
                <div className="fast-menu__grid">
                  {items.map(({ dish, item }) => (
                    <article key={dish.id} className="fast-menu__item" data-menu-dish={dish.id} data-menu-reveal="dish">
                      {settings.showPhotos && item.lead && (
                        <DishPhoto src={item.lead} alt="" className="fast-menu__photo" fallback={false} />
                      )}
                      <div className="fast-menu__item-copy">
                        <h3>
                          <DishAction dish={item.actionDish} photos={settings.showPhotos} soldOut={!item.available} open={onDishOpen}>{dish.name}</DishAction>
                        </h3>
                        {settings.showDescriptions && dish.description && <p>{dish.description}</p>}
                        <div className="fast-menu__item-end">
                          <span className="fast-menu__price">{item.priceText}</span>
                          <ProductOfferLabel label={item.offer} />
                        </div>
                      </div>
                      {!item.available && <SoldOutStamp />}
                    </article>
                  ))}
                </div>
              ) : <p className="fast-menu__empty">Esta categoría aún no tiene platos.</p>}
            </section>
          )
        })}
      </main>

      <footer className="fast-menu__footer" data-menu-index hidden={Boolean(detail)}>
        <div className="fast-menu__shell">
          <span>{restaurant.name}</span>
          <span>Precios en pesos colombianos (COP)</span>
        </div>
      </footer>
    </div>
  )
}
