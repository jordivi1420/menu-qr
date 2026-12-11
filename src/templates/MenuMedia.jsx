import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import { BrandMark } from '../shared.jsx'

export function MenuLogo({ restaurant, size = 36, className }) {
  const [failed, setFailed] = useState(null)
  const { logo } = restaurant

  return (
    <span className={className} aria-hidden="true">
      {logo && logo !== failed
        ? <img src={logo} alt="" onError={() => setFailed(logo)} />
        : <BrandMark size={size} />}
    </span>
  )
}

export function DishPhoto({ src, className, alt = '', eager = false, fallback = false, reveal, onLoad }) {
  const [failed, setFailed] = useState(null)

  if (!src || src === failed) {
    return fallback ? <span className={className} data-menu-reveal={reveal} aria-hidden="true"><ImageOff size={22} strokeWidth={1.5} /></span> : null
  }

  return (
    <img
      className={className}
      data-menu-reveal={reveal}
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={onLoad}
      onError={() => setFailed(src)}
    />
  )
}
