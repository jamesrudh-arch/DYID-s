import Papa from 'papaparse';

export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

export const fmtBytes = (n: number) => {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

export const fmtDate = (t: number) =>
  new Date(t).toLocaleString(undefined, {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fileName;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadDataUrl(dataUrl: string, fileName: string) {
  const a = document.createElement('a');
  a.href = dataUrl; a.download = fileName;
  document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- CSV ---------- */
export interface CsvData {
  headers: string[];
  rows: Record<string, string>[];
  errors: string[];
}

export function parseCsv(text: string): CsvData {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true, skipEmptyLines: 'greedy', dynamicTyping: false,
  });
  const headers = (parsed.meta.fields ?? []).map((h) => String(h).trim());
  const rows = parsed.data
    .map((r) => {
      const out: Record<string, string> = {};
      headers.forEach((h) => { out[h] = String(r[h] ?? '').trim(); });
      return out;
    })
    .filter((r) => Object.values(r).some((v) => v.length > 0));
  const errors = parsed.errors.map((e) => `Row ${(e.row ?? 0) + 1}: ${e.message}`);
  return { headers, rows, errors };
}

export function validateRows(
  rows: Record<string, string>[],
  mapping: Record<string, string>, // field -> column
  requiredFields: string[],
): { rowIndex: number; field: string; message: string }[] {
  const issues: { rowIndex: number; field: string; message: string }[] = [];
  rows.forEach((row, i) => {
    requiredFields.forEach((f) => {
      const col = mapping[f];
      if (!col) { issues.push({ rowIndex: i, field: f, message: `Field "${f}" is not mapped to a column.` }); return; }
      if (!row[col]) issues.push({ rowIndex: i, field: f, message: `Missing value for "${f}" (column "${col}").` });
    });
  });
  // duplicate detection on the first required field
  if (requiredFields.length) {
    const seen = new Map<string, number>();
    rows.forEach((row, i) => {
      const col = mapping[requiredFields[0]];
      if (!col) return;
      const v = row[col]?.toLowerCase();
      if (!v) return;
      if (seen.has(v)) issues.push({ rowIndex: i, field: requiredFields[0], message: `Duplicate value "${row[col]}" (also row ${seen.get(v)! + 1}).` });
      else seen.set(v, i);
    });
  }
  return issues;
}

/** Replace {{field}} placeholders in a project copy with row values. */
export function applyRowToProject<T extends { pages: { objects: { content: string }[] }[] }>(
  project: T, mapping: Record<string, string>, row: Record<string, string>,
): T {
  const copy = JSON.parse(JSON.stringify(project)) as T;
  copy.pages.forEach((p) =>
    p.objects.forEach((o) => {
      o.content = o.content.replace(/\{\{\s*([\w ]+)\s*\}\}/g, (_m, f: string) => {
        const col = mapping[f.trim()];
        return col ? (row[col] ?? '') : _m;
      });
    }),
  );
  return copy;
}

export function extractFields(project: { pages: { objects: { content: string }[] }[] }): string[] {
  const set = new Set<string>();
  project.pages.forEach((p) =>
    p.objects.forEach((o) => {
      const re = /\{\{\s*([\w ]+)\s*\}\}/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(o.content))) set.add(m[1].trim());
    }),
  );
  return [...set];
}

/* ---------- image validation ---------- */
export const MAX_ASSET_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIMES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];

export function sanitizeSvg(text: string): string {
  return text
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/on\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/on\w+\s*=\s*'[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Could not read file.'));
    r.readAsDataURL(file);
  });
}

export function imageDimensions(dataUrl: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error('File is not a readable image.'));
    img.src = dataUrl;
  });
}
