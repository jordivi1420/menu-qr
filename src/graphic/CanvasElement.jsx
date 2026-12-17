import { useId, useLayoutEffect, useRef, useState } from 'react'
import { productEventDetails, useVideoAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import { ChefHat, Coffee, Croissant, Fish, Flame, ImageOff, Leaf, MapPin, Martini, Pizza, Play, Sparkles, Utensils } from 'lucide-react'
import { formatPrice, productVideoSource, videoSource } from '../menu-data.js'
import { DishAction, SoldOutStamp } from '../MenuInteraction.jsx'
import { BrandMark } from '../shared.jsx'
import BrandAssetImage from '../design/BrandAssetImage.jsx'
import { publicLink } from '../design/block-registry.js'
import UploadedProductVideo from '../templates/UploadedProductVideo.jsx'
import { graphicCatalogueLayout } from './graphic-catalogue-layout.js'
import { cataloguePartText, graphicCataloguePart, graphicCatalogueProduct, graphicCatalogueSections } from './graphic-catalogue-parts.js'
import { pdfInkAppearance } from './pdf-import-layout.js'
import { graphicBinding } from './graphic-model.js'
import { graphicFont } from './graphic-fonts.js'
import { cataloguePartAttributes } from './graphic-part-attributes.js'
import { safeGraphicImage } from './graphic-media.js'
import './canvas-element.css'
import './graphic-catalogue-layout.css'
import './graphic-brand.css'

const icons = { coffee: Coffee, pizza: Pizza, fish: Fish, martini: Martini, leaf: Leaf, flame: Flame, croissant: Croissant, utensils: Utensils, 'map-pin': MapPin, 'chef-hat': ChefHat, sparkles: Sparkles }
const priceFields = new Set(['price', 'variantPrice', 'promoPrice'])

function shadow(effect, color, strength) {
  switch (effect) {
    case 'shadow': return `1px ${strength}px ${strength * 2}px ${color}`
    case 'glow': return `0 0 ${strength * 3}px ${color}`
    case 'neon': return `0 0 ${strength}px currentColor, 0 0 ${strength * 3}px ${color}, 0 0 ${strength * 5}px ${color}`
    case 'eco':
    case 'echo': return `${strength}px ${strength}px 0 ${color}, ${strength * 2}px ${strength * 2}px 0 ${color}`
    case 'double-shadow': return `-${strength}px ${strength}px 0 ${color}, ${strength}px ${strength * 2}px 0 #16100e`
    default: return undefined
  }
}

function canvasTextStyle(style) {
  const color = style.color || '#2a2c21'
  const weight = style.weight ?? style.fontWeight ?? 500
  const effect = style.effect
  const effectColor = style.effectColor || (effect === 'highlight' ? '#e8c991' : '#4e2c29')
  const power = Math.max(1, Math.min(30, Number(style.effectStrength) || 3))
  const decorations = [style.underline && 'underline', (style.strike || style.strikethrough) && 'line-through'].filter(Boolean)
  return {
    color, fontFamily: graphicFont(style.font), fontSize: style.size || style.textSize || 20,
    fontWeight: weight, fontStyle: style.italic ? 'italic' : undefined, textDecoration: decorations.join(' '),
    textAlign: style.align || 'left', lineHeight: style.lineHeight || 1.16,
    letterSpacing: style.letterSpacing ? `${style.letterSpacing}px` : undefined,
    textTransform: ['uppercase', 'lowercase', 'capitalize'].includes(style.textCase) ? style.textCase : undefined,
    backgroundColor: effect === 'highlight' || effect === 'background' ? effectColor : style.background || undefined,
    textShadow: shadow(effect, effectColor, power),
    WebkitTextStroke: ['outline', 'hollow'].includes(effect) ? `${power}px ${effectColor}` : undefined,
    WebkitTextFillColor: effect === 'hollow' ? 'transparent' : undefined,
  }
}

function CurvedText({ object, text, style }) {
  const path = useId().replace(/:/g, '-')
  const { width, height } = object
  const curvature = Math.min(height * 0.55, Math.max(0, Number(object.style?.effectStrength) || 25))
  const baseline = Math.max(height * 0.66, Math.min(height * 0.9, style.fontSize))
  return (
    <svg className="graph-element__curve" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={text}>
      <defs><path id={path} d={`M 2 ${baseline} Q ${width / 2} ${baseline - curvature * 2} ${Math.max(width - 2, 3)} ${baseline}`} /></defs>
      <text fill={style.color} style={{ ...style, fontSize: `${style.fontSize}px` }} textAnchor="middle">
        <textPath href={`#${path}`} startOffset="50%">{text.replace(/\s+/g, ' ')}</textPath>
      </text>
    </svg>
  )
}

function displayedTextStyle(object, text) {
  const style = canvasTextStyle(object.style || {})
  const price = object.binding?.kind === 'dish' && priceFields.has(object.binding.field)
  const from = price && text.startsWith('Desde ')
  if (price && text) {
    const amount = from ? text.slice(6) : text
    const width = [...amount].reduce((total, char) => total + (/\d/.test(char) ? .64 : char === '.' || char === ' ' ? .34 : .64), from ? 2.22 : 0)
    style.fontSize = Math.min(style.fontSize, (object.width - 1 - (object.style?.letterSpacing || 0) * text.length) / width)
    style.fontSize = Math.max(1, style.fontSize)
    style.whiteSpace = 'nowrap'
  }
  return { style, from }
}

function gradientTextStyle(object, color) {
  return object.style?.effect === 'gradient' ? {
    backgroundImage: `linear-gradient(110deg, ${color}, ${object.style.gradientColor || object.style.effectColor || '#bc6754'})`,
    color: 'transparent', backgroundClip: 'text', WebkitBackgroundClip: 'text',
  } : undefined
}

export function inlineGraphicTextStyle(object, text) {
  const { style } = displayedTextStyle(object, text)
  return { ...style, ...gradientTextStyle(object, style.color), caretColor: style.color }
}

function GraphicText({ object, value, pdfInk }) {
  const effect = object.style?.effect
  const text = String(value ?? '')
  const { style, from } = displayedTextStyle(object, text)
  const heading = useRef(null)
  const crop = object.props?.pdfInk
  const href = publicLink(object.props?.url || '')
  const original = crop && pdfInk?.id === crop.pageId && crop.text === text && crop.appearance === pdfInkAppearance(object.style)
    && !href && crop.width > 0 && crop.height > 0 && pdfInk.width > 0 && pdfInk.height > 0 && safeGraphicImage(pdfInk.src)
  const fitTitle = Boolean(crop || object.props?.fitText) || object.props?.section === 'cover' && object.binding?.kind === 'restaurant' && object.binding.field === 'name'
  const { height, width } = object
  const { fontFamily, fontSize, fontWeight, letterSpacing, lineHeight, textTransform } = style
  useLayoutEffect(() => {
    const element = heading.current
    if (!fitTitle || !element) return
    let mounted = true
    const fits = () => element.offsetHeight <= height && element.scrollWidth <= element.clientWidth
    function fit() {
      if (!mounted) return
      element.style.overflowWrap = 'normal'
      element.style.fontSize = `${fontSize}px`
      if (fits()) return
      let low = Math.min(8, fontSize)
      let high = fontSize
      while (high - low > .5) {
        const size = (high + low) / 2
        element.style.fontSize = `${size}px`
        if (fits()) low = size
        else high = size
      }
      element.style.fontSize = `${low}px`
      if (element.scrollWidth > element.clientWidth) element.style.overflowWrap = 'break-word'
    }
    fit()
    document.fonts?.ready.then(fit)
    return () => { mounted = false }
  }, [fitTitle, original, text, height, width, fontFamily, fontSize, fontWeight, letterSpacing, lineHeight, textTransform])
  if (original) {
    const position = (offset, sheet, part) => sheet === part ? 0 : offset * 100 / (sheet - part)
    return <span className="graph-element__pdf-ink" style={{
      backgroundImage: pdfInk.shared ? 'var(--graphic-pdf-ink)' : `url(${JSON.stringify(original)})`,
      backgroundSize: `${pdfInk.width * 100 / crop.width}% ${pdfInk.height * 100 / crop.height}%`,
      backgroundPosition: `${position(crop.x, pdfInk.width, crop.width)}% ${position(crop.y, pdfInk.height, crop.height)}%`,
    }}><span className="sr-only">{text}</span></span>
  }
  const content = from ? <><small className="graph-price-prefix">Desde</small> {text.slice(6)}</> : text
  if (effect === 'curved' && text) return <CurvedText object={object} text={text} style={style} />
  const Content = object.props?.semantic === 'heading' ? 'h2' : 'span'
  return (
    <Content ref={heading} className="graph-element__text" data-fit-title={fitTitle || undefined} style={style}>
      <span style={gradientTextStyle(object, style.color)}>{href ? <a href={href}>{content}</a> : content}</span>
    </Content>
  )
}

function filterImage(style) {
  const presets = { mono: 'grayscale(1)', grayscale: 'grayscale(1)', sepia: 'sepia(.78)', warm: 'sepia(.26) saturate(1.16)', cool: 'saturate(.84) hue-rotate(12deg)', vintage: 'sepia(.38) contrast(.85)', vivid: 'saturate(1.38)' }
  return [
    `brightness(${(style.brightness ?? 100) / 100})`,
    `contrast(${(style.contrast ?? 100) / 100})`,
    `saturate(${(style.saturation ?? 100) / 100})`,
    presets[style.filter],
  ].filter(Boolean).join(' ')
}

function GraphicImage({ object, value, editing }) {
  const { style = {}, props = {} } = object
  const deferred = typeof value === 'string' && value.startsWith('cv-storage:')
  const src = deferred ? value : safeGraphicImage(value)
  const logo = props.logo || (object.binding?.kind === 'restaurant' && object.binding.field === 'logo')
  const fit = style.objectFit || props.fit || (logo ? 'contain' : 'cover')
  const zoom = Math.max(1, Number(style.cropZoom) || 1)
  const borderWidth = Number(style.borderWidth) || 0
  const shadows = { soft: '0 3px 8px #1d100b40', medium: '0 6px 14px #1d100b67', strong: '0 11px 23px #110906a1' }
  const shadowValue = style.shadow === true ? shadows.medium : shadows[style.shadow]
  if (!src && !logo && !editing) return null
  const position = `${style.cropX ?? 50}% ${style.cropY ?? 50}%`
  const transform = {
    transformOrigin: position,
    transform: `scale(${style.flipX ? -zoom : zoom}, ${style.flipY ? -zoom : zoom})`,
    filter: filterImage(style),
  }
  const tint = props.inkArtwork && src?.startsWith('/images/food-elements/') && /^#[\da-f]{6}$/i.test(style.tint || '') ? style.tint : ''

  return (
    <span className="graph-element__image" style={{ color: style.color, borderRadius: style.radius || 0, border: borderWidth ? `${borderWidth}px solid ${style.borderColor || '#503a30'}` : undefined, boxShadow: shadowValue }}>
      {tint ? <span className="graph-element__ink" role={props.alt ? 'img' : undefined}
        aria-label={props.alt || undefined} aria-hidden={props.alt ? undefined : true}
        style={{ ...transform, backgroundColor: tint, maskImage: `url(${JSON.stringify(src)})`,
          maskSize: fit === 'fill' ? '100% 100%' : fit, maskPosition: position }} />
        : deferred ? <BrandAssetImage src={src} alt={props.alt || ''} draggable="false" style={{ ...transform, objectFit: fit, objectPosition: position }} />
          : src ? <img src={src} alt={props.alt || ''} draggable="false" decoding="async"
          style={{ ...transform, objectFit: fit, objectPosition: position }} />
          : logo ? <BrandMark size={Math.min(object.width, object.height) * .82} /> : <ImageOff size={24} />}
    </span>
  )
}

function GraphicVideo({ object, data, value, editing, thumbnail }) {
  const product = object.binding?.kind === 'dish' ? data.dishes.find(dish => dish.id === object.binding.id) : null
  const source = (object.binding?.field === 'video' && productVideoSource(product)) || videoSource(value || '')
  const [playing, setPlaying] = useState(false)
  const category = product ? data.categories.find(item => item.id === product.categoryId) : null
  const analytics = useVideoAnalytics({
    ...productEventDetails(product, category),
    videoTitle: object.props?.title || undefined,
  })
  if (!source && !editing) return null
  const poster = safeGraphicImage(object.props?.poster || object.props?.src)
  const label = object.props?.title || 'Reproducir video'
  return (
    <span className="graph-element__video" style={{ borderRadius: object.style?.radius || 0 }}>
      {poster && (!playing || editing) && <img src={poster} alt="" draggable="false" />}
      {editing || thumbnail ? <span className="graph-element__play" aria-hidden="true"><Play size={21} fill="currentColor" /></span>
        : !playing ? source.type === 'link' ? <a className="graph-element__play" href={source.url} target="_blank" rel="noreferrer" aria-label={label} onClick={() => analytics.request('link')}><Play size={21} fill="currentColor" /></a>
          : <button type="button" className="graph-element__play" onClick={() => { analytics.request(source.type); setPlaying(true) }} aria-label={label}><Play size={21} fill="currentColor" /></button>
          : source.type === 'upload' ? <UploadedProductVideo key={source.url} reference={source.url} label={label} onPlay={analytics.playNative} />
            : source.type === 'embed' ? <iframe src={source.url} title={label} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
            : <video src={source.url} controls autoPlay playsInline aria-label={label} onPlay={analytics.playNative} />}
    </span>
  )
}

function GraphicShape({ object }) {
  const gradient = useId().replace(/:/g, '-')
  const { style = {}, props = {} } = object
  const solid = style.fill || style.background || style.color || '#aa6146'
  const secondary = style.gradientColor || style.fillEnd
  const border = Number(style.borderWidth) || 0
  const stroke = style.borderColor || '#422c25'
  const shape = props.shape || 'rectangle'
  const common = { fill: secondary ? `url(#${gradient})` : solid, stroke, strokeWidth: border, vectorEffect: 'non-scaling-stroke' }
  const inset = (border / Math.max(object.width, 1)) * 50
  if (shape === 'rectangle') return <span className="graph-element__shape" style={{ background: secondary ? `linear-gradient(135deg, ${solid}, ${secondary})` : solid, border: border ? `${border}px solid ${stroke}` : undefined, borderRadius: style.radius }} />
  return (
    <svg className="graph-element__ornament" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs><linearGradient id={gradient} x2="1" y2="1"><stop stopColor={solid} /><stop offset="1" stopColor={secondary || solid} /></linearGradient></defs>
      {shape === 'ellipse' || shape === 'circle' ? <ellipse cx="50" cy="50" rx={Math.max(1, 49 - inset)} ry={Math.max(1, 49 - inset)} {...common} /> :
        shape === 'triangle' ? <polygon points="50,4 96,94 4,94" {...common} /> : <polygon points="50,3 97,50 50,97 3,50" {...common} />}
    </svg>
  )
}

function Ornament({ object }) {
  const variant = object.props?.variant
  const color = object.style?.color || object.style?.borderColor || '#776346'
  const strokeWidth = object.style?.borderWidth || 1.2
  if (variant === 'frame' || variant === 'frame-double') return <span className="graph-element__frame" style={{ color, borderWidth: strokeWidth }} />
  if (variant === 'botanical') return (
    <svg className="graph-element__ornament" aria-hidden="true" viewBox="0 0 180 65" fill="none" style={{ color }}>
      <path d="M8 58Q74 57 169 9" stroke="currentColor" strokeWidth="1.4" />
      {[0, 1, 2, 3, 4, 5, 6].map((index) => <g key={index} transform={`translate(${25 + index * 19} ${54 - index * 5})`}>
        <path d="M0 0Q8-18 25-24Q23-9 0 0Z" fill="currentColor" opacity=".78" />
        <path d="M0 0Q13-2 27 9Q11 15 0 0Z" fill="currentColor" opacity=".55" />
      </g>)}
      <ellipse cx="55" cy="52" rx="4" ry="6" fill="currentColor" transform="rotate(-37 55 52)" />
      <ellipse cx="117" cy="26" rx="4" ry="6" fill="currentColor" transform="rotate(-38 117 26)" />
    </svg>
  )
  if (variant === 'waves' || variant === 'wave') return (
    <svg className="graph-element__ornament" aria-hidden="true" viewBox="0 0 160 48" fill="none" stroke={color} strokeWidth={strokeWidth}>
      {[0, 1, 2].map((row) => <g key={row} transform={`translate(${row % 2 * -12} ${row * 13})`}>
        {Array.from({ length: 7 }, (_, col) => <path key={col} d={`M${col * 25} 20a12.5 12.5 0 0 1 25 0m-20 0a7.5 7.5 0 0 1 15 0`} />)}
      </g>)}
    </svg>
  )
  return (
    <svg className="graph-element__ornament" aria-hidden="true" viewBox="0 0 160 48" fill="none" stroke={color} strokeWidth={strokeWidth}>
      {variant === 'sun' || variant === 'seal' ? <><circle cx="80" cy="24" r="19" /><circle cx="80" cy="24" r="14" /><path d="M73 25a7 7 0 0 1 14 0M68 25h24M75 31q5-5 10 0" /></>
        : <><path d="M4 24h55m42 0h55M22 18h32m52 0h32M22 30h32m52 0h32" /><path d="m62 24 18-13 18 13-18 13Zm9 0 9-6 9 6-9 6Z" /></>}
    </svg>
  )
}

function GraphicPattern({ object }) {
  const color = object.style?.fill || '#8b6a4d'
  const variant = object.props?.variant
  const background = variant === 'checker' ? `conic-gradient(from 90deg, ${color} 25%, transparent 0 50%, ${color} 0 75%, transparent 0)`
    : variant === 'dots' ? `radial-gradient(${color} 1.25px, transparent 1.4px)`
      : `radial-gradient(ellipse at 30% 40%, ${color} 0, transparent 65%), radial-gradient(ellipse at 70% 80%, ${color} 0, transparent 62%)`
  return <span className="graph-element__shape" aria-hidden="true" style={{ backgroundImage: background, backgroundSize: variant === 'checker' ? '28px 28px' : variant === 'dots' ? '9px 9px' : '115px 91px' }} />
}

function GraphicCatalog({ object, data, interactive, onDishOpen, editable, selectedPart, textEditor }) {
  const props = object.props || {}
  const style = canvasTextStyle(object.style || {})
  const brand = data.graphicBrand
  const components = brand?.components
  const brandProps = components && {
    'data-graphic-brand-card': components.card, 'data-graphic-brand-divider': components.divider,
    'data-graphic-brand-price': components.price, 'data-graphic-brand-label': components.label,
    'data-graphic-brand-stock': components.availability, 'data-graphic-brand-button': components.button,
  }
  const brandStyle = components && {
    '--gb-radius': `${components.radius}px`, '--gb-border': `${components.borderWidth}px`,
    ...Object.fromEntries(['subtitle', 'description', 'price', 'body'].flatMap(role => {
      const type = brand.typography[role]
      return [
        [`--gb-${role}-font`, graphicFont(type.font)], [`--gb-${role}-weight`, type.weight],
        [`--gb-${role}-leading`, type.leading],
      ]
    })),
  }
  const basicStyle = { ...style, ...brandStyle, '--menu-sold-out-font': style.fontFamily, '--menu-sold-out-ink': style.color }
  const columns = { gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, Number(props.columns) || 1))}, minmax(0, 1fr))` }
  const layout = graphicCatalogueLayout(object)

  function text(kind, id, content) {
    return textEditor?.key === graphicCataloguePart(kind, id) ? textEditor.content : content
  }

  function part(kind, id, name) {
    return cataloguePartAttributes(object, kind, id, name, editable, selectedPart)
  }

  function rows(products) {
    return products.map(dish => {
      const { pricing, photo, price, description, showPhoto, showDescription, showOriginalPrice, showAvailability } =
        graphicCatalogueProduct(object, dish, data.dishes, layout, brand)
      const name = cataloguePartText(object, graphicCataloguePart('name', dish.id), dish.name)
      const from = layout && price.startsWith('Desde ')
      const amount = from ? <><small>Desde</small><span>{price.slice(6)}</span></> : price
      const Photo = photo.startsWith('cv-storage:') ? BrandAssetImage : 'img'
      return <div className="graph-catalog-row" key={dish.id} data-menu-dish={interactive ? dish.id : undefined}
        {...part('row', dish.id, dish.name)}
        data-menu-reveal={interactive ? 'dish' : undefined} data-analytics-category={interactive ? dish.categoryId : undefined}>
        {showPhoto && <Photo src={photo} alt="" loading="lazy" draggable={editable ? false : undefined}
          {...part('photo', dish.id, dish.name)} />}
        <div className="graph-catalog-row__copy">
          {interactive ? <DishAction {...part('name', dish.id, dish.name)} dish={{ ...dish, photo }}
            photos={props.showPhotos !== false} soldOut={!pricing.available} open={onDishOpen}>{name}</DishAction>
            : <strong {...part('name', dish.id, dish.name)}>{text('name', dish.id, name)}</strong>}
          {showDescription && <p {...part('description', dish.id, dish.name)}>
            {text('description', dish.id, description)}
          </p>}
        </div>
        {price && <span className="graph-catalog-row__price">
          <span className="graph-catalog-row__amount" {...part('price', dish.id, dish.name)}>
            {text('price', dish.id, brand ? <span className="graph-brand-amount">{amount}</span> : amount)}
          </span>
          {showOriginalPrice && <del {...part('original-price', dish.id, dish.name)}>{formatPrice(pricing.originalPrice)}</del>}
          {showAvailability && <span className="graph-brand-stock" {...part('availability', dish.id, dish.name)}>Disponible</span>}
        </span>}
        {!pricing.available && <SoldOutStamp inkProps={part('sold-out', dish.id, dish.name)} />}
      </div>
    })
  }

  const populated = graphicCatalogueSections(object, data)
  if (props.categoryId) {
    const { products } = populated[0]
    return <div className="graph-element__catalog" {...brandProps} style={{ ...basicStyle, ...columns }}>
      {products.length ? rows(products) : <span>La carta aún no tiene platos.</span>}
    </div>
  }

  if (object.style?.effect === 'category-label') {
    const { id, name } = populated[0] || {}
    const label = cataloguePartText(object, graphicCataloguePart('cover-label', id), name)
    const position = part('cover-label', id, name)
    return <span className="graph-catalog-cover-label" {...position} style={{ ...style, ...position?.style }}>{text('cover-label', id, label)}</span>
  }

  function section({ id, name, products }) {
    const heading = cataloguePartText(object, graphicCataloguePart('heading', id), name)
    return <section aria-label={heading} data-menu-category={id || undefined} key={id ? `category-${id}` : 'unassigned'} {...part('section', id, name)}>
      <h2 className="graph-catalog-category" data-menu-reveal={interactive ? 'category' : undefined}
        {...part('heading', id, name)}>{text('heading', id, heading)}</h2>
      <div className="graph-catalog-grid" style={columns}>{rows(products)}</div>
    </section>
  }

  if (layout) {
    const sides = layout === 'plantain-split' && populated.filter(({ name }) => /^(acompa[ñn]amientos?|guarniciones?|extras?)(\s|$)/i.test(name.trim()))
    const split = sides && sides.length > 0 && sides.length < populated.length
    const palette = object.style
    return <div className="graph-element__catalog graph-element__catalog--designed" data-graphic-catalog-flow {...brandProps} style={{
      ...style, ...brandStyle, fontFamily: '"DM Sans Variable", sans-serif', '--graphic-catalog-display': style.fontFamily,
      '--graphic-catalog-category': palette.effectColor || style.color,
      '--graphic-catalog-accent': palette.fill || style.color, '--graphic-catalog-paper': palette.background || '#fff8e7',
      '--graphic-catalog-line': palette.borderColor || style.color,
    }}>
      <div className="graph-catalog-sections" data-layout={layout} data-split={split || undefined}>
        {split ? <><div>{populated.filter(entry => !sides.includes(entry)).map(section)}</div><div>{sides.map(section)}</div></> : populated.map(section)}
        {!populated.length && <p>La carta aún no tiene platos.</p>}
      </div>
      {!!populated.length && <p className="graph-catalog-currency" {...part('currency')}>
        {text('currency', '', cataloguePartText(object, 'currency:'))}
      </p>}
    </div>
  }

  return <div className="graph-element__catalog" {...brandProps} style={basicStyle}>
    {populated.map(section)}
    {!data.dishes.length && <span>La carta aún no tiene platos.</span>}
  </div>
}

export function CanvasElement({ object, data, editing = false, thumbnail = false, onDishOpen, pdfInk, editableCatalogue, selectedCataloguePart, catalogueTextEditor, showStockStamps }) {
  const { props = {}, style = {}, type, binding } = object
  const boundValue = graphicBinding(object, data)
  const interactive = !editing && !thumbnail && Boolean(onDishOpen)
  if (boundValue === null && !editing) return null
  if (showStockStamps && type === 'text' && binding?.kind === 'dish' && binding.field === 'available'
    && !binding.variantId && !props.url && boundValue === 'Agotado') return null

  let content
  if (type === 'text') content = <GraphicText object={editing || thumbnail ? { ...object, props: { ...props, url: null } } : object}
    value={binding ? boundValue : props.text} pdfInk={pdfInk} />
  if (type === 'image') content = <GraphicImage object={object} value={boundValue ?? props.src} editing={editing} />
  if (type === 'video') content = <GraphicVideo object={object} data={data} value={boundValue ?? props.url} editing={editing} thumbnail={thumbnail} />
  if (type === 'shape') content = <GraphicShape object={object} />
  if (type === 'line') {
    const width = style.borderWidth || 1
    const color = style.borderColor || style.color || '#817361'
    content = <span className="graph-element__line" aria-hidden="true" style={{ height: width,
      ...(props.dotted ? { borderTop: `${width}px dotted ${color}` } : { background: color }),
    }} />
  }
  if (type === 'icon') {
    const Icon = icons[props.icon] || Utensils
    content = <Icon className="graph-element__ornament" aria-hidden="true" style={{ color: style.color || style.fill || '#654c35' }} strokeWidth={1.55} />
  }
  if (type === 'ornament') content = <Ornament object={object} />
  if (type === 'pattern') content = <GraphicPattern object={object} />
  if (type === 'catalog') content = <GraphicCatalog object={object} data={data} interactive={interactive} onDishOpen={onDishOpen}
    editable={editing && editableCatalogue && !object.locked} selectedPart={selectedCataloguePart} textEditor={catalogueTextEditor} />

  return (
    <div className={`graph-element graph-element--${type}`} style={{ opacity: Math.max(0, Math.min(1, style.opacity ?? 1)) }}>
      {content}
    </div>
  )
}
