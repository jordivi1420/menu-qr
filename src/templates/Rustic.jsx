import { ArrowDown } from 'lucide-react'
import { useCategoryAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import { DishAction, SoldOutStamp } from '../MenuInteraction.jsx'
import { getProductListing, ProductOfferLabel } from './DishOptions.jsx'
import { DishPhoto, MenuLogo } from './MenuParts.jsx'
import './rustic.css'

export default function Rustic({ data, date, settings, coverImage, onDishOpen, detail }) {
  const trackCategory = useCategoryAnalytics()
  const { restaurant, categories, dishes } = data

  return (
    <div className="rustic-menu">
      <header className="rustic-menu__mast" data-menu-reveal="heading">
        <div className="rustic-menu__mast-inner rustic-menu__shell">
          <MenuLogo restaurant={restaurant} size={32} className="rustic-menu__logo" />
          <h1>{restaurant.name}</h1>
          <p>Carta de la casa</p>
        </div>
      </header>

      <main className="rustic-menu__shell">
        {categories.length > 0 && (
          <nav className="rustic-menu__nav" aria-label="Categorías de la carta" inert={Boolean(detail)}
            aria-hidden={detail ? true : undefined} style={detail ? { visibility: 'hidden' } : undefined}>
            {categories.map(category => (
              <a href={`#rustic-${category.id}`} key={category.id} onClick={() => trackCategory(category)}>
                {category.name} <ArrowDown size={13} aria-hidden="true" />
              </a>
            ))}
          </nav>
        )}
        <DishPhoto
          src={coverImage}
          className="rustic-menu__cover"
          alt={settings.cover ? '' : 'Pargo frito servido en vajilla artesanal'}
          eager
          reveal="cover"
          fallback={false}
        />
        {detail}
        <div className="rustic-menu__chapters" data-menu-index hidden={Boolean(detail)}>
          {categories.length === 0 && <p className="rustic-menu__empty">La carta aún no tiene platos.</p>}
          {categories.map(category => {
            const items = dishes.filter(dish => dish.categoryId === category.id).map(dish => ({
              dish, item: getProductListing(dish, dishes, date),
            }))
            return (
              <section key={category.id} id={`rustic-${category.id}`} className="rustic-menu__chapter" aria-labelledby={`rustic-title-${category.id}`}>
                <h2 id={`rustic-title-${category.id}`} data-menu-reveal="category">{category.name}</h2>
                {items.length ? (
                  <div className="rustic-menu__entries">
                    {items.map(({ dish, item }) => (
                      <article className="rustic-menu__entry" key={dish.id} data-menu-dish={dish.id} data-menu-reveal="dish">
                        <div className="rustic-menu__copy">
                          <div className="rustic-menu__dish-heading">
                            <h3>
                              <DishAction dish={item.actionDish} photos={settings.showPhotos} soldOut={!item.available} open={onDishOpen}>{dish.name}</DishAction>
                            </h3>
                            <span className="rustic-menu__price">{item.priceText}</span>
                          </div>
                          {settings.showDescriptions && dish.description && <p>{dish.description}</p>}
                          <ProductOfferLabel label={item.offer} />
                        </div>
                        {settings.showPhotos && item.lead && (
                          <DishPhoto src={item.lead} alt="" className="rustic-menu__photo" fallback={false} />
                        )}
                        {!item.available && <SoldOutStamp />}
                      </article>
                    ))}
                  </div>
                ) : <p className="rustic-menu__empty">Esta categoría aún no tiene platos.</p>}
              </section>
            )
          })}
        </div>
      </main>

      <footer className="rustic-menu__footer rustic-menu__shell" data-menu-index hidden={Boolean(detail)}>Precios en pesos colombianos (COP).</footer>
    </div>
  )
}
