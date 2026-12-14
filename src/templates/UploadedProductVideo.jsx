import { useEffect, useState } from 'react'

export default function UploadedProductVideo({ reference, className, label, onPlay, fallback }) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    let objectUrl

    async function load() {
      try {
        const { loadProductVideo } = await import('../saas/media.js')
        if (!current) return
        const url = await loadProductVideo(reference)
        if (!current) {
          URL.revokeObjectURL(url)
          return
        }
        objectUrl = url
        setResult({ url })
      } catch {
        if (current) setResult({ failed: true })
      }
    }

    load()
    return () => {
      current = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [reference, attempt])

  if (result?.failed) return (
    <>
      <span className="menu-video-feedback" role="status">No se pudo reproducir el video.</span>
      <button type="button" className="menu-video-retry" onClick={() => {
        setResult(null)
        setAttempt(previous => previous + 1)
      }}>Reintentar</button>
      {fallback}
    </>
  )
  if (!result?.url) return <span className="menu-video-feedback" role="status">Cargando video…</span>

  return <video className={className} src={result.url} controls playsInline autoPlay aria-label={label}
    onPlay={onPlay} onError={() => setResult({ failed: true })} />
}
