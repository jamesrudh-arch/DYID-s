export type ObjType = 'text' | 'image' | 'shape' | 'line' | 'qr';

export interface DesignObject {
  id: string;
  type: ObjType;
  name: string;
  x: number; y: number; w: number; h: number;
  rotation: number; // degrees
  locked: boolean;
  visible: boolean;
  /** Non-removable compliance mark (SAMPLE · NOT VALID). */
  compliance?: boolean;
  content: string; // text content, asset id (image), qr payload, or shape label
  style: {
    fontSize: number;
    fontFamily: string;
    fontWeight: number;
    color: string;
    textAlign: 'left' | 'center' | 'right';
    lineHeight: number;
    fill: string;
    stroke: string;
    strokeWidth: number;
    opacity: number;
    radius: number;
    shapeKind: 'rect' | 'roundRect' | 'circle' | 'pill';
  };
}

export interface Page {
  id: string;
  name: string;
  background: string; // css color or gradient string handled by renderer
  backgroundKind: 'color' | 'gradient';
  gradientTo: string;
  objects: DesignObject[];
}

export interface Project {
  id: string;
  title: string;
  category: string;
  templateId: string | null;
  widthMm: number;
  heightMm: number;
  orientation: 'landscape' | 'portrait';
  pages: Page[];
  createdAt: number;
  updatedAt: number;
  archived: boolean;
  favourite: boolean;
  status: 'draft' | 'ready';
}

export interface Asset {
  id: string;
  name: string;
  kind: 'image' | 'logo';
  dataUrl: string;
  mime: string;
  size: number;
  width: number;
  height: number;
  createdAt: number;
}

export interface BrandKit {
  orgName: string;
  logoAssetId: string | null;
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  fontFamily: string;
}

export interface ExportRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  format: 'png' | 'pdf' | 'zip';
  fileName: string;
  sizeBytes: number;
  pages: number;
  createdAt: number;
  /** Snapshot so files can be re-generated / re-downloaded later. */
  snapshot: Project;
  scale: number;
}

export interface TemplateDef {
  id: string;
  name: string;
  category: string;
  description: string;
  widthMm: number;
  heightMm: number;
  orientation: 'landscape' | 'portrait';
  sides: 1 | 2;
  tags: string[];
  palette: [string, string]; // for thumbnail art
  build: () => Page[];
}

export interface Settings {
  displayName: string;
  defaultExportScale: number; // 1,2,3
  units: 'mm' | 'px';
  reduceMotion: boolean;
}

export const CATEGORIES = [
  'Staff cards', 'Membership cards', 'Event passes', 'Visitor badges',
  'Certificates', 'Student cards', 'Contractor badges', 'Volunteer passes',
] as const;

export const MM_TO_PX = 96 / 25.4; // design units are CSS px at 96dpi
export const px = (mm: number) => Math.round(mm * MM_TO_PX);
