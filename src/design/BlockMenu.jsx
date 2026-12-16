import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { useCategoryAnalytics, useVideoAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import {
  ArrowDown, ArrowUpRight, Clock3, GripVertical, ImagePlus, LockKeyhole,
  Mail, MapPin, Phone, Play, Utensils, Video, X,
} from 'lucide-react'
import { videoSource } from '../menu-data.js'
import { getProductPricing } from '../product-model.js'
import { getProductListing, ProductOfferLabel } from '../templates/DishOptions.jsx'
import { DishPhoto, MenuLogo } from '../templates/MenuParts.jsx'
import { DishAction, SoldOutStamp } from '../MenuInteraction.jsx'
import { BLOCKS, BLOCK_VARIANTS, publicImage, publicLink } from './block-registry.js'
import './block-menu.css'

const dragType = 'application/x-menuqr-block'
const catalogTypes = ['products', 'grid']
const detailBreakTypes = new Set([...catalogTypes, 'categories', 'featured'])
const coverTypes = new Set(['image', 'title', 'banner'])
const fontFamilies = {
  'dm-sans': '"DM Sans Variable", sans-serif',
  fraunces: '"Fraunces Variable", Georgia, serif',
  cormorant: '"Cormorant Garamond Variable", Georgia, serif',
  barlow: '"Barlow Condensed", sans-serif',
}
const shadows = {
  none: 'none', soft: '0 4px 12px #16120e1c',
  medium: '0 8px 28px #16120e2b', strong: '0 14px 38px #16120e42',
}
const actionIcons = { arrow: ArrowUpRight, down: ArrowDown, none: null }
const styleLengths = {
  textSize: ['text-size', 10, 96], radius: ['radius', 0, 120],
  borderWidth: ['border-width', 0, 16], padding: ['padding', 0, 160],
  margin: ['margin', 0, 160], imageHeight: ['image-height', 48, 780],
  maxWidth: ['max-width', 160, 1920],
}

function number(value, min, max) {
  if (value === '' || value === null || value === undefined) return
  const parsed = Number(value)
  if (Number.isFinite(parsed)) return Math.max(min, Math.min(parsed, max))
}

function color(value) {
  return typeof value === 'string' && /^#[a-f\d]{3}(?:[a-f\d]{3})?$/i.test(value) ? value : undefined
}

function choice(type, value, fallback) {
  return BLOCK_VARIANTS[type].some(item => item.value === value) ? value : fallback
}

function styleVariables(style = {}, suffix = '') {
  const variables = {}
  function assign(name, value) {
    if (value !== undefined) variables[`--bm-${name}${suffix}`] = value
  }
  for (const [key, [property, min, max]] of Object.entries(styleLengths)) {
    const length = number(style[key], min, max)
    if (length !== undefined) assign(property, `${length}px`)
  }
  assign('background', color(style.background))
  assign('color', color(style.color))
  assign('border-color', color(style.borderColor))
  assign('opacity', number(style.opacity, 0, 1))
  assign('weight', number(style.fontWeight, 100, 900))
  assign('columns', number(style.columns, 1, 6))
  if (Object.hasOwn(fontFamilies, style.font)) assign('font', fontFamilies[style.font])
  if (Object.hasOwn(shadows, style.shadow)) assign('shadow', shadows[style.shadow])
  if (['start', 'left', 'center', 'end', 'right'].includes(style.align)) {
    assign('align', style.align)
    assign('flex-align', style.align === 'center' ? 'center' : ['end', 'right'].includes(style.align) ? 'flex-end' : 'flex-start')
  }
  if (/^(?:auto|\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?)$/.test(style.imageRatio || '')) assign('image-ratio', style.imageRatio)
  return variables
}

function blockVariables(block) {
  const tablet = block.responsive?.tablet
  const mobile = block.responsive?.mobile
  return {
    ...styleVariables({ columns: block.props?.columns, ...block.style }),
    ...styleVariables({ ...tablet, ...tablet?.style }, '-tablet'),
    ...styleVariables({ ...mobile, ...mobile?.style }, '-mobile'),
  }
}

function hiddenOnDevice(block, device) {
  const override = block.responsive?.[device]
  return override?.hidden || override?.visible === false
}

function coverVariables(blocks) {
  function maxWidth(device) {
    const visible = blocks.filter(block => !block.hidden && (device === 'desktop' || !hiddenOnDevice(block, device)))
    const cover = visible.find(block => block.type === 'header') || visible.find(block => coverTypes.has(block.type))
    if (!cover) return undefined
    const variables = blockVariables(cover)
    const desktop = variables['--bm-max-width']
    const tablet = variables['--bm-max-width-tablet'] ?? desktop
    if (device === 'mobile') return variables['--bm-max-width-mobile'] ?? tablet
    return device === 'tablet' ? tablet : desktop
  }
  return {
    '--bm-cover-width': maxWidth('desktop'),
    '--bm-cover-width-tablet': maxWidth('tablet'),
    '--bm-cover-width-mobile': maxWidth('mobile'),
  }
}

function menuVariables(appearance) {
  const width = number(appearance.contentWidth, 480, 1640)
  const presetWidth = { narrow: 760, normal: 1100, wide: 1280 }[appearance.contentWidth]
  const spacing = number(appearance.spacing, 0, 100)
  const presetSpacing = { compact: 16, normal: 28, spacious: 44, wide: 44 }[appearance.spacing]
  const image = publicImage(appearance.backgroundImage)
  return {
    '--bm-content-width': `${width ?? presetWidth ?? 1100}px`,
    '--bm-spacing': `${spacing ?? presetSpacing ?? 28}px`,
    '--bm-gradient': color(appearance.gradientColor),
    '--bm-bg-image': image ? `url(${JSON.stringify(image)})` : undefined,
    '--bm-body-font': fontFamilies[appearance.secondaryFont] || 'var(--font-sans)',
  }
}

function anchorId(block, categoryId) {
  return `carta-${block.id}${categoryId ? `-${categoryId}` : ''}`
}

function InlineText({ as: Tag = 'span', className, value = '', field, editor, multiline = false, ...rest }) {
  const node = useRef(null)
  const editing = Boolean(editor?.editText)
  useLayoutEffect(() => {
    const element = node.current
    if (editing && element !== element.ownerDocument.activeElement) element.textContent = value
  }, [editing, value])

  if (!editing) return value ? <Tag className={className} {...rest}>{value}</Tag> : null

  return (
    <Tag
      ref={node}
      {...rest}
      className={className}
      contentEditable="plaintext-only"
      role="textbox"
      tabIndex={0}
      aria-multiline={multiline}
      aria-label={BLOCKS[editor.block.type].fields.find(item => item.key === field)?.label || 'Texto'}
      data-inline-text=""
      onFocus={() => editor.select(editor.block.id)}
      onBlur={event => {
        const text = event.currentTarget.innerText.trim().slice(0, 2000)
        if (text !== value) editor.editText(editor.block.id, field, text)
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.currentTarget.textContent = value
          event.currentTarget.blur()
        }
        if (event.key === 'Enter' && !multiline) {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
    />
  )
}

function EditorArtwork({ icon: Icon = ImagePlus, children }) {
  return <div className="bm-empty-art"><Icon size={22} aria-hidden="true" /> {children}</div>
}

function ActionLink({ name, value, catalogAnchor, icon: Icon = ArrowUpRight, onClick }) {
  const href = publicLink(value === '#carta' ? catalogAnchor : value)
  const external = /^https?:/.test(href)
  if (!href || !name) return null
  return (
    <a className="bm-button" href={href} onClick={onClick} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined}>
      {name}{Icon && <Icon size={16} aria-hidden="true" />}
    </a>
  )
}

function HeaderBlock({ props, data, appearance, catalogAnchor, editor }) {
  const { restaurant } = data
  const variant = choice('header', props.variant, 'split')
  const title = props.title || restaurant.name
  const cover = props.showCover !== false && publicImage(props.image || appearance.cover)
  const link = props.ctaUrl || catalogAnchor
  return (
    <header className={`bm-header bm-header--${variant}${cover ? ' bm-header--with-cover' : ''}`}>
      <div className="bm-header__copy" data-menu-reveal={editor ? undefined : 'heading'}>
        {props.showLogo !== false && <MenuLogo restaurant={restaurant} className="bm-logo" size={31} />}
        <div className="bm-header__titles">
          <InlineText as="h1" className="bm-header__title" value={title} field="title" editor={editor} />
          {(props.subtitle || editor) && <InlineText as="p" className="bm-header__subtitle" value={props.subtitle} field="subtitle" editor={editor} />}
        </div>
        <ActionLink value={link} name={props.ctaText} catalogAnchor={catalogAnchor} icon={Object.hasOwn(actionIcons, props.ctaIcon) ? actionIcons[props.ctaIcon] : ArrowDown} />
      </div>
      {cover && <DishPhoto src={cover} className="bm-header__image" eager reveal="cover" />}
    </header>
  )
}

function ProductCard({ dish, products, date, appearance, onDishOpen, className = '' }) {
  const item = getProductListing(dish, products, date)
  const photo = appearance.showPhotos !== false && publicImage(item.lead)
  const title = dish.name
  return (
    <article className={`bm-card${photo ? ' bm-card--photo' : ''} ${className}`} data-menu-dish={dish.id} data-menu-reveal="dish">
      {photo && <DishPhoto className="bm-card__photo" src={photo} />}
      <div className="bm-card__copy">
        <h3>
          <DishAction dish={item.actionDish} photos={appearance.showPhotos !== false} soldOut={!item.available} open={onDishOpen} className="bm-card__open">{title}</DishAction>
        </h3>
        {appearance.showDescriptions !== false && dish.description && <p>{dish.description}</p>}
      </div>
      <div className="bm-card__aside">
        <span className="bm-price">{item.priceText}</span>
        <ProductOfferLabel label={item.offer} />
        {item.video && <span className="bm-card__video"><Play size={12} aria-hidden="true" /> Video</span>}
      </div>
      {!item.available && <SoldOutStamp />}
    </article>
  )
}

function CatalogBlock({ block, props, data, date, appearance, editor, onDishOpen }) {
  const { categories, dishes } = data
  const grid = block.type === 'grid'
  const variant = choice(block.type, props.variant, grid ? 'cards' : 'rows')
  const heading = choice('categoryHeading', props.categoryStyle, 'rule')
  const sections = props.categoryId ? categories.filter(item => item.id === props.categoryId) : categories
  const limit = number(props.limit, 0, 999) || undefined
  return (
    <div className={`bm-catalog bm-catalog--${variant}${grid ? ' bm-catalog--grid' : ''}`} data-category-heading={heading}>
      {(props.title || editor) && <InlineText as="h2" className="bm-title bm-catalog__title" value={props.title} field="title" editor={editor} />}
      {sections.map(category => {
        const items = dishes.filter(dish => dish.categoryId === category.id).slice(0, limit)
        return (
          <section className="bm-catalog__section" key={category.id} id={anchorId(block, category.id)} data-menu-category={category.id} aria-label={category.name}>
            {props.showCategoryTitles !== false && <h2 className="bm-catalog__heading" data-menu-reveal="category">{category.name}</h2>}
            {items.length ? (
              <div className="bm-catalog__items">
                {items.map(dish => <ProductCard key={dish.id} dish={dish} products={dishes} date={date} appearance={appearance} onDishOpen={onDishOpen} />)}
              </div>
            ) : <p className="bm-empty">Esta categoría aún no tiene platos.</p>}
          </section>
        )
      })}
      {sections.length === 0 && <p className="bm-empty">{props.categoryId ? 'Esta categoría aún no tiene platos.' : 'La carta aún no tiene platos.'}</p>}
    </div>
  )
}

function CategoryBlock({ props, data, appearance, editor, categoryAnchors }) {
  const trackCategory = useCategoryAnalytics()
  const variant = choice('categories', props.variant, choice('categories', appearance.categoryStyle, 'chips'))
  function follow(event, category) {
    const menu = event.target.closest('.bm-menu')
    const target = Array.from(menu.querySelectorAll('[data-menu-category]'))
      .find(element => element.dataset.menuCategory === category.id && element.getClientRects().length)
    if (target) {
      event.preventDefault()
      trackCategory(category)
      target.scrollIntoView({ block: 'start' })
    }
  }
  return (
    <div className="bm-category-block">
      {(props.title || editor) && <InlineText as="h2" className="bm-title" value={props.title} field="title" editor={editor} />}
      <nav className={`bm-categories bm-categories--${variant}`} aria-label="Categorías de la carta">
        {data.categories.map(category => {
          const href = categoryAnchors[category.id]
          return href
            ? <a key={category.id} href={href} onClick={event => follow(event, category)}>{category.name}</a>
            : <span key={category.id}>{category.name}</span>
        })}
      </nav>
    </div>
  )
}

function VideoPlayer({ source, title }) {
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const videoAnalytics = useVideoAnalytics({ videoTitle: title || undefined })
  if (source.type === 'link') return <ActionLink name="Abrir video" value={source.url} icon={Play} onClick={() => videoAnalytics.request('link')} />
  return (
    <div className="bm-video__controls">
      <button
        type="button" className="bm-button"
        aria-expanded={playing}
        onClick={() => {
          if (playing) videoAnalytics.reset()
          else videoAnalytics.request(source.type)
          setFailed(false)
          setPlaying(!playing)
        }}
      >
        {playing ? <><X size={16} aria-hidden="true" /> Ocultar video</> : <><Play size={16} aria-hidden="true" /> Reproducir video</>}
      </button>
      {playing && source.type === 'embed' && (
        <iframe className="bm-video__player" src={source.url} title={title || 'Video del restaurante'} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      )}
      {playing && source.type === 'video' && !failed && (
        <video className="bm-video__player" src={source.url} aria-label={title || 'Video del restaurante'} controls autoPlay playsInline onPlay={videoAnalytics.playNative} onError={() => setFailed(true)} />
      )}
      {playing && failed && <p role="status">No se pudo reproducir el video.</p>}
      {playing && (failed || source.type === 'embed') && <ActionLink name="Abrir video en otra pestaña" value={source.url} onClick={() => videoAnalytics.request('link')} />}
    </div>
  )
}

function utilityLinks(type, props) {
  if (type === 'social') return [
    ['Instagram', props.instagram], ['Facebook', props.facebook], ['TikTok', props.tiktok], ['Sitio web', props.website],
  ]
  if (type === 'location') return [['Cómo llegar', props.url, MapPin]]
  if (type === 'contact') {
    const phone = String(props.phone || '').replace(/[^\d+]/g, '')
    const whatsapp = String(props.whatsapp || '').replace(/\D/g, '')
    return [
      [props.phone, phone ? `tel:${phone}` : '', Phone],
      [props.email, props.email ? `mailto:${props.email}` : '', Mail],
      ['WhatsApp', /^\d{7,15}$/.test(whatsapp) ? `https://wa.me/${whatsapp}` : '', Phone],
    ]
  }
  return []
}

function UtilityBlock({ type, props, editor }) {
  const links = utilityLinks(type, props).filter(([name, href]) => name && publicLink(href))
  if (!props.text && links.length === 0 && !editor) return null
  const Icon = type === 'hours' ? Clock3 : type === 'location' ? MapPin : null
  return (
    <section className="bm-utility">
      <div className="bm-utility__title">
        {Icon && <Icon size={19} aria-hidden="true" />}
        <InlineText as="h2" className="bm-title" value={props.title} field="title" editor={editor} />
      </div>
      {(props.text || (editor && type !== 'social')) && <InlineText as="p" className="bm-prose" value={props.text} field="text" editor={editor} multiline />}
      {links.length > 0 && <div className="bm-utility__links">
        {links.map(([name, href, icon]) => <ActionLink key={href} name={name} value={href} icon={icon} />)}
      </div>}
    </section>
  )
}

function BlockContent({ block, context, editor }) {
  const definition = BLOCKS[block.type]
  const props = { ...definition.defaults, ...block.props }
  const { appearance, data, date, catalogAnchor, categoryAnchors, onDishOpen } = context
  switch (block.type) {
    case 'header':
      return <HeaderBlock {...{ props, data, appearance, catalogAnchor, editor }} />
    case 'title':
      return <InlineText as="h2" className="bm-title bm-title--standalone" value={props.text} field="text" editor={editor} multiline />
    case 'subtitle':
      return <InlineText as="p" className="bm-subtitle" value={props.text} field="text" editor={editor} multiline />
    case 'text':
      return <InlineText as="p" className="bm-prose" value={props.text} field="text" editor={editor} multiline />
    case 'image': {
      const cover = props.source === 'cover' && appearance.cover
      const image = publicImage(props.image || props.src || cover)
      if (!image) return editor ? <EditorArtwork>Selecciona una imagen</EditorArtwork> : null
      return (
        <figure className="bm-picture">
          <DishPhoto src={image} alt={props.alt} className="bm-picture__image" />
          {(props.caption || editor) && <InlineText as="figcaption" value={props.caption} field="caption" editor={editor} />}
        </figure>
      )
    }
    case 'video': {
      const source = videoSource(props.url || '')
      const poster = publicImage(props.image)
      if (!source) return editor ? <EditorArtwork icon={Video}>Agrega un enlace de video</EditorArtwork> : null
      return (
        <section className="bm-video">
          <InlineText as="h2" className="bm-title" value={props.title} field="title" editor={editor} />
          {poster && <DishPhoto className="bm-video__poster" src={poster} />}
          <VideoPlayer key={source.url} source={source} title={props.title} />
        </section>
      )
    }
    case 'logo': {
      const logo = publicImage(props.image || data.restaurant.logo)
      const size = number(props.size, 28, 240) ?? 72
      return (
        <div className="bm-logo-block" style={{ '--bm-logo-size': `${size}px` }} role="img" aria-label={props.alt || data.restaurant.name}>
          <MenuLogo restaurant={{ ...data.restaurant, logo }} className="bm-logo" size={Math.round(size * 0.61)} />
        </div>
      )
    }
    case 'divider':
      return <hr className={`bm-divider bm-divider--${choice('divider', props.variant, 'line')}`} />
    case 'shape': {
      const size = number(props.size, 16, 320) ?? 72
      return <span aria-hidden="true" className={`bm-shape bm-shape--${choice('shape', props.variant, 'circle')}`} style={{ '--bm-shape-size': `${size}px` }} />
    }
    case 'banner':
      return (
        <aside className={`bm-banner bm-banner--${choice('banner', props.variant, 'band')}`}>
          <div>
            <InlineText as="h2" className="bm-title" value={props.title} field="title" editor={editor} />
            {(props.text || editor) && <InlineText as="p" className="bm-prose" value={props.text} field="text" editor={editor} multiline />}
          </div>
          <ActionLink value={props.ctaUrl} name={props.ctaText} catalogAnchor={catalogAnchor} icon={Object.hasOwn(actionIcons, props.ctaIcon) ? actionIcons[props.ctaIcon] : undefined} />
        </aside>
      )
    case 'featured': {
      const featured = props.dishId ? data.dishes.find(dish => dish.id === props.dishId)
        : data.dishes.find(dish => getProductPricing(dish, data.dishes, date).available) || data.dishes[0]
      if (!featured) return editor ? <EditorArtwork icon={Utensils}>Selecciona un plato de la carta</EditorArtwork> : null
      return (
        <section className={`bm-featured bm-featured--${choice('featured', props.variant, 'spotlight')}`}>
          {(props.title || editor) && <InlineText as="h2" className="bm-title" value={props.title} field="title" editor={editor} />}
          <ProductCard dish={featured} products={data.dishes} date={date} appearance={appearance} onDishOpen={onDishOpen} />
        </section>
      )
    }
    case 'categories':
      return <CategoryBlock {...{ props, data, appearance, editor, categoryAnchors }} />
    case 'products':
    case 'grid':
      return <CatalogBlock {...{ block, props, data, date, appearance, editor, onDishOpen }} />
    case 'hours':
    case 'social':
    case 'contact':
    case 'location':
      return <UtilityBlock type={block.type} {...{ props, editor }} />
    case 'footer':
      return (
        <footer className="bm-footer">
          {props.showName !== false && <strong>{data.restaurant.name}</strong>}
          {(props.text || editor) && <InlineText as="p" className="bm-prose" value={props.text} field="text" editor={editor} multiline />}
          {props.showCurrency !== false && <span>Precios en pesos colombianos (COP)</span>}
        </footer>
      )
  }
}

function MenuBlock({ block, context, editor, neighbor, dragging, setDragging, target, setTarget, concealed }) {
  const pointer = useRef(null)
  const definition = BLOCKS[block.type]
  const active = editor?.selectedId === block.id
  const hiddenMobile = hiddenOnDevice(block, 'mobile')
  const hiddenTablet = hiddenOnDevice(block, 'tablet')
  if (block.hidden && !editor) return null
  const inline = !block.locked && editor ? { ...editor, block } : null
  const visible = block.hidden
    ? <p className="bm-hidden-block">Bloque oculto en la carta</p>
    : <BlockContent block={block} context={context} editor={inline} />

  function dragStart(event) {
    event.dataTransfer.setData(dragType, block.id)
    event.dataTransfer.effectAllowed = 'move'
    editor.select(block.id)
    setDragging(block.id)
  }

  function dragOver(event) {
    if (!event.dataTransfer.types.includes(dragType) || dragging === block.id) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (target !== block.id) setTarget(block.id)
  }

  function drop(event) {
    if (!event.dataTransfer.types.includes(dragType)) return
    event.preventDefault()
    const source = event.dataTransfer.getData(dragType)
    if (source && source !== block.id) editor.move(source, block.id)
    setDragging(null)
    setTarget(null)
  }

  function pointerDown(event) {
    if (event.pointerType === 'mouse') return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, destination: null }
  }

  function pointerMove(event) {
    const contact = pointer.current
    if (!contact || contact.id !== event.pointerId) return
    if (Math.hypot(event.clientX - contact.x, event.clientY - contact.y) < 6 && dragging !== block.id) return
    if (dragging !== block.id) {
      editor.select(block.id)
      setDragging(block.id)
    }
    const hit = event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY)?.closest('[data-block-id]')
    contact.destination = hit?.dataset.blockId !== block.id ? hit?.dataset.blockId : null
    setTarget(contact.destination)
  }

  function pointerFinish(event) {
    const contact = pointer.current
    if (!contact || contact.id !== event.pointerId) return
    if (event.type === 'pointerup' && contact.destination) editor.move(block.id, contact.destination)
    pointer.current = null
    setDragging(null)
    setTarget(null)
  }

  return (
    <div
      className={`bm-block bm-block--${block.type}${active ? ' bm-block--selected' : ''}${dragging === block.id ? ' bm-block--dragging' : ''}${target === block.id ? ' bm-block--target' : ''}`}
      id={catalogTypes.includes(block.type) && !block.hidden ? anchorId(block) : undefined}
      style={blockVariables(block)}
      data-block-id={block.id}
      data-menu-index={concealed ? true : undefined}
      hidden={Boolean(concealed)}
      data-hide-mobile={hiddenMobile || undefined}
      data-hide-tablet={hiddenTablet || undefined}
      onClick={editor ? () => editor.select(block.id) : undefined}
      onDragOver={editor ? dragOver : undefined}
      onDrop={editor ? drop : undefined}
    >
      {editor && (
        <div className="bm-block-tools">
          <button type="button" onClick={() => editor.select(block.id)} aria-label={`Seleccionar ${definition.label}`}>
            {block.locked && <LockKeyhole size={13} aria-hidden="true" />}
            {definition.label}
          </button>
          {!block.locked && (
            <button
              type="button" draggable onDragStart={dragStart}
              onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerFinish} onPointerCancel={pointerFinish}
              onDragEnd={() => { setDragging(null); setTarget(null) }}
              onKeyDown={event => {
                if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
                const adjacent = neighbor(event.key === 'ArrowUp' ? -1 : 1)
                if (adjacent) {
                  event.preventDefault()
                  editor.move(block.id, adjacent.id)
                }
              }}
              aria-label={`Mover ${definition.label}`} title="Arrastra o usa las flechas"
            >
              <GripVertical size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      <div className="bm-block-content">{visible}</div>
    </div>
  )
}

function hasPublicContent(block, data, appearance) {
  const props = { ...BLOCKS[block.type].defaults, ...block.props }
  if (block.hidden) return false
  if (block.type === 'image') return Boolean(publicImage(props.image || props.src || (props.source === 'cover' && appearance.cover)))
  if (block.type === 'video') return Boolean(videoSource(props.url || ''))
  if (block.type === 'featured') return props.dishId ? data.dishes.some(dish => dish.id === props.dishId) : data.dishes.length > 0
  if (block.type === 'categories') return data.categories.length > 0
  if (['hours', 'social', 'location', 'contact'].includes(block.type)) return Boolean(props.text) || utilityLinks(block.type, props).some(([name, href]) => name && publicLink(href))
  if (['title', 'subtitle', 'text'].includes(block.type)) return Boolean(props.text)
  return true
}

export default function BlockMenu({ data, date, document, onDishOpen, editor = null, detail }) {
  const [dragging, setDragging] = useState(null)
  const [target, setTarget] = useState(null)
  const appearance = document.appearance || {}
  const blocks = document.blocks.filter(block => Object.hasOwn(BLOCKS, block.type) && (editor || hasPublicContent(block, data, appearance)))
  const detailStart = blocks.findIndex(block => detailBreakTypes.has(block.type))
  const coverWidths = detail ? coverVariables(detailStart < 0 ? blocks : blocks.slice(0, detailStart)) : null
  const catalogs = blocks.filter(block => catalogTypes.includes(block.type) && !block.hidden)
  const catalogAnchor = catalogs.length ? `#${anchorId(catalogs[0])}` : ''
  const categoryAnchors = Object.fromEntries(data.categories.map(category => {
    const catalog = catalogs.find(block => !block.props?.categoryId || block.props.categoryId === category.id)
    return [category.id, catalog ? `#${anchorId(catalog, category.id)}` : '']
  }))
  const context = { data, date, appearance, onDishOpen, categoryAnchors, catalogAnchor }

  return (
    <main
      className={`bm-menu${editor ? ' bm-menu--editing' : ''}`}
      style={{ ...menuVariables(appearance), ...coverWidths }}
      data-background={appearance.backgroundType}
      data-texture={appearance.texture}
      data-product-style={appearance.productStyle}
      data-price-style={appearance.priceStyle}
      data-button-style={appearance.buttonStyle}
    >
      {blocks.map((block, index) => (
        <Fragment key={block.id}>
          {index === detailStart && detail}
          <MenuBlock {...{ block, context, editor, dragging, setDragging, target, setTarget }} neighbor={delta => blocks[index + delta]}
            concealed={Boolean(detail && detailStart >= 0 && index >= detailStart)} />
        </Fragment>
      ))}
      {detailStart < 0 && detail}
      {blocks.length === 0 && <p className="bm-empty bm-empty--canvas">{editor ? 'Agrega un elemento para empezar a diseñar.' : 'La carta está en preparación.'}</p>}
    </main>
  )
}
