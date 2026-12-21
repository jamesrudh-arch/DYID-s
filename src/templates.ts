import { DesignObject, Page, TemplateDef, px } from './types';
import { uid } from './lib';

let n = 0;
const id = () => `o${++n}_${uid().slice(0, 4)}`;

const DEFAULT_STYLE: DesignObject['style'] = {
  fontSize: 12, fontFamily: 'system-ui, sans-serif', fontWeight: 400,
  color: '#17212b', textAlign: 'left', lineHeight: 1.25,
  fill: '#ffffff', stroke: '#00000000', strokeWidth: 0, opacity: 1,
  radius: 8, shapeKind: 'roundRect',
};

function base(partial: Omit<Partial<DesignObject>, 'style'> & Pick<DesignObject, 'type' | 'x' | 'y' | 'w' | 'h'> & { style?: Partial<DesignObject['style']> }): DesignObject {
  const { style, ...rest } = partial;
  return {
    id: id(), name: partial.type, rotation: 0, locked: false, visible: true,
    content: '', compliance: false,
    ...rest,
    style: { ...DEFAULT_STYLE, ...(style ?? {}) },
  } as DesignObject;
}

export const T = (content: string, x: number, y: number, w: number, h: number, style: Partial<DesignObject['style']> = {}, extra: Partial<DesignObject> = {}) =>
  base({ type: 'text', content, x, y, w, h, name: 'Text', style, ...extra });

export const S = (x: number, y: number, w: number, h: number, style: Partial<DesignObject['style']> = {}, extra: Partial<DesignObject> = {}) =>
  base({ type: 'shape', x, y, w, h, name: 'Shape', style, ...extra });

export const L = (x: number, y: number, w: number, style: Partial<DesignObject['style']> = {}) =>
  base({ type: 'line', x, y, w, h: 2, name: 'Divider', style: { fill: '#cbd5e1', ...style } });

export const QR = (x: number, y: number, size: number, payload = 'https://example.org/verify') =>
  base({ type: 'qr', content: payload, x, y, w: size, h: size, name: 'Internal QR' });

/** Locked, non-removable compliance mark required on card/badge templates. */
export const complianceMark = (w: number, h: number) =>
  T('SAMPLE · NOT VALID', 10, h - 22, w - 20, 14, {
    fontSize: 9, fontWeight: 800, color: '#fbbf24', textAlign: 'center',
  }, { locked: true, compliance: true, name: 'Compliance mark (locked)' });

const page = (name: string, background: string, objects: DesignObject[], kind: 'color' | 'gradient' = 'gradient', gradientTo = '#237a80'): Page => ({
  id: uid(), name, background, backgroundKind: kind, gradientTo, objects,
});

const CR_W = px(85.6), CR_H = px(53.98); // 323 x 204
const BD_W = px(55), BD_H = px(85.6);    // portrait badge 208 x 323
const A4_W = px(297), A4_H = px(210);    // 1122 x 794

function staffCard(): Page[] {
  return [
    page('Front', '#102a43', [
      S(0, 0, CR_W, CR_H, { fill: '#102a43', shapeKind: 'rect', radius: 0 }),
      S(0, 0, CR_W, 34, { fill: '#2563eb', shapeKind: 'rect', radius: 0 }),
      T('NORTHSTAR ORGANISATION', 14, 10, 220, 16, { fontSize: 11, fontWeight: 800, color: '#ffffff' }),
      T('STAFF', 250, 10, 60, 16, { fontSize: 10, fontWeight: 700, color: '#bfdbfe', textAlign: 'right' }),
      S(CR_W - 86, 48, 70, 92, { fill: '#dbe7ef', shapeKind: 'roundRect', radius: 6 }),
      T('PHOTO', CR_W - 86, 88, 70, 16, { fontSize: 10, color: '#64748b', textAlign: 'center', fontWeight: 700 }),
      T('{{name}}', 14, 52, 210, 24, { fontSize: 19, fontWeight: 800, color: '#ffffff' }),
      T('{{role}}', 14, 78, 210, 16, { fontSize: 11, color: '#93c5fd' }),
      L(14, 100, 120, { fill: '#2563eb' }),
      T('ID  {{staffId}}', 14, 108, 210, 14, { fontSize: 10, color: '#cbd5e1' }),
      T('Valid  {{validUntil}}', 14, 124, 210, 14, { fontSize: 10, color: '#cbd5e1' }),
      QR(CR_W - 80, 146, 44),
      complianceMark(CR_W, CR_H),
    ]),
    page('Back', '#ffffff', [
      S(0, 0, CR_W, CR_H, { fill: '#f8fafc', shapeKind: 'rect', radius: 0 }),
      T('Organisation-issued credential', 14, 14, CR_W - 28, 18, { fontSize: 12, fontWeight: 800, color: '#102a43' }),
      T('This card identifies the holder as a member of staff of Northstar Organisation. If found, please return it to the organisation office. This is an internal credential only — it is not a government identity document.', 14, 38, CR_W - 28, 60, { fontSize: 9, color: '#475569', lineHeight: 1.5 }),
      T('{{name}}  ·  {{staffId}}', 14, 110, CR_W - 28, 14, { fontSize: 10, color: '#334155' }),
      T('Internal use only', 14, 130, CR_W - 28, 14, { fontSize: 9, color: '#94a3b8' }),
    ], 'color'),
  ];
}

function membershipCard(): Page[] {
  return [
    page('Front', '#237a80', [
      S(0, 0, CR_W, CR_H, { fill: '#237a80', shapeKind: 'rect', radius: 0 }),
      S(0, CR_H - 46, CR_W, 46, { fill: '#ffffff', shapeKind: 'rect', radius: 0 }),
      T('MEMBER', 14, 12, 120, 14, { fontSize: 10, fontWeight: 800, color: '#99f6e4' }),
      T('{{name}}', 14, 30, 200, 24, { fontSize: 19, fontWeight: 800, color: '#ffffff' }),
      T('{{memberSince}}', 14, 58, 200, 14, { fontSize: 10, color: '#ccfbf1' }),
      T('No. {{memberNo}}', 14, CR_H - 36, 160, 14, { fontSize: 11, fontWeight: 700, color: '#134e4a' }),
      T('{{tier}}', 200, CR_H - 36, 110, 14, { fontSize: 11, fontWeight: 800, color: '#237a80', textAlign: 'right' }),
      complianceMark(CR_W, CR_H),
    ], 'color'),
  ];
}

function eventPass(): Page[] {
  return [
    page('Front', '#f59e0b', [
      S(0, 0, CR_W, CR_H, { fill: '#fff7ed', shapeKind: 'rect', radius: 0 }),
      S(0, 0, 10, CR_H, { fill: '#f59e0b', shapeKind: 'rect', radius: 0 }),
      T('CREATOR SUMMIT 2026', 22, 12, 260, 16, { fontSize: 12, fontWeight: 800, color: '#92400e' }),
      T('GENERAL ACCESS', 22, 30, 260, 22, { fontSize: 17, fontWeight: 800, color: '#17212b' }),
      T('{{name}}', 22, 62, 240, 20, { fontSize: 15, fontWeight: 700, color: '#334155' }),
      T('{{ticketType}}  ·  {{date}}', 22, 86, 240, 14, { fontSize: 10, color: '#78716c' }),
      QR(22, 110, 52),
      T('Scan at entry', 84, 128, 120, 14, { fontSize: 10, color: '#78716c' }),
      S(CR_W - 92, 14, 78, 78, { fill: '#fef3c7', shapeKind: 'roundRect', radius: 8 }),
      T('PASS', CR_W - 92, 48, 78, 16, { fontSize: 12, fontWeight: 800, color: '#b45309', textAlign: 'center' }),
      complianceMark(CR_W, CR_H),
    ], 'color'),
  ];
}

function visitorBadge(): Page[] {
  return [
    page('Front', '#2563eb', [
      S(0, 0, BD_W, BD_H, { fill: '#1e3a8a', shapeKind: 'rect', radius: 0 }),
      S(14, 14, BD_W - 28, 10, { fill: '#fbbf24', shapeKind: 'pill' }),
      T('VISITOR', 14, 34, BD_W - 28, 20, { fontSize: 16, fontWeight: 800, color: '#ffffff', textAlign: 'center' }),
      S(44, 62, BD_W - 88, 96, { fill: '#dbeafe', shapeKind: 'roundRect', radius: 8 }),
      T('PHOTO', 44, 104, BD_W - 88, 14, { fontSize: 10, fontWeight: 700, color: '#64748b', textAlign: 'center' }),
      T('{{name}}', 10, 168, BD_W - 20, 20, { fontSize: 14, fontWeight: 800, color: '#ffffff', textAlign: 'center' }),
      T('{{host}}', 10, 190, BD_W - 20, 14, { fontSize: 10, color: '#bfdbfe', textAlign: 'center' }),
      T('{{date}}', 10, 208, BD_W - 20, 14, { fontSize: 10, color: '#bfdbfe', textAlign: 'center' }),
      QR(BD_W / 2 - 26, 232, 52),
      complianceMark(BD_W, BD_H),
    ]),
  ];
}

function certificate(): Page[] {
  return [
    page('Certificate', '#ffffff', [
      S(0, 0, A4_W, A4_H, { fill: '#ffffff', shapeKind: 'rect', radius: 0 }),
      S(28, 28, A4_W - 56, A4_H - 56, { fill: '#ffffff00', stroke: '#102a43', strokeWidth: 3, shapeKind: 'rect', radius: 0 }),
      S(40, 40, A4_W - 80, A4_H - 80, { fill: '#ffffff00', stroke: '#237a80', strokeWidth: 1, shapeKind: 'rect', radius: 0 }),
      T('CERTIFICATE OF COMPLETION', 100, 130, A4_W - 200, 40, { fontSize: 34, fontWeight: 800, color: '#102a43', textAlign: 'center' }),
      L(A4_W / 2 - 120, 190, 240, { fill: '#237a80' }),
      T('This certificate is proudly presented to', 200, 230, A4_W - 400, 24, { fontSize: 16, color: '#647383', textAlign: 'center' }),
      T('{{name}}', 200, 268, A4_W - 400, 48, { fontSize: 36, fontWeight: 800, color: '#237a80', textAlign: 'center' }),
      T('for successfully completing {{course}}', 200, 330, A4_W - 400, 24, { fontSize: 16, color: '#334155', textAlign: 'center' }),
      T('Awarded on {{date}}  ·  Certificate No. {{certNo}}', 200, 380, A4_W - 400, 20, { fontSize: 13, color: '#647383', textAlign: 'center' }),
      T('Northstar Organisation', 120, 560, 320, 20, { fontSize: 14, fontWeight: 700, color: '#102a43', textAlign: 'center' }),
      L(180, 600, 200, { fill: '#94a3b8' }),
      T('Director', 120, 610, 320, 16, { fontSize: 11, color: '#94a3b8', textAlign: 'center' }),
      T('Sample design — not an official record', 300, A4_H - 70, A4_W - 600, 16, { fontSize: 11, color: '#b45309', textAlign: 'center', fontWeight: 700 }),
    ], 'color'),
  ];
}

function studentCard(): Page[] {
  return [
    page('Front', '#7c3aed', [
      S(0, 0, CR_W, CR_H, { fill: '#4c1d95', shapeKind: 'rect', radius: 0 }),
      S(0, 0, CR_W, 30, { fill: '#7c3aed', shapeKind: 'rect', radius: 0 }),
      T('NORTHSTAR SCHOOL', 14, 8, 220, 14, { fontSize: 11, fontWeight: 800, color: '#ffffff' }),
      T('STUDENT', 250, 8, 60, 14, { fontSize: 10, fontWeight: 700, color: '#ddd6fe', textAlign: 'right' }),
      S(14, 44, 62, 80, { fill: '#ede9fe', shapeKind: 'roundRect', radius: 6 }),
      T('PHOTO', 14, 80, 62, 14, { fontSize: 9, fontWeight: 700, color: '#6d28d9', textAlign: 'center' }),
      T('{{name}}', 88, 48, 220, 22, { fontSize: 17, fontWeight: 800, color: '#ffffff' }),
      T('Class  {{class}}', 88, 74, 220, 14, { fontSize: 11, color: '#c4b5fd' }),
      T('ID  {{studentId}}', 88, 92, 220, 14, { fontSize: 10, color: '#ddd6fe' }),
      T('Year  {{year}}', 88, 108, 220, 14, { fontSize: 10, color: '#ddd6fe' }),
      complianceMark(CR_W, CR_H),
    ]),
  ];
}

function contractorBadge(): Page[] {
  return [
    page('Front', '#0f766e', [
      S(0, 0, BD_W, BD_H, { fill: '#134e4a', shapeKind: 'rect', radius: 0 }),
      S(14, 14, BD_W - 28, 10, { fill: '#f97316', shapeKind: 'pill' }),
      T('CONTRACTOR', 10, 34, BD_W - 20, 18, { fontSize: 14, fontWeight: 800, color: '#ffffff', textAlign: 'center' }),
      S(44, 60, BD_W - 88, 96, { fill: '#ccfbf1', shapeKind: 'roundRect', radius: 8 }),
      T('PHOTO', 44, 102, BD_W - 88, 14, { fontSize: 10, fontWeight: 700, color: '#0f766e', textAlign: 'center' }),
      T('{{name}}', 10, 166, BD_W - 20, 20, { fontSize: 14, fontWeight: 800, color: '#ffffff', textAlign: 'center' }),
      T('{{company}}', 10, 188, BD_W - 20, 14, { fontSize: 10, color: '#99f6e4', textAlign: 'center' }),
      T('Zone  {{zone}}', 10, 206, BD_W - 20, 14, { fontSize: 10, color: '#99f6e4', textAlign: 'center' }),
      T('Escort required', 10, 224, BD_W - 20, 14, { fontSize: 9, fontWeight: 700, color: '#fdba74', textAlign: 'center' }),
      complianceMark(BD_W, BD_H),
    ]),
  ];
}

function volunteerPass(): Page[] {
  return [
    page('Front', '#059669', [
      S(0, 0, CR_W, CR_H, { fill: '#ecfdf5', shapeKind: 'rect', radius: 0 }),
      S(0, 0, CR_W, 38, { fill: '#059669', shapeKind: 'rect', radius: 0 }),
      T('VOLUNTEER', 14, 11, 200, 16, { fontSize: 13, fontWeight: 800, color: '#ffffff' }),
      T('{{event}}', 200, 11, CR_W - 214, 16, { fontSize: 10, color: '#a7f3d0', textAlign: 'right' }),
      T('{{name}}', 14, 52, 220, 24, { fontSize: 19, fontWeight: 800, color: '#064e3b' }),
      T('Role:  {{role}}', 14, 80, 220, 14, { fontSize: 11, color: '#047857' }),
      T('Shift:  {{shift}}', 14, 98, 220, 14, { fontSize: 11, color: '#047857' }),
      QR(CR_W - 70, 52, 56),
      T('Thank you for volunteering!', 14, 126, 220, 14, { fontSize: 10, color: '#6b7280' }),
      complianceMark(CR_W, CR_H),
    ], 'color'),
  ];
}

function conferenceBadge(): Page[] {
  return [
    page('Front', '#db2777', [
      S(0, 0, BD_W, BD_H, { fill: '#fdf2f8', shapeKind: 'rect', radius: 0 }),
      S(0, 0, BD_W, 64, { fill: '#db2777', shapeKind: 'rect', radius: 0 }),
      T('DESIGN CONF', 10, 12, BD_W - 20, 18, { fontSize: 15, fontWeight: 800, color: '#ffffff', textAlign: 'center' }),
      T('2026', 10, 32, BD_W - 20, 14, { fontSize: 11, color: '#fbcfe8', textAlign: 'center' }),
      S(54, 78, BD_W - 108, 96, { fill: '#fce7f3', shapeKind: 'circle' }),
      T('{{initials}}', 54, 116, BD_W - 108, 20, { fontSize: 16, fontWeight: 800, color: '#9d174d', textAlign: 'center' }),
      T('{{name}}', 10, 186, BD_W - 20, 20, { fontSize: 14, fontWeight: 800, color: '#831843', textAlign: 'center' }),
      T('{{company}}', 10, 208, BD_W - 20, 14, { fontSize: 10, color: '#be185d', textAlign: 'center' }),
      T('{{ticketType}}', 10, 226, BD_W - 20, 14, { fontSize: 10, fontWeight: 700, color: '#9d174d', textAlign: 'center' }),
      complianceMark(BD_W, BD_H),
    ], 'color'),
  ];
}

function workshopCertificate(): Page[] {
  return [
    page('Certificate', '#ffffff', [
      S(0, 0, A4_W, A4_H, { fill: '#ffffff', shapeKind: 'rect', radius: 0 }),
      S(0, 0, A4_W, 14, { fill: '#102a43', shapeKind: 'rect', radius: 0 }),
      S(0, A4_H - 14, A4_W, 14, { fill: '#237a80', shapeKind: 'rect', radius: 0 }),
      T('WORKSHOP ATTENDANCE', 100, 120, A4_W - 200, 36, { fontSize: 30, fontWeight: 800, color: '#102a43', textAlign: 'center' }),
      T('This confirms that', 200, 200, A4_W - 400, 22, { fontSize: 15, color: '#647383', textAlign: 'center' }),
      T('{{name}}', 200, 232, A4_W - 400, 44, { fontSize: 34, fontWeight: 800, color: '#102a43', textAlign: 'center' }),
      T('attended the workshop “{{course}}” on {{date}}.', 200, 292, A4_W - 400, 22, { fontSize: 15, color: '#334155', textAlign: 'center' }),
      T('Facilitator: {{facilitator}}', 200, 340, A4_W - 400, 20, { fontSize: 13, color: '#647383', textAlign: 'center' }),
      T('Sample design — not an official record', 300, A4_H - 70, A4_W - 600, 16, { fontSize: 11, color: '#b45309', textAlign: 'center', fontWeight: 700 }),
    ], 'color'),
  ];
}

function teamCard(): Page[] {
  return [
    page('Front', '#0ea5e9', [
      S(0, 0, CR_W, CR_H, { fill: '#082f49', shapeKind: 'rect', radius: 0 }),
      S(CR_W - 110, 0, 110, CR_H, { fill: '#0ea5e9', shapeKind: 'rect', radius: 0 }),
      T('TEAM MEMBER', 14, 14, 180, 16, { fontSize: 12, fontWeight: 800, color: '#7dd3fc' }),
      T('{{name}}', 14, 36, 190, 24, { fontSize: 18, fontWeight: 800, color: '#ffffff' }),
      T('{{role}}', 14, 64, 190, 14, { fontSize: 11, color: '#bae6fd' }),
      T('{{email}}', 14, 84, 190, 14, { fontSize: 10, color: '#e0f2fe' }),
      T('{{phone}}', 14, 100, 190, 14, { fontSize: 10, color: '#e0f2fe' }),
      QR(CR_W - 92, CR_H - 66, 52),
      complianceMark(CR_W, CR_H),
    ]),
  ];
}

function guestPass(): Page[] {
  return [
    page('Front', '#eab308', [
      S(0, 0, CR_W, CR_H, { fill: '#fefce8', shapeKind: 'rect', radius: 0 }),
      S(0, 0, CR_W, 8, { fill: '#eab308', shapeKind: 'rect', radius: 0 }),
      T('GUEST PASS', 14, 16, 200, 18, { fontSize: 14, fontWeight: 800, color: '#713f12' }),
      T('{{name}}', 14, 42, 220, 22, { fontSize: 17, fontWeight: 800, color: '#422006' }),
      T('Guest of  {{host}}', 14, 68, 220, 14, { fontSize: 11, color: '#854d0e' }),
      T('{{date}}  ·  {{area}}', 14, 86, 220, 14, { fontSize: 11, color: '#854d0e' }),
      S(14, 112, 120, 26, { fill: '#fde68a', shapeKind: 'pill' }),
      T('DAY PASS', 14, 118, 120, 14, { fontSize: 10, fontWeight: 800, color: '#713f12', textAlign: 'center' }),
      QR(CR_W - 70, 100, 56),
      complianceMark(CR_W, CR_H),
    ], 'color'),
  ];
}

export const TEMPLATES: TemplateDef[] = [
  { id: 'staff-card', name: 'Organisation staff card', category: 'Staff cards', description: 'Front and back internal staff credential with photo, role and ID number.', widthMm: 85.6, heightMm: 53.98, orientation: 'landscape', sides: 2, tags: ['staff', 'employee', 'access'], palette: ['#102a43', '#2563eb'], build: staffCard },
  { id: 'team-card', name: 'Team member card', category: 'Staff cards', description: 'Contact card for team members with role, email and phone.', widthMm: 85.6, heightMm: 53.98, orientation: 'landscape', sides: 1, tags: ['team', 'contact', 'staff'], palette: ['#082f49', '#0ea5e9'], build: teamCard },
  { id: 'membership-card', name: 'Membership card', category: 'Membership cards', description: 'Club and association membership card with tier and member number.', widthMm: 85.6, heightMm: 53.98, orientation: 'landscape', sides: 1, tags: ['member', 'club', 'association'], palette: ['#237a80', '#99f6e4'], build: membershipCard },
  { id: 'event-pass', name: 'Event access pass', category: 'Event passes', description: 'Ticket-style pass with QR entry code for events and summits.', widthMm: 85.6, heightMm: 53.98, orientation: 'landscape', sides: 1, tags: ['event', 'ticket', 'access'], palette: ['#f59e0b', '#fff7ed'], build: eventPass },
  { id: 'guest-pass', name: 'Guest day pass', category: 'Event passes', description: 'Day pass for guests, with host and area fields.', widthMm: 85.6, heightMm: 53.98, orientation: 'landscape', sides: 1, tags: ['guest', 'day pass', 'visitor'], palette: ['#eab308', '#fefce8'], build: guestPass },
  { id: 'visitor-badge', name: 'Visitor badge', category: 'Visitor badges', description: 'Portrait visitor badge with photo, host and date.', widthMm: 55, heightMm: 85.6, orientation: 'portrait', sides: 1, tags: ['visitor', 'badge', 'portrait'], palette: ['#1e3a8a', '#2563eb'], build: visitorBadge },
  { id: 'contractor-badge', name: 'Contractor badge', category: 'Contractor badges', description: 'Portrait contractor badge with company, zone and escort note.', widthMm: 55, heightMm: 85.6, orientation: 'portrait', sides: 1, tags: ['contractor', 'badge', 'portrait'], palette: ['#134e4a', '#0f766e'], build: contractorBadge },
  { id: 'conference-badge', name: 'Conference badge', category: 'Event passes', description: 'Portrait conference badge with initials monogram and ticket type.', widthMm: 55, heightMm: 85.6, orientation: 'portrait', sides: 1, tags: ['conference', 'badge', 'portrait'], palette: ['#db2777', '#fdf2f8'], build: conferenceBadge },
  { id: 'volunteer-pass', name: 'Volunteer pass', category: 'Volunteer passes', description: 'Volunteer credential with role, shift and QR check-in.', widthMm: 85.6, heightMm: 53.98, orientation: 'landscape', sides: 1, tags: ['volunteer', 'event', 'shift'], palette: ['#059669', '#ecfdf5'], build: volunteerPass },
  { id: 'student-card', name: 'Student card', category: 'Student cards', description: 'Internal student card with class, ID and year.', widthMm: 85.6, heightMm: 53.98, orientation: 'landscape', sides: 1, tags: ['student', 'school', 'class'], palette: ['#4c1d95', '#7c3aed'], build: studentCard },
  { id: 'certificate', name: 'Certificate of completion', category: 'Certificates', description: 'A4 landscape certificate with framed border and signature line.', widthMm: 297, heightMm: 210, orientation: 'landscape', sides: 1, tags: ['certificate', 'a4', 'completion'], palette: ['#102a43', '#237a80'], build: certificate },
  { id: 'workshop-certificate', name: 'Workshop attendance certificate', category: 'Certificates', description: 'A4 landscape attendance certificate for workshops and training.', widthMm: 297, heightMm: 210, orientation: 'landscape', sides: 1, tags: ['certificate', 'workshop', 'a4'], palette: ['#102a43', '#237a80'], build: workshopCertificate },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id);
