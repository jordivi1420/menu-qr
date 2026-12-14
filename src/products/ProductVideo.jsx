import { useEffect, useId, useRef, useState } from 'react';
import { Film, Trash2, UploadCloud } from 'lucide-react';
import {
  MAX_PRODUCT_VIDEO_BYTES, MAX_PRODUCT_VIDEO_SECONDS, PRODUCT_VIDEO_ACCEPT, PRODUCT_VIDEO_INPUT_TYPES, productVideoInputFormat,
} from '../../functions/contract/product-video.js';

const megabyte = 1024 * 1024;
const videoLimit = `MP4, MOV o WebM · Hasta ${MAX_PRODUCT_VIDEO_SECONDS} s y ${MAX_PRODUCT_VIDEO_BYTES / megabyte} MB`;

async function inspectVideo(file) {
  const format = productVideoInputFormat(file);
  if (!format) throw new Error('Selecciona un video en formato MP4, MOV o WebM.');
  if (!file.size || file.size > MAX_PRODUCT_VIDEO_BYTES) {
    throw new Error(`Selecciona un video de hasta ${MAX_PRODUCT_VIDEO_BYTES / megabyte} MB.`);
  }

  const type = PRODUCT_VIDEO_INPUT_TYPES[format];
  const src = URL.createObjectURL(file.type === type ? file : new Blob([file], { type }));
  const probe = document.createElement('video');
  let timeout;
  try {
    const duration = await new Promise((resolve) => {
      timeout = window.setTimeout(() => resolve(null), 4000);
      probe.preload = 'metadata';
      probe.onloadedmetadata = () => resolve(probe.duration);
      probe.onerror = () => resolve(null);
      probe.src = src;
    });
    if (Number.isFinite(duration) && duration > MAX_PRODUCT_VIDEO_SECONDS) throw new Error('El video dura más de 1 minuto. Recórtalo e inténtalo de nuevo.');
    if (!Number.isFinite(duration) || duration <= 0 || !probe.videoWidth || !probe.videoHeight) {
      URL.revokeObjectURL(src);
      return { file, src: null, duration: null };
    }
    return { file, src, duration };
  } catch (error) {
    URL.revokeObjectURL(src);
    throw error;
  } finally {
    window.clearTimeout(timeout);
    probe.onloadedmetadata = null;
    probe.onerror = null;
    probe.removeAttribute('src');
    probe.load();
  }
}

function durationLabel(duration) {
  const seconds = Math.ceil(duration);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function ProductVideo({ saved, selection, active, onSelect, onRemove, onUploadState }) {
  const input = useRef(null);
  const mounted = useRef(false);
  const inspecting = useRef(false);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hasUpload = Boolean(saved || selection);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function selectFile(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || inspecting.current) return;
    inspecting.current = true;
    setBusy(true);
    setError('');
    onUploadState(true);
    try {
      const video = await inspectVideo(file);
      if (mounted.current) onSelect(video);
      else if (video.src) URL.revokeObjectURL(video.src);
    } catch (failure) {
      if (mounted.current) setError(failure?.message || 'No pudimos preparar el video. Intenta seleccionarlo de nuevo.');
    } finally {
      inspecting.current = false;
      if (mounted.current) setBusy(false);
      onUploadState(false);
    }
  }

  return <div className="pc-video-upload">
    <div className="pc-upload pc-upload-zone">
      <div className="pc-upload-copy">
        <span><Film size={21} strokeWidth={1.7} aria-hidden="true" /></span>
        <div>
          <strong>{selection?.file.name || (saved ? 'Video adjunto' : 'Archivo de video')}</strong>
          <small id={`${id}-help`}>{selection
            ? `${selection.duration ? `${durationLabel(selection.duration)} · ` : ''}Se procesará al guardar el producto`
            : videoLimit}</small>
        </div>
      </div>
      <div className="pc-video-actions">
        <input ref={input} hidden type="file" aria-label="Archivo de video" accept={PRODUCT_VIDEO_ACCEPT}
          aria-describedby={`${id}-help`} onChange={selectFile} disabled={busy} />
        <button type="button" className="rp-button rp-secondary" disabled={busy} onClick={() => input.current?.click()} aria-describedby={`${id}-help`}>
          <UploadCloud size={16} aria-hidden="true" />{busy ? 'Revisando video…' : hasUpload ? 'Cambiar video' : 'Subir video'}
        </button>
        {hasUpload && <button type="button" className="rp-button rp-text-button" disabled={busy} onClick={() => { setError(''); onRemove(); }}>
          <Trash2 size={16} aria-hidden="true" /> Quitar video
        </button>}
      </div>
      {busy && <span className="pc-sr-only" role="status">Revisando el video.</span>}
      {error && <p className="rp-field-error" role="alert">{error}</p>}
    </div>
    {selection && active && (selection.src
      ? <video aria-label="Vista previa del archivo de video" controls playsInline preload="metadata" src={selection.src} />
      : <p className="rp-field-hint">El video se podrá reproducir después de guardarlo.</p>)}
  </div>;
}
