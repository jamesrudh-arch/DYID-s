import { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { Project } from '../types';
import { TEMPLATES, templateById } from '../templates';
import { applyRowToProject, downloadBlob, extractFields, fmtBytes, parseCsv, uid, validateRows, CsvData } from '../lib';
import { exportPng, renderPageToCanvas, slug } from '../exporter';
import { Btn, EmptyState, Field, Icon, I, Toasts, useToasts } from '../components/ui';
import { useStore } from '../store';

type Step = 'template' | 'import' | 'map' | 'preview' | 'generate';

export default function Bulk() {
  const store = useStore();
  const { items: toasts, push } = useToasts();
  const [step, setStep] = useState<Step>('template');
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const [csv, setCsv] = useState<CsvData | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [summary, setSummary] = useState<{ ok: number; failed: number; fileName: string; size: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  const template = templateById(templateId)!;
  const baseProject: Project = useMemo(() => ({
    id: 'bulk-base', title: template.name, category: template.category, templateId: template.id,
    widthMm: template.widthMm, heightMm: template.heightMm, orientation: template.orientation,
    pages: template.build(), createdAt: Date.now(), updatedAt: Date.now(),
    archived: false, favourite: false, status: 'draft',
  }), [template]);

  const fields = useMemo(() => extractFields(baseProject), [baseProject]);
  const issues = useMemo(
    () => (csv ? validateRows(csv.rows, mapping, fields) : []),
    [csv, mapping, fields],
  );
  const invalidRows = useMemo(() => new Set(issues.map((i) => i.rowIndex)), [issues]);

  const handleFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv')) { push('Please choose a .csv file.', 'err'); return; }
    if (file.size > 2 * 1024 * 1024) { push('CSV exceeds the 2 MB limit.', 'err'); return; }
    const text = await file.text();
    const data = parseCsv(text);
    if (!data.headers.length) { push('No headers found in this CSV.', 'err'); return; }
    if (!data.rows.length) { push('No data rows found in this CSV.', 'err'); return; }
    setCsv(data);
    // auto-suggest mapping by matching header names to field names
    const auto: Record<string, string> = {};
    fields.forEach((f) => {
      const match = data.headers.find((h) => h.toLowerCase().replace(/\s+/g, '') === f.toLowerCase().replace(/\s+/g, ''));
      if (match) auto[f] = match;
    });
    setMapping(auto);
    setStep('map');
    push(`Imported ${data.rows.length} rows, ${data.headers.length} columns.`);
  };

  const generate = async () => {
    if (!csv) return;
    cancelRef.current = false;
    setCancelled(false);
    setSummary(null);
    setProgress({ done: 0, total: csv.rows.length });
    const zip = new JSZip();
    let ok = 0, failed = 0;
    const validRows = csv.rows.map((r, i) => ({ r, i })).filter(({ i }) => !invalidRows.has(i));
    for (const { r, i } of validRows) {
      if (cancelRef.current) { setCancelled(true); break; }
      try {
        const proj = applyRowToProject(baseProject, mapping, r);
        const label = (r[mapping[fields[0]] ?? ''] || `row-${i + 1}`).toString();
        for (const pg of proj.pages) {
          const blob = await exportPng(proj, pg, store.assets, store.settings.defaultExportScale);
          zip.file(`${slug(label)}-${slug(pg.name)}.png`, blob);
        }
        ok++;
      } catch { failed++; }
      setProgress({ done: ok + failed, total: csv.rows.length });
      await new Promise((res) => setTimeout(res, 0)); // keep UI responsive
    }
    if (cancelRef.current) { push('Generation cancelled. Partial results were discarded.', 'info'); setProgress(null); return; }
    const blob = await zip.generateAsync({ type: 'blob' });
    const fileName = `${slug(template.name)}-batch.zip`;
    downloadBlob(blob, fileName);
    store.addExport({
      id: uid(), projectId: 'bulk', projectTitle: `${template.name} (batch)`, format: 'zip',
      fileName, sizeBytes: blob.size, pages: ok * baseProject.pages.length, createdAt: Date.now(),
      snapshot: JSON.parse(JSON.stringify(baseProject)), scale: store.settings.defaultExportScale,
    });
    setSummary({ ok, failed, fileName, size: blob.size });
    setProgress(null);
    push(`Generated ${ok} document(s).`);
  };

  const steps: { id: Step; label: string }[] = [
    { id: 'template', label: 'Template' }, { id: 'import', label: 'Import CSV' },
    { id: 'map', label: 'Map fields' }, { id: 'preview', label: 'Preview' }, { id: 'generate', label: 'Generate' },
  ];
  const stepIdx = steps.findIndex((s) => s.id === step);

  return (
    <div className="page">
      <Toasts items={toasts} />
      <h1>Bulk create</h1>
      <p className="lead">Personalise an approved template from a spreadsheet. Valid rows generate documents; invalid rows are reported — never silently discarded.</p>

      <ol className="wizard-steps" aria-label="Bulk creation steps">
        {steps.map((s, i) => (
          <li key={s.id} className={i === stepIdx ? 'on' : i < stepIdx ? 'done' : ''}>
            <span>{i + 1}</span>{s.label}
          </li>
        ))}
      </ol>

      {step === 'template' && (
        <div className="card">
          <Field label="Template">
            <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.widthMm}×{t.heightMm} mm</option>)}
            </select>
          </Field>
          <p className="muted small">{template.description}</p>
          <p className="small">Fields in this template: {fields.length ? fields.map((f) => `{{${f}}}`).join(', ') : 'none (static template)'}</p>
          <Btn onClick={() => setStep('import')} disabled={fields.length === 0}>Continue to import <Icon d={I.arrowRight} size={14} /></Btn>
          {fields.length === 0 && <p className="error">This template has no personalisation fields. Choose a template with fields (e.g. staff card).</p>}
        </div>
      )}

      {step === 'import' && (
        <div className="card">
          <div className="dropzone" onClick={() => fileRef.current?.click()} role="button" tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter') fileRef.current?.click(); }}>
            <Icon d={I.upload} size={28} />
            <p><strong>Choose a CSV file</strong></p>
            <p className="tiny muted">First row must be headers. Max 2 MB. Example columns: name, role, staffId, validUntil.</p>
            <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); e.target.value = ''; }} />
          </div>
          <div className="row"><Btn variant="ghost" onClick={() => setStep('template')}>Back</Btn></div>
        </div>
      )}

      {step === 'map' && csv && (
        <div className="card">
          <h3>Map columns to fields</h3>
          <p className="muted small">{csv.rows.length} rows · {csv.headers.length} columns{csv.errors.length ? ` · ${csv.errors.length} parse warning(s)` : ''}</p>
          {csv.errors.slice(0, 3).map((e) => <p className="error" key={e}>{e}</p>)}
          {fields.map((f) => (
            <Field key={f} label={`{{${f}}}`}>
              <select value={mapping[f] ?? ''} onChange={(e) => setMapping((m) => ({ ...m, [f]: e.target.value }))}>
                <option value="">— not mapped —</option>
                {csv.headers.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
            </Field>
          ))}
          {issues.length > 0 && (
            <div className="issue-box">
              <h4><Icon d={I.alert} size={15} /> {issues.length} validation issue(s)</h4>
              <ul>{issues.slice(0, 12).map((i, k) => <li key={k}>Row {i.rowIndex + 1} — {i.message}</li>)}</ul>
              {issues.length > 12 && <p className="tiny muted">…and {issues.length - 12} more. Rows with issues will be skipped at generation.</p>}
            </div>
          )}
          <div className="row">
            <Btn onClick={() => setStep('preview')} disabled={fields.some((f) => !mapping[f])}>Preview rows <Icon d={I.arrowRight} size={14} /></Btn>
            <Btn variant="ghost" onClick={() => setStep('import')}>Back</Btn>
          </div>
          {fields.some((f) => !mapping[f]) && <p className="tiny muted">Map every field to continue.</p>}
        </div>
      )}

      {step === 'preview' && csv && (
        <div>
          <div className="card">
            <h3>Row previews</h3>
            <p className="muted small">First 3 valid rows rendered with your data. {invalidRows.size} row(s) will be skipped.</p>
            <div className="preview-grid">
              {csv.rows.map((r, i) => ({ r, i })).filter(({ i }) => !invalidRows.has(i)).slice(0, 3).map(({ r, i }) => (
                <RowPreview key={i} project={applyRowToProject(baseProject, mapping, r)} assets={store.assets} label={r[mapping[fields[0]] ?? ''] || `Row ${i + 1}`} />
              ))}
            </div>
            <div className="row">
              <Btn onClick={() => setStep('generate')}>Generate documents <Icon d={I.arrowRight} size={14} /></Btn>
              <Btn variant="ghost" onClick={() => setStep('map')}>Back to mapping</Btn>
            </div>
          </div>
        </div>
      )}

      {step === 'generate' && (
        <div className="card">
          <h3>Generate</h3>
          {progress ? (
            <>
              <div className="progress" role="progressbar" aria-valuenow={progress.done} aria-valuemax={progress.total}>
                <div style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
              </div>
              <p className="small">Generating… {progress.done} / {progress.total}</p>
              <Btn variant="danger" onClick={() => { cancelRef.current = true; }}>Cancel</Btn>
            </>
          ) : summary ? (
            <>
              <p className="success-line"><Icon d={I.check} size={16} /> {summary.ok} document(s) generated, {summary.failed} failed.</p>
              <p className="muted small">{summary.fileName} · {fmtBytes(summary.size)} — downloaded to your device.</p>
              <div className="row">
                <Btn onClick={generate}>Generate again</Btn>
                <Btn variant="ghost" onClick={() => { setStep('template'); setCsv(null); setSummary(null); }}>Start over</Btn>
              </div>
            </>
          ) : (
            <>
              <p className="small">{csv?.rows.length ?? 0} rows · {invalidRows.size} will be skipped · output: ZIP of PNG files at {store.settings.defaultExportScale}× resolution.</p>
              <Btn onClick={generate}><Icon d={I.play} size={15} /> Start generation</Btn>
              <Btn variant="ghost" onClick={() => setStep('preview')}>Back</Btn>
            </>
          )}
          {cancelled && <p className="error">Generation was cancelled.</p>}
        </div>
      )}
    </div>
  );
}

function RowPreview({ project, assets, label }: { project: Project; assets: import('../types').Asset[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  // render first page only for preview
  const firstPage = project.pages[0];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const key = JSON.stringify(project.pages[0].objects.map((o) => o.content));
  useMemo(() => { setUrl(''); setError(''); }, [key]);
  // effect render
  const render = async () => {
    try {
      const canvas = await renderPageToCanvas(project, firstPage, assets, 1);
      setUrl(canvas.toDataURL());
    } catch { setError('Preview failed to render.'); }
  };
  // run once per key change
  // (using a ref guard to avoid double render in StrictMode dev)
  const renderedFor = useRef('');
  if (renderedFor.current !== key) { renderedFor.current = key; void render(); }
  return (
    <div className="row-preview" ref={ref}>
      {url ? <img src={url} alt={`Preview for ${label}`} /> : error ? <p className="error">{error}</p> : <p className="muted small">Rendering…</p>}
      <small>{label}</small>
    </div>
  );
}
