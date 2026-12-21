import { useMemo, useState } from 'react';
import { Icon, I } from '../components/ui';
import { go } from './Landing';

const ARTICLES: [string, string, string][] = [
  ['Getting started', 'Create your first design', 'Go to Templates, pick a design and choose “Use template”. It opens in the editor where you can change everything. Or use “New design” → Blank canvas for custom dimensions.'],
  ['Getting started', 'What documents can I make?', 'Organisation-issued documents only: staff/member/student cards, event passes, visitor/contractor badges, certificates and clearly marked samples. Government IDs, passports, licences and financial records are not supported.'],
  ['Editor', 'How do I move and resize elements?', 'Drag an element to move it. Drag a corner handle to resize, the top handle to rotate. Use arrow keys to nudge (Shift for bigger steps). Elements snap to the canvas centre and each other.'],
  ['Editor', 'How do undo and redo work?', 'Every change is recorded. Use the undo/redo buttons or Ctrl+Z / Ctrl+Y. History keeps the last 50 states.'],
  ['Editor', 'How do layers work?', 'The Layers list (bottom of the properties panel) shows stacking order. Use the arrows to reorder, the eye to hide, and the lock to prevent accidental edits.'],
  ['Editor', 'Can I add front and back sides?', 'Templates marked “2 sides” (e.g. staff card) include a back page. Switch sides with the Front/Back tabs above the canvas. Blank designs start with one side.'],
  ['Assets', 'What images can I upload?', 'PNG, JPEG, WebP, GIF and SVG up to 5 MB. SVG files are sanitised. Images keep their aspect ratio and are cropped to fit their frame — never stretched.'],
  ['Bulk create', 'How does CSV import work?', 'Choose a template, upload a CSV whose first row is headers, map columns to template fields, review validation issues, preview rows, then generate. Invalid rows are skipped and reported.'],
  ['Export', 'PNG or PDF — which should I choose?', 'PNG for sharing and screens. PDF for printing: it uses the exact physical size in millimetres, one page per side. Resolution options go up to print quality (288 dpi).'],
  ['Export', 'Why does my export look different from the preview?', 'It should not — both use the same renderer. If an image shows “Missing asset”, the asset was deleted; re-upload it in Assets.'],
  ['Privacy', 'Where is my data stored?', 'Only in your browser on this device (localStorage). Nothing is uploaded to a server. Export or delete everything from Settings. See the Privacy page for details.'],
  ['Privacy', 'Can I back up my work?', 'Yes — Settings → Export workspace downloads a JSON backup of projects, assets and settings. Import restores it on any device.'],
];

export default function Help() {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => ARTICLES.filter(([c, t, b]) =>
    (c + t + b).toLowerCase().includes(query.toLowerCase())), [query]);
  const groups = useMemo(() => {
    const map = new Map<string, [string, string][]>();
    filtered.forEach(([c, t, b]) => { map.set(c, [...(map.get(c) ?? []), [t, b]]); });
    return [...map.entries()];
  }, [filtered]);

  return (
    <div className="page narrow">
      <h1>Help centre</h1>
      <div className="search-box big"><Icon d={I.search} size={16} /><input type="search" placeholder="Search help…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search help" /></div>
      {groups.length === 0 && <p className="muted">No articles match “{query}”.</p>}
      {groups.map(([group, items]) => (
        <section key={group}>
          <h2>{group}</h2>
          {items.map(([t, b]) => (
            <details className="faq" key={t}><summary>{t}</summary><p>{b}</p></details>
          ))}
        </section>
      ))}
      <div className="card call">
        <h3>Still stuck?</h3>
        <p className="small">Check the <button className="link" onClick={() => go('/privacy')}>privacy &amp; responsible-use policy</button> or review your <button className="link" onClick={() => go('/settings')}>settings</button>.</p>
      </div>
    </div>
  );
}
