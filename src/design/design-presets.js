const block = (type, props = {}, style = {}, responsive = {}) => ({ type, props, style, responsive })

const header = (variant, props, style, responsive) => block(
  'header',
  { variant, showLogo: true, ...props },
  style,
  responsive,
)

const categories = (variant, style) => block('categories', { variant }, style)
const products = (variant, props, style, responsive) => block('products', { variant, ...props }, style, responsive)
const grid = (variant, props, style, responsive) => block('grid', { variant, ...props }, style, responsive)
const featured = (variant, title, style, responsive) => block('featured', { variant, title }, style, responsive)
const divider = (variant, style) => block('divider', { variant }, style)
const shape = (variant, size, style, responsive) => block('shape', { variant, size }, style, responsive)
const coverPhoto = (style, responsive) => block('image', { source: 'cover', image: '', alt: '' }, style, responsive)
const footer = (props, style) => block('footer', { showCurrency: true, ...props }, style)

const covers = {
  pizza: '/images/cover-pizza.webp',
  coffee: '/images/cover-coffee.webp',
  sushi: '/images/cover-sushi.webp',
  tacos: '/images/cover-tacos.webp',
  cocktails: '/images/cover-cocktails.webp',
  grill: '/images/cover-grill.webp',
  pastry: '/images/cover-pastry.webp',
  garden: '/images/cover-vegetal.webp',
  seafood: '/images/hero.webp',
  tropical: '/images/jamaica.webp',
  burger: '/images/portada-rapida.webp',
}

export const DESIGN_PRESETS = [
  {
    id: 'pizzeria',
    name: 'Pizzería',
    style: 'Casuales',
    description: 'Un cartel naranja de gran formato con portada partida, precios destacados y una carta ágil en dos columnas.',
    background: '#fff5e6',
    ink: '#23170d',
    primary: '#a6320c',
    secondary: '#674437',
    fonts: ['barlow', 'fraunces', 'dm-sans'],
    coverImage: covers.pizza,
    appearance: { productStyle: 'plain', priceStyle: 'tag', categoryStyle: 'tiles', spacing: 17, contentWidth: 1140 },
    recipe: [
      header('split', { showCover: true }, {
        background: '#b83b08', color: '#ffffff', font: 'barlow', fontWeight: 800, textSize: 81, imageHeight: 340, padding: 25,
      }, { mobile: { textSize: 47, imageHeight: 142, padding: 13 } }),
      categories('inherit', { background: '#fae1c5', padding: 9, borderWidth: 0 }),
      featured('band', 'Destacado de la carta', { background: '#f7dcc0', color: '#442014', align: 'left', padding: 13 }, {
        mobile: { imageHeight: 86, padding: 9 },
      }),
      products('columns', { categoryStyle: 'rule' }, undefined, { mobile: { columns: 1 }, tablet: { columns: 2 } }),
      footer({ showName: false }, { background: '#b83b08', color: '#ffffff' }),
    ],
  },
  {
    id: 'cafeteria',
    name: 'Cafetería',
    style: 'Contemporáneas',
    description: 'Papel blanco, marco redondeado y bandas negras que separan listas de lectura rápida.',
    background: '#faf8f4',
    ink: '#171717',
    primary: '#161616',
    secondary: '#4d4944',
    fonts: ['barlow', 'dm-sans', 'fraunces'],
    coverImage: covers.coffee,
    appearance: {
      productStyle: 'plain', priceStyle: 'plain', categoryStyle: 'underline', buttonStyle: 'pill',
      showPhotos: false, spacing: 14, contentWidth: 920,
    },
    recipe: [
      header('frame', { subtitle: 'Carta', showCover: false }, {
        font: 'barlow', textSize: 66, fontWeight: 800, align: 'center',
        borderColor: '#171717', radius: 28,
      }, { mobile: { textSize: 43, radius: 23 } }),
      categories('inherit', { align: 'center', padding: 5 }),
      products('columns', { categoryStyle: 'bar' }, { padding: 6 }, { mobile: { columns: 1 }, tablet: { columns: 2 } }),
      coverPhoto({ maxWidth: 430, imageHeight: 145, align: 'center', radius: 20 }, {
        mobile: { imageHeight: 100 },
      }),
      footer({ text: 'Gracias por visitarnos', showName: false }, { align: 'center' }),
    ],
  },
  {
    id: 'sushi',
    name: 'Sushi',
    style: 'Elegantes',
    description: 'Fondo negro, encabezados naranja, listas alineadas y un remate fotográfico entre ondas geométricas.',
    background: '#0f0d0c',
    ink: '#fff8f0',
    primary: '#ff916d',
    secondary: '#d7beab',
    fonts: ['barlow', 'dm-sans', 'cormorant'],
    coverImage: covers.sushi,
    appearance: {
      productStyle: 'plain', priceStyle: 'plain', categoryStyle: 'underline', buttonStyle: 'outline',
      showPhotos: false, spacing: 16, contentWidth: 870,
    },
    recipe: [
      header('centered', { showCover: false, ctaText: '' }, {
        background: '#0f0d0c', color: '#ff916d', font: 'barlow', textSize: 61, fontWeight: 800, align: 'center', padding: 0,
      }, { mobile: { textSize: 42 } }),
      categories('inherit', { align: 'left', padding: 5, color: '#fff8f0' }),
      products('table', { categoryStyle: 'bar' }, { padding: 0 }),
      shape('waves', 60, { color: '#ab6a50', align: 'right', maxWidth: 235, opacity: .8 }, { mobile: { maxWidth: 130 } }),
      coverPhoto({
        imageHeight: 255, imageRatio: '3 / 2', radius: 0,
      }, { mobile: { imageHeight: 148 } }),
      footer({ showName: true }, { color: '#d7beab', align: 'center' }),
    ],
  },
  {
    id: 'mexicana',
    name: 'Cocina Mexicana',
    style: 'Casuales',
    description: 'Tierra de comal, verdes intensos y una cuadrícula fotográfica con color de mercado.',
    background: '#fff1d7',
    ink: '#321912',
    primary: '#963323',
    secondary: '#29543d',
    fonts: ['fraunces', 'barlow', 'dm-sans'],
    coverImage: covers.tacos,
    appearance: { productStyle: 'outlined', priceStyle: 'pill', categoryStyle: 'tiles', buttonStyle: 'pill', spacing: 19, contentWidth: 1080 },
    recipe: [
      header('stacked', { showCover: true }, {
        background: '#943323', color: '#fff6e5', font: 'fraunces', textSize: 66, fontWeight: 700, imageHeight: 220, padding: 15,
      }, { mobile: { textSize: 42, imageHeight: 139 } }),
      categories('inherit', { background: '#e5e6c8', padding: 7 }),
      grid('tiles', { columns: 3, categoryStyle: 'bar' }, { radius: 8, imageRatio: '5 / 4' }, {
        mobile: { columns: 1 }, tablet: { columns: 2 },
      }),
      shape('ribbon', 9, { color: '#963323' }),
      footer({ showName: true }, { align: 'center' }),
    ],
  },
  {
    id: 'cocteleria',
    name: 'Bar y Coctelería',
    style: 'Elegantes',
    description: 'Una portada nocturna y listas pareadas en tonos de vino, cristal y cobre.',
    background: '#29141e',
    ink: '#fff0e7',
    primary: '#efad8b',
    secondary: '#e2bdc7',
    fonts: ['cormorant', 'dm-sans', 'fraunces'],
    coverImage: covers.cocktails,
    appearance: { productStyle: 'plain', priceStyle: 'plain', categoryStyle: 'underline', buttonStyle: 'text', spacing: 22, contentWidth: 1030 },
    recipe: [
      header('overlay', { showCover: true, ctaText: 'Ver la carta' }, {
        color: '#fff5ee', font: 'cormorant', textSize: 91, fontWeight: 600, imageHeight: 405, padding: 27,
      }, { mobile: { textSize: 53, imageHeight: 250, padding: 16 } }),
      divider('double', { color: '#ac7469', maxWidth: 360, align: 'center' }),
      categories('inherit', { align: 'center' }),
      products('columns', { categoryStyle: 'centered' }, undefined, { mobile: { columns: 1 }, tablet: { columns: 2 } }),
      footer({ showName: true }, { color: '#e2bdc7', borderWidth: 1, borderColor: '#70404e', align: 'center' }),
    ],
  },
  {
    id: 'marisqueria',
    name: 'Marisquería',
    style: 'Editoriales',
    description: 'Azules costeros, fotografía panorámica y una galería con espacio para cada plato.',
    background: '#edf5f5',
    ink: '#172d36',
    primary: '#1e5368',
    secondary: '#436574',
    fonts: ['cormorant', 'fraunces', 'dm-sans'],
    coverImage: covers.seafood,
    appearance: { productStyle: 'plain', priceStyle: 'tag', categoryStyle: 'underline', buttonStyle: 'outline', spacing: 22, contentWidth: 1160 },
    recipe: [
      header('panorama', { showCover: true }, {
        background: '#d9e9ed', color: '#173441', font: 'cormorant', textSize: 70, imageHeight: 225, padding: 19,
      }, { mobile: { textSize: 43, imageHeight: 150, padding: 15 } }),
      shape('waves', 22, { color: '#4a8293', maxWidth: 240 }),
      categories('inherit', { align: 'left' }),
      grid('feature', { columns: 2, categoryStyle: 'rule' }, { imageRatio: '3 / 2', radius: 0 }, {
        mobile: { columns: 1 },
      }),
      footer({ showName: true }, { color: '#365c6a', background: '#dae9eb' }),
    ],
  },
  {
    id: 'parrilla',
    name: 'Parrilla',
    style: 'Artesanales',
    description: 'Metal oscuro, cobre y gusto tipográfico de carta de fuego, con filas de precios firmes.',
    background: '#221913',
    ink: '#fff0da',
    primary: '#ffb268',
    secondary: '#dcb995',
    fonts: ['barlow', 'fraunces', 'dm-sans'],
    coverImage: covers.grill,
    appearance: { productStyle: 'plain', priceStyle: 'tag', categoryStyle: 'stacked', buttonStyle: 'outline', spacing: 19, contentWidth: 970 },
    recipe: [
      header('left', { showCover: true }, {
        background: '#34251b', color: '#ffb268', font: 'barlow', fontWeight: 800, textSize: 77,
        borderWidth: 1, borderColor: '#775137', imageHeight: 280,
      }, { mobile: { textSize: 47, imageHeight: 162, padding: 14 } }),
      featured('band', 'Destacado de la carta', { background: '#3b2a1e', color: '#ffe5c5', radius: 0 }),
      categories('inherit', { color: '#ffbb81', borderWidth: 1, borderColor: '#775137', padding: 6 }),
      products('table', { categoryStyle: 'rule' }, { imageHeight: 64 }),
      footer({ showName: true }, { color: '#dcb995', align: 'left' }),
    ],
  },
  {
    id: 'reposteria',
    name: 'Repostería',
    style: 'Artesanales',
    description: 'Rosa de papel, melocotón y una vitrina escalonada con énfasis en las fotografías.',
    background: '#fff5f5',
    ink: '#462039',
    primary: '#842d56',
    secondary: '#6f4b61',
    fonts: ['fraunces', 'cormorant', 'dm-sans'],
    coverImage: covers.pastry,
    appearance: { productStyle: 'filled', priceStyle: 'pill', categoryStyle: 'chips', buttonStyle: 'pill', spacing: 21, contentWidth: 1090 },
    recipe: [
      header('frame', { showCover: true }, {
        background: '#f7dce8', color: '#612447', font: 'fraunces', textSize: 59, fontWeight: 600,
        borderWidth: 1, borderColor: '#d6a2bc', radius: 24, imageHeight: 225, align: 'center',
      }, { mobile: { textSize: 39, imageHeight: 150, radius: 19 } }),
      categories('inherit', { align: 'center' }),
      grid('masonry', { columns: 3, categoryStyle: 'centered' }, { radius: 16, imageRatio: '4 / 3' }, {
        mobile: { columns: 1 }, tablet: { columns: 2 },
      }),
      divider('dots', { color: '#9b5578', maxWidth: 270, align: 'center' }),
      footer({ text: 'Gracias por compartir la mesa', showName: false }, { align: 'center' }),
    ],
  },
  {
    id: 'vegetal',
    name: 'Cocina Vegetal',
    style: 'Contemporáneas',
    description: 'Papel en verde claro, una fotografía luminosa y un plato destacado seguido de un listado compacto.',
    background: '#edf2e5',
    ink: '#253125',
    primary: '#315334',
    secondary: '#536748',
    fonts: ['cormorant', 'dm-sans', 'fraunces'],
    coverImage: covers.garden,
    appearance: { productStyle: 'outlined', priceStyle: 'plain', categoryStyle: 'stacked', buttonStyle: 'outline', spacing: 24, contentWidth: 1120 },
    recipe: [
      header('split', { showCover: true }, {
        background: '#dce8ce', color: '#263b29', font: 'cormorant', textSize: 78, fontWeight: 600,
        radius: 0, imageHeight: 300, padding: 21,
      }, { mobile: { textSize: 46, imageHeight: 166, padding: 17 } }),
      featured('spotlight', 'Selección de la carta', { background: '#f6f7eb', align: 'left', borderColor: '#91a68a', borderWidth: 1 }),
      categories('inherit', { align: 'left', maxWidth: 810 }),
      products('compact', { categoryStyle: 'rule' }, { imageHeight: 56, radius: 0 }),
      footer({ showName: true }, { background: '#dce8ce', align: 'left' }),
    ],
  },
  {
    id: 'tropical',
    name: 'Tropical',
    style: 'Casuales',
    description: 'Verde botella, naranja hibisco y productos en mosaico de costa.',
    background: '#fff3d7',
    ink: '#232c19',
    primary: '#ad3e1c',
    secondary: '#355547',
    fonts: ['fraunces', 'barlow', 'dm-sans'],
    coverImage: covers.tropical,
    appearance: { productStyle: 'filled', priceStyle: 'tag', categoryStyle: 'chips', buttonStyle: 'pill', spacing: 18, contentWidth: 1200 },
    recipe: [
      header('panorama', { subtitle: 'La carta', showCover: true }, {
        background: '#214838', color: '#fff0c7', font: 'fraunces', fontWeight: 700, textSize: 63, imageHeight: 207, radius: 0,
      }, { mobile: { textSize: 43, imageHeight: 132 } }),
      shape('ribbon', 12, { color: '#c34b2b', maxWidth: 730, align: 'left' }),
      categories('inherit', { color: '#63331b', align: 'left', padding: 4 }),
      grid('cards', { columns: 3, categoryStyle: 'bar' }, { imageRatio: '1 / 1', radius: 13 }, {
        mobile: { columns: 1 }, tablet: { columns: 2 },
      }),
      footer({ showName: true }, { background: '#214838', color: '#fff0c7' }),
    ],
  },
  {
    id: 'art-deco',
    name: 'Art Déco',
    style: 'Elegantes',
    description: 'Geometría escalonada, oro envejecido y una carta simétrica que recuerda a un salón de los años veinte.',
    background: '#152925',
    ink: '#fff4dc',
    primary: '#e4cb84',
    secondary: '#c6d0a5',
    fonts: ['cormorant', 'barlow', 'dm-sans'],
    coverImage: null,
    appearance: {
      productStyle: 'plain', priceStyle: 'tag', categoryStyle: 'tiles', buttonStyle: 'outline',
      showPhotos: false, spacing: 19, contentWidth: 890,
    },
    recipe: [
      header('frame', { showCover: true }, {
        color: '#e4cb84', font: 'cormorant', textSize: 74, fontWeight: 600, borderWidth: 3, radius: 0, borderColor: '#b59a61',
        padding: 25,
      }, { mobile: { textSize: 44, padding: 14 } }),
      shape('frame', 38, { color: '#e4cb84', align: 'center', maxWidth: 135 }),
      categories('inherit', { color: '#e4cb84', align: 'center', padding: 4 }),
      products('columns', { categoryStyle: 'centered' }, undefined, { mobile: { columns: 1 }, tablet: { columns: 2 } }),
      divider('double', { color: '#b59a61', maxWidth: 410, align: 'center' }),
      footer({ showName: true }, { color: '#d6d6b5', align: 'center' }),
    ],
  },
  {
    id: 'retro',
    name: 'Retro y Vintage',
    style: 'Casuales',
    description: 'Rojo de rótulo, crema y una banda ajedrezada con el ritmo de una cafetería clásica.',
    background: '#fbebd3',
    ink: '#292d30',
    primary: '#a82b37',
    secondary: '#315a62',
    fonts: ['barlow', 'fraunces', 'dm-sans'],
    coverImage: null,
    appearance: { productStyle: 'outlined', priceStyle: 'pill', categoryStyle: 'chips', buttonStyle: 'pill', spacing: 17, contentWidth: 980 },
    recipe: [
      header('left', { subtitle: 'Carta', showCover: true }, {
        color: '#fdecda', background: '#a82b37', font: 'barlow', fontWeight: 800, textSize: 76, radius: 16, padding: 18,
      }, { mobile: { textSize: 48, padding: 14 } }),
      shape('checker', 18, { color: '#315a62', background: '#fbebd3', maxWidth: 720, align: 'left' }),
      featured('band', 'Destacado de la carta', { background: '#dde7db', color: '#234447', borderWidth: 1, borderColor: '#85a19a' }),
      categories('inherit', { align: 'left' }),
      products('table', { categoryStyle: 'bar' }, { padding: 6, radius: 12 }),
      footer({ showName: false }, { color: '#315a62' }),
    ],
  },
  {
    id: 'gourmet',
    name: 'Restaurante Gourmet',
    style: 'Elegantes',
    description: 'El plato destacado abre la carta, seguido de una selección en formato editorial.',
    background: '#f6eee3',
    ink: '#35251f',
    primary: '#713e3d',
    secondary: '#6d5549',
    fonts: ['cormorant', 'fraunces', 'dm-sans'],
    coverImage: null,
    appearance: { productStyle: 'plain', priceStyle: 'plain', categoryStyle: 'stacked', buttonStyle: 'text', spacing: 26, contentWidth: 1040 },
    recipe: [
      header('inline', { showCover: true }, {
        color: '#533132', font: 'cormorant', fontWeight: 600, textSize: 55, borderWidth: 1, borderColor: '#bd9d8a',
        padding: 16,
      }, { mobile: { textSize: 39, padding: 12 } }),
      featured('spotlight', 'Selección de la carta', {
        imageRatio: '5 / 4', imageHeight: 275, background: '#ead8c8', color: '#59302d', align: 'left', padding: 18,
      }),
      categories('inherit', { maxWidth: 740, align: 'left' }),
      grid('ledger', { columns: 2, categoryStyle: 'plain' }, { imageHeight: 69, radius: 0 }, { mobile: { columns: 1 } }),
      footer({ showName: true }, { color: '#6d5549', align: 'right' }),
    ],
  },
  {
    id: 'moderno',
    name: 'Moderno',
    style: 'Contemporáneas',
    description: 'Azul tinta, planos claros y una cuadrícula modular bajo una cabecera compacta.',
    background: '#f1f5fb',
    ink: '#172134',
    primary: '#2046a5',
    secondary: '#485774',
    fonts: ['dm-sans', 'barlow', 'fraunces'],
    coverImage: null,
    appearance: { productStyle: 'outlined', priceStyle: 'pill', categoryStyle: 'underline', buttonStyle: 'solid', spacing: 18, contentWidth: 1240 },
    recipe: [
      header('inline', { showCover: true }, {
        background: '#152d60', color: '#f7faff', font: 'dm-sans', textSize: 53, fontWeight: 700, padding: 14,
      }, { mobile: { textSize: 33, padding: 12 } }),
      block('title', { text: 'La carta' }, { font: 'dm-sans', color: '#152d60', textSize: 46, fontWeight: 700, align: 'left' }, {
        mobile: { textSize: 29 },
      }),
      categories('inherit', { align: 'left', padding: 5 }),
      grid('cards', { columns: 3, categoryStyle: 'rule' }, { imageRatio: '16 / 10', radius: 13, borderWidth: 1 }, {
        mobile: { columns: 1 }, tablet: { columns: 2 },
      }),
      footer({ showName: false }, { color: '#485774', align: 'left' }),
    ],
  },
  {
    id: 'hamburgueseria',
    name: 'Hamburguesería',
    style: 'Casuales',
    description: 'Una portada de mostrador en verde oscuro y mostaza, con precios grandes junto a las fotos.',
    background: '#19271e',
    ink: '#fff6da',
    primary: '#ffd06a',
    secondary: '#e0d2af',
    fonts: ['barlow', 'dm-sans', 'fraunces'],
    coverImage: covers.burger,
    appearance: { productStyle: 'filled', priceStyle: 'pill', categoryStyle: 'tiles', buttonStyle: 'pill', spacing: 16, contentWidth: 1060 },
    recipe: [
      header('stacked', { showCover: true }, {
        background: '#263b2a', color: '#ffd06a', font: 'barlow', fontWeight: 800, textSize: 79, imageHeight: 247, padding: 15,
      }, { mobile: { textSize: 49, imageHeight: 155, padding: 11 } }),
      categories('inherit', { background: '#344833', padding: 8 }),
      grid('tiles', { columns: 2, categoryStyle: 'bar' }, { imageRatio: '10 / 7', radius: 12 }, {
        mobile: { columns: 1 },
      }),
      divider('line', { color: '#7d7441', maxWidth: 640 }),
      footer({ showName: true }, { color: '#e0d2af', align: 'center' }),
    ],
  },
]

export const LEGACY_RECIPES = {
  'classic-premium': [
    header('frame', { showCover: false }, { align: 'center', font: 'cormorant', textSize: 73, borderWidth: 2, borderColor: '#aa9668' }, {
      mobile: { textSize: 45 },
    }),
    categories('underline', { align: 'center' }),
    products('columns', { categoryStyle: 'centered' }, undefined, { mobile: { columns: 1 } }),
    footer({ showName: false }, { align: 'center' }),
  ],
  minimalist: [
    header('inline', { showCover: false }, { font: 'dm-sans', textSize: 49 }, { mobile: { textSize: 33 } }),
    categories('underline'),
    products('compact', { categoryStyle: 'rule' }),
    footer(),
  ],
  gastronomic: [
    header('split', { showCover: true, ctaText: 'Explorar la carta' }, {
      background: '#eee1c9', font: 'fraunces', color: '#293323', textSize: 72, imageHeight: 329,
    }, { mobile: { textSize: 43, imageHeight: 171 } }),
    categories('chips'),
    products('rows', { categoryStyle: 'rule' }, { radius: 12 }, { mobile: { columns: 1 }, tablet: { columns: 2 } }),
    footer({ showName: true }),
  ],
  'fast-food': [
    header('overlay', { showCover: true, ctaText: 'Ver la carta' }, {
      font: 'barlow', color: '#fff9ec', fontWeight: 800, textSize: 75, imageHeight: 330,
    }, { mobile: { textSize: 46, imageHeight: 219 } }),
    categories('tiles'),
    grid('tiles', { columns: 3, categoryStyle: 'bar' }, { radius: 14 }, { mobile: { columns: 1 }, tablet: { columns: 2 } }),
    footer({ showName: false }),
  ],
  rustic: [
    header('left', { showCover: true }, { font: 'fraunces', textSize: 65, imageHeight: 245, background: '#e6d1ad' }, {
      mobile: { textSize: 41, imageHeight: 145 },
    }),
    categories('stacked'),
    products('rows', { categoryStyle: 'rule' }, { radius: 0 }),
    divider('line', { maxWidth: 480 }),
    footer({ showName: true }),
  ],
  luxury: [
    header('overlay', { showCover: true, ctaText: 'Explorar la carta' }, {
      font: 'cormorant', textSize: 86, imageHeight: 405, color: '#fff2e4',
    }, { mobile: { textSize: 52, imageHeight: 238 } }),
    categories('underline'),
    grid('feature', { columns: 2, categoryStyle: 'rule' }, { radius: 0, imageRatio: '3 / 2' }, { mobile: { columns: 1 } }),
    footer({ showName: true }),
  ],
}
