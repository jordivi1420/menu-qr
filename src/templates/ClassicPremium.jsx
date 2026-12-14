import { Film } from 'lucide-react'
import { useCategoryAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import { DishAction } from '../MenuInteraction.jsx'
import { getProductListing, ProductOfferLabel } from './DishOptions.jsx'
import { DishPhoto, MenuLogo } from './MenuParts.jsx'
import './ClassicPremium.css'

function ClassicDish({ dish, products, date, settings, onDishOpen }) {
  const item = getProductListing(dish, products, date)
  return (
    <li className="classic-dish" data-menu-dish={dish.id} data-menu-reveal="dish">
      {settings.showPhotos && item.lead && (
        <DishPhoto src={item.lead} alt="" className="classic-dish__photo" />
      )}
      <div className="classic-dish__body">
        <h3>
          <DishAction dish={item.actionDish} photos={settings.showPhotos} open={onDishOpen}>{dish.name}</DishAction>
        </h3>
        {settings.showDescriptions && dish.description && <p>{dish.description}</p>}
        {(!item.available || item.video || item.offer) && (
          <div className="classic-dish__status">
            {!item.available && <span className="classic-status">Agotado</span>}
            <ProductOfferLabel label={item.offer} />
            {item.video && <span className="classic-video"><Film size={13} aria-hidden="true" /> Video</span>}
          </div>
        )}
      </div>
      <span className="classic-price">{item.priceText}</span>
    </li>
  )
}

export default function ClassicPremium({ data, date, settings, coverImage, onDishOpen, detail }) {
  const trackCategory = useCategoryAnalytics()
  const { restaurant, categories, dishes } = data

  return (
    <div className="classic-template">
      <div className="classic-paper">
        <div className="classic-paper__ornament" aria-hidden="true">
          <i /><i /><i /><i />
        </div>

        <header className="classic-masthead" data-menu-reveal="heading">
          <MenuLogo restaurant={restaurant} size={54} className="classic-mark" />
          <h1>{restaurant.name}</h1>
          <span className="classic-divider" aria-hidden="true"><i /><i /><i /></span>
        </header>

        <div className={`classic-cover${settings.cover ? ' classic-cover--custom' : ''}`} data-menu-reveal="cover">
          <img src={coverImage} alt="" fetchPriority="high" />
        </div>

        {categories.length > 0 && (
          <nav className="classic-navigation" aria-label="Categorías de la carta" data-menu-index hidden={Boolean(detail)}>
            {categories.map((category) => (
              <a href={`#classic-category-${category.id}`} key={category.id} onClick={() => trackCategory(category)}>{category.name}</a>
            ))}
          </nav>
        )}

        {detail && <main>{detail}</main>}
        <main className="classic-menu" data-menu-index hidden={Boolean(detail)}>
          {categories.length === 0 && <p className="classic-empty">La carta aún no tiene platos.</p>}
          {categories.map((category) => {
            const categoryDishes = dishes.filter((dish) => dish.categoryId === category.id)
            const headingId = `classic-category-${category.id}`
            return (
              <section className="classic-category" key={category.id} aria-labelledby={headingId}>
                <h2 id={headingId} data-menu-reveal="category">{category.name}</h2>
                {categoryDishes.length > 0 ? (
                  <ul className="classic-dishes">
                    {categoryDishes.map((dish) => (
                      <ClassicDish key={dish.id} dish={dish} products={dishes} date={date} settings={settings} onDishOpen={onDishOpen} />
                    ))}
                  </ul>
                ) : <p className="classic-empty">Esta categoría aún no tiene platos.</p>}
              </section>
            )
          })}
        </main>

        <footer className="classic-footer" data-menu-index hidden={Boolean(detail)}>Precios en pesos colombianos (COP)</footer>
      </div>
    </div>
  )
}
