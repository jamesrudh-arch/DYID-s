import { useMemo, useState } from 'react';
import { CATEGORIES } from '../types';
import { TEMPLATES, templateById } from '../templates';
import { Btn, EmptyState, Icon, I, Modal, TemplateThumb } from '../components/ui';
import { useStore } from '../store';
import { go } from './Landing';

export default function Library() {
  const { favourites, toggleFavourite, upsertProject } = useStore();
  const params = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [sort, setSort] = useState<'name' | 'size'>('name');
  const [selectedId, setSelectedId] = useState<string | null>(params.get('tpl'));
  const selected = selectedId ? templateById(selectedId) : null;

  const list = useMemo(() => {
    let out = TEMPLATES.filter((t) =>
      (category === 'All' || t.category === category) &&
      (!onlyFavs || favourites.includes(t.id)) &&
      (t.name + t.category + t.tags.join(' ')).toLowerCase().includes(query.toLowerCase()),
    );
    out = [...out].sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : a.widthMm * a.heightMm - b.widthMm * b.heightMm);
    return out;
  }, [query, category, onlyFavs, sort, favourites]);

  const useTemplate = (id: string) => {
    const t = templateById(id)!;
    const project = {
      id: `p_${Date.now().toString(36)}`, title: t.name, category: t.category, templateId: t.id,
      widthMm: t.widthMm, heightMm: t.heightMm, orientation: t.orientation,
      pages: t.build(), createdAt: Date.now(), updatedAt: Date.now(),
      archived: false, favourite: false, status: 'draft' as const,
    };
    upsertProject(project);
    go(`/editor/${project.id}`);
  };

  return (
    <div className="page">
      <h1>Template library</h1>
      <p className="lead">Start from a polished template or browse by document type. Every template opens in the editor and can be fully customised.</p>

      <div className="toolbar">
        <div className="search-box">
          <Icon d={I.search} size={16} />
          <input type="search" placeholder="Search templates…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search templates" />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category filter">
          <option>All</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as 'name' | 'size')} aria-label="Sort templates">
          <option value="name">Name A–Z</option>
          <option value="size">Smallest first</option>
        </select>
        <label className="check"><input type="checkbox" checked={onlyFavs} onChange={(e) => setOnlyFavs(e.target.checked)} /> Favourites only</label>
      </div>

      {list.length === 0 ? (
        <EmptyState title="No templates match" body="Try a different search or category." action={<Btn variant="subtle" onClick={() => { setQuery(''); setCategory('All'); setOnlyFavs(false); }}>Clear filters</Btn>} />
      ) : (
        <div className="grid-3">
          {list.map((t) => (
            <article className="tpl-card" key={t.id}>
              <button className="tpl-main" onClick={() => setSelectedId(t.id)} aria-label={`Preview ${t.name}`}>
                <TemplateThumb palette={t.palette} name={t.name} />
                <span className="tpl-meta"><strong>{t.name}</strong><small>{t.category} · {t.widthMm}×{t.heightMm} mm · {t.sides} side{t.sides > 1 ? 's' : ''}</small></span>
              </button>
              <div className="tpl-actions">
                <Btn onClick={() => useTemplate(t.id)}>Use template</Btn>
                <button className={`icon-btn ${favourites.includes(t.id) ? 'fav-on' : ''}`} aria-label={favourites.includes(t.id) ? 'Remove favourite' : 'Add favourite'} onClick={() => toggleFavourite(t.id)}>
                  <Icon d={I.star} size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <Modal title={selected.name} onClose={() => setSelectedId(null)} wide>
          <div className="detail-grid">
            <TemplateThumb palette={selected.palette} name={selected.name} />
            <div>
              <p className="muted small">{selected.description}</p>
              <dl className="spec">
                <div><dt>Category</dt><dd>{selected.category}</dd></div>
                <div><dt>Size</dt><dd>{selected.widthMm} × {selected.heightMm} mm ({selected.orientation})</dd></div>
                <div><dt>Sides</dt><dd>{selected.sides}</dd></div>
                <div><dt>Tags</dt><dd>{selected.tags.join(', ')}</dd></div>
              </dl>
              <div className="row">
                <Btn onClick={() => useTemplate(selected.id)}>Use this template</Btn>
                <Btn variant="ghost" onClick={() => toggleFavourite(selected.id)}>
                  <Icon d={I.star} size={15} /> {favourites.includes(selected.id) ? 'Favourited' : 'Favourite'}
                </Btn>
              </div>
              <p className="tiny muted">Using a template creates a new editable project. Existing projects are never overwritten by template updates.</p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
