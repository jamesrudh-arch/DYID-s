import { useRef, useState } from 'react';
import { Asset } from '../types';
import { ALLOWED_MIMES, MAX_ASSET_BYTES, fmtBytes, imageDimensions, readFileAsDataUrl, sanitizeSvg, uid } from '../lib';
import { Btn, EmptyState, Field, Icon, I, Modal, Toasts, useToasts } from '../components/ui';
import { useStore } from '../store';

export default function Assets() {
  const store = useStore();
  const { items: toasts, push } = useToasts();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [selected, setSelected] = useState<Asset | null>(null);
  const [rename, setRename] = useState('');

  const handleFiles = async (files: FileList | File[]) => {
    const list = [...files];
    if (!list.length) return;
    setUploading(true);
    for (const file of list) {
      try {
        if (!ALLOWED_MIMES.includes(file.type)) { push(`"${file.name}" is not a supported image type.`, 'err'); continue; }
        if (file.size > MAX_ASSET_BYTES) { push(`"${file.name}" exceeds the 5 MB limit.`, 'err'); continue; }
        let dataUrl = await readFileAsDataUrl(file);
        if (file.type === 'image/svg+xml') {
          const text = await file.text();
          dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitizeSvg(text))}`;
        }
        const dims = await imageDimensions(dataUrl);
        if (dims.w < 16 || dims.h < 16) { push(`"${file.name}" is too small (minimum 16×16 px).`, 'err'); continue; }
        store.addAsset({
          id: uid(), name: file.name.replace(/\.[^.]+$/, ''), kind: 'image',
          dataUrl, mime: file.type, size: file.size, width: dims.w, height: dims.h, createdAt: Date.now(),
        });
        push(`Uploaded "${file.name}".`);
      } catch (err) {
        push(err instanceof Error ? err.message : `Could not upload "${file.name}".`, 'err');
      }
    }
    setUploading(false);
  };

  return (
    <div className="page">
      <Toasts items={toasts} />
      <h1>Assets</h1>
      <p className="lead">Upload logos and photos to reuse across your designs. Images are validated, stored only on this device, and never stretched — they are cropped to fit.</p>

      <div className={`dropzone ${dragOver ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}>
        <Icon d={I.upload} size={28} />
        <p><strong>Drag images here</strong> or</p>
        <Btn onClick={() => fileRef.current?.click()} disabled={uploading}>{uploading ? 'Uploading…' : 'Choose files'}</Btn>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" multiple hidden
          onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = ''; }} />
        <p className="tiny muted">PNG, JPEG, WebP, GIF or SVG · max 5 MB each · SVG files are sanitised (scripts removed).</p>
      </div>

      {store.assets.length === 0 ? (
        <EmptyState title="No assets yet" body="Upload a logo or photo to use it in the editor." />
      ) : (
        <div className="asset-grid">
          {store.assets.map((a) => (
            <button key={a.id} className="asset-card" onClick={() => { setSelected(a); setRename(a.name); }}>
              <img src={a.dataUrl} alt={a.name} />
              <span className="asset-meta"><strong>{a.name}</strong><small>{a.width}×{a.height} · {fmtBytes(a.size)}</small></span>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <Modal title="Asset details" onClose={() => setSelected(null)}>
          <img src={selected.dataUrl} alt={selected.name} className="asset-preview" />
          <Field label="Name"><input type="text" value={rename} onChange={(e) => setRename(e.target.value)} /></Field>
          <dl className="spec">
            <div><dt>Type</dt><dd>{selected.mime}</dd></div>
            <div><dt>Dimensions</dt><dd>{selected.width} × {selected.height} px</dd></div>
            <div><dt>Size</dt><dd>{fmtBytes(selected.size)}</dd></div>
          </dl>
          <div className="row">
            <Btn onClick={() => { store.updateAsset(selected.id, { name: rename.trim() || selected.name }); setSelected(null); push('Asset renamed.'); }}>Save name</Btn>
            <Btn variant="danger" onClick={() => { store.deleteAsset(selected.id); setSelected(null); push('Asset deleted.'); }}>Delete asset</Btn>
            <Btn variant="ghost" onClick={() => setSelected(null)}>Close</Btn>
          </div>
          <p className="tiny muted">Deleting an asset removes it from this device. Designs that referenced it will show a “Missing asset” placeholder.</p>
        </Modal>
      )}
    </div>
  );
}
