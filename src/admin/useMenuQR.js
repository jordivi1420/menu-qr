import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { QR_SOURCE_PARAM } from '../analytics/events.js'
import { MENU_PATH } from '../menu-data.js'

function createCode(url) {
  return QRCode.toDataURL(url, { width: 768, margin: 4, errorCorrectionLevel: 'M' })
}

export default function useMenuQR(notify, menuPath = MENU_PATH) {
  const [image, setImage] = useState('')
  const [failed, setFailed] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [copied, setCopied] = useState(false)
  const url = new URL(menuPath, window.location.origin).href
  const qrUrl = new URL(url)
  qrUrl.searchParams.set(QR_SOURCE_PARAM, 'qr')
  const destination = qrUrl.href
  const host = window.location.hostname
  const local = ['localhost', '0.0.0.0', '[::1]'].includes(host) || host.startsWith('127.')

  useEffect(() => {
    let current = true
    createCode(destination).then((result) => { if (current) setImage(result) }, () => { if (current) setFailed(true) })
    return () => { current = false }
  }, [destination])

  async function download() {
    setDownloading(true)
    try {
      const result = image || await createCode(destination)
      setImage(result)
      setFailed(false)
      const link = document.createElement('a')
      link.href = result
      link.download = `${menuPath.split('/').at(-1)}-qr.png`
      document.body.append(link)
      link.click()
      link.remove()
      notify('success', 'QR descargado en PNG.')
    } catch {
      setFailed(true)
      notify('error', 'No se pudo generar el QR. Intenta descargarlo de nuevo.')
    } finally {
      setDownloading(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      notify('success', 'Enlace de la carta copiado.')
    } catch {
      notify('error', 'El navegador no permitió copiar. Selecciona la dirección pública para copiarla.')
    }
  }

  return { image, failed, downloading, download, url, local, copy, copied }
}
