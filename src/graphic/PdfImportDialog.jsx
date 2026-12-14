import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, FileText, FileUp, LoaderCircle, Sparkles, X } from 'lucide-react'
import { GraphicArtboard } from './GraphicMenu.jsx'
import { linkPdfCatalogue, pdfLinkRows } from './pdf-import-layout.js'
import './pdf-import-dialog.css'

export default function PdfImportDialog({ data, onImport, onClose }) {
  const dialog = useRef(null)
  const picker = useRef(null)
  const operation = useRef(null)
  const undo = useRef(null)
  const [file, setFile] = useState(null)
  const [password, setPassword] = useState('')
  const [needsPassword, setNeedsPassword] = useState(false)
  const [result, setResult] = useState(null)
  const [adapted, setAdapted] = useState(null)
  const [adapting, setAdapting] = useState(false)
  const [compare, setCompare] = useState(false)
  const [revealing, setRevealing] = useState(false)
  const [previewIndex, setPreviewIndex] = useState(0)
  const [name, setName] = useState('')
  const [rows, setRows] = useState([])
  const [selections, setSelections] = useState({})
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [saving, setSaving] = useState(false)
  const categories = useMemo(() => new Map(data.categories.map(category => [category.id, category.name])), [data.categories])
  const products = useMemo(() => [...data.dishes].sort((a, b) => a.name.localeCompare(b.name, 'es')), [data.dishes])

  useLayoutEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])
  useLayoutEffect(() => { if (adapted) undo.current?.focus({ preventScroll: true }) }, [adapted])
  useEffect(() => () => operation.current?.abort(), [])

  async function read(selected, secret = '') {
    if (!selected || saving) return
    operation.current?.abort()
    const controller = new AbortController()
    operation.current = controller
    setFile(selected)
    setPassword(secret)
    setNeedsPassword(false)
    setResult(null)
    setAdapted(null)
    setAdapting(false)
    setCompare(false)
    setRevealing(false)
    setPreviewIndex(0)
    setError('')
    setProgress({ stage: 'starting' })
    try {
      const { importMenuPdf } = await import('./pdf-import.js')
      controller.signal.throwIfAborted()
      const imported = await importMenuPdf(selected, { signal: controller.signal, password: secret || undefined,
        onProgress: detail => { if (operation.current === controller) setProgress(detail) } })
      controller.signal.throwIfAborted()
      const matches = pdfLinkRows(imported.document, data.dishes)
      setResult(imported)
      setName(imported.document.name)
      setRows(matches)
      setSelections(Object.fromEntries(matches.map(row => [row.id, row.suggested])))
    } catch (cause) {
      if (controller.signal.aborted) return
      if (cause?.name === 'PasswordException') {
        setNeedsPassword(true)
        setError(secret ? 'La contraseña del PDF es incorrecta.' : '')
      } else if (cause?.name === 'InvalidPDFException') setError('No pudimos leer el PDF. Revisa el archivo y vuelve a intentarlo.')
      else setError(cause?.message || 'No pudimos importar el PDF.')
    } finally {
      if (operation.current === controller) {
        operation.current = null
        setProgress(null)
      }
    }
  }

  async function adapt() {
    if (adapting || saving || !result) return
    const controller = new AbortController()
    operation.current = controller
    setError('')
    setAdapting(true)
    try {
      const { adaptPdfCatalogue } = await import('./pdf-catalogue-adaptation.js')
      controller.signal.throwIfAborted()
      setAdapted(adaptPdfCatalogue(result.document, rows, data))
      setPreviewIndex(0)
      setCompare(false)
      setRevealing(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause?.message || 'No pudimos adaptar el PDF a tu catálogo.')
    } finally {
      if (operation.current === controller) {
        operation.current = null
        setAdapting(false)
      }
    }
  }

  function undoAdaptation() {
    setAdapted(null)
    setCompare(false)
    setRevealing(false)
    setPreviewIndex(0)
    setError('')
  }

  async function save(event) {
    event.preventDefault()
    if (!result || !name.trim() || saving || adapting) return
    setSaving(true)
    setError('')
    try {
      const document = adapted ? { ...adapted, name: name.trim() }
        : linkPdfCatalogue({ ...result.document, name: name.trim() }, rows, selections, data.dishes)
      const thumbnail = adapted ? await import('./render-custom-thumbnail.jsx')
        .then(({ renderCustomThumbnailRecord }) => renderCustomThumbnailRecord(document, data)).catch(() => null) : result.thumbnail
      await onImport({ document, thumbnail })
    } catch (cause) {
      setError(cause?.message || 'No pudimos guardar el diseño. Vuelve a intentarlo.')
      setSaving(false)
    }
  }

  function close() {
    if (saving) return
    operation.current?.abort()
    dialog.current?.close()
  }

  function pick(event) {
    const selected = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (selected) read(selected)
  }

  function drop(event) {
    event.preventDefault()
    setDragging(false)
    if (!progress) read(event.dataTransfer.files?.[0])
  }

  const linkedCount = rows.filter(row => selections[row.id]).length
  const status = progress?.stage === 'starting' ? 'Abriendo el PDF…'
    : progress?.stage === 'ocr' ? `Reconociendo texto en la página ${progress.page} de ${progress.total}…`
      : progress?.stage === 'layers' ? `Separando las capas de la página ${progress.page} de ${progress.total}…`
        : progress ? `Reconstruyendo la página ${progress.page} de ${progress.total}…` : ''
  const adaptedCount = adapted?.catalogSnapshot.length ?? 0
  const canAdapt = products.length > 0 && rows.some(row => row.priceId)
  const previewPage = adapted && !compare ? adapted.pages[previewIndex] : null
  const previewMaxHeight = 472
  const previewWidth = previewPage && Math.min(previewPage.width, previewMaxHeight * previewPage.width / previewPage.height)
  const report = result?.report

  return <dialog ref={dialog} className="pdf-import" data-adapted={Boolean(adapted) || undefined} aria-labelledby="pdf-import-title" onClose={onClose}
    onCancel={event => { event.preventDefault(); close() }}>
    <div className="pdf-import__header">
      <div><h2 id="pdf-import-title">Importar PDF</h2><p>Convierte una carta en un diseño editable para tu restaurante.</p></div>
      <button className="pdf-import__close" type="button" onClick={close} aria-label="Cerrar importador" disabled={saving}><X size={20} aria-hidden="true" /></button>
    </div>
    <input ref={picker} type="file" accept=".pdf,application/pdf" aria-label="Seleccionar un PDF" hidden onChange={pick} />
    <form className="pdf-import__form" onSubmit={save}>
      <div className="pdf-import__body">
        {progress ? <div className="pdf-import__opening" role="status">
          <LoaderCircle size={24} className="pdf-import__spinner" aria-hidden="true" />
          <strong>{status}</strong><span>{file?.name}</span>
        </div> : result ? <div className="pdf-import__columns">
          <figure className="pdf-import__proof" aria-label={previewPage ? 'Vista previa adaptada' : 'Vista previa del PDF original'}>
            <div className="pdf-import__sheet" data-reveal={Boolean(previewPage && revealing) || undefined}
              style={previewWidth ? { '--pdf-preview-width': `${previewWidth}px` } : undefined}>
              {previewPage ? <GraphicArtboard page={previewPage} data={data} maxHeight={previewMaxHeight} />
                : <img className="pdf-import__original" src={result.thumbnail.src} alt="Primera página del PDF importado"
                  width={result.thumbnail.width} height={result.thumbnail.height} />}
              {previewPage && revealing && <span className="pdf-import__sweep" aria-hidden="true" onAnimationEnd={() => setRevealing(false)} />}
            </div>
            <figcaption>{adapted ? previewPage ? 'Vista previa adaptada' : 'PDF original · primera página' : <>
              {result.document.pages.length} {result.document.pages.length === 1 ? 'página' : 'páginas'} · {report.textCount} capas de texto
              {report.artworkCount > 0 && <span>{report.artworkCount} capas gráficas{report.pictureCount > 0 && ` · ${report.pictureCount} ${report.pictureCount === 1 ? 'imagen' : 'imágenes'}`}
                {report.gradientCount > 0 && ` · ${report.gradientCount} ${report.gradientCount === 1 ? 'degradado' : 'degradados'}`}</span>}
            </>}</figcaption>
            {adapted ? <div className="pdf-import__preview-actions">
              {previewPage && adapted.pages.length > 1 && <div className="pdf-import__pages">
                <button type="button" className="rp-button rp-secondary" aria-label="Página anterior" disabled={previewIndex === 0}
                  onClick={() => { setRevealing(false); setPreviewIndex(index => index - 1) }}><ChevronLeft size={16} aria-hidden="true" /></button>
                <span aria-live="polite">{previewIndex + 1} / {adapted.pages.length}</span>
                <button type="button" className="rp-button rp-secondary" aria-label="Página siguiente" disabled={previewIndex >= adapted.pages.length - 1}
                  onClick={() => { setRevealing(false); setPreviewIndex(index => index + 1) }}><ChevronRight size={16} aria-hidden="true" /></button>
              </div>}
              <button type="button" className="rp-button rp-secondary" onClick={() => { setRevealing(false); setCompare(value => !value) }} disabled={saving}>{compare ? 'Ver adaptada' : 'Ver original'}</button>
            </div> : <button type="button" className="rp-button rp-secondary" onClick={() => picker.current?.click()} disabled={saving || adapting}>Cambiar PDF</button>}
          </figure>
          <div className="pdf-import__review">
            <label className="pdf-import__field">Nombre del diseño<input value={name} onChange={event => setName(event.target.value)} maxLength={65} required disabled={saving} /></label>
            <div className="pdf-import__adapt" aria-busy={adapting || undefined}>
              {adapted ? <>
                <div role="status" className="pdf-import__adapted"><Sparkles size={18} aria-hidden="true" />
                  <strong>{adaptedCount} {adaptedCount === 1 ? 'producto incorporado' : 'productos incorporados'}</strong></div>
                <p>Las categorías, los nombres y los precios quedan vinculados a tu catálogo.</p>
                <button ref={undo} type="button" className="rp-button rp-secondary" onClick={undoAdaptation} disabled={saving}>Deshacer adaptación</button>
              </> : <>
                <button type="button" className="rp-button rp-primary" onClick={adapt} disabled={!canAdapt || adapting || saving}>
                  {adapting ? <LoaderCircle size={17} className="pdf-import__spinner" aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
                  {adapting ? 'Adaptando tu carta…' : 'Adaptar a mi carta'}
                </button>
                <p>{!products.length ? 'Agrega productos a tu catálogo para adaptar este diseño.'
                  : canAdapt ? 'Reemplaza los productos del PDF con los de tu restaurante.'
                    : 'Vincula las capas en el editor si los precios del PDF no se pueden leer.'}</p>
              </>}
            </div>
            {result.report.scans > 0 && <p className="pdf-import__note">{result.report.withoutText > 0
              ? 'Las páginas con texto sin reconocer se conservan como imágenes. Puedes añadir capas en el editor.'
              : 'Revisa las palabras reconocidas en las páginas escaneadas al abrir el editor.'}</p>}
            {!adapted && <section aria-labelledby="pdf-import-links">
              <div className="pdf-import__link-heading"><h3 id="pdf-import-links">Vincular al catálogo</h3><span>{linkedCount} {linkedCount === 1 ? 'vínculo' : 'vínculos'}</span></div>
              {rows.length > 0 && products.length > 0 ? <>
                <p>Elige qué productos actualizarán el nombre y el precio de cada línea.</p>
                <div className="pdf-import__links">
                  {rows.map(row => <label className="pdf-import__link" key={row.id}>
                    <span><strong>{row.name}</strong><small>Página {row.page}{row.price && ` · ${row.price}`}</small></span>
                    <select aria-label={`Producto para ${row.name}, página ${row.page}`} disabled={saving || adapting} value={selections[row.id] || ''}
                      onChange={event => setSelections(previous => ({ ...previous, [row.id]: event.target.value }))}>
                      <option value="">Sin vincular</option>
                      {products.map(item => <option key={item.id} value={item.id}>{item.name}{categories.has(item.categoryId) ? ` · ${categories.get(item.categoryId)}` : ''}</option>)}
                    </select>
                  </label>)}
                </div>
              </> : <p>Selecciona una capa en el editor y abre <strong>Vincular datos</strong> para asociarla a un plato del catálogo.</p>}
            </section>}
          </div>
        </div> : <>
          <div className="pdf-import__drop" data-dragging={dragging || undefined} onDragOver={event => { event.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)} onDrop={drop}>
            <span className="pdf-import__icon"><FileUp size={26} aria-hidden="true" /></span>
            <strong>Arrastra tu carta en PDF</strong>
            <span>Hasta 25 MB y 12 páginas. El PDF se lee en tu navegador.</span>
            <button className="rp-button rp-primary" type="button" autoFocus onClick={() => picker.current?.click()}><FileText size={17} aria-hidden="true" /> Elegir PDF</button>
          </div>
          {needsPassword && <div className="pdf-import__password">
            <label className="pdf-import__field">Contraseña del PDF<input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="off"
              onKeyDown={event => { if (event.key === 'Enter' && password) { event.preventDefault(); read(file, password) } }} /></label>
            <button className="rp-button rp-secondary" type="button" disabled={!password} onClick={() => read(file, password)}>Abrir PDF</button>
          </div>}
        </>}
        {error && <p className="pdf-import__error" role="alert">{error}</p>}
      </div>
      <footer className="pdf-import__footer">
        <button className="rp-button rp-secondary" type="button" onClick={close} disabled={saving}>Cancelar</button>
        {result && <button className="rp-button rp-primary" type="submit" disabled={saving || adapting || !name.trim()}>
          {saving ? <><LoaderCircle className="pdf-import__spinner" size={16} aria-hidden="true" /> Guardando diseño…</>
            : <>Guardar y abrir editor <ArrowRight size={17} aria-hidden="true" /></>}
        </button>}
      </footer>
    </form>
  </dialog>
}
