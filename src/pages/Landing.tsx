import { TEMPLATES, templateById } from '../templates';
import { Btn, Icon, I, TemplateThumb } from '../components/ui';
import { useStore } from '../store';

export function go(path: string) { location.hash = `#${path}`; }

export default function Landing() {
  const { projects, exports } = useStore();
  const featured = TEMPLATES.slice(0, 6);
  return (
    <div className="page">
      <section className="hero">
        <div className="eyebrow">Design · Personalise · Export</div>
        <h1>Create polished organisation documents without the busywork.</h1>
        <p>Design staff cards, event passes, visitor badges and certificates in one simple workspace — on your phone or desktop. Everything is processed on your device.</p>
        <div className="hero-cta">
          <Btn onClick={() => go('/templates')}>Start creating <Icon d={I.arrowRight} size={16} /></Btn>
          <Btn variant="ghost" onClick={() => go('/new')}>Blank design</Btn>
        </div>
        <div className="hero-stats">
          <span><strong>{TEMPLATES.length}</strong> templates</span>
          <span><strong>{projects.length}</strong> projects</span>
          <span><strong>{exports.length}</strong> exports</span>
          <span><strong>100%</strong> on-device</span>
        </div>
      </section>

      <section>
        <h2>What can you make?</h2>
        <p className="lead">Legitimate, organisation-issued documents only — internal credentials, passes, badges and certificates.</p>
        <div className="grid-3">
          {[
            ['Staff & member cards', 'Internal staff, team, student and membership credentials with photo, role and ID number.', 'staff-card'],
            ['Event & guest passes', 'Ticket-style passes with QR entry codes for events, summits and guest days.', 'event-pass'],
            ['Badges', 'Portrait visitor, contractor and conference badges with host, zone and ticket type.', 'visitor-badge'],
            ['Certificates', 'A4 certificates of completion and workshop attendance with signature lines.', 'certificate'],
          ].map(([t, d, tpl]) => (
            <article className="card" key={t}>
              <h3>{t}</h3><p className="muted small">{d}</p>
              <Btn variant="subtle" onClick={() => go(`/templates?tpl=${tpl}`)}>Browse <Icon d={I.arrowRight} size={14} /></Btn>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2>How it works</h2>
        <div className="steps">
          {[
            ['01', 'Discover', 'Pick a template from the library, or start blank with your own dimensions.'],
            ['02', 'Design', 'Edit text, colours, shapes, photos and QR codes in the visual editor.'],
            ['03', 'Personalise', 'Fill in names and details — or import a CSV to generate a whole batch.'],
            ['04', 'Export', 'Download print-ready PNG or PDF files that match your preview exactly.'],
          ].map(([n, t, d]) => (
            <div className="step" key={n}><div className="num">{n}</div><h4>{t}</h4><p>{d}</p></div>
          ))}
        </div>
      </section>

      <section>
        <div className="row-between"><h2>Featured templates</h2><Btn variant="subtle" onClick={() => go('/templates')}>View all <Icon d={I.arrowRight} size={14} /></Btn></div>
        <div className="grid-3">
          {featured.map((t) => (
            <button className="tpl-card" key={t.id} onClick={() => go(`/templates?tpl=${t.id}`)}>
              <TemplateThumb palette={t.palette} name={t.name} />
              <span className="tpl-meta"><strong>{t.name}</strong><small>{t.category} · {t.widthMm}×{t.heightMm} mm</small></span>
            </button>
          ))}
        </div>
      </section>

      <section className="card call">
        <h3>Responsible use</h3>
        <p className="small">Document Studio is for <strong>organisation-issued</strong> documents: staff/member/student cards, event passes, visitor badges, certificates and clearly marked samples. It does not create government IDs, passports, licences, financial or utility records, and output must never be presented as an official record. Card and badge designs carry a locked “SAMPLE · NOT VALID” mark. Read the full <button className="link" onClick={() => go('/privacy')}>privacy &amp; responsible-use policy</button>.</p>
      </section>

      <section>
        <h2>Frequently asked questions</h2>
        {[
          ['Is my data uploaded anywhere?', 'No. Projects, assets and exports are stored only in your browser on this device. You can export or delete everything at any time from Settings.'],
          ['Can I use this on my phone?', 'Yes. The editor is designed mobile-first: canvas-first layout, bottom tool drawer and contextual property sheets.'],
          ['What formats can I export?', 'PNG (high-resolution) and PDF (correct physical size, one page per side). Batch generation produces a ZIP of PNGs.'],
          ['Can I generate many cards at once?', 'Yes — Bulk create imports a CSV, maps columns to template fields, validates every row, then generates all documents with a progress report.'],
        ].map(([q, a]) => (
          <details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>
        ))}
      </section>
      <p className="muted small center">Template preview: {templateById('staff-card')?.name} · {TEMPLATES.length} templates in the library.</p>
    </div>
  );
}
