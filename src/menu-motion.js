export const MOTION_PRESETS = [
  { id: 'none', label: 'Sin animación' },
  { id: 'fade', label: 'Desvanecimiento' },
  { id: 'slide', label: 'Deslizamiento' },
  { id: 'scale', label: 'Escala suave' },
  { id: 'reveal', label: 'Revelación progresiva' },
]

const boldTemplates = new Set([
  'fast-food', 'hamburgueseria', 'urban-burger', 'mexicana', 'mexican-fiesta', 'tropical-caribbean',
  'pacific-bowl', 'louisiana-crispy', 'manga-ramen', 'brasil-acai', 'pop-art-burger', 'match-day', 'brutalist-food',
])
const quietTemplates = new Set([
  'classic-premium', 'luxury', 'gourmet', 'french-bistro', 'golden-steakhouse', 'minimalist',
  'minimal-editorial', 'art-deco', 'art-deco-cocktail', 'japanese-noir',
  'marrakech', 'levant-table', 'nordic-table', 'le-journal', 'swiss-typography', 'rose-gold-events',
])

function numeric(value, fallback, min, max) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback
}

export function resolveMenuMotion(input, templateId) {
  const profile = boldTemplates.has(templateId) ? 'bold' : quietTemplates.has(templateId) ? 'quiet' : 'balanced'
  const defaults = profile === 'bold' ? { intensity: 65, duration: 305 } : profile === 'quiet' ? { intensity: 32, duration: 380 } : { intensity: 50, duration: 340 }
  const preset = MOTION_PRESETS.some(({ id }) => id === input?.preset) ? input.preset : 'reveal'
  const speed = numeric(input?.speed, 100, 50, 150)
  const intensity = numeric(input?.intensity, defaults.intensity, 0, 100)
  const duration = preset === 'none' ? 0 : Math.min(560, Math.round(defaults.duration * 100 / speed))
  return { preset, speed, intensity, duration, profile }
}

export function menuMotionStyle(motion) {
  return {
    '--menu-motion-time': `${motion.duration}ms`,
    '--menu-motion-hover': `${motion.duration ? Math.round(Math.min(260, Math.max(120, 20000 / motion.speed))) : 0}ms`,
    '--menu-motion-distance': `${motion.intensity * .14}px`,
    '--menu-motion-scale': 1 - motion.intensity * .00058,
    '--menu-motion-opacity': 1 - motion.intensity * .0046,
    '--menu-text-fade-opacity': 1 - motion.intensity * .0008,
    '--menu-motion-crop': `${motion.intensity * .085}%`,
    '--menu-motion-nudge': `${motion.duration ? motion.intensity * .055 : 0}px`,
  }
}
