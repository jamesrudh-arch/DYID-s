import { useState } from 'react';
import { CATEGORIES, Page, px } from '../types';
import { uid } from '../lib';
import { TEMPLATES, templateById } from '../templates';
import { Btn, Field, Icon, I } from '../components/ui';
import { useStore } from '../store';
import { go } from './Landing';

const PRESETS = [
  { name: 'Credit card (CR80)', w: 85.6, h: 53.98 },
  { name: 'Badge — portrait', w: 55, h: 85.6 },
  { name: 'A4 landscape', w: 297, h: 210 },
  { name: 'A4 portrait', w: 210, h: 297 },
  { name: 'Square 100 mm', w: 100, h: 100 },
];

export default function Wizard() {
  const { upsertProject, brand } = useStore();
  const [mode, setMode] = useState<'template' | 'blank'>('template');
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [preset, setPreset] = useState(PRESETS[0]);
  const [wMm, setWMm] = useState(85.6);
  const [hMm, setHMm] = useState(53.98);
  const [error, setError] = useState('');

  const create = () => {
    if (!title.trim()) { setError('Give your project a name.'); return; }
    if (mode === 'template') {
      const t = templateById(templateId)!;
      upsertProject({
        id: `p_${Date.now().toString(36)}`, title: title.trim(), category: t.category, templateId: t.id,
        widthMm: t.widthMm, heightMm: t.heightMm, orientation: t.orientation,
        pages: t.build(), createdAt: Date.now(), updatedAt: Date.now(),
        archived: false, favourite: false, status: 'draft',
      });
      go('/dashboard');
      return;
    }
    const w = Number(wMm), h = Number(hMm);
    if (!w || !h || w < 20 || h < 20 || w > 600 || h > 600) { setError('Dimensions must be between 20 and 600 mm.'); return; }
    const page: Page = {
      id: uid(), name: 'Front', background: brand.primary, backgroundKind: 'gradient', gradientTo: brand.accent,
      objects: [
        { id: uid(), type: 'text', name: 'Title', x: 16, y: 16, w: px(w) - 32, h: 28, rotation: 0, locked: false, visible: true, content: title.trim(), style: { fontSize: 20, fontFamily: brand.fontFamily, fontWeight: 800, color: '#ffffff', textAlign: 'left', lineHeight: 1.25, fill: '#ffffff', stroke: '#00000000', strokeWidth: 0, opacity: 1, radius: 8, shapeKind: 'roundRect' } },
        { id: uid(), type: 'text', name: 'Subtitle', x: 16, y: 50, w: px(w) - 32, h: 20, rotation: 0, locked: false, visible: true, content: 'Edit this text in the editor', style: { fontSize: 12, fontFamily: brand.fontFamily, fontWeight: 400, color: '#dbeafe', textAlign: 'left', lineHeight: 1.25, fill: '#ffffff', stroke: '#00000000', strokeWidth: 0, opacity: 1, radius: 8, shapeKind: 'roundRect' } },
      ],
    };
    const id = `p_${Date.now().toString(36)}`;
    upsertProject({
      id, title: title.trim(), category, templateId: null,
      widthMm: w, heightMm: h, orientation: w >= h ? 'landscape' : 'portrait',
      pages: [page], createdAt: Date.now(), updatedAt: Date.now(),
      archived: false, favourite: false, status: 'draft',
    });
    go(`/editor/${id}`);
  };

  return (
    <div className="page narrow">
      <h1>Create a new design</h1>
      <p className="lead">Choose a template or start from a blank canvas. You can change everything in the editor.</p>

      <div className="seg big" role="tablist" aria-label="Creation mode">
        <button className={mode === 'template' ? 'on' : ''} onClick={() => setMode('template')}>From template</button>
        <button className={mode === 'blank' ? 'on' : ''} onClick={() => setMode('blank')}>Blank canvas</button>
      </div>

      {mode === 'template' ? (
        <div className="card">
          <Field label="Template">
            <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.widthMm}×{t.heightMm} mm</option>)}
            </select>
          </Field>
          <p className="muted small">{templateById(templateId)?.description}</p>
        </div>
      ) : (
        <div className="card">
          <Field label="Size preset">
            <select value={preset.name} onChange={(e) => { const p = PRESETS.find((x) => x.name === e.target.value)!; setPreset(p); setWMm(p.w); setHMm(p.h); }}>
              {PRESETS.map((p) => <option key={p.name}>{p.name}</option>)}
            </select>
          </Field>
          <div className="row-2">
            <Field label="Width (mm)"><input type="number" min={20} max={600} value={wMm} onChange={(e) => setWMm(Number(e.target.value))} /></Field>
            <Field label="Height (mm)"><input type="number" min={20} max={600} value={hMm} onChange={(e) => setHMm(Number(e.target.value))} /></Field>
          </div>
          <Field label="Category">
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>
      )}

      <div className="card">
        <Field label="Project name">
          <input type="text" placeholder="e.g. Staff access cards — Q1" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
        </Field>
        {error && <p className="error" role="alert"><Icon d={I.alert} size={14} /> {error}</p>}
        <div className="row">
          <Btn onClick={create}><Icon d={I.plus} size={15} /> Create &amp; open editor</Btn>
          <Btn variant="ghost" onClick={() => go('/dashboard')}>Cancel</Btn>
        </div>
      </div>
    </div>
  );
}
