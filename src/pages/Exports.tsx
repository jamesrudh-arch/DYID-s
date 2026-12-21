import { useState } from 'react';
import { downloadBlob, fmtBytes, fmtDate, uid } from '../lib';
import { exportPdf, exportPng } from '../exporter';
import { Btn, EmptyState, Icon, I, Toasts, useToasts } from '../components/ui';
import { useStore } from '../store';
import { go } from './Landing';

export default function Exports() {
  const store = useStore();
  const { items: toasts, push } = useToasts();
  const [busy, setBusy] = useState<string | null>(null);

  const redownload = async (id: string) => {
    const rec = store.exports.find((e) => e.id === id);
    if (!rec) return;
    setBusy(id);
    try {
      if (rec.format === 'png') {
        for (const pg of rec.snapshot.pages) {
          const blob = await exportPng(rec.snapshot, pg, store.assets, rec.scale);
          downloadBlob(blob, `${rec.fileName.replace(/\.png$/, '')}-${pg.name.toLowerCase()}.png`);
        }
      } else if (rec.format === 'pdf') {
        const blob = await exportPdf(rec.snapshot, store.assets, rec.scale);
        downloadBlob(blob, rec.fileName);
      } else {
        push('ZIP bundles are downloaded at generation time and cannot be re-created here. The source template is still available in Bulk create.', 'info');
      }
      push('File re-generated and downloaded.');
    } catch (err) {
      push(err instanceof Error ? err.message : 'Re-download failed.', 'err');
    } finally { setBusy(null); }
  };

  return (
    <div className="page">
      <Toasts items={toasts} />
      <h1>Export centre</h1>
      <p className="lead">Every export you make is recorded here with its settings, so files can be re-generated and downloaded again.</p>

      {store.exports.length === 0 ? (
        <EmptyState title="No exports yet" body="Open a project in the editor and choose Export to create your first PNG or PDF."
          action={<Btn onClick={() => go('/dashboard')}>Open dashboard</Btn>} />
      ) : (
        <div className="list">
          {store.exports.map((e) => (
            <div className="list-row" key={e.id}>
              <div className="list-main">
                <strong>{e.fileName}</strong>
                <small>{e.projectTitle} · {e.format.toUpperCase()} · {e.pages} page(s) · {fmtBytes(e.sizeBytes)} · {fmtDate(e.createdAt)} · {e.scale}×</small>
              </div>
              <div className="row">
                <Btn variant="subtle" onClick={() => redownload(e.id)} disabled={busy === e.id}>
                  <Icon d={I.download} size={14} /> {busy === e.id ? 'Working…' : 'Re-download'}
                </Btn>
                <Btn variant="ghost" onClick={() => store.deleteExport(e.id)}>Remove</Btn>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="tiny muted">History is stored on this device only (latest 60 entries). Clearing browser data removes it.</p>
    </div>
  );
}

export function ExportHelp() { return null; }
export { uid };
