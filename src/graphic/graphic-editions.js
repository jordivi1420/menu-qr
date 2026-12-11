import { CREATIVE_FIRST } from './graphic-creative-first.js'
import { CREATIVE_SECOND } from './graphic-creative-second.js'
import { INTERNATIONAL_FIRST } from './graphic-international-first.js'
import { INTERNATIONAL_SECOND } from './graphic-international-second.js'

const recipeRevisions = {
  'chalk-and-soul': 2,
  'pop-art-burger': 2,
  'brasil-acai': 2,
  'match-day': 2,
  'brutalist-food': 2,
}

export function hasGraphicRecipeUpdate(id, document) {
  return (recipeRevisions[id] ?? 0) > (document?.recipeRevision ?? 0)
}

function editions(collection, recipes) {
  return recipes.map(({ create, ...metadata }) => ({
    ...metadata,
    collection,
    create(data) {
      const document = create(data)
      return {
        ...document,
        ...(recipeRevisions[metadata.id] && { recipeRevision: recipeRevisions[metadata.id] }),
        appearance: { ...document.appearance, detailFont: document.appearance.display || document.appearance.font },
      }
    },
  }))
}

export const GRAPHIC_EDITIONS = [
  ...editions('Gastronomía internacional', [...INTERNATIONAL_FIRST, ...INTERNATIONAL_SECOND]),
  ...editions('Diseños creativos', [...CREATIVE_FIRST, ...CREATIVE_SECOND]),
]
