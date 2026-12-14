import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import { formatPrice } from '../menu-data.js'
import { PRODUCT_TYPES } from '../product-model.js'
import { productGuideFields } from './product-guide-fields.js'
import './product-type-tour.css'

const guidance = {
  simple: {
    description: 'Vendes una sola presentación a un precio fijo. Puedes agregar queso o tocineta como extras en Multimedia y complementos.',
    example: `Hamburguesa de la casa por ${formatPrice(29000)}.`,
  },
  variant: {
    description: 'El cliente elige el tamaño, sabor o presentación del mismo producto. En Precios y configuración puedes fijar el precio de cada opción.',
    example: 'Pizza hawaiana en tamaño personal, mediano y grande.',
  },
  combo: {
    description: 'Vendes varios productos juntos por un precio total. Registra los productos primero y luego elige cuáles incluye el combo.',
    example: 'Hamburguesa, papas y una gaseosa a elegir.',
  },
  promotion: {
    description: 'Ofreces un 2×1, un descuento o un precio especial. Vincula un producto del catálogo y define cuándo estará vigente la oferta.',
    example: 'Dos limonadas por el precio de una los jueves.',
  },
}

function createProductTour(form, { onPopoverRender, ...config }) {
  const theme = form.closest('.admin-panel')?.dataset.theme || 'light'
  return driver({
    animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    duration: 240,
    overlayColor: '#0b1720',
    overlayOpacity: .64,
    stagePadding: 4,
    stageRadius: 11,
    popoverOffset: 12,
    popoverClass: 'pc-product-tour',
    skipMissingElement: true,
    showProgress: true,
    progressText: '{{current}} de {{total}}',
    prevBtnText: 'Atrás',
    nextBtnText: 'Siguiente',
    doneBtnText: 'Listo',
    closeBtnLabel: 'Cerrar guía',
    ...config,
    onPopoverRender(popover, context) {
      popover.wrapper.dataset.theme = theme
      onPopoverRender?.(popover, context)
    },
  })
}

export function createProductTypeTour(form, { onChoose, onClose }) {
  const steps = Array.from(form.querySelectorAll('[data-product-type]'), element => {
    const type = element.dataset.productType
    const { description, example } = guidance[type]
    return {
      element,
      data: { type },
      popover: {
        title: PRODUCT_TYPES[type],
        description: `<p>${description}</p><p class="pc-product-tour__example"><strong>Ejemplo</strong> ${example}</p>`,
        side: 'bottom',
        align: 'start',
      },
    }
  })
  return createProductTour(form, {
    steps,
    disableActiveInteraction: true,
    onDestroyed: onClose,
    onPopoverRender(popover, { driver: tour }) {
      const type = tour.getActiveStep().data.type
      const choose = document.createElement('button')
      choose.type = 'button'
      choose.className = 'pc-product-tour__choose'
      choose.textContent = 'Elegir y continuar'
      choose.addEventListener('click', () => onChoose(type), { once: true })
      popover.description.after(choose)
    },
  })
}

export function createProductWizardTour(form, { step, type, request, onClose }) {
  const pane = form.querySelector(`[data-step-index="${step}"]`)
  const fields = productGuideFields(step, type)
  const steps = fields.map(({ field, target, title, description, allowPageInteraction }) => ({
    element: () => typeof target === 'function' ? target(pane, request) : pane.querySelector(target),
    data: { field },
    allowPageInteraction,
    popover: {
      title,
      description,
      side: allowPageInteraction || field === 'save' ? 'top' : 'bottom',
      align: 'start',
      ...(field === 'save' && { showButtons: ['previous', 'close'] }),
    },
  }))
  const isReview = fields.at(-1).field === 'save'
  const requestedIndex = fields.findIndex(({ field }) => field === request.field)
  const invalidControl = request.field === 'section' && pane.querySelector('[aria-invalid="true"]')
  const invalidIndex = invalidControl ? steps.findIndex(({ element }) => element()?.contains(invalidControl)) : -1
  const startAt = invalidIndex >= 0 ? invalidIndex : Math.max(0, requestedIndex)
  let feedback = request.message

  const tour = createProductTour(form, {
    steps,
    overlayClickBehavior: 'none',
    progressText: `Paso ${step + 1} · {{current}} de {{total}}`,
    ...(isReview ? {} : { doneBtnText: 'Siguiente paso', onDoneClick: () => form.requestSubmit() }),
    onDestroyed: onClose,
    onPopoverRender(popover, { driver: activeTour, signal }) {
      if (!feedback || activeTour.getActiveIndex() !== startAt) return
      const target = activeTour.getActiveElement()
      if (target?.querySelector('.rp-field-error')?.textContent === feedback) {
        feedback = null
        return
      }
      const message = document.createElement('p')
      message.className = 'pc-product-tour__feedback'
      message.setAttribute('role', 'alert')
      message.textContent = feedback
      popover.description.append(message)
      feedback = null
      const clearFeedback = () => message.remove()
      form.addEventListener('input', clearFeedback, { once: true, signal })
      form.addEventListener('change', clearFeedback, { once: true, signal })
    },
  })
  return { tour, startAt }
}
