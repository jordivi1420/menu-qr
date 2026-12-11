const groups = {
  street: 'Comida callejera',
  america: 'Cocina de América',
  asia: 'Cocina asiática',
  europe: 'Cocina europea',
  world: 'África, India y Oriente Medio',
  grill: 'Parrilla y mariscos',
  bakery: 'Panadería y postres',
  drinks: 'Café y bebidas',
  ingredients: 'Vegetales e ingredientes',
}

const collections = [
  ['Grabado en tinta', [
    ['hamburguesa', 'Hamburguesa', 'street', 'burger carne queso sésamo'],
    ['pizza', 'Porción de pizza', 'street', 'italia pepperoni pizzería'],
    ['tacos', 'Tacos', 'america', 'mexicano méxico tortilla'],
    ['papas', 'Papas fritas', 'street', 'patatas french fries'],
    ['nigiri', 'Nigiri de salmón', 'asia', 'sushi japonés pescado arroz'],
    ['ramen', 'Tazón de ramen', 'asia', 'japonés sopa fideos caldo'],
    ['dumplings', 'Dumplings', 'asia', 'gyoza china asiática vapor'],
    ['pad-thai', 'Pad thai', 'asia', 'tailandés fideos lima'],
    ['arepa', 'Arepa rellena', 'america', 'colombia venezuela maíz'],
    ['empanadas', 'Empanadas', 'america', 'colombia argentina aperitivo'],
    ['pescado', 'Pescado frito', 'grill', 'pargo caribe mar limón'],
    ['ceviche', 'Ceviche', 'america', 'perú mariscos pescado limón'],
    ['croissant', 'Croissant', 'bakery', 'cruasán panadería francés hojaldre'],
    ['capuchino', 'Capuchino', 'drinks', 'café espresso latte café caliente'],
    ['tarta-chocolate', 'Tarta de chocolate', 'bakery', 'torta pastel postre'],
    ['helado', 'Cono de helado', 'bakery', 'barquillo postre nieve'],
  ]],
  ['Serigrafía', [
    ['bistec', 'Bistec a la parrilla', 'grill', 'steak carne asado'],
    ['pollo', 'Muslo de pollo', 'grill', 'asado frito churrasco'],
    ['camarones', 'Camarones', 'grill', 'gambas langostinos mariscos'],
    ['pulpo', 'Pulpo', 'grill', 'tentáculos mariscos'],
    ['falafel', 'Pita con falafel', 'world', 'oriente medio garbanzos pan árabe'],
    ['burrito', 'Burrito', 'america', 'mexicano tortilla tex mex'],
    ['burrata', 'Burrata con tomate', 'europe', 'italia queso albahaca'],
    ['ensalada', 'Ensalada fresca', 'ingredients', 'vegetariano hortalizas remolacha'],
    ['baguette', 'Baguettes', 'bakery', 'pan francés masa madre'],
    ['panqueques', 'Torre de panqueques', 'bakery', 'pancakes desayuno brunch'],
    ['dona', 'Dona glaseada', 'bakery', 'donut rosquilla postre'],
    ['rollo-canela', 'Rollo de canela', 'bakery', 'bollería cinnamon roll'],
    ['coctel-copa', 'Cóctel cítrico', 'drinks', 'cocktail bar coctelería martini'],
    ['jamaica', 'Té de jamaica', 'drinks', 'hibisco bebida fría té helado'],
    ['matcha', 'Matcha con perlas', 'drinks', 'bubble tea boba té verde'],
    ['limonada', 'Limonada de coco', 'drinks', 'bebida fría lima hielo'],
  ]],
  ['Grabado a color', [
    ['pollo-mantequilla', 'Pollo a la mantequilla', 'world', 'india butter chicken curry naan'],
    ['samosas', 'Samosas', 'world', 'india especias aperitivo'],
    ['tajin', 'Tajín marroquí', 'world', 'magreb marruecos tagine'],
    ['injera', 'Injera etíope', 'world', 'etiopía áfrica garbanzos'],
    ['peri-peri', 'Pollo peri-peri', 'europe', 'portugal asado picante'],
    ['paella', 'Paella', 'europe', 'españa arroz mariscos'],
    ['croquetas', 'Croquetas cubanas', 'america', 'cuba fritura caribe'],
    ['feijoada', 'Feijoada', 'america', 'brasil frijoles negro guiso'],
    ['pasta', 'Pasta corta', 'europe', 'italia fusilli tornillos fideos'],
    ['bao', 'Panes bao', 'asia', 'china vapor dumplings pan'],
    ['bibimbap', 'Bibimbap coreano', 'asia', 'corea arroz vegetales huevo'],
    ['takoyaki', 'Takoyaki', 'asia', 'japón pulpo bolas'],
    ['ajo', 'Cabeza de ajo', 'ingredients', 'dientes condimento'],
    ['chile', 'Chile rojo', 'ingredients', 'ají guindilla picante pimiento'],
    ['aguacate', 'Aguacate', 'ingredients', 'palta avocado vegetariano'],
    ['limon', 'Gajos de limón', 'ingredients', 'cítricos lima fruta'],
  ]],
]

export const FOOD_ART_GROUPS = Object.values(groups)
export const FOOD_ART_STYLES = [...collections.map(([style]) => style), 'Recorte fotográfico']

export const FOOD_ART = [
  ...collections.flatMap(([style, items]) => items.map(([id, name, group, keywords]) => ({
    id, name, group: groups[group], keywords, style, inkArtwork: style === 'Grabado en tinta',
    src: `/images/food-elements/${id}.webp`,
  }))),
  ...[
    ['burger-photo', 'Hamburguesa recortada', 'street', 'burger urbana carne', 'graphic-urban-burger.webp'],
    ['cappuccino-photo', 'Cappuccino recortado', 'drinks', 'café espuma', 'graphic-coffee-cappuccino.webp'],
    ['latte-photo', 'Latte recortado', 'drinks', 'café hielo', 'graphic-coffee-latte.webp'],
    ['coldbrew-photo', 'Cold brew recortado', 'drinks', 'café frío', 'graphic-coffee-coldbrew.webp'],
  ].map(([id, name, group, keywords, filename]) => ({
    id, name, group: groups[group], keywords, style: 'Recorte fotográfico', src: `/images/${filename}`,
  })),
].map((entry) => ({ ...entry, thumbnail: `/images/food-elements/thumbs/${entry.id}.webp` }))

const highlights = ['hamburguesa', 'pizza', 'tacos', 'ensalada', 'nigiri', 'arepa', 'capuchino', 'coctel-copa']
export const FEATURED_FOOD_ART = highlights.map((id) => FOOD_ART.find((item) => item.id === id))
const searchable = FOOD_ART.map((entry) => [
  entry,
  `${entry.name} ${entry.group} ${entry.style} ${entry.keywords}`.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es'),
])

export function findFoodArt(needle) {
  return needle ? searchable.filter(([, index]) => index.includes(needle)).map(([entry]) => entry) : FOOD_ART
}
