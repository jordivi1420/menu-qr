const inputField = name => `.pc-field:has([name="${name}"])`

const general = [
  {
    field: 'name', target: inputField('name'), title: 'Nombre del producto',
    description: 'Escribe el nombre tal como quieres que aparezca en la carta, por ejemplo Pizza hawaiana.',
  },
  {
    field: 'categoryId', target: '.pc-category-field', title: 'Categoría',
    description: 'Elige en qué sección de la carta aparecerá. Si todavía no existe, puedes crearla aquí.',
  },
  {
    field: 'description', target: '.pc-general-description', title: 'Descripción',
    description: 'Cuenta qué lleva el producto y menciona los acompañamientos que incluye.',
  },
  {
    field: 'availability', target: '.pc-availability-setting', title: 'Disponibilidad',
    description: 'Deja marcada esta opción si ya lo ofreces. Puedes ajustar la disponibilidad más adelante.',
  },
]

function variantPriceField(pane, request) {
  const issue = request.variantIssue
  if (issue) {
    const row = pane.querySelector(`[data-variant-id="${CSS.escape(issue.id)}"]`)
    const input = row?.querySelector(`[data-variant-field="${CSS.escape(issue.field)}"]`)
    if (input) return input.closest('.pc-field')
  }
  return pane.querySelector('.pc-field:has([data-variant-field="price"])') || pane.querySelector('.pv-variant-tools')
}

const prices = {
  simple: [
    { field: 'price', target: inputField('price'), title: 'Precio de venta', description: 'Ingresa lo que paga el cliente por una presentación en pesos colombianos.' },
    { field: 'promoPrice', target: inputField('promoPrice'), title: 'Precio promocional', description: 'Si quieres ofrecer un precio reducido, ingresa un valor menor al precio normal. Este campo es opcional.' },
  ],
  variant: [
    { field: 'price', target: inputField('price'), title: 'Precio base', description: 'Puedes usar un precio inicial para todas las combinaciones y ajustar cada una después.' },
    {
      field: 'section', target: pane => pane.querySelector('.pv-attribute-head') || pane.querySelector('[data-product-guide="add-attribute"]'),
      title: 'Atributos y valores', description: 'Añade un atributo como Tamaño y escribe sus opciones, por ejemplo Personal, Mediana y Grande.',
      allowPageInteraction: true,
    },
    {
      field: 'combinations', target: '.pv-variant-tools', title: 'Combinaciones',
      description: 'Pulsa Generar combinaciones para crear las presentaciones. Usa Agregar combinación si solo vendes algunas.',
      allowPageInteraction: true,
    },
    {
      field: 'variant-price', target: variantPriceField, title: 'Precio por variante',
      description: 'Escribe o corrige el precio de cada presentación en la tabla. Revisa también su disponibilidad.',
      allowPageInteraction: true,
    },
  ],
  combo: [
    { field: 'price', target: inputField('price'), title: 'Precio total del combo', description: 'Ingresa el valor que pagará el cliente por el conjunto completo.' },
    {
      field: 'add-component', target: '[data-product-guide="add-component"]', title: 'Añade un componente',
      description: 'Pulsa Añadir componente para incluir un producto del catálogo en el combo.',
      allowPageInteraction: true,
    },
    {
      field: 'section', target: pane => pane.querySelector('[data-product-guide="combo-component"]:has([aria-invalid="true"])') ||
        pane.querySelector('[data-product-guide="combo-component"]') || pane.querySelector('[data-product-guide="add-component"]'),
      title: 'Productos incluidos', description: 'Elige el producto y la cantidad de cada componente. Usa «A elegir» si quieres ofrecer alternativas.',
      allowPageInteraction: true,
    },
  ],
  promotion: [
    { field: 'modality', target: '.pc-rule-promotion-mode', title: 'Modalidad de la oferta', description: 'Selecciona el beneficio que quieres ofrecer, como un 2×1, un descuento o un producto de regalo.' },
    { field: 'section', target: '.pc-rule-section > .pc-rule-reference', title: 'Producto en promoción', description: 'Vincula un producto del catálogo. Si tiene variantes, selecciona la presentación que participa.' },
    { field: 'benefit', target: `${inputField('promotionAmount')}, [data-product-guide="promotion-gift"]`, title: 'Beneficio de la promoción', description: 'Indica el valor de la oferta o selecciona el producto gratuito, según la modalidad elegida.' },
    { field: 'schedule', target: '.pc-rule-date-grid', title: 'Vigencia', description: 'Indica fechas u horarios si quieres limitar cuándo empieza o termina la oferta.' },
    { field: 'weekdays', target: '.pc-rule-weekdays', title: 'Días de la promoción', description: 'Marca los días en que aplica la oferta. Si dejas la selección vacía, aplica todos los días.' },
  ],
}

const media = [
  { field: 'photos', target: '.pc-photos .pc-upload-zone', title: 'Fotos del producto', description: 'Puedes subir varias fotos. La primera se muestra como principal y puedes cambiarla desde la galería.' },
  { field: 'video', target: '.pc-video', title: 'Video opcional', description: 'Agrega un enlace de video o sube un clip de hasta un minuto si la carga está disponible.' },
  { field: 'section', target: '.pc-rule-extras-toggle', title: 'Complementos y extras', description: 'Activa esta opción si el cliente puede añadir extras o elegir opciones, como una salsa o queso adicional.', allowPageInteraction: true },
]

const review = [
  { field: 'preview', target: '.pc-review-preview .rp-button', title: 'Revisa el producto', description: 'Comprueba el nombre, el precio y las opciones del producto. Puedes abrir la vista previa para ver cómo aparecerá en la carta.' },
  {
    field: 'save', target: pane => pane.closest('form').querySelector('[data-product-guide="submit"]'),
    title: 'Guardar producto', description: 'Pulsa el botón resaltado cuando esté listo. Así se añadirá el producto al catálogo.',
  },
]

export function productGuideFields(step, type) {
  if (step === 2) return prices[type]
  return { 1: general, 3: media, 4: review }[step]
}
