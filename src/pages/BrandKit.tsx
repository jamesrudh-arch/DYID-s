import { useState } from 'react';
import { BrandKit as BrandKitType } from '../types';
import { Btn, Field, Icon, I, Toasts, useToasts } from '../components/ui';
import { useStore } from '../store';
import { go } from './Landing';

const FONTS = [
  ['System sans', 'system-ui, sans-serif'],
  ['Serif', 'Georgia, serif'],
  ['Mono', 'ui-monospace, monospace'],
];

export default function BrandKit() {
  const store = useStore();
  const { items: toasts, push } = useToasts();
  const [draft, setDraft] = useState<BrandKitType>(store.brand);
  const set = (patch: Partial<BrandKitType>) => setDraft((d) => ({ ...d, ...patch }));

  const save = () => {
    if (!draft.orgName.trim()) { push('Organisation name is required.', 'err'); return; }
    store.setBrand(draft);
    push('Brand kit saved.');
  };

  const applyToNew = () => {
    save();
    push('Brand kit saved. New blank designs will use these colours and fonts.');
    go('/new');
  };

  return (
    <div className="page narrow">
      <Toasts items={toasts} />
      <h1>Brand kit</h1>
      <p className="lead">Your organisation identity — logo, colours and fonts — reused across new designs.</p>

      <div className="card">
        <Field label="Organisation name"><input type="text" value={draft.orgName} onChange={(e) => set({ orgName: e.target.value })} maxLength={80} /></Field>
        <Field label="Logo asset">
          <select value={draft.logoAssetId ?? ''} onChange={(e) => set({ logoAssetId: e.target.value || null })}>
            <option value="">No logo</option>
            {store.assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        {store.assets.length === 0 && <p className="tiny muted">No assets yet — <button className="link" onClick={() => go('/assets')}>upload a logo</button> to select it here.</p>}
        {draft.logoAssetId && (() => {
          const logo = store.assets.find((a) => a.id === draft.logoAssetId);
          return logo ? <img src={logo.dataUrl} alt="Logo preview" className="logo-preview" /> : null;
        })()}
      </div>

      <div className="card">
        <h3>Palette</h3>
        <div className="row-2">
          <Field label="Primary"><input type="color" value={draft.primary} onChange={(e) => set({ primary: e.target.value })} /></Field>
          <Field label="Secondary"><input type="color" value={draft.secondary} onChange={(e) => set({ secondary: e.target.value })} /></Field>
          <Field label="Accent"><input type="color" value={draft.accent} onChange={(e) => set({ accent: e.target.value })} /></Field>
          <Field label="Background"><input type="color" value={draft.background} onChange={(e) => set({ background: e.target.value })} /></Field>
        </div>
        <Field label="Default font">
          <select value={draft.fontFamily} onChange={(e) => set({ fontFamily: e.target.value })}>
            {FONTS.map(([n, v]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </Field>
        <div className="brand-preview" style={{ background: `linear-gradient(120deg, ${draft.primary}, ${draft.accent})`, fontFamily: draft.fontFamily }}>
          <strong>{draft.orgName || 'Organisation'}</strong>
          <span>Sample card preview</span>
        </div>
      </div>

      <div className="row">
        <Btn onClick={save}><Icon d={I.save} size={15} /> Save brand kit</Btn>
        <Btn variant="ghost" onClick={applyToNew}>Save &amp; create design</Btn>
      </div>
    </div>
  );
}
