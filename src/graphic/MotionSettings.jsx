import { useId } from 'react';
import { ArrowDownToLine, Blend, CircleOff, Maximize2, PanelsTopLeft, Play } from 'lucide-react';
import { MOTION_PRESETS } from '../menu-motion.js';
import { Action, RangeField } from './editor-controls.jsx';

const treatments = {
  none: { icon: CircleOff, description: 'La carta se muestra de inmediato.' },
  fade: { icon: Blend, description: 'Aparece con un cambio de opacidad.' },
  slide: { icon: ArrowDownToLine, description: 'Entra con un desplazamiento breve.' },
  scale: { icon: Maximize2, description: 'Crece suavemente hasta su tamaño.' },
  reveal: { icon: PanelsTopLeft, description: 'Deja ver el diseño de forma gradual.' },
};

export default function MotionSettings({ motion, onChange, onTest, testButtonRef }) {
  const id = useId();
  const active = motion.preset !== 'none';

  function update(key, value) {
    const { preset, speed, intensity } = motion;
    onChange({ preset, speed, intensity, [key]: value });
  }

  return <div className="ge-library-pad ge-motion-panel">
    <fieldset className="ge-fields-reset ge-motion-presets">
      <legend>Animación de entrada</legend>
      {MOTION_PRESETS.map(({ id: preset, label }) => {
        const { icon: Icon, description } = treatments[preset];
        const descriptionId = `${id}-${preset}-description`;
        return <label className="ge-motion-option" key={preset}>
          <input type="radio" name={`${id}-preset`} value={preset} checked={motion.preset === preset} aria-label={label} aria-describedby={descriptionId} onChange={() => update('preset', preset)} />
          <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
          <span><strong>{label}</strong><small id={descriptionId}>{description}</small></span>
        </label>;
      })}
    </fieldset>
    <fieldset className="ge-fields-reset ge-motion-timing" disabled={!active}>
      <legend>Ajustes</legend>
      <RangeField label="Velocidad" value={motion.speed} change={(value) => update('speed', value)} min={50} max={150} pretty={(value) => `${value}%`} />
      <RangeField label="Intensidad" value={motion.intensity} change={(value) => update('intensity', value)} pretty={(value) => `${value}%`} />
    </fieldset>
    <Action ref={testButtonRef} className="ge-motion-test" icon={Play} onClick={onTest} disabled={!active}>Probar animación</Action>
    {active && <p className="ge-muted ge-motion-preference">La vista previa respeta el ajuste de movimiento reducido de tu dispositivo.</p>}
  </div>;
}
