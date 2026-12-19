import { useId } from 'react'
import { AlignStartVertical, ArrowDown, ArrowUp, CircleOff, Clock3, Focus, LayoutTemplate, Layers3, Maximize2, Play, RectangleHorizontal, Sparkles, SquarePen, Type, WandSparkles, Wind } from 'lucide-react'
import { MOTION_PRESETS, PAGE_ENTRANCE_DIRECTIONS, PAGE_ENTRANCE_PRESETS, PAGE_MOTION_DURATION } from '../menu-motion.js'
import { Action, ColorField, Field, RangeField, SelectField } from './editor-controls.jsx'

const seconds = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 })
const durationLabel = (duration) => `${seconds.format(duration / 1000)} s`

const presetIcons = {
  'layer-fade': Layers3,
  'layer-rise': ArrowUp,
  'layer-bounce': ArrowDown,
  'layer-party': Sparkles,
  'layer-wipe': AlignStartVertical,
  'layer-drift': Wind,
  'layer-focus': Focus,
  'layer-zoom': Maximize2,
  'layer-type': Type,
  none: CircleOff,
}
const pagePresets = [...PAGE_ENTRANCE_PRESETS, MOTION_PRESETS[0]]
const basicPresets = MOTION_PRESETS.slice(1)

function MotionOption({ option, name, selected, onSelect }) {
  const Icon = presetIcons[option.id]
  const label = option.id === 'fade' ? 'Desvanecer' : option.label
  const descriptionId = `${name}-${option.id}-description`
  return <label className="ge-page-motion__option" title={option.description}>
    <input type="radio" className="ge-sr-only" name={name} value={option.id} checked={selected} aria-label={label}
      aria-describedby={option.description ? descriptionId : undefined}
      onClick={() => { if (selected && option.id !== 'none') onSelect(option) }}
      onChange={() => { if (!selected) onSelect(option) }} />
    <span className="ge-page-motion__sample" data-effect={option.id} aria-hidden="true">
      <span>{Icon ? <Icon size={20} strokeWidth={1.7} /> : <><i /><i /><i /></>}</span>
    </span>
    <span>{label}</span>
    {option.description && <span className="ge-sr-only" id={descriptionId}>{option.description}</span>}
  </label>
}

export function PageToolbar({ editor, motion, motionOpen, onEdit, onTemplates, onPosition, onMotion }) {
  return <div className="ge-contextbar ge-page-toolbar" role="group" aria-label="Herramientas de página">
    <span className="ge-page-toolbar__identity"><RectangleHorizontal size={16} aria-hidden="true" /><span>{editor.page.name}</span></span>
    <div className="ge-page-toolbar__actions">
      <Action icon={SquarePen} aria-label="Editar página" title="Editar página" onClick={onEdit}><span>Editar</span></Action>
      <Action icon={LayoutTemplate} aria-label="Cambiar plantilla" title="Cambiar plantilla" onClick={onTemplates}><span>Plantilla</span></Action>
      <ColorField label="Color de fondo de la página" value={editor.page.background} fallback="#fff8ed"
        change={(background) => editor.patchPage({ background })} compact />
      <Action icon={Clock3} aria-label="Duración de la animación" title="Duración de la animación" onClick={() => onMotion(true)}>
        {motion.duration > 0 && <span className="ge-page-toolbar__duration">{durationLabel(motion.duration)}</span>}
      </Action>
      <Action icon={WandSparkles} className="ge-page-toolbar__animate" aria-pressed={motionOpen}
        onClick={() => onMotion(false)}>Animar</Action>
      <Action icon={Layers3} aria-label="Posición de las capas" title="Posición de las capas" onClick={onPosition}><span>Posición</span></Action>
    </div>
  </div>
}

export function PageMotionSettings({ page, motion, activeAnywhere, onChange, onPlay, onApplyAll, onClearAll, onInherit, durationRef }) {
  const id = useId()
  const name = `${id}-entrada`
  const active = motion.preset !== 'none'
  const layered = PAGE_ENTRANCE_PRESETS.find(({ id: preset }) => preset === motion.preset)

  function choose({ id: preset, durationMs, intensity, stagger }) {
    if (preset === motion.preset) {
      if (active && motion.intensity > 0) onPlay()
      return
    }
    onChange(durationMs ? { preset, durationMs, intensity, stagger, direction: 'auto' } : { preset }, preset !== 'none')
  }

  return <div className="ge-library-pad ge-motion-panel ge-page-motion">
    <Action icon={Play} onClick={onPlay} disabled={!active || motion.intensity === 0}>Probar en el lienzo</Action>
    <fieldset className="ge-fields-reset">
      <legend>Entrada de página</legend>
      <div className="ge-page-motion__options">
        {pagePresets.map(option => <MotionOption key={option.id} option={option} name={name}
          selected={motion.preset === option.id} onSelect={choose} />)}
      </div>
    </fieldset>
    {layered && <p className="ge-muted ge-page-motion__description">{layered.description}</p>}
    <fieldset className="ge-fields-reset ge-motion-timing" disabled={!active}>
      <legend>Ajustes de entrada</legend>
      <Field label="Duración">{(inputId) => (
        <span className="ge-range">
          <input id={inputId} ref={durationRef} type="range" min={PAGE_MOTION_DURATION.min} max={PAGE_MOTION_DURATION.max} value={motion.duration}
            aria-valuetext={durationLabel(motion.duration)}
            onChange={(event) => onChange({ durationMs: Number(event.target.value) })} />
          <output aria-hidden="true">{durationLabel(motion.duration)}</output>
        </span>
      )}</Field>
      <RangeField label="Intensidad" value={motion.intensity} change={(intensity) => onChange({ intensity })} pretty={(value) => `${value}%`} />
      {layered && <RangeField label="Escalonado" value={motion.stagger} change={(stagger) => onChange({ stagger })} pretty={(value) => `${value}%`} />}
      {layered?.directional && <SelectField label="Dirección" value={motion.direction} options={PAGE_ENTRANCE_DIRECTIONS}
        change={(direction) => onChange({ direction })} />}
    </fieldset>
    {active && <p className="ge-muted ge-motion-preference">Tu dispositivo tiene activado el movimiento reducido.</p>}
    <div className="ge-page-motion__scope-actions">
      <Action className="ge-button-primary" onClick={onApplyAll}>Aplicar a todas las páginas</Action>
      <Action onClick={onClearAll} disabled={!activeAnywhere}>Quitar animaciones de todas</Action>
      {page.motion && <Action onClick={onInherit}>Usar el ajuste de la carta</Action>}
    </div>
    <details className="ge-page-motion__basic">
      <summary>Transiciones básicas</summary>
      <div className="ge-page-motion__options">
        {basicPresets.map(option => <MotionOption key={option.id} option={option} name={name}
          selected={motion.preset === option.id} onSelect={choose} />)}
      </div>
    </details>
  </div>
}
