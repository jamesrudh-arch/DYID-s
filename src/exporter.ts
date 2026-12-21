import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { Asset, DesignObject, Page, Project, px } from './types';

const qrCache = new Map<string, string>();
export async function qrDataUrl(payload: string): Promise<string> {
  if (qrCache.has(payload)) return qrCache.get(payload)!;
  const url = await QRCode.toDataURL(payload, { width: 512, margin: 1, color: { dark: '#102a43', light: '#ffffff' } });
  qrCache.set(payload, url);
  return url;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load for export.'));
    img.src = src;
  });
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    if (!para) { lines.push(''); continue; }
    const words = para.split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
      else line = test;
    }
    lines.push(line);
  }
  return lines;
}

export async function renderPageToCanvas(
  project: Project, page: Page, assets: Asset[], scale = 3,
): Promise<HTMLCanvasElement> {
  const W = px(project.widthMm) * scale;
  const H = px(project.heightMm) * scale;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W); canvas.height = Math.round(H);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  const cw = px(project.widthMm), ch = px(project.heightMm);

  // background
  if (page.backgroundKind === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, cw, ch);
    g.addColorStop(0, page.background); g.addColorStop(1, page.gradientTo);
    ctx.fillStyle = g;
  } else ctx.fillStyle = page.background;
  ctx.fillRect(0, 0, cw, ch);

  const assetById = new Map(assets.map((a) => [a.id, a]));
  const sorted = [...page.objects].sort((a, b) => page.objects.indexOf(a) - page.objects.indexOf(b));

  for (const obj of sorted) {
    if (!obj.visible) continue;
    ctx.save();
    ctx.globalAlpha = obj.style.opacity;
    ctx.translate(obj.x + obj.w / 2, obj.y + obj.h / 2);
    ctx.rotate((obj.rotation * Math.PI) / 180);
    ctx.translate(-obj.w / 2, -obj.h / 2);
    await drawObject(ctx, obj, assetById);
    ctx.restore();
  }
  return canvas;
}

async function drawObject(
  ctx: CanvasRenderingContext2D, obj: DesignObject,
  assetById: Map<string, Asset>,
) {
  const { w, h, style } = obj;
  if (obj.type === 'shape') {
    ctx.fillStyle = style.fill;
    if (style.shapeKind === 'circle') {
      ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill();
    } else if (style.shapeKind === 'pill') {
      roundRectPath(ctx, 0, 0, w, h, h / 2); ctx.fill();
    } else if (style.shapeKind === 'roundRect') {
      roundRectPath(ctx, 0, 0, w, h, style.radius); ctx.fill();
    } else {
      ctx.fillRect(0, 0, w, h);
    }
    if (style.strokeWidth > 0 && style.stroke !== '#00000000') {
      ctx.strokeStyle = style.stroke; ctx.lineWidth = style.strokeWidth;
      if (style.shapeKind === 'circle') { ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.stroke(); }
      else if (style.shapeKind === 'pill') { roundRectPath(ctx, 0, 0, w, h, h / 2); ctx.stroke(); }
      else if (style.shapeKind === 'roundRect') { roundRectPath(ctx, 0, 0, w, h, style.radius); ctx.stroke(); }
      else ctx.strokeRect(0, 0, w, h);
    }
    return;
  }
  if (obj.type === 'line') {
    ctx.fillStyle = style.fill;
    ctx.fillRect(0, 0, w, Math.max(1, h));
    return;
  }
  if (obj.type === 'text') {
    ctx.fillStyle = style.color;
    ctx.font = `${style.fontWeight} ${style.fontSize}px ${style.fontFamily}`;
    ctx.textAlign = style.textAlign;
    ctx.textBaseline = 'top';
    const lines = wrapLines(ctx, obj.content || ' ', w);
    const lh = style.fontSize * style.lineHeight;
    lines.forEach((line, i) => {
      const x = style.textAlign === 'center' ? w / 2 : style.textAlign === 'right' ? w : 0;
      ctx.fillText(line, x, i * lh);
    });
    return;
  }
  if (obj.type === 'image') {
    const asset = assetById.get(obj.content);
    if (!asset) {
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#64748b'; ctx.font = `700 11px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Missing asset', w / 2, h / 2);
      return;
    }
    try {
      const img = await loadImage(asset.dataUrl);
      // cover-fit (crop) preserving aspect ratio
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      ctx.save();
      roundRectPath(ctx, 0, 0, w, h, style.radius);
      ctx.clip();
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      ctx.restore();
    } catch {
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 0, w, h);
    }
    return;
  }
  if (obj.type === 'qr') {
    try {
      const url = await qrDataUrl(obj.content || 'https://example.org');
      const img = await loadImage(url);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
    } catch {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#102a43'; ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('QR', w / 2, h / 2);
    }
  }
}

export async function exportPng(project: Project, page: Page, assets: Asset[], scale: number): Promise<Blob> {
  const canvas = await renderPageToCanvas(project, page, assets, scale);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed.'))), 'image/png'),
  );
}

export async function exportPdf(project: Project, assets: Asset[], scale: number): Promise<Blob> {
  const orientation = project.widthMm >= project.heightMm ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'mm', format: [project.widthMm, project.heightMm] });
  for (let i = 0; i < project.pages.length; i++) {
    const canvas = await renderPageToCanvas(project, project.pages[i], assets, scale);
    const img = canvas.toDataURL('image/png');
    if (i > 0) doc.addPage([project.widthMm, project.heightMm], orientation);
    doc.addImage(img, 'PNG', 0, 0, project.widthMm, project.heightMm);
  }
  return doc.output('blob') as Blob;
}

export function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design';
}
