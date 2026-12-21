import { useRef, useState } from 'react';
import { downloadBlob, fmtBytes } from '../lib';
import { Btn, Field, Icon, I, Toasts, useToasts } from '../components/ui';
import { useStore } from '../store';

export default function Settings() {
  const store = useStore();
  const { items: toasts, push } = useToasts();
  const [name, setName] = useState(store.settings.displayName);
  const [scale, setScale] = useState(store.settings.defaultExportScale);
  const [units, setUnits] = useState(store.settings.units);
  const [reduceMotion, setReduceMotion] = useState(store.settings.reduceMotion);
  const fileRef = useRef<HTMLInputElement>(null);

  const storageUsed = (() => {
    let total = 0;
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('ds_')) total += (localStorage.getItem(k)?.length ?? 0) * 2; } } catch { /* ignore */ }
    return total;
  })();

  const save = () => {
    store.setSettings({ displayName: name.trim() || 'designer', defaultExportScale: scale, units, reduceMotion });
    push('Settings saved.');
  };

  const exportWorkspace = () => {
    const blob = new Blob([store.exportWorkspace()], { type: 'application/json' });
    downloadBlob(blob, 'document-studio-workspace.json');
    push('Workspace backup downloaded.');
  };

  const importWorkspace = async (file: File) => {
    const text = await file.text();
    const result = store.importWorkspace(text);
    push(result.message, result.ok ? 'ok' : 'err');
    if (result.ok) window.location.reload();
  };

  return (
    <div className="page narrow">
      <Toasts items={toasts} />
      <h1>Settings</h1>

      <div className="card">
        <h3>Profile</h3>
        <Field label="Display name"><input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></Field>
      </div>

      <div className="card">
        <h3>Preferences</h3>
        <Field label="Default export resolution">
          <select value={scale} onChange={(e) => setScale(Number(e.target.value))}>
            <option value={1}>Standard (96 dpi)</option>
            <option value={2}>High (192 dpi)</option>
            <option value={3}>Print (288 dpi)</option>
          </select>
        </Field>
        <Field label="Units">
          <select value={units} onChange={(e) => setUnits(e.target.value as 'mm' | 'px')}>
            <option value="mm">Millimetres</option>
            <option value="px">Pixels</option>
          </select>
        </Field>
        <label className="check"><input type="checkbox" checked={reduceMotion} onChange={(e) => setReduceMotion(e.target.checked)} /> Reduce motion</label>
        <div className="row"><Btn onClick={save}><Icon d={I.save} size={15} /> Save settings</Btn></div>
      </div>

      <div className="card">
        <h3>Data &amp; privacy</h3>
        <p className="small muted">All data is stored locally in this browser. Storage used by Document Studio: <strong>{fmtBytes(storageUsed)}</strong>.</p>
        <div className="row">
          <Btn variant="subtle" onClick={exportWorkspace}><Icon d={I.download} size={15} /> Export workspace backup</Btn>
          <Btn variant="subtle" onClick={() => fileRef.current?.click()}><Icon d={I.upload} size={15} /> Import backup</Btn>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { if (e.target.files?.[0]) importWorkspace(e.target.files[0]); e.target.value = ''; }} />
        </div>
        <div className="row mt">
          <Btn variant="danger" onClick={() => { if (confirm('Delete ALL projects, assets, exports and settings on this device? This cannot be undone.')) { store.clearAllData(); push('All local data deleted.'); } }}>
            <Icon d={I.trash} size={15} /> Delete all my data
          </Btn>
        </div>
      </div>

      <div className="card">
        <h3>About</h3>
        <p className="small muted">Document Studio v1.0 — organisation document design workspace. Runs entirely on your device; no account, no server, no tracking.</p>
      </div>
    </div>
  );
}
