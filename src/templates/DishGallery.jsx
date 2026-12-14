import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink, Play } from 'lucide-react'
import { useVideoAnalytics } from '../analytics/PublicMenuAnalytics.jsx'
import { videoSource } from '../menu-data.js'
import { DishPhoto } from './MenuMedia.jsx'
import UploadedProductVideo from './UploadedProductVideo.jsx'

function GalleryPlayback({ source, name, analytics, videoLink }) {
  const [failed, setFailed] = useState(false)
  const label = `Video de ${name}`
  const fallback = videoSource(videoLink) && (
    <a className="menu-video-retry" href={videoLink} target="_blank" rel="noreferrer" onClick={() => analytics.request('link')}>
      Abrir enlace de video <ExternalLink size={14} aria-hidden="true" />
    </a>
  )

  return (
    <div className="menu-gallery__playback">
      {source.type === 'upload' ? (
        <UploadedProductVideo reference={source.url} label={label} onPlay={analytics.playNative} fallback={fallback} />
      ) : source.type === 'embed' ? (
        <iframe src={source.url} title={label} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin" />
      ) : failed ? (
        <>
          <p className="menu-video-feedback" role="status">No se pudo reproducir el video.</p>
          <button type="button" className="menu-video-retry" onClick={() => setFailed(false)}>Reintentar</button>
          {fallback}
        </>
      ) : (
        <video src={source.url} controls playsInline autoPlay aria-label={label}
          onPlay={analytics.playNative} onError={() => setFailed(true)} />
      )}
    </div>
  )
}

export default function DishGallery({ photos, name, video, videoLink, analyticsDetails }) {
  const [selection, setSelection] = useState(null)
  const [loadedPhoto, setLoadedPhoto] = useState(null)
  const viewerId = useId()
  const viewer = useRef(null)
  const gesture = useRef(null)
  const activeThumb = useRef(null)
  const analytics = useVideoAnalytics(analyticsDetails)
  const lead = photos[0]
  const slides = photos.map((url, index) => ({ kind: 'photo', url, label: `Fotografía ${index + 1}` }))
  if (video) slides.splice(1, 0, { kind: 'video', ...video, label: 'Video del producto' })

  const selectedIndex = slides.findIndex(slide => slide.kind === selection?.kind && slide.url === selection.url &&
    (slide.kind === 'video' || selection.lead === lead))
  const index = Math.max(0, selectedIndex)
  const active = slides[index]
  const multiple = slides.length > 1
  const showPlayer = selectedIndex >= 0 && selection.play
  const canBrowse = multiple && !showPlayer

  useEffect(() => {
    const thumb = activeThumb.current
    if (!thumb) return
    const rail = thumb.parentElement
    const item = thumb.getBoundingClientRect()
    const track = rail.getBoundingClientRect()
    const left = item.left < track.left ? item.left - track.left - 3 : Math.max(0, item.right - track.right)
    const top = item.top < track.top ? item.top - track.top - 3 : Math.max(0, item.bottom - track.bottom)
    if (left || top) rail.scrollBy({ left, top })
  }, [active.kind, active.url])

  function selectSlide(slide, requestPlayback = false) {
    const play = requestPlayback && slide.kind === 'video' && slide.type !== 'link'
    if (play && showPlayer) return
    if (play) {
      analytics.reset()
      analytics.request(slide.type)
    }
    setSelection({ kind: slide.kind, url: slide.url, lead, play })
  }

  function browse(offset) {
    selectSlide(slides[(index + offset + slides.length) % slides.length])
  }

  function startSwipe(event) {
    if (event.touches.length !== 1 || event.target.closest('button, a')) {
      gesture.current = null
      return
    }
    const touch = event.touches[0]
    gesture.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY }
  }

  function finishSwipe(event) {
    const start = gesture.current
    const touch = event.changedTouches[0]
    if (!start || start.id !== touch.identifier) return
    gesture.current = null
    const x = touch.clientX - start.x
    const y = touch.clientY - start.y
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) browse(x < 0 ? 1 : -1)
  }

  return (
    <section className="menu-detail__visual" aria-label="Galería del producto">
      <div className="menu-gallery" data-multiple={multiple || undefined}>
        <figure className="menu-detail__media" id={viewerId} ref={viewer} tabIndex={-1}
          data-photo-loaded={active.kind === 'photo' && loadedPhoto === active.url || undefined}
          data-gallery={canBrowse || undefined} onTouchStart={canBrowse ? startSwipe : undefined}
          onTouchEnd={canBrowse ? finishSwipe : undefined} onTouchCancel={() => { gesture.current = null }}>
          {active.kind === 'photo' ? (
            <DishPhoto key={active.url} src={active.url} className="menu-detail__photo" alt={name} eager fallback
              onLoad={() => setLoadedPhoto(active.url)} />
          ) : showPlayer ? (
            <GalleryPlayback source={active} name={name} analytics={analytics} videoLink={videoLink} />
          ) : (
            <>
              {lead && <DishPhoto src={lead} className="menu-detail__photo" eager />}
              <div className="menu-gallery__poster-action">
                {active.type === 'link' ? (
                  <a className="menu-gallery__play" href={active.url} target="_blank" rel="noreferrer" onClick={() => analytics.request('link')}>
                    <ExternalLink size={17} aria-hidden="true" /> Abrir enlace de video
                  </a>
                ) : (
                  <button type="button" className="menu-gallery__play" onClick={() => {
                    viewer.current?.focus({ preventScroll: true })
                    selectSlide(active, true)
                  }}>
                    <Play size={17} aria-hidden="true" /> Reproducir video
                  </button>
                )}
              </div>
            </>
          )}
          {canBrowse && <>
            <button className="menu-gallery__arrow menu-gallery__arrow--previous" type="button"
              aria-label={video ? 'Elemento anterior' : 'Fotografía anterior'} onClick={() => browse(-1)}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button className="menu-gallery__arrow menu-gallery__arrow--next" type="button"
              aria-label={video ? 'Elemento siguiente' : 'Fotografía siguiente'} onClick={() => browse(1)}>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </>}
          {multiple && (
            <figcaption className={showPlayer ? 'sr-only' : 'menu-gallery__count'} role="status">
              <span className="sr-only">{active.label}. Elemento </span>{index + 1}<span aria-hidden="true"> / </span>
              <span className="sr-only"> de </span>{slides.length}
            </figcaption>
          )}
        </figure>
        {multiple && (
          <div className="menu-detail__thumbs" role="group" aria-label={video ? 'Fotos y video del plato' : 'Fotografías del plato'}>
            {slides.map((slide, slideIndex) => (
              <button type="button" key={`${slide.kind}:${slide.url}`} ref={slideIndex === index ? activeThumb : undefined}
                aria-pressed={slideIndex === index} aria-label={slide.label} aria-controls={viewerId}
                className={slide.kind === 'video' ? 'menu-gallery__video-thumb' : undefined} onClick={() => selectSlide(slide, true)}>
                <DishPhoto src={slide.kind === 'video' ? lead : slide.url} fallback />
                {slide.kind === 'video' && <Play className="menu-gallery__thumb-play" size={18} aria-hidden="true" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
