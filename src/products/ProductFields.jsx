import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ImagePlus, Plus, Star, Trash2, UploadCloud } from 'lucide-react';
import CurrencyInput from '../admin/CurrencyInput.jsx';
import { toast } from '../ui/toast-store.js';
import { readImage } from '../menu-data.js';

export function numericEntry(value) {
  const text = String(value ?? '').trim();
  return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : NaN;
}

export function ProductField({ label, hint, error, children }) {
  const id = useId();
  return <div className="rp-field pc-field">
    <label htmlFor={id}>{label}</label>
    {children({ id, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': error || hint ? `${id}-info` : undefined })}
    {(error || hint) && <span id={`${id}-info`} className={error ? 'rp-field-error' : 'rp-field-hint'}>{error || hint}</span>}
  </div>;
}

export function ProductInput({ label, value, onChange, hint, error, ...attrs }) {
  return <ProductField label={label} hint={hint} error={error}>{(field) => <input {...field} {...attrs} value={value ?? ''} onChange={(event) => onChange(event.target.value)} />}</ProductField>;
}

export function ProductNumber({ label, value, onChange, ...attrs }) {
  return <ProductInput label={label} value={value} onChange={onChange} type="text" inputMode="numeric" maxLength={9} {...attrs} />;
}

export function ProductMoney({ label, value, onChange, hint, error, ...attrs }) {
  return <ProductField label={label} hint={hint} error={error}>
    {(field) => <CurrencyInput {...field} placeholder="$ 0" {...attrs} value={value} onValueChange={onChange} />}
  </ProductField>;
}

export function ProductSelect({ label, value, onChange, children, hint, error, ...attrs }) {
  return <ProductField label={label} hint={hint} error={error}>{(field) => <span className="rp-select-wrap"><select {...field} {...attrs} value={value ?? ''} onChange={(event) => onChange(event.target.value)}>{children}</select><ChevronDown size={16} aria-hidden="true" /></span>}</ProductField>;
}

export function ProductSection({ title, description, children, className = '' }) {
  const id = useId();
  return <section className={`pc-section ${className}`} aria-labelledby={id}>
    <header className="pc-section-heading"><h2 id={id}>{title}</h2>{description && <p>{description}</p>}</header>
    {children}
  </section>;
}

export function IconButton({ icon: Icon, label, danger = false, ...attrs }) {
  return <button type="button" className={`rp-icon-button${danger ? ' rp-delete-button' : ''}`} aria-label={label} title={label} {...attrs}><Icon size={17} aria-hidden="true" /></button>;
}

export function AddButton({ label, ...attrs }) {
  return <button type="button" className="rp-button rp-secondary" {...attrs}><Plus size={17} aria-hidden="true" />{label}</button>;
}

export function PhotoUploader({ label, multiple = false, onUpload, onUploadState, dropzone = false }) {
  const input = useRef(null);
  const mounted = useRef(false);
  const uploading = useRef(false);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const id = useId();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function loadFiles(list) {
    const files = Array.from(list || []);
    if (!files.length || uploading.current) return;
    if (!multiple && files.length > 1) {
      setError('Selecciona una imagen cada vez.');
      return;
    }
    uploading.current = true;
    setBusy(true);
    setError('');
    onUploadState?.(true);
    try {
      const images = [];
      let rejected = '';
      for (const file of files) {
        try { images.push(await readImage(file)); }
        catch (failure) { rejected = failure.message || 'No se pudo abrir una imagen.'; }
      }
      if (mounted.current) {
        if (images.length) {
          onUpload(multiple ? images : images[0]);
          toast.success(images.length === 1 ? 'Imagen añadida al borrador.' : `${images.length} imágenes añadidas al borrador.`);
        }
        if (rejected) { setError(rejected); toast.warning(rejected); }
      }
    } finally {
      uploading.current = false;
      if (mounted.current) setBusy(false);
      onUploadState?.(false);
    }
  }

  return <div className={`pc-upload${dropzone ? ' pc-upload-zone' : ''}`} data-dragging={dragging || undefined} onDragOver={dropzone ? (event) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = busy ? 'none' : 'copy';
    if (!busy) setDragging(true);
  } : undefined} onDragLeave={dropzone ? (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
  } : undefined} onDrop={dropzone ? (event) => {
    event.preventDefault();
    setDragging(false);
    loadFiles(event.dataTransfer.files);
  } : undefined}>
    <input ref={input} hidden type="file" id={id} aria-label={label} accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp" multiple={multiple} tabIndex={-1} disabled={busy} onChange={(event) => {
      const files = Array.from(event.currentTarget.files || []);
      event.currentTarget.value = '';
      loadFiles(files);
    }} />
    {dropzone && <div className="pc-upload-copy"><span><UploadCloud size={23} strokeWidth={1.7} aria-hidden="true" /></span><div><strong>{dragging ? 'Suelta las imágenes aquí' : multiple ? 'Arrastra o selecciona varias imágenes' : 'Arrastra una imagen aquí'}</strong><small>JPG, PNG, WebP o AVIF</small></div></div>}
    <button type="button" className="rp-button rp-secondary" onClick={() => input.current?.click()} disabled={busy}><ImagePlus size={17} aria-hidden="true" />{busy ? 'Procesando…' : label}</button>
    {error && <p className="rp-field-error" role="alert">{error}</p>}
  </div>;
}

export function ProductPhotos({ photos, onChange, onUploadState }) {
  function promote(index) {
    onChange((current) => {
      const next = [current.photos[index], ...current.photos.filter((_, position) => position !== index)].filter(Boolean);
      return { photos: next, photo: next[0] || null };
    });
  }

  function remove(index) {
    onChange((current) => {
      const next = current.photos.filter((_, position) => position !== index);
      return { photos: next, photo: next[0] || null };
    });
  }

  return <div className="pc-photos">
    <div className="pc-media-heading">
      <h3>Fotos del producto</h3>
      {photos.length > 0 && <span role="status">{photos.length} {photos.length === 1 ? 'foto' : 'fotos'}</span>}
    </div>
    {photos.length > 0 && <ol aria-label="Fotos del producto" className="pc-photo-list">{photos.map((photo, index) => <li key={index}>
      <img src={photo} alt={`Foto ${index + 1} del producto`} />
      <div className="pc-photo-actions">
        {index === 0 ? <span><Star size={13} aria-hidden="true" /> Principal</span> : <IconButton icon={Star} label={`Usar foto ${index + 1} como principal`} onClick={() => promote(index)} />}
        <IconButton icon={Trash2} danger label={`Quitar foto ${index + 1}`} onClick={() => remove(index)} />
      </div>
    </li>)}</ol>}
    <PhotoUploader multiple dropzone label="Subir fotos" onUploadState={onUploadState} onUpload={(sources) => onChange((current) => {
      const next = [...current.photos, ...sources];
      return { photos: next, photo: next[0] || null };
    })} />
  </div>;
}
