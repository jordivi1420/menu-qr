export const MOTION_PRESETS = [
  { id: 'none', label: 'Sin animación' },
  { id: 'fade', label: 'Desvanecimiento' },
  { id: 'slide', label: 'Deslizamiento' },
  { id: 'scale', label: 'Escala suave' },
  { id: 'reveal', label: 'Revelación progresiva' },
]

export const PAGE_MOTION_DURATION = { min: 150, max: 2000 }

export const PAGE_ENTRANCE_PRESETS = [
  { id: 'layer-fade', label: 'Simple', description: 'Los elementos aparecen en secuencia.', durationMs: 1050, intensity: 75, stagger: 70 },
  { id: 'layer-rise', label: 'Elegante', description: 'Los textos se revelan y las ilustraciones suben con suavidad.', durationMs: 1380, intensity: 72, stagger: 75, directional: true },
  { id: 'layer-bounce', label: 'Divertida', description: 'Las ilustraciones rebotan y los títulos se revelan por partes.', durationMs: 1480, intensity: 84, stagger: 75 },
  { id: 'layer-party', label: 'Fiesta', description: 'Las capas entran desde lados alternos con un giro breve.', durationMs: 1450, intensity: 85, stagger: 62, directional: true },
  { id: 'layer-wipe', label: 'Barrido', description: 'El contenido se descubre desde un borde.', durationMs: 1200, intensity: 82, stagger: 66, directional: true },
  { id: 'layer-drift', label: 'Relajada', description: 'Los elementos se deslizan con un ritmo pausado.', durationMs: 1600, intensity: 70, stagger: 68, directional: true },
  { id: 'layer-focus', label: 'Enfoque', description: 'Cada capa pasa de borrosa a nítida.', durationMs: 1200, intensity: 82, stagger: 70 },
  { id: 'layer-zoom', label: 'Zoom por capas', description: 'Las capas crecen hasta su tamaño final.', durationMs: 1320, intensity: 85, stagger: 70 },
  { id: 'layer-type', label: 'Escritura', description: 'Los textos se descubren por tramos y las imágenes aparecen en secuencia.', durationMs: 1660, intensity: 78, stagger: 67 },
]

export const PAGE_ENTRANCE_DIRECTIONS = [
  { value: 'auto', label: 'Automática' },
  { value: 'up', label: 'Desde arriba' },
  { value: 'down', label: 'Desde abajo' },
  { value: 'left', label: 'Desde la izquierda' },
  { value: 'right', label: 'Desde la derecha' },
]

const motionProfiles = {
  bold: { intensity: 65, duration: 305 },
  quiet: { intensity: 32, duration: 380 },
  balanced: { intensity: 50, duration: 340 },
}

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
  const inferredProfile = boldTemplates.has(templateId) ? 'bold' : quietTemplates.has(templateId) ? 'quiet' : 'balanced'
  const profile = typeof input?.profile === 'string' && Object.hasOwn(motionProfiles, input.profile) ? input.profile : inferredProfile
  const defaults = motionProfiles[profile]
  const preset = MOTION_PRESETS.some(({ id }) => id === input?.preset) ? input.preset : 'reveal'
  const speed = numeric(input?.speed, 100, 50, 150)
  const intensity = numeric(input?.intensity, defaults.intensity, 0, 100)
  const durationMs = numeric(input?.durationMs, undefined, PAGE_MOTION_DURATION.min, PAGE_MOTION_DURATION.max)
  const duration = preset === 'none' ? 0 : durationMs ?? Math.min(560, Math.round(defaults.duration * 100 / speed))
  return { preset, speed, intensity, duration, profile, ...(durationMs !== undefined && { durationMs }) }
}

export function resolvePageMotion(page, document) {
  const input = page?.motion ?? document?.motion
  const fallback = resolveMenuMotion(input, document?.templateId)
  const preset = PAGE_ENTRANCE_PRESETS.find(({ id }) => id === input?.preset)
  if (!preset) return fallback
  const durationMs = numeric(input.durationMs, preset.durationMs, PAGE_MOTION_DURATION.min, PAGE_MOTION_DURATION.max)
  const direction = preset.directional && PAGE_ENTRANCE_DIRECTIONS.some(({ value }) => value === input.direction) ? input.direction : 'auto'
  return {
    ...fallback,
    preset: preset.id,
    duration: durationMs,
    durationMs,
    intensity: numeric(input.intensity, preset.intensity, 0, 100),
    stagger: numeric(input.stagger, preset.stagger, 0, 100),
    direction,
  }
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
