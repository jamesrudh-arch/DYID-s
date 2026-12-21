import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { DesignObject, Page, Project, px } from '../types';
import { clamp, downloadBlob, fmtBytes, uid as genId } from '../lib';
import { exportPdf, exportPng, renderPageToCanvas, slug } from '../exporter';
import { Btn, Field, Icon, IconBtn, I, Modal, Toasts, useToasts } from '../components/ui';
import { useStore } from '../store';
import { go } from './Landing';

const FONTS = [
  ['System sans', 'system-ui, sans-serif'],
  ['Serif', 'Georgia, serif'],
  ['Mono', 'ui-monospace, monospace'],
  ['Rounded', '"Segoe UI", system-ui, sans-serif'],
];

type Handle = 'nw' | 'ne' | 'sw' | 'se' | 'rotate';

export default function Editor({ projectId }: { projectId: string }) {
  const store = useStore();
  const project = store.projects.find((p) => p.id === projectId);
  const { items: toasts, push } = useToasts();

  const [draft, setDraft] = useState<Project | null>(project ? JSON.parse(JSON.stringify(project)) : null);
  const [pageIdx, setPageIdx] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [zoom, setZoom] = useState(1);
  const [fitZoom, setFitZoom] = useState(1);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [previewMode, setPreviewMode] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [assetPicker, setAssetPicker] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<'tools' | 'props' | 'layers' | null>(null);
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});
  const [guides, setGuides] = useState<{ v?: number; h?: number }>({});
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ mode: 'move' | Handle; startX: number; startY: number; orig: DesignObject[]; moved: boolean } | null>(null);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Re-sync draft if navigating between projects
  useEffect(() => {
    if (project && draft?.id !== project.id) {
      setDraft(JSON.parse(JSON.stringify(project)));
      setSelected([]); setUndoStack([]); setRedoStack([]); setPageIdx(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const page: Page | undefined = draft?.pages[pageIdx];
  const canvasW = draft ? px(draft.widthMm) : 300;
  const canvasH = draft ? px(draft.heightMm) : 200;
  const selObjs = useMemo(
    () => (page ? page.objects.filter((o) => selected.includes(o.id)) : []),
    [page, selected],
  );
  const primary = selObjs[0];

  /* ---------- persistence (autosave) ---------- */
  const scheduleSave = useCallback((next: Project) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => store.upsertProject(next), 400);
  }, [store]);

  /* ---------- history ---------- */
  const commit = useCallback((next: Project) => {
    setDraft((prev) => {
      if (prev) setUndoStack((s) => [...s.slice(-49), JSON.stringify(prev.pages)]);
      setRedoStack([]);
      return next;
    });
    scheduleSave(next);
  }, [scheduleSave]);

  const mutate = useCallback((fn: (pages: Page[]) => Page[], record = true) => {
    if (!draft) return;
    const next: Project = JSON.parse(JSON.stringify(draft));
    next.pages = fn(JSON.parse(JSON.stringify(next.pages)));
    next.updatedAt = Date.now();
    if (record) commit(next); else { setDraft(next); scheduleSave(next); }
  }, [draft, commit, scheduleSave]);

  const undo = () => {
    setDraft((prev) => {
      if (!prev || undoStack.length === 0) return prev;
      const prevPages = undoStack[undoStack.length - 1];
      setUndoStack((s) => s.slice(0, -1));
      setRedoStack((s) => [...s, JSON.stringify(prev.pages)]);
      const next = { ...prev, pages: JSON.parse(prevPages) as Page[] };
      scheduleSave(next);
      return next;
    });
  };
  const redo = () => {
    setDraft((prev) => {
      if (!prev || redoStack.length === 0) return prev;
      const nextPages = redoStack[redoStack.length - 1];
      setRedoStack((s) => s.slice(0, -1));
      setUndoStack((s) => [...s, JSON.stringify(prev.pages)]);
      const next = { ...prev, pages: JSON.parse(nextPages) as Page[] };
      scheduleSave(next);
      return next;
    });
  };

  /* ---------- zoom / fit ---------- */
  const computeFit = useCallback(() => {
    const el = canvasWrapRef.current;
    if (!el || !draft) return;
    const pad = 48;
    const f = Math.min((el.clientWidth - pad) / canvasW, (el.clientHeight - pad) / canvasH);
    setFitZoom(clamp(f, 0.05, 3));
  }, [canvasW, canvasH, draft]);

  useEffect(() => { computeFit(); }, [computeFit, pageIdx]);
  useEffect(() => { setZoom(fitZoom); }, [fitZoom]);
  useEffect(() => {
    const onResize = () => computeFit();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [computeFit]);

  /* ---------- QR thumbnails ---------- */
  useEffect(() => {
    if (!page) return;
    page.objects.filter((o) => o.type === 'qr').forEach((o) => {
      if (!qrUrls[o.id]) {
        QRCode.toDataURL(o.content || 'https://example.org', { width: 256, margin: 1 })
          .then((url) => setQrUrls((p) => ({ ...p, [o.id]: url })))
          .catch(() => {});
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.objects]);

  /* ---------- object ops ---------- */
  const addObject = (partial: Omit<Partial<DesignObject>, 'style'> & Pick<DesignObject, 'type'> & { style?: Partial<DesignObject['style']> }) => {
    const obj: DesignObject = {
      id: genId(), name: partial.type, x: canvasW / 2 - 60, y: canvasH / 2 - 20, w: 120, h: 40,
      rotation: 0, locked: false, visible: true, content: '', ...partial,
      style: {
        fontSize: 14, fontFamily: 'system-ui, sans-serif', fontWeight: 400, color: '#17212b',
        textAlign: 'left', lineHeight: 1.25, fill: '#2563eb', stroke: '#00000000', strokeWidth: 0,
        opacity: 1, radius: 8, shapeKind: 'roundRect', ...(partial.style ?? {}),
      },
    } as DesignObject;
    mutate((pages) => { pages[pageIdx].objects.push(obj); return pages; });
    setSelected([obj.id]);
    setMobileSheet('props');
  };

  const updateObjects = (ids: string[], patch: Partial<DesignObject>, record = false) => {
    mutate((pages) => {
      pages[pageIdx].objects = pages[pageIdx].objects.map((o) =>
        ids.includes(o.id) && !o.locked ? { ...o, ...patch, style: { ...o.style, ...(patch.style ?? {}) } } : o);
      return pages;
    }, record);
  };

  const updateStyle = (ids: string[], patch: Partial<DesignObject['style']>) => {
    mutate((pages) => {
      pages[pageIdx].objects = pages[pageIdx].objects.map((o) =>
        ids.includes(o.id) && !o.locked ? { ...o, style: { ...o.style, ...patch } } : o);
      return pages;
    });
  };

  const deleteSelected = () => {
    if (!primary) return;
    if (primary.compliance) { push('The compliance mark cannot be removed.', 'err'); return; }
    mutate((pages) => {
      pages[pageIdx].objects = pages[pageIdx].objects.filter((o) => !selected.includes(o.id) || o.locked || o.compliance);
      return pages;
    });
    setSelected([]);
  };

  const duplicateSelected = () => {
    if (!primary) return;
    mutate((pages) => {
      const copies = pages[pageIdx].objects
        .filter((o) => selected.includes(o.id) && !o.compliance)
        .map((o) => ({ ...JSON.parse(JSON.stringify(o)), id: genId(), x: o.x + 12, y: o.y + 12, name: `${o.name} copy` }));
      pages[pageIdx].objects.push(...copies);
      setTimeout(() => setSelected(copies.map((c) => c.id)), 0);
      return pages;
    });
  };

  const reorder = (id: string, dir: 1 | -1) => {
    mutate((pages) => {
      const arr = pages[pageIdx].objects;
      const i = arr.findIndex((o) => o.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= arr.length) return pages;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return pages;
    });
  };

  const align = (mode: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
    if (!primary) return;
    mutate((pages) => {
      pages[pageIdx].objects = pages[pageIdx].objects.map((o) => {
        if (!selected.includes(o.id) || o.locked) return o;
        const patch: Partial<DesignObject> = {};
        if (mode === 'left') patch.x = 0;
        if (mode === 'center') patch.x = (canvasW - o.w) / 2;
        if (mode === 'right') patch.x = canvasW - o.w;
        if (mode === 'top') patch.y = 0;
        if (mode === 'middle') patch.y = (canvasH - o.h) / 2;
        if (mode === 'bottom') patch.y = canvasH - o.h;
        return { ...o, ...patch };
      });
      return pages;
    });
  };

  /* ---------- pointer interactions ---------- */
  const snap = (obj: DesignObject, nx: number, ny: number) => {
    const threshold = 6 / zoom;
    let x = nx, y = ny; const g: { v?: number; h?: number } = {};
    const cx = nx + obj.w / 2, cy = ny + obj.h / 2;
    if (Math.abs(cx - canvasW / 2) < threshold) { x = canvasW / 2 - obj.w / 2; g.v = canvasW / 2; }
    if (Math.abs(cy - canvasH / 2) < threshold) { y = canvasH / 2 - obj.h / 2; g.h = canvasH / 2; }
    for (const o of page!.objects) {
      if (o.id === obj.id || !o.visible) continue;
      if (Math.abs(nx - o.x) < threshold) { x = o.x; g.v = o.x; }
      if (Math.abs(nx + obj.w - (o.x + o.w)) < threshold) { x = o.x + o.w - obj.w; g.v = o.x + o.w; }
      if (Math.abs(ny - o.y) < threshold) { y = o.y; g.h = o.y; }
      if (Math.abs(ny + obj.h - (o.y + o.h)) < threshold) { y = o.y + o.h - obj.h; g.h = o.y + o.h; }
    }
    setGuides(g);
    return { x, y };
  };

  const onObjectPointerDown = (e: React.PointerEvent, obj: DesignObject, handle?: Handle) => {
    if (previewMode) return;
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    if (obj.locked) { setSelected([obj.id]); return; }
    if (!selected.includes(obj.id)) {
      setSelected(e.shiftKey ? [...selected, obj.id] : [obj.id]);
    }
    const ids = selected.includes(obj.id) ? selected : [obj.id];
    const orig = page!.objects.filter((o) => ids.includes(o.id)).map((o) => JSON.parse(JSON.stringify(o)));
    dragRef.current = { mode: handle ?? 'move', startX: e.clientX, startY: e.clientY, orig, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchRef.current) setZoom(clamp(pinchRef.current.zoom * (dist / pinchRef.current.dist), 0.1, 4));
      else pinchRef.current = { dist, zoom };
      return;
    }
    const drag = dragRef.current;
    if (!drag || !page) return;
    const dx = (e.clientX - drag.startX) / zoom;
    const dy = (e.clientY - drag.startY) / zoom;
    if (Math.abs(dx) + Math.abs(dy) > 1) drag.moved = true;
    if (drag.mode === 'move') {
      const first = drag.orig[0];
      const { x, y } = snap(first, first.x + dx, first.y + dy);
      const sx = x - first.x, sy = y - first.y;
      setDraft((prev) => {
        if (!prev) return prev;
        const next: Project = JSON.parse(JSON.stringify(prev));
        next.pages[pageIdx].objects = next.pages[pageIdx].objects.map((o) => {
          const orig = drag.orig.find((r) => r.id === o.id);
          return orig ? { ...o, x: orig.x + sx, y: orig.y + sy } : o;
        });
        return next;
      });
    } else if (drag.mode === 'rotate') {
      const first = drag.orig[0];
      const cx = first.x + first.w / 2, cy = first.y + first.h / 2;
      const rect = canvasWrapRef.current!.getBoundingClientRect();
      const pxX = rect.left + (canvasW * zoom) / 2 + cx * zoom - (canvasW * zoom) / 2 + 0; // center in screen coords
      const centerScreenX = rect.left + (rect.width / 2) + (cx - canvasW / 2) * zoom;
      const centerScreenY = rect.top + (rect.height / 2) + (cy - canvasH / 2) * zoom;
      void pxX;
      const angle = (Math.atan2(e.clientY - centerScreenY, e.clientX - centerScreenX) * 180) / Math.PI + 90;
      setDraft((prev) => {
        if (!prev) return prev;
        const next: Project = JSON.parse(JSON.stringify(prev));
        next.pages[pageIdx].objects = next.pages[pageIdx].objects.map((o) =>
          o.id === first.id ? { ...o, rotation: Math.round(angle) } : o);
        return next;
      });
    } else {
      const first = drag.orig[0];
      const patch: Partial<DesignObject> = {};
      if (drag.mode === 'se') { patch.w = Math.max(10, first.w + dx); patch.h = Math.max(10, first.h + dy); }
      if (drag.mode === 'sw') { patch.w = Math.max(10, first.w - dx); patch.h = Math.max(10, first.h + dy); patch.x = first.x + first.w - patch.w!; }
      if (drag.mode === 'ne') { patch.w = Math.max(10, first.w + dx); patch.h = Math.max(10, first.h - dy); patch.y = first.y + first.h - patch.h!; }
      if (drag.mode === 'nw') { patch.w = Math.max(10, first.w - dx); patch.h = Math.max(10, first.h - dy); patch.x = first.x + first.w - patch.w!; patch.y = first.y + first.h - patch.h!; }
      setDraft((prev) => {
        if (!prev) return prev;
        const next: Project = JSON.parse(JSON.stringify(prev));
        next.pages[pageIdx].objects = next.pages[pageIdx].objects.map((o) =>
          o.id === first.id ? { ...o, ...patch } : o);
        return next;
      });
    }
  };

  const onPointerUp = () => {
    pointersRef.current.clear();
    pinchRef.current = null;
    setGuides({});
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.moved && draft) {
      // commit history entry for the completed gesture
      setUndoStack((s) => [...s.slice(-49), JSON.stringify(draft.pages.map((p, i) => (i === pageIdx ? { ...p, objects: drag.orig.length && p.objects.some((o) => drag.orig.some((r) => r.id === o.id)) ? p.objects.map((o) => drag.orig.find((r) => r.id === o.id) ?? o) : p.objects } : p)))]);
      setRedoStack([]);
      scheduleSave(draft);
    }
  };

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelected(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selected.length) { e.preventDefault(); deleteSelected(); }
      else if (e.key === 'Escape') setSelected([]);
      else if (e.key.startsWith('Arrow') && selected.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        mutate((pages) => {
          pages[pageIdx].objects = pages[pageIdx].objects.map((o) =>
            selected.includes(o.id) && !o.locked ? { ...o, x: o.x + dx, y: o.y + dy } : o);
          return pages;
        });
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, draft, pageIdx, undoStack, redoStack]);

  /* ---------- export ---------- */
  const [expFormat, setExpFormat] = useState<'png' | 'pdf'>('png');
  const [expScale, setExpScale] = useState(store.settings.defaultExportScale);
  const [expPages, setExpPages] = useState<'all' | 'current'>('all');
  const [exporting, setExporting] = useState(false);

  const runExport = async () => {
    if (!draft) return;
    setExporting(true);
    try {
      const pagesToExport = expPages === 'all' ? draft.pages : [draft.pages[pageIdx]];
      if (expFormat === 'png') {
        for (const pg of pagesToExport) {
          const blob = await exportPng(draft, pg, store.assets, expScale);
          const name = `${slug(draft.title)}-${slug(pg.name)}.png`;
          downloadBlob(blob, name);
          store.addExport({
            id: genId(), projectId: draft.id, projectTitle: draft.title, format: 'png',
            fileName: name, sizeBytes: blob.size, pages: 1, createdAt: Date.now(),
            snapshot: JSON.parse(JSON.stringify(draft)), scale: expScale,
          });
        }
        push(`Exported ${pagesToExport.length} PNG file(s).`);
      } else {
        const blob = await exportPdf(draft, store.assets, expScale);
        const name = `${slug(draft.title)}.pdf`;
        downloadBlob(blob, name);
        store.addExport({
          id: genId(), projectId: draft.id, projectTitle: draft.title, format: 'pdf',
          fileName: name, sizeBytes: blob.size, pages: pagesToExport.length, createdAt: Date.now(),
          snapshot: JSON.parse(JSON.stringify(draft)), scale: expScale,
        });
        push('PDF exported at the correct physical size.');
      }
      setExportOpen(false);
    } catch (err) {
      push(err instanceof Error ? err.message : 'Export failed. Please try again.', 'err');
    } finally { setExporting(false); }
  };

  const previewExport = async () => {
    if (!draft || !page) return;
    const canvas = await renderPageToCanvas(draft, page, store.assets, 1);
    const w = window.open('', '_blank');
    if (w) { w.document.write(`<title>Preview</title><img src="${canvas.toDataURL()}" style="max-width:100%">`); w.document.close(); }
  };

  if (!project || !draft || !page) {
    return (
      <div className="page">
        <h1>Project not found</h1>
        <p className="lead">This project may have been deleted. Your other projects are still in the dashboard.</p>
        <Btn onClick={() => go('/dashboard')}>Back to dashboard</Btn>
      </div>
    );
  }

  const bgStyle = page.backgroundKind === 'gradient'
    ? { background: `linear-gradient(120deg, ${page.background}, ${page.gradientTo})` }
    : { background: page.background };

  const toolBtn = (icon: string, label: string, onClick: () => void) => (
    <button className="tool-btn" onClick={onClick} aria-label={label}><Icon d={icon} size={18} /><span>{label}</span></button>
  );

  return (
    <div className="editor-page">
      <Toasts items={toasts} />
      {/* top bar */}
      <div className="editor-topbar">
        <div className="row">
          <IconBtn icon={I.arrowLeft} label="Back to dashboard" onClick={() => go('/dashboard')} />
          <input className="title-input" value={draft.title} aria-label="Project title"
            onChange={(e) => { const next = { ...draft, title: e.target.value }; setDraft(next); scheduleSave(next); }} />
          <span className={`save-badge save-${store.saveState}`} role="status">
            {store.saveState === 'saving' ? 'Saving…' : store.saveState === 'error' ? 'Save failed — storage full?' : 'Saved'}
          </span>
        </div>
        <div className="row">
          <IconBtn icon={I.undo} label="Undo" onClick={undo} disabled={undoStack.length === 0} />
          <IconBtn icon={I.redo} label="Redo" onClick={redo} disabled={redoStack.length === 0} />
          <Btn variant="ghost" onClick={() => setPreviewMode((v) => !v)}>{previewMode ? 'Edit' : 'Preview'}</Btn>
          <Btn onClick={() => setExportOpen(true)}><Icon d={I.download} size={15} /> Export</Btn>
        </div>
      </div>

      {/* page tabs */}
      <div className="editor-subbar">
        <div className="seg" role="tablist" aria-label="Pages">
          {draft.pages.map((p, i) => (
            <button key={p.id} className={i === pageIdx ? 'on' : ''} onClick={() => { setPageIdx(i); setSelected([]); }} role="tab" aria-selected={i === pageIdx}>{p.name}</button>
          ))}
        </div>
        <div className="row zoom-controls">
          <IconBtn icon={I.zoomOut} label="Zoom out" onClick={() => setZoom(clamp(zoom / 1.25, 0.1, 4))} />
          <span className="zoom-label">{Math.round(zoom * 100)}%</span>
          <IconBtn icon={I.zoomIn} label="Zoom in" onClick={() => setZoom(clamp(zoom * 1.25, 0.1, 4))} />
          <IconBtn icon={I.fit} label="Fit to screen" onClick={() => setZoom(fitZoom)} />
        </div>
      </div>

      <div className="editor-main">
        {/* tools rail */}
        <aside className={`tools-rail ${mobileSheet === 'tools' ? 'sheet-open' : ''}`} aria-label="Add elements">
          <h4>Add elements</h4>
          <div className="tools-grid">
            {toolBtn(I.text, 'Text', () => addObject({ type: 'text', content: 'New text', w: 160, h: 24, style: { fontSize: 16, fontWeight: 700 } }))}
            {toolBtn(I.image, 'Image', () => setAssetPicker(true))}
            {toolBtn(I.shape, 'Shape', () => addObject({ type: 'shape', w: 110, h: 70 }))}
            {toolBtn(I.line, 'Divider', () => addObject({ type: 'line', w: 160, h: 3, style: { fill: '#94a3b8' } }))}
            {toolBtn(I.qr, 'QR code', () => addObject({ type: 'qr', w: 64, h: 64, content: 'https://example.org/verify' }))}
            {toolBtn(I.palette, 'Background', () => setMobileSheet('props'))}
          </div>
          <h4>Align</h4>
          <div className="tools-grid">
            {(['left', 'center', 'right', 'top', 'middle', 'bottom'] as const).map((m) => (
              <button key={m} className="tool-btn" onClick={() => align(m)} disabled={!primary} aria-label={`Align ${m}`}><Icon d={I.align} size={16} /><span>{m}</span></button>
            ))}
          </div>
          <div className="row">
            <Btn variant="subtle" onClick={duplicateSelected} disabled={!primary}><Icon d={I.copy} size={14} /> Duplicate</Btn>
            <Btn variant="danger" onClick={deleteSelected} disabled={!primary}><Icon d={I.trash} size={14} /> Delete</Btn>
          </div>
          <p className="tiny muted">Shortcuts: Ctrl+Z undo · Ctrl+Y redo · Ctrl+D duplicate · Del delete · arrows nudge · Shift+click multi-select.</p>
        </aside>

        {/* canvas */}
        <div className="canvas-wrap" ref={canvasWrapRef} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={onPointerUp}
          onClick={() => { if (!previewMode) setSelected([]); }}>
          <div className="canvas-scaler" style={{ width: canvasW * zoom, height: canvasH * zoom }}>
            <div className="canvas" style={{ ...bgStyle, width: canvasW, height: canvasH, transform: `scale(${zoom})`, transformOrigin: 'top left' }}
              onClick={(e) => e.stopPropagation()}>
              {page.objects.filter((o) => o.visible).map((obj) => {
                const isSel = selected.includes(obj.id) && !previewMode;
                const common = {
                  className: `obj obj-${obj.type} ${isSel ? 'selected' : ''} ${obj.locked ? 'locked' : ''}`,
                  style: {
                    left: obj.x, top: obj.y, width: obj.w, height: obj.h,
                    transform: `rotate(${obj.rotation}deg)`,
                    opacity: obj.style.opacity,
                  } as React.CSSProperties,
                  onPointerDown: (e: React.PointerEvent) => onObjectPointerDown(e, obj),
                  'aria-label': obj.name,
                };
                if (obj.type === 'text') {
                  return (
                    <div key={obj.id} {...common} role="button" tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter') setSelected([obj.id]); }}>
                      <span style={{
                        fontSize: obj.style.fontSize, fontFamily: obj.style.fontFamily,
                        fontWeight: obj.style.fontWeight, color: obj.style.color,
                        textAlign: obj.style.textAlign, lineHeight: obj.style.lineHeight,
                        whiteSpace: 'pre-wrap', wordBreak: 'break-word', display: 'block',
                      }}>{obj.content}</span>
                    </div>
                  );
                }
                if (obj.type === 'shape') {
                  const st = obj.style;
                  const shapeStyle: React.CSSProperties = {
                    background: st.fill,
                    border: st.strokeWidth > 0 ? `${st.strokeWidth}px solid ${st.stroke}` : 'none',
                    borderRadius: st.shapeKind === 'circle' ? '50%' : st.shapeKind === 'pill' ? '999px' : st.shapeKind === 'roundRect' ? st.radius : 0,
                  };
                  return <div key={obj.id} {...common} style={{ ...common.style, ...shapeStyle }} role="button" tabIndex={0} />;
                }
                if (obj.type === 'line') {
                  return <div key={obj.id} {...common} style={{ ...common.style, background: obj.style.fill, height: Math.max(2, obj.h) }} role="button" tabIndex={0} />;
                }
                if (obj.type === 'image') {
                  const asset = store.assets.find((a) => a.id === obj.content);
                  return (
                    <div key={obj.id} {...common} role="button" tabIndex={0}>
                      {asset
                        ? <img src={asset.dataUrl} alt={obj.name} draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: obj.style.radius, display: 'block' }} />
                        : <div className="obj-missing">Missing asset</div>}
                    </div>
                  );
                }
                return (
                  <div key={obj.id} {...common} role="button" tabIndex={0}>
                    {qrUrls[obj.id]
                      ? <img src={qrUrls[obj.id]} alt="QR code" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} />
                      : <div className="obj-missing">QR…</div>}
                  </div>
                );
              })}

              {/* selection chrome */}
              {!previewMode && primary && (
                <div className="sel-chrome" style={{
                  left: primary.x, top: primary.y, width: primary.w, height: primary.h,
                  transform: `rotate(${primary.rotation}deg)`,
                }}>
                  {(['nw', 'ne', 'sw', 'se'] as Handle[]).map((h) => (
                    <span key={h} className={`handle handle-${h}`} onPointerDown={(e) => onObjectPointerDown(e, primary, h)} aria-hidden="true" />
                  ))}
                  <span className="handle handle-rotate" onPointerDown={(e) => onObjectPointerDown(e, primary, 'rotate')} aria-hidden="true" />
                </div>
              )}
              {guides.v !== undefined && <div className="guide guide-v" style={{ left: guides.v }} />}
              {guides.h !== undefined && <div className="guide guide-h" style={{ top: guides.h }} />}
            </div>
          </div>
        </div>

        {/* inspector */}
        <aside className={`inspector ${mobileSheet === 'props' ? 'sheet-open' : ''}`} aria-label="Properties">
          {primary ? (
            <>
              <h4>Properties — {primary.name}</h4>
              <div className="row-2">
                <Field label="X"><input type="number" value={Math.round(primary.x)} onChange={(e) => updateObjects([primary.id], { x: Number(e.target.value) })} /></Field>
                <Field label="Y"><input type="number" value={Math.round(primary.y)} onChange={(e) => updateObjects([primary.id], { y: Number(e.target.value) })} /></Field>
                <Field label="Width"><input type="number" value={Math.round(primary.w)} onChange={(e) => updateObjects([primary.id], { w: Math.max(8, Number(e.target.value)) })} /></Field>
                <Field label="Height"><input type="number" value={Math.round(primary.h)} onChange={(e) => updateObjects([primary.id], { h: Math.max(8, Number(e.target.value)) })} /></Field>
                <Field label="Rotation °"><input type="number" value={primary.rotation} onChange={(e) => updateObjects([primary.id], { rotation: Number(e.target.value) })} /></Field>
                <Field label="Opacity"><input type="range" min={0.1} max={1} step={0.05} value={primary.style.opacity} onChange={(e) => updateStyle([primary.id], { opacity: Number(e.target.value) })} /></Field>
              </div>
              <div className="row">
                <Btn variant="subtle" onClick={() => updateObjects([primary.id], { visible: !primary.visible })}>{primary.visible ? 'Hide' : 'Show'}</Btn>
                <Btn variant="subtle" onClick={() => updateObjects([primary.id], { locked: !primary.locked })} disabled={primary.compliance}>{primary.locked ? 'Unlock' : 'Lock'}</Btn>
                <Btn variant="subtle" onClick={() => reorder(primary.id, 1)}><Icon d={I.chevronUp} size={14} /> Forward</Btn>
                <Btn variant="subtle" onClick={() => reorder(primary.id, -1)}><Icon d={I.chevronDown} size={14} /> Back</Btn>
              </div>

              {primary.type === 'text' && (
                <>
                  <Field label="Text"><textarea rows={3} value={primary.content} onChange={(e) => updateObjects([primary.id], { content: e.target.value })} /></Field>
                  <div className="row-2">
                    <Field label="Font size"><input type="number" min={6} max={120} value={primary.style.fontSize} onChange={(e) => updateStyle([primary.id], { fontSize: Number(e.target.value) })} /></Field>
                    <Field label="Weight"><select value={primary.style.fontWeight} onChange={(e) => updateStyle([primary.id], { fontWeight: Number(e.target.value) })}><option value={400}>Regular</option><option value={600}>Semibold</option><option value={800}>Bold</option></select></Field>
                    <Field label="Align"><select value={primary.style.textAlign} onChange={(e) => updateStyle([primary.id], { textAlign: e.target.value as 'left' | 'center' | 'right' })}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></Field>
                    <Field label="Line height"><input type="number" min={0.8} max={2.5} step={0.05} value={primary.style.lineHeight} onChange={(e) => updateStyle([primary.id], { lineHeight: Number(e.target.value) })} /></Field>
                  </div>
                  <Field label="Font"><select value={primary.style.fontFamily} onChange={(e) => updateStyle([primary.id], { fontFamily: e.target.value })}>{FONTS.map(([n, v]) => <option key={v} value={v}>{n}</option>)}</select></Field>
                  <Field label="Colour"><input type="color" value={primary.style.color} onChange={(e) => updateStyle([primary.id], { color: e.target.value })} /></Field>
                </>
              )}
              {primary.type === 'shape' && (
                <>
                  <Field label="Fill"><input type="color" value={primary.style.fill} onChange={(e) => updateStyle([primary.id], { fill: e.target.value })} /></Field>
                  <div className="row-2">
                    <Field label="Stroke"><input type="color" value={primary.style.stroke === '#00000000' ? '#000000' : primary.style.stroke} onChange={(e) => updateStyle([primary.id], { stroke: e.target.value })} /></Field>
                    <Field label="Stroke width"><input type="number" min={0} max={20} value={primary.style.strokeWidth} onChange={(e) => updateStyle([primary.id], { strokeWidth: Number(e.target.value) })} /></Field>
                    <Field label="Corner radius"><input type="number" min={0} max={100} value={primary.style.radius} onChange={(e) => updateStyle([primary.id], { radius: Number(e.target.value) })} /></Field>
                    <Field label="Shape"><select value={primary.style.shapeKind} onChange={(e) => updateStyle([primary.id], { shapeKind: e.target.value as 'rect' | 'roundRect' | 'circle' | 'pill' })}><option value="rect">Rectangle</option><option value="roundRect">Rounded</option><option value="circle">Circle</option><option value="pill">Pill</option></select></Field>
                  </div>
                </>
              )}
              {primary.type === 'line' && (
                <Field label="Colour"><input type="color" value={primary.style.fill} onChange={(e) => updateStyle([primary.id], { fill: e.target.value })} /></Field>
              )}
              {primary.type === 'image' && (
                <>
                  <Field label="Corner radius"><input type="number" min={0} max={100} value={primary.style.radius} onChange={(e) => updateStyle([primary.id], { radius: Number(e.target.value) })} /></Field>
                  <Btn variant="subtle" onClick={() => setAssetPicker(true)}>Replace image…</Btn>
                </>
              )}
              {primary.type === 'qr' && (
                <Field label="QR payload (organisation URL)"><input type="text" value={primary.content} onChange={(e) => { updateObjects([primary.id], { content: e.target.value }); setQrUrls((p) => { const c = { ...p }; delete c[primary.id]; return c; }); }} /></Field>
              )}
              {primary.compliance && <p className="tiny muted">This compliance mark is locked and cannot be removed or edited.</p>}
            </>
          ) : (
            <>
              <h4>Page background</h4>
              <Field label="Background colour"><input type="color" value={page.background} onChange={(e) => mutate((pages) => { pages[pageIdx].background = e.target.value; pages[pageIdx].backgroundKind = 'color'; return pages; })} /></Field>
              <Field label="Gradient to"><input type="color" value={page.gradientTo} onChange={(e) => mutate((pages) => { pages[pageIdx].gradientTo = e.target.value; pages[pageIdx].backgroundKind = 'gradient'; return pages; })} /></Field>
              <div className="seg">
                <button className={page.backgroundKind === 'color' ? 'on' : ''} onClick={() => mutate((pages) => { pages[pageIdx].backgroundKind = 'color'; return pages; })}>Solid</button>
                <button className={page.backgroundKind === 'gradient' ? 'on' : ''} onClick={() => mutate((pages) => { pages[pageIdx].backgroundKind = 'gradient'; return pages; })}>Gradient</button>
              </div>
              <p className="tiny muted">Select an element on the canvas to edit its properties, or use the layers panel.</p>
            </>
          )}

          <h4 className="mt">Layers</h4>
          <div className="layers">
            {[...page.objects].reverse().map((o) => (
              <div key={o.id} className={`layer-row ${selected.includes(o.id) ? 'on' : ''}`}>
                <button className="layer-name" onClick={() => setSelected([o.id])}>{o.name}</button>
                <IconBtn icon={o.visible ? I.eye : I.eyeOff} label={o.visible ? 'Hide' : 'Show'} onClick={() => updateObjects([o.id], { visible: !o.visible })} />
                <IconBtn icon={o.locked ? I.lock : I.unlock} label={o.locked ? 'Unlock' : 'Lock'} onClick={() => updateObjects([o.id], { locked: !o.locked })} disabled={o.compliance} />
                <IconBtn icon={I.chevronUp} label="Bring forward" onClick={() => reorder(o.id, 1)} />
                <IconBtn icon={I.chevronDown} label="Send backward" onClick={() => reorder(o.id, -1)} />
              </div>
            ))}
            {page.objects.length === 0 && <p className="tiny muted">No elements yet. Add text, shapes or images from the tools panel.</p>}
          </div>
        </aside>
      </div>

      {/* mobile bottom bar */}
      <div className="mobile-bar">
        <button className={mobileSheet === 'tools' ? 'on' : ''} onClick={() => setMobileSheet(mobileSheet === 'tools' ? null : 'tools')}><Icon d={I.plus} size={18} /><span>Tools</span></button>
        <button className={mobileSheet === 'props' ? 'on' : ''} onClick={() => setMobileSheet(mobileSheet === 'props' ? null : 'props')}><Icon d={I.settings} size={18} /><span>Properties</span></button>
        <button onClick={() => setZoom(clamp(zoom * 1.25, 0.1, 4))}><Icon d={I.zoomIn} size={18} /><span>Zoom</span></button>
        <button onClick={() => setExportOpen(true)}><Icon d={I.download} size={18} /><span>Export</span></button>
      </div>

      {/* asset picker */}
      {assetPicker && (
        <Modal title="Choose an image" onClose={() => setAssetPicker(false)} wide>
          {store.assets.length === 0 ? (
            <p className="muted">No assets yet. <button className="link" onClick={() => { setAssetPicker(false); go('/assets'); }}>Upload images in Assets</button> first.</p>
          ) : (
            <div className="asset-grid">
              {store.assets.map((a) => (
                <button key={a.id} className="asset-pick" onClick={() => {
                  if (primary?.type === 'image') updateObjects([primary.id], { content: a.id });
                  else addObject({ type: 'image', content: a.id, w: 140, h: 100, name: a.name });
                  setAssetPicker(false);
                }}>
                  <img src={a.dataUrl} alt={a.name} />
                  <span>{a.name}</span>
                </button>
              ))}
            </div>
          )}
        </Modal>
      )}

      {/* export modal */}
      {exportOpen && (
        <Modal title="Export design" onClose={() => setExportOpen(false)}>
          <Field label="Format">
            <select value={expFormat} onChange={(e) => setExpFormat(e.target.value as 'png' | 'pdf')}>
              <option value="png">PNG image</option>
              <option value="pdf">PDF (print-ready, correct mm size)</option>
            </select>
          </Field>
          <Field label="Resolution">
            <select value={expScale} onChange={(e) => setExpScale(Number(e.target.value))}>
              <option value={1}>Standard (96 dpi)</option>
              <option value={2}>High (192 dpi)</option>
              <option value={3}>Print (288 dpi)</option>
            </select>
          </Field>
          <Field label="Pages">
            <select value={expPages} onChange={(e) => setExpPages(e.target.value as 'all' | 'current')}>
              <option value="all">All sides ({draft.pages.length})</option>
              <option value="current">Current side only ({page.name})</option>
            </select>
          </Field>
          <p className="tiny muted">Output size: {draft.widthMm} × {draft.heightMm} mm. The exported file is rendered from the same canvas data you see, so colours, fonts and layout match the preview.</p>
          <div className="row">
            <Btn onClick={runExport} disabled={exporting}>{exporting ? 'Exporting…' : 'Export & download'}</Btn>
            <Btn variant="ghost" onClick={previewExport}>Open preview</Btn>
            <Btn variant="ghost" onClick={() => setExportOpen(false)}>Cancel</Btn>
          </div>
          <p className="tiny muted">Exported size estimate: {fmtBytes(Math.round(px(draft.widthMm) * expScale * px(draft.heightMm) * expScale * 0.4))}.</p>
        </Modal>
      )}
    </div>
  );
}
