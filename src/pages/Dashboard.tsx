import { useMemo, useState } from 'react';
import { fmtDate } from '../lib';
import { Btn, EmptyState, Icon, I } from '../components/ui';
import { useStore } from '../store';
import { go } from './Landing';
import { TEMPLATES, templateById } from '../templates';
import { TemplateThumb } from '../components/ui';

export default function Dashboard() {
  const { projects, exports, settings, deleteProject, duplicateProject } = useStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'archived'>('all');

  const visible = useMemo(() => projects
    .filter((p) => (filter === 'all' || (filter === 'archived' ? p.archived : !p.archived)) && p.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.updatedAt - a.updatedAt), [projects, query, filter]);

  const recent = [...projects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);

  return (
    <div className="page">
      <section className="welcome">
        <div className="eyebrow">Your workspace</div>
        <h1>Good day, {settings.displayName || 'designer'}.</h1>
        <p>Resume a project or start a new design. Your work is saved on this device.</p>
        <div className="row">
          <Btn onClick={() => go('/new')}><Icon d={I.plus} size={15} /> Create a design</Btn>
          <Btn variant="ghost" onClick={() => go('/templates')}>Browse templates</Btn>
        </div>
      </section>

      <div className="stats-row">
        <div className="stat"><strong>{projects.length}</strong><small>Projects</small></div>
        <div className="stat"><strong>{projects.filter((p) => !p.archived).length}</strong><small>Active</small></div>
        <div className="stat"><strong>{exports.length}</strong><small>Recent exports</small></div>
      </div>

      <section>
        <h2>Recent projects</h2>
        {recent.length === 0 ? (
          <EmptyState title="No projects yet" body="Create your first design from a template or a blank canvas." action={<Btn onClick={() => go('/templates')}>Browse templates</Btn>} />
        ) : (
          <div className="list">
            {recent.map((p) => (
              <div className="list-row" key={p.id}>
                <div className="list-main">
                  <strong>{p.title}</strong>
                  <small>{p.category} · {p.widthMm}×{p.heightMm} mm · edited {fmtDate(p.updatedAt)}</small>
                </div>
                <div className="row">
                  <Btn variant="subtle" onClick={() => go(`/editor/${p.id}`)}>Open</Btn>
                  <Btn variant="ghost" onClick={() => { const c = duplicateProject(p.id); if (c) go(`/editor/${c.id}`); }}>Duplicate</Btn>
                  <Btn variant="ghost" onClick={() => { if (confirm(`Delete "${p.title}"? This cannot be undone.`)) deleteProject(p.id); }}>Delete</Btn>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2>All projects</h2>
        <div className="toolbar">
          <div className="search-box"><Icon d={I.search} size={16} /><input type="search" placeholder="Search projects…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search projects" /></div>
          <div className="seg" role="tablist" aria-label="Project filter">
            {(['all', 'active', 'archived'] as const).map((f) => (
              <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
            ))}
          </div>
        </div>
        {visible.length === 0 ? <p className="muted">No projects match this filter.</p> : (
          <div className="list">
            {visible.map((p) => (
              <div className="list-row" key={p.id}>
                <div className="list-main"><strong>{p.title}</strong><small>{p.category} · {fmtDate(p.updatedAt)}{p.archived ? ' · archived' : ''}</small></div>
                <div className="row">
                  <Btn variant="subtle" onClick={() => go(`/editor/${p.id}`)}>Open</Btn>
                  <Btn variant="ghost" onClick={() => { const c = duplicateProject(p.id); if (c) go(`/editor/${c.id}`); }}>Duplicate</Btn>
                  <Btn variant="ghost" onClick={() => deleteProject(p.id)}>Delete</Btn>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="row-between"><h2>Start with a template</h2><Btn variant="subtle" onClick={() => go('/templates')}>All templates</Btn></div>
        <div className="grid-3">
          {TEMPLATES.slice(0, 3).map((t) => (
            <button className="tpl-card" key={t.id} onClick={() => go(`/templates?tpl=${t.id}`)}>
              <TemplateThumb palette={t.palette} name={t.name} />
              <span className="tpl-meta"><strong>{t.name}</strong><small>{templateById(t.id)?.category}</small></span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
