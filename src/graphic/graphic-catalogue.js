import { renderCollectionContinuation } from './graphic-collection-kit.js'

const geometry = ['x', 'y', 'width', 'height']

function equivalent(left, right) {
  if (left === right) return true
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) return false
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every(key => Object.hasOwn(right, key) && equivalent(left[key], right[key]))
}

function catalogueBindings(page) {
  const categories = new Map()
  const dishes = new Map()
  const groups = new Set()
  for (const board of [page, ...Object.values(page.variants || {})]) {
    const positions = new Map()
    let categoryId
    for (const { type, props, binding, hidden, name } of board.objects) {
      if (type === 'catalog' && !hidden) groups.add(props?.categoryId || '')
      if (binding?.kind === 'category' && binding.field === 'name') {
        categoryId = binding.id
        if (!categories.has(categoryId)) categories.set(categoryId, props?.text ?? name)
      }
      if (binding?.kind !== 'dish') continue
      if (!dishes.has(binding.id)) dishes.set(binding.id, {})
      if (categoryId && binding.field === 'name') positions.set(binding.id, categoryId)
      const fields = dishes.get(binding.id)
      fields[binding.field] ??= props?.text ?? (binding.field === 'photo' ? props?.src ?? '' : undefined)
    }
    for (const [id, category] of positions) dishes.get(id).categoryId ??= category
  }
  return { categories, dishes, groups }
}

function mergeSettings(saved, old, next) {
  if (equivalent(old, next)) return saved
  const result = { ...saved }
  for (const key of Object.keys({ ...old, ...next })) {
    if (!equivalent(saved?.[key], old?.[key])) continue
    if (Object.hasOwn(next || {}, key)) result[key] = next[key]
    else delete result[key]
  }
  return equivalent(result, saved) ? saved : result
}

function updateBoard(board, old, next) {
  const was = new Map(old.objects.map(object => [object.id, object]))
  const willBe = new Map(next.objects.map(object => [object.id, object]))
  const saved = new Set(board.objects.map(object => object.id))
  const before = new Map()
  let additions = []

  // Insert generated products in recipe order while retaining saved layer order and deletions.
  for (const object of next.objects) {
    if (saved.has(object.id)) {
      if (additions.length) before.set(object.id, additions)
      additions = []
    } else if (!was.has(object.id)) additions.push(object)
  }

  const objects = board.objects.flatMap(object => {
    const inserted = before.get(object.id) || []
    const previous = was.get(object.id)
    if (!previous) return [...inserted, object]
    const replacement = willBe.get(object.id)
    if (!replacement) return inserted
    const position = Object.fromEntries(geometry.map(key => [key, object[key] + (replacement[key] - previous[key])]))
    const props = mergeSettings(object.props, previous.props, replacement.props)
    const style = mergeSettings(object.style, previous.style, replacement.style)
    const binding = equivalent(object.binding, previous.binding) && !equivalent(previous.binding, replacement.binding)
      ? replacement.binding : object.binding
    if (props === object.props && style === object.style && binding === object.binding && geometry.every(key => position[key] === object[key])) return [...inserted, object]
    return [...inserted, { ...object, ...position, width: Math.max(1, position.width), height: Math.max(1, position.height), props, style, binding }]
  }).concat(additions)
  if (objects.length === board.objects.length && objects.every((object, index) => object === board.objects[index])) return board
  const height = Math.max(board.height + next.height - old.height, ...objects.map(object => Math.ceil(object.y + object.height)))
  return { ...board, height, objects }
}

function updatePage(page, old, next) {
  if (!page.objects.some(object => old.objects.some(({ id }) => object.id === id))) return page
  const desktop = updateBoard(page, old, next)
  const variants = Object.fromEntries(Object.entries(page.variants || {}).map(([device, board]) => [device,
    updateBoard(board, old.variants?.[device] || old, next.variants?.[device] || next),
  ]))
  if (desktop === page && Object.keys(variants).every(device => variants[device] === page.variants[device])) return page
  return { ...desktop, ...(page.variants && { variants }) }
}

export function reflowGraphicCatalogue(document, data, create) {
  if (!create || document.templateVersion || !Array.isArray(document.catalogSnapshot)) return document
  const pages = document.pages.map(page => ({ page, ...catalogueBindings(page) }))
  const isContinuation = ({ page }) => document.collectionPages && /^coleccion-\d+$/.test(page.id)
    && page.objects.some(({ id }) => id === 'continuation-rule')
  let generated = pages.filter(entry => ['main-page', 'page-original'].includes(entry.page.id) || isContinuation(entry))
  if (!generated.length) return document

  const folded = new Set()
  const foldedProducts = new Set()
  if (generated.some(isContinuation)) {
    const main = generated.find(({ page }) => page.id === 'main-page')
    const inline = catalogueBindings(create(data).pages[0]).dishes
    for (const entry of generated.filter(isContinuation)) {
      if (!main || !entry.dishes.size || ![...entry.dishes.keys()].every(id => inline.has(id) && !main.dishes.has(id))) continue
      if (![...entry.categories.keys()].every(id => main.categories.has(id))) continue
      const { page } = entry
      const original = renderCollectionContinuation({ ...data, categories: data.categories.filter(({ id }) => entry.categories.has(id)),
        dishes: data.dishes.filter(({ id }) => entry.dishes.has(id)), catalogProducts: data.dishes },
      document.appearance, page.id, `Carta · ${page.id.split('-')[1]}`)
      if (!equivalent(page, original)) continue
      folded.add(entry)
      for (const id of entry.dishes.keys()) foldedProducts.add(id)
    }
    generated = generated.filter(entry => !folded.has(entry))
  }

  const groups = new Set(pages.flatMap(entry => [...entry.groups]))
  const productPages = new Map()
  const categoryPages = new Map()
  for (const entry of generated) {
    for (const id of entry.categories.keys()) categoryPages.set(id, entry)
    for (const id of entry.dishes.keys()) productPages.set(id, entry)
    entry.previous = []
    entry.current = []
    entry.categoriesAdded = new Set()
  }
  const manualProducts = new Set(pages.filter(entry => !generated.includes(entry) && !folded.has(entry)).flatMap(entry => [...entry.dishes.keys()]))
  const current = new Map(data.dishes.map(dish => [dish.id, dish]))
  const tracked = new Set(document.catalogSnapshot)
  for (const id of new Set([...tracked, ...productPages.keys()])) {
    if (foldedProducts.has(id)) continue
    if (manualProducts.has(id) && !productPages.has(id)) continue
    const dish = current.get(id)
    const entry = productPages.get(id) || categoryPages.get(dish?.categoryId)
    if (!entry) continue
    const saved = entry.dishes.get(id)
    const categoryId = document.categoryIdsByProduct?.[id] || saved?.categoryId || dish?.categoryId
    if (!categoryId) continue
    entry.previous.push({ ...dish, id, categoryId, name: saved?.name ?? dish?.name ?? '',
      description: saved?.description ?? dish?.description ?? '', available: saved?.available === 'Agotado' ? false : dish?.available,
    })
  }
  for (const dish of data.dishes) {
    const existing = productPages.get(dish.id)
    if (!existing && (manualProducts.has(dish.id) || groups.has('') || groups.has(dish.categoryId))) continue
    const entry = existing?.categories.has(dish.categoryId) ? existing : categoryPages.get(dish.categoryId) || generated.at(-1)
    entry.current.push(dish)
    entry.categoriesAdded.add(dish.categoryId)
  }
  for (const category of data.categories) {
    if (!categoryPages.has(category.id) && !groups.has('') && !groups.has(category.id)) generated.at(-1).categoriesAdded.add(category.id)
  }

  const replacements = new Map()
  for (const entry of generated) {
    const previousCategories = new Set([...entry.categories.keys(), ...entry.previous.map(({ categoryId }) => categoryId)])
    const oldCategories = data.categories.filter(({ id }) => previousCategories.has(id))
      .map(category => ({ ...category, name: entry.categories.get(category.id) || category.name }))
    const knownIds = new Set(oldCategories.map(({ id }) => id))
    for (const [id, name] of entry.categories) if (!knownIds.has(id)) oldCategories.push({ id, name })
    const categories = data.categories.filter(({ id }) => entry.categories.has(id) || entry.categoriesAdded.has(id))
    const render = (categories, dishes, catalogProducts) => {
      const source = { ...data, categories, dishes, catalogProducts, layoutSinglePage: true }
      return isContinuation(entry) ? renderCollectionContinuation(source, document.appearance, entry.page.id, entry.page.name) : create(source).pages[0]
    }
    const old = render(oldCategories, entry.previous, data.dishes)
    const next = render(categories, entry.current, data.dishes)
    const page = updatePage(entry.page, old, next)
    replacements.set(entry.page, page)
    if (page !== entry.page) for (const id of catalogueBindings(page).dishes.keys()) tracked.add(id)
  }
  const updated = pages.filter(entry => !folded.has(entry)).map(({ page }) => replacements.get(page) || page)
  if (!folded.size && updated.every((page, index) => page === document.pages[index])) return document
  const categoryIdsByProduct = Object.fromEntries(generated.flatMap(({ current }) => current.map(({ id, categoryId }) => [id, categoryId])))
  return { ...document, pages: updated, catalogSnapshot: [...tracked], categoryIdsByProduct }
}
