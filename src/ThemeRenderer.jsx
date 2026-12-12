import { useRef } from 'react'
import { InlineMenuDetails, MenuInteractionHint, openDishFromRow, useMenuEntrance } from './MenuInteraction.jsx'
import { menuMotionStyle, resolveMenuMotion } from './menu-motion.js'
import { DishDetail, IntegratedDishDetail } from './templates/MenuParts.jsx'
import ClassicPremium from './templates/ClassicPremium.jsx'
import Minimalist from './templates/Minimalist.jsx'
import Gastronomic from './templates/Gastronomic.jsx'
import FastFood from './templates/FastFood.jsx'
import Rustic from './templates/Rustic.jsx'
import Luxury from './templates/Luxury.jsx'
import BlockMenu from './design/BlockMenu.jsx'
import { createDesign, isDesignDocument } from './design/design-model.js'
import { resolveMenuTheme } from './template-registry.js'
import GraphicMenu from './graphic/GraphicMenu.jsx'
import { isGraphicDocument } from './graphic/graphic-model.js'
import { usePublicCatalog } from './usePublicCatalog.js'
import { usePublicDishNavigation } from './usePublicDishNavigation.js'
import './templates/theme-shell.css'

const layouts = { 'classic-premium': ClassicPremium, minimalist: Minimalist, gastronomic: Gastronomic, 'fast-food': FastFood, rustic: Rustic, luxury: Luxury }

function MenuSurface({ data, theme, designDocument, editor, checkoutContent, cartBar }) {
  const host = useRef(null)
  const { template, settings, variables } = theme
  const Layout = layouts[template.layout]
  const restaurant = { ...data.restaurant, logo: settings.logo ?? data.restaurant.logo, color: settings.primary }
  const { data: catalog, now } = usePublicCatalog(data)
  const menuData = { ...(editor ? data : catalog), restaurant }
  const motion = resolveMenuMotion(designDocument?.motion || settings.motion, template.id)
  const inline = !editor
  const checkoutOpen = Boolean(checkoutContent)
  const navigation = usePublicDishNavigation(inline, menuData.dishes, motion.preset === 'none', checkoutOpen)
  const activeDish = menuData.dishes.find(dish => dish.id === navigation.dishId)
  const Detail = inline ? IntegratedDishDetail : DishDetail
  const detail = checkoutContent || (activeDish && (
    <Detail key={activeDish.id} dish={activeDish} products={menuData.dishes} date={now}
      category={data.categories.find(category => category.id === activeDish.categoryId)}
      settings={settings} motion={motion} close={navigation.closeDish} detailRef={navigation.detailRef} />
  ))
  useMenuEntrance(host, motion, template.id, !editor)

  return (
    <InlineMenuDetails.Provider value={inline}>
      <div ref={host} className="theme-menu" data-template={template.id} data-menu-motion={motion.preset} data-menu-motion-profile={motion.profile}
        data-menu-detail-open={(inline && detail) ? true : undefined} style={{ ...variables, ...menuMotionStyle(motion) }}
        onClick={event => { navigation.handleCoverLink(event); openDishFromRow(event) }}>
        {!editor && menuData.dishes.length > 0 && <MenuInteractionHint />}
        {designDocument ? (
          <BlockMenu data={menuData} date={now} document={designDocument} onDishOpen={navigation.openDish}
            editor={editor} detail={inline ? detail : null} />
        ) : <Layout data={menuData} date={now} settings={settings} coverImage={settings.cover ?? template.coverImage}
          onDishOpen={navigation.openDish} detail={inline ? detail : null} />}
        {!inline && detail}
        {cartBar}
      </div>
    </InlineMenuDetails.Provider>
  )
}

export default function ThemeRenderer({ data, templateId, settings, designDocument, editor = null, checkoutContent, cartBar }) {
  if (isGraphicDocument(designDocument)) return <GraphicMenu data={data} document={designDocument} preview />
  if (!templateId && !settings && !designDocument && isGraphicDocument(data.design?.graphicDocument)) {
    return <GraphicMenu data={data} document={data.design.graphicDocument} checkoutContent={checkoutContent} cartBar={cartBar} />
  }
  const published = templateId || settings ? null : data.design?.document
  const sourced = designDocument || (isDesignDocument(published) ? published : null)
  const baseTheme = resolveMenuTheme(data, sourced?.templateId ?? templateId, sourced?.appearance ?? settings, sourced?.appearance)
  const resolved = sourced || (!baseTheme.template.layout ? createDesign(baseTheme.template, baseTheme.settings) : null)
  const theme = resolved && !sourced
    ? resolveMenuTheme(data, resolved.templateId, resolved.appearance, resolved.appearance)
    : baseTheme

  return <MenuSurface key={theme.template.id} data={data} theme={theme} designDocument={resolved} editor={editor}
    checkoutContent={checkoutContent} cartBar={cartBar} />
}
