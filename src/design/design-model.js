import { newId } from '../menu-data.js'
import { getActiveTemplate, getTemplate, getTemplateSettings, saveTemplateDesign } from '../template-registry.js'
import { brandColorMap, brandIdentity } from './brand-model.js'

export { DESIGN_EDITOR_PATH } from '../app-routes.js'

export const BASE_APPEARANCE = {
  secondaryFont: 'dm-sans',
  backgroundType: 'solid',
  gradientColor: '#f8f5ed',
  backgroundImage: null,
  texture: 'none',
  productStyle: 'plain',
  priceStyle: 'plain',
  categoryStyle: 'chips',
  buttonStyle: 'solid',
  spacing: 24,
  contentWidth: 1160,
}

const starterBlocks = [
  { type: 'header' },
  { type: 'categories' },
  { type: 'products' },
  { type: 'footer' },
]

export function instantiateBlock(type, defaults = {}, properties = {}, id = newId()) {
  return { id, type, props: { ...defaults, ...properties }, style: {}, responsive: {}, hidden: false, locked: false }
}

export function createDesign(template, settings = template.defaults) {
  const blocks = (template.recipe || starterBlocks).map((recipe, index) => ({
    ...instantiateBlock(recipe.type, {}, recipe.props, `preset-${index + 1}`),
    style: { ...recipe.style },
    responsive: { ...recipe.responsive },
    ...(recipe.hidden ? { hidden: true } : {}),
  }))

  return {
    version: 1,
    templateId: template.id,
    appearance: {
      ...BASE_APPEARANCE,
      background: template.background,
      ink: template.ink,
      ...template.appearance,
      ...settings,
      cover: settings.cover ?? template.coverImage,
    },
    blocks,
  }
}

export function isDesignDocument(value) {
  return value?.version === 1
    && typeof value.templateId === 'string'
    && Boolean(value.appearance)
    && Array.isArray(value.blocks)
}

export function getPublishedDesign(data) {
  if (isDesignDocument(data.design?.document)) return data.design.document
  const template = getActiveTemplate(data)
  return createDesign(template, getTemplateSettings(data, template.id))
}

export function getDraftDesign(data) {
  const draft = data.designEditor?.draft
  return isDesignDocument(draft) ? draft : getPublishedDesign(data)
}

export function getCustomTemplates(data) {
  const templates = data.designEditor?.customTemplates
  return Array.isArray(templates) ? templates.filter(({ document }) => isDesignDocument(document)) : []
}

export function getOriginalDesign(data, document) {
  const custom = getCustomTemplates(data).find(({ id }) => id === document.originId)
  return custom ? { ...custom.document, originId: custom.id } : createDesign(getTemplate(document.templateId))
}

export function getBrand(data) {
  const brand = brandIdentity(data)
  const { primary, secondary } = brandColorMap(brand.palette)
  return {
    logo: brand.logos.primary?.src,
    colors: [primary, secondary, ...brand.palette.filter(({ id }) => id !== 'primary' && id !== 'secondary').map(({ color }) => color)],
    primaryFont: brand.typography.heading.font,
    secondaryFont: brand.typography.body.font,
    images: brand.images,
    buttonStyle: brand.components.button,
  }
}

export function storeDraft(data, document) {
  return { ...data, designEditor: { ...data.designEditor, draft: document } }
}

export function publishDocument(data, document) {
  const next = saveTemplateDesign(storeDraft(data, document), document.templateId, document.appearance)
  const design = { ...next.design, document }
  delete design.graphicDocument
  return { ...next, design }
}

export function sameDesign(first, second) {
  return first === second || JSON.stringify(first) === JSON.stringify(second)
}
