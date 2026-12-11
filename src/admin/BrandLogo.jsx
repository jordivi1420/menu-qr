import { APP_NAME } from '../app-brand.js'
import './brand-logo.css'

export default function BrandLogo({ iconOnly = false }) {
  return <span className={`cv-brand${iconOnly ? ' cv-brand-icon-only' : ''}`}>
    <img src="/cartaviva.svg" width={36} height={36} alt={iconOnly ? APP_NAME : ''} />
    {!iconOnly && <span className="cv-brand-word">Carta<span>Viva</span></span>}
  </span>
}
