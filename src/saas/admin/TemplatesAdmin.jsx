import { lazy, Suspense, useId, useMemo, useState } from 'react'
import { Archive, Eye, Pencil, Plus, Upload } from 'lucide-react'
import { graphicTemplateMetadata } from '../../graphic/template-metadata.js'
import { TableActions } from '../../admin/DataTable.jsx'
import { uploadImage, hydrateMedia } from '../media.js'
import { validateTemplateDefinition } from '../template-format.js'
import { ActionDialog, Button, ErrorNotice, Field, Loading, PageTable, Panel, Status } from './AdminControls.jsx'
import { loadAdminDoc, loadBuiltinTemplates, matchesSearch, PAGE_SIZE, platformAction, useAdminData, useAdminPage } from './admin-data.js'

const RemoteTemplatePreview = lazy(() => import('../RemoteTemplatePreview.jsx'))
const orientations = ['Vertical', 'Horizontal', 'Cuadrada']
const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/avif']
const filenameValid = /^[A-Za-z0-9._-]{1,100}$/
const imageExtensions = /\.(png|jpe?g|webp|avif)$/i
const builtinIds = new Set(graphicTemplateMetadata.map(({ id }) => id))
const staticGroups = [...new Set(graphicTemplateMetadata.map(({ style }) => style))].sort((a, b) => a.localeCompare(b, 'es'))

function rewrite(value, resolve) {
  if (typeof value === 'string') return resolve(value)
  if (Array.isArray(value)) return value.map((item) => rewrite(item, resolve))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewrite(item, resolve)]))
  return value
}

function resourcePaths(files, owner) {
  return Object.fromEntries(files.map((file) => [file.name, `templateDrafts/${owner}/${crypto.randomUUID()}-${file.name}`]))
}

function applyAssets(definition, assets) {
  return rewrite(definition, (value) => {
    if (!value.startsWith('cv-asset:')) return value
    const file = value.slice('cv-asset:'.length)
    if (!assets[file]) throw new Error(`Falta el recurso ${file}. Selecciónalo en el campo Recursos.`)
    return `cv-storage:${assets[file]}`
  })
}

async function fileDimensions(file) {
  if (!imageTypes.includes(file.type) || file.size === 0 || file.size > 1_000_000) throw new Error('Usa una miniatura JPG, PNG, WebP o AVIF menor de 1 MB.')
  const bitmap = await createImageBitmap(file)
  const { width, height } = bitmap
  bitmap.close()
  if (!width || !height || width > 1600 || height > 1600) throw new Error('La miniatura debe medir hasta 1600 px por lado.')
  return { width, height }
}

async function fetchDrafts(after, search) {
  const rows = []
  let cursor = after
  while (true) {
    const page = await platformAction('listTemplateDrafts', { ...(cursor && { after: cursor }), limit: 24 })
    for (const entry of page.items) {
      if (!matchesSearch(search, entry.name, entry.style, entry.cuisine)) continue
      if (rows.length === PAGE_SIZE) return { rows, next: rows.at(-1).id }
      rows.push({ ...entry, status: 'draft' })
    }
    if (!page.next) return { rows, next: null }
    cursor = page.next
  }
}

function TemplatePreview({ subject, close }) {
  const [width, setWidth] = useState('mobile')
  const body = useAdminData(async () => {
    if (subject.document) return subject.document
    if (subject.builtin && !subject.baseVersionId) {
      const [{ createGraphicTemplate }, { seedMenu }] = await Promise.all([import('../../graphic/graphic-model.js'), import('../../menu-data.js')])
      return createGraphicTemplate(seedMenu, subject.id)
    }
    if (subject.status === 'draft') {
      const draft = await loadAdminDoc('templateDrafts', subject.id)
      if (draft?.document) return hydrateMedia(draft.document)
    }
    const live = await loadAdminDoc(`templates/${subject.id}/versions`, subject.baseVersionId || subject.versionId)
    if (!live?.document) throw new Error('Esta plantilla aún no tiene una definición para mostrar.')
    return hydrateMedia(live.document)
  }, [subject])

  return <ActionDialog title={`Vista previa de ${subject.name}`} close={close} wide readOnly>
    <div className="pa-actions pa-field--wide" role="group" aria-label="Tamaño de vista previa">
      {[['mobile', 'Celular'], ['tablet', 'Tableta'], ['desktop', 'Escritorio']].map(([key, label]) => <Button key={key} aria-pressed={key === width} onClick={() => setWidth(key)}>{label}</Button>)}
    </div>
    <div className="pa-preview pa-field--wide" data-width={width}>
      {body.loading ? <Loading /> : body.error ? <ErrorNotice error={body.error} retry={body.retry} />
        : body.data ? <Suspense fallback={<Loading>Cargando la vista de la carta…</Loading>}>
          <RemoteTemplatePreview document={body.data} device={width} />
        </Suspense> : <p>No hay un documento gráfico para previsualizar.</p>}
    </div>
  </ActionDialog>
}

function TemplateMetadataFields({ metadata, styles }) {
  const styleOptions = useId()
  return <>
    <Field label="Nombre"><input name="name" defaultValue={metadata.name} maxLength={120} required autoFocus /></Field>
    <Field label="Estilo"><input name="style" defaultValue={metadata.style} maxLength={100} list={styleOptions} required /></Field>
    <datalist id={styleOptions}>{styles.map((style) => <option key={style} value={style} />)}</datalist>
    <Field label="Gastronomía"><input name="cuisine" defaultValue={metadata.cuisine} maxLength={100} required /></Field>
    <Field label="Orientación"><select name="orientation" defaultValue={metadata.orientation || 'Vertical'}>{orientations.map((item) => <option key={item}>{item}</option>)}</select></Field>
    <Field label="Descripción" wide><textarea name="description" defaultValue={metadata.description} maxLength={1000} rows={3} /></Field>
  </>
}

function templateFormMetadata(form) {
  return {
    name: form.get('name').trim(), description: form.get('description').trim(),
    style: form.get('style').trim(), cuisine: form.get('cuisine').trim(), orientation: form.get('orientation'),
  }
}

function BuiltinTemplateForm({ item, styles, close, changed }) {
  return <ActionDialog title={`Editar ${item.name}`} close={close} complete={changed}
    description="Actualiza el nombre y la clasificación de este diseño en la biblioteca."
    successMessage="Ficha de la plantilla actualizada."
    run={(form, requestId) => platformAction('updateBuiltinTemplate', { templateId: item.id, ...templateFormMetadata(form) }, requestId)}>
    <TemplateMetadataFields metadata={item} styles={styles} />
  </ActionDialog>
}

function TemplateForm({ item, close, changed, preview }) {
  const templateId = item?.id || null
  const [id] = useState(() => templateId || `cv-${crypto.randomUUID()}`)
  const original = useAdminData(async () => {
    if (!templateId) return null
    const draft = await loadAdminDoc('templateDrafts', templateId)
    if (draft) return draft
    if (item.versionId) return loadAdminDoc(`templates/${templateId}/versions`, item.versionId)
    return null
  }, [item])
  const [selected, setSelected] = useState({ definition: null, assets: [], paths: {}, thumbnail: null, thumbnailPath: '', dimensions: null })
  const [importError, setImportError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [previewError, setPreviewError] = useState(null)
  const metadata = original.data?.metadata || item || {}
  const originalDocument = original.data?.document
  const raw = selected.definition || originalDocument
  const decorated = useMemo(() => {
    if (!raw) return {}
    try { return { document: validateTemplateDefinition(applyAssets(raw, selected.paths)) } }
    catch (error) { return { error } }
  }, [raw, selected.paths])

  async function setDefinition(file) {
    setPreviewError(null)
    setImportError(null)
    if (!file) return setSelected((previous) => ({ ...previous, definition: null }))
    setBusy(true)
    try {
      if (!file.name.toLowerCase().endsWith('.json') || file.size > 700_000) throw new Error('Selecciona un archivo JSON de hasta 700 KB.')
      const definition = JSON.parse(await file.text())
      if (!definition || typeof definition !== 'object' || Array.isArray(definition)) throw new Error('La definición debe ser un objeto JSON.')
      setSelected((previous) => ({ ...previous, definition }))
    } catch (error) {
      setSelected((previous) => ({ ...previous, definition: null }))
      setImportError(error instanceof SyntaxError ? new Error('El archivo no contiene JSON válido.') : error)
    } finally { setBusy(false) }
  }

  function setAssets(files) {
    setPreviewError(null)
    setImportError(null)
    const assets = Array.from(files)
    const invalid = assets.length > 20 || new Set(assets.map(({ name }) => name)).size !== assets.length
      || assets.some(({ name, type, size }) => !filenameValid.test(name) || !imageExtensions.test(name) || !imageTypes.includes(type) || size === 0 || size > 5_000_000)
    if (invalid) return setImportError(new Error('Selecciona hasta 20 imágenes JPG, PNG, WebP o AVIF de hasta 5 MB, con nombres distintos y sin espacios.'))
    setSelected((previous) => ({ ...previous, assets, paths: resourcePaths(assets, id) }))
  }

  async function setThumbnail(file) {
    setImportError(null)
    setBusy(true)
    try {
      const dimensions = file ? await fileDimensions(file) : null
      const thumbnailPath = file ? `templateDrafts/${id}/${crypto.randomUUID()}-miniatura.${file.type.split('/')[1]}` : ''
      setSelected((previous) => ({ ...previous, thumbnail: file, thumbnailPath, dimensions }))
    } catch (error) { setImportError(error) }
    finally { setBusy(false) }
  }

  async function openPreview(event) {
    setPreviewError(null)
    setBusy(true)
    const name = new FormData(event.currentTarget.form).get('name')?.trim() || 'Nueva plantilla'
    const assets = Object.fromEntries(selected.assets.map((file) => [`cv-storage:${selected.paths[file.name]}`, URL.createObjectURL(file)]))
    try {
      const document = await hydrateMedia(rewrite(decorated.document, (value) => assets[value] || value))
      preview({ name, document, cleanup: () => Object.values(assets).forEach((url) => URL.revokeObjectURL(url)) })
    } catch (error) {
      Object.values(assets).forEach((url) => URL.revokeObjectURL(url))
      setPreviewError(error)
    } finally { setBusy(false) }
  }

  async function save(form, requestId, resources) {
    const uploaded = resources.current ||= new Set()
    const files = selected.assets.map((file) => [file, selected.paths[file.name]])
    if (selected.thumbnail) files.push([selected.thumbnail, selected.thumbnailPath])
    await Promise.all(files.filter(([, path]) => !uploaded.has(path)).map(async ([file, path]) => {
      await uploadImage(file, path)
      uploaded.add(path)
    }))
    const thumbnail = selected.thumbnail ? { src: `cv-storage:${selected.thumbnailPath}`, ...selected.dimensions } : metadata.thumbnail
    return platformAction('saveTemplate', { templateId: id, ...templateFormMetadata(form), thumbnail, document: decorated.document }, requestId)
  }

  return <ActionDialog key={original.loading ? 'load' : 'form'} title={item ? `Editar ${item.name}` : 'Crear plantilla en borrador'}
    close={close} run={save} label="Guardar borrador" complete={changed} disabled={busy || original.loading || !decorated.document || Boolean(importError) || !(selected.thumbnail || metadata.thumbnail)}>
    {original.loading ? <Loading /> : original.error ? <ErrorNotice error={original.error} retry={original.retry} /> : <>
      <TemplateMetadataFields metadata={metadata} styles={staticGroups} />
      <Field label="Definición de la carta" hint={originalDocument ? 'Puedes reemplazar la definición con otro archivo JSON.' : 'Archivo JSON con la definición gráfica.'} wide>
        <input type="file" accept=".json,application/json" onChange={(event) => setDefinition(event.target.files[0])} />
      </Field>
      <a className="pa-table-link pa-field--wide" href="/examples/plantilla-carta.json" download>Descargar definición de ejemplo</a>
      <Field label="Recursos" hint="Vincula cada imagen en el JSON con cv-asset:nombre.ext." wide>
        <input type="file" multiple accept={imageTypes.join(',')} onChange={(event) => setAssets(event.target.files)} />
      </Field>
      <Field label="Miniatura" hint="Imagen de hasta 1 MB para la galería." wide>
        <input type="file" accept={imageTypes.join(',')} onChange={(event) => setThumbnail(event.target.files[0])} />
      </Field>
      {(importError || decorated.error || previewError) && <div className="pa-field--wide"><ErrorNotice error={importError || decorated.error || previewError} /></div>}
      <div className="pa-actions pa-field--wide"><Button onClick={openPreview} disabled={busy || !decorated.document}><Eye size={16} />Previsualizar con datos de ejemplo</Button></div>
    </>}
  </ActionDialog>
}

function ConfirmTemplate({ action, item, close, changed }) {
  const publish = action === 'publishTemplate'
  const archive = item.status !== 'archived'
  const label = publish ? 'Publicar versión' : archive ? 'Archivar plantilla' : 'Restaurar plantilla'
  return <ActionDialog title={label} label={label} close={close} complete={changed} dangerous={!publish && archive}
    description={publish ? `La versión aprobada de ${item.name} estará disponible para restaurantes con acceso a la biblioteca.`
      : archive ? `La plantilla ${item.name} dejará de mostrarse en nuevas selecciones. Las cartas que ya la usan conservarán su diseño.`
        : `La plantilla ${item.name} volverá a mostrarse en la biblioteca.`}
    run={(_form, requestId) => platformAction(action, { templateId: item.id,
      ...(!publish && { archived: archive }), ...(item.builtin && !item.baseVersionId && { name: item.name, description: item.description,
        style: item.style, cuisine: item.cuisine, orientation: item.orientation, thumbnail: item.thumbnail }) }, requestId)} />
}

function BuiltInCatalog({ templates, search, style, status, preview, edit, confirm }) {
  const [page, setPage] = useState(0)
  const filtered = templates.filter((item) => (!style || style === item.style) && (!status || status === item.status)
    && matchesSearch(search, item.name, item.style, item.cuisine, item.description))
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1))
  const items = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
  return <>
    <p className="pa-table-secondary">{filtered.length} de {templates.length} diseños incluidos</p>
    <div className="pa-template-cards">
      {items.map((item) => <article key={item.id} className="pa-template-card"><img src={item.thumbnail.src} alt="" width={item.thumbnail.width} height={item.thumbnail.height} loading="lazy" />
        <div><strong>{item.name}</strong><small>{item.style} · {item.cuisine} · {item.orientation}</small><Status status={item.status} />
          <div className="pa-actions"><Button onClick={() => preview(item)}>Vista previa</Button>
            {item.baseVersionId && <Button onClick={() => edit({ item })}>Editar ficha</Button>}
            <Button onClick={() => confirm({ action: 'archiveTemplate', item })}>{item.status === 'archived' ? 'Restaurar' : 'Archivar'}</Button></div></div></article>)}
    </div>
    {!items.length && <p className="pa-callout" role="status">No encontramos diseños con esos filtros.</p>}
    {filtered.length > PAGE_SIZE && <div className="pa-pagination"><Button onClick={() => setPage(current - 1)} disabled={current === 0}>Anterior</Button>
      <span>Página {current + 1}</span><Button onClick={() => setPage(current + 1)} disabled={(current + 1) * PAGE_SIZE >= filtered.length}>Siguiente</Button></div>}
  </>
}

export default function TemplatesAdmin({ revision, changed }) {
  const [tab, setTab] = useState('builtin')
  const [search, setSearch] = useState('')
  const [style, setStyle] = useState('')
  const [status, setStatus] = useState('')
  const [edit, setEdit] = useState(null)
  const [preview, setPreview] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const builtins = useAdminData(() => tab === 'builtin' ? loadBuiltinTemplates() : null, [tab, revision])
  const templates = useMemo(() => graphicTemplateMetadata.map((item) => ({
    ...item, status: 'builtin', ...builtins.data?.get(item.id), id: item.id, builtin: true,
  })), [builtins.data])
  const styles = useMemo(() => [...new Set(templates.map(({ style }) => style))].sort((a, b) => a.localeCompare(b, 'es')), [templates])
  const catalog = useAdminPage('templates', [tab, search, status], revision, { enabled: tab === 'catalog', match: (item) => !item.builtin && !builtinIds.has(item.id)
    && (!status || item.status === status) && matchesSearch(search, item.name, item.style, item.cuisine) })
  const drafts = useAdminPage('templateDrafts', [search, tab], revision, { fetch: (cursor) => tab === 'drafts' ? fetchDrafts(cursor, search) : Promise.resolve({ rows: [], next: null }) })
  const rows = tab === 'drafts' ? drafts : catalog
  return <Panel title="Biblioteca de CartaViva" description="Publica versiones editables en la galería de cada restaurante autorizado."
    action={<Button kind="primary" onClick={() => setEdit({})}><Plus size={16} />Nueva plantilla</Button>}>
    <div className="pa-actions pa-template-tabs" role="group" aria-label="Tipo de plantilla">
      {[['builtin', 'Diseños incluidos'], ['drafts', 'Borradores'], ['catalog', 'Catálogo administrado']].map(([key, label]) => <Button key={key} aria-pressed={key === tab}
        onClick={() => { setTab(key); setSearch(''); setStatus(''); setStyle('') }}>{label}</Button>)}
    </div>
    <div className="pa-filters"><Field label="Buscar diseños"><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
      {tab === 'builtin' && <Field label="Estilo"><select value={style} onChange={(event) => setStyle(event.target.value)}><option value="">Todos</option>{styles.map((item) => <option key={item}>{item}</option>)}</select></Field>}
      {tab !== 'drafts' && <Field label="Estado"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option><option value="published">Publicadas</option><option value="archived">Archivadas</option></select></Field>}
    </div>
    {tab === 'builtin' ? builtins.loading ? <Loading /> : builtins.error ? <ErrorNotice error={builtins.error} retry={builtins.retry} />
      : <BuiltInCatalog key={JSON.stringify([search, style, status])} templates={templates} search={search} style={style} status={status} preview={setPreview} edit={setEdit} confirm={setConfirm} />
      : <PageTable label={tab === 'drafts' ? 'Borradores de plantillas' : 'Plantillas administradas'} result={rows} columns={[
        { id: 'name', header: 'Plantilla', mobile: 'primary', cell: (item) => <strong>{item.name}</strong> },
        { id: 'style', header: 'Estilo' }, { id: 'cuisine', header: 'Gastronomía' }, { id: 'orientation', header: 'Orientación' },
        { id: 'status', header: 'Estado', cell: (item) => <Status status={item.status} /> },
      ]} actions={(item) => <TableActions label={`Acciones de ${item.name}`} items={[
        { label: 'Vista previa', icon: Eye, onSelect: () => setPreview(item) },
        { label: 'Editar borrador', icon: Pencil, onSelect: () => setEdit({ item }) },
        ...(tab === 'drafts' || item.status === 'draft' ? [{ label: 'Publicar versión', icon: Upload, onSelect: () => setConfirm({ action: 'publishTemplate', item }) }] : []),
        ...(tab === 'catalog' ? [{ label: item.status === 'archived' ? 'Restaurar plantilla' : 'Archivar plantilla', icon: Archive,
          onSelect: () => setConfirm({ action: 'archiveTemplate', item }) }] : []),
      ]} />} />}
    {edit && (edit.item?.builtin ? <BuiltinTemplateForm item={edit.item} styles={styles} close={() => setEdit(null)} changed={changed} />
      : <TemplateForm item={edit.item} close={() => setEdit(null)} changed={() => { changed(); setTab('drafts') }} preview={setPreview} />)}
    {preview && <TemplatePreview subject={preview} close={() => { preview.cleanup?.(); setPreview(null) }} />}
    {confirm && <ConfirmTemplate {...confirm} close={() => setConfirm(null)} changed={() => { changed(); setTab((current) => current === 'builtin' ? 'builtin' : 'catalog') }} />}
  </Panel>
}
