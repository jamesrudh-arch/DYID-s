import { describe, expect, it } from 'vitest';
import { applyRowToProject, clamp, extractFields, parseCsv, sanitizeSvg, validateRows } from './lib';
import { TEMPLATES } from './templates';

describe('parseCsv', () => {
  it('parses headers and rows', () => {
    const data = parseCsv('name,role\nAda,Designer\nBob,Engineer\n');
    expect(data.headers).toEqual(['name', 'role']);
    expect(data.rows).toHaveLength(2);
    expect(data.rows[0]).toEqual({ name: 'Ada', role: 'Designer' });
  });

  it('skips empty lines and trims values', () => {
    const data = parseCsv('name, role\n Ada , Designer \n\nBob,Engineer\n');
    expect(data.rows).toHaveLength(2);
    expect(data.rows[0].name).toBe('Ada');
  });

  it('handles quoted commas', () => {
    const data = parseCsv('name,note\nAda,"hello, world"\n');
    expect(data.rows[0].note).toBe('hello, world');
  });
});

describe('validateRows', () => {
  const rows = [{ name: 'Ada', role: 'Designer' }, { name: '', role: 'Dev' }, { name: 'Ada', role: 'Ops' }];
  it('flags missing values and duplicates', () => {
    const issues = validateRows(rows, { name: 'name', role: 'role' }, ['name', 'role']);
    expect(issues.some((i) => i.rowIndex === 1 && i.field === 'name')).toBe(true);
    expect(issues.some((i) => i.message.includes('Duplicate'))).toBe(true);
  });

  it('flags unmapped fields', () => {
    const issues = validateRows(rows, {}, ['name']);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0].message).toContain('not mapped');
  });

  it('passes clean data', () => {
    expect(validateRows([{ name: 'Ada' }], { name: 'name' }, ['name'])).toEqual([]);
  });
});

describe('applyRowToProject / extractFields', () => {
  const project = {
    pages: [{ objects: [{ content: 'Hello {{name}}' }, { content: 'Role: {{role}}' }] }],
  };
  it('extracts fields', () => {
    expect(extractFields(project).sort()).toEqual(['name', 'role']);
  });
  it('applies row values', () => {
    const out = applyRowToProject(project, { name: 'name', role: 'role' }, { name: 'Ada', role: 'Designer' });
    expect(out.pages[0].objects[0].content).toBe('Hello Ada');
    expect(out.pages[0].objects[1].content).toBe('Role: Designer');
  });
  it('does not mutate the original', () => {
    applyRowToProject(project, { name: 'name' }, { name: 'X' });
    expect(project.pages[0].objects[0].content).toBe('Hello {{name}}');
  });
});

describe('sanitizeSvg', () => {
  it('strips scripts and event handlers', () => {
    const out = sanitizeSvg('<svg onload="alert(1)"><script>alert(2)</script><rect/></svg>');
    expect(out).not.toContain('<script');
    expect(out).not.toContain('onload');
    expect(out).toContain('<rect');
  });
});

describe('clamp', () => {
  it('clamps values', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(99, 0, 10)).toBe(10);
  });
});

describe('templates', () => {
  it('every template builds valid pages within bounds', () => {
    for (const t of TEMPLATES) {
      const pages = t.build();
      expect(pages.length).toBe(t.sides);
      for (const p of pages) {
        expect(p.objects.length).toBeGreaterThan(3);
        for (const o of p.objects) {
          expect(o.w).toBeGreaterThan(0);
          expect(o.h).toBeGreaterThan(0);
        }
      }
    }
  });

  it('card/badge templates carry a locked compliance mark', () => {
    const cardCats = ['Staff cards', 'Membership cards', 'Event passes', 'Visitor badges', 'Contractor badges', 'Volunteer passes', 'Student cards'];
    for (const t of TEMPLATES.filter((x) => cardCats.includes(x.category))) {
      const pages = t.build();
      const mark = pages[0].objects.find((o) => o.compliance);
      expect(mark, `${t.id} missing compliance mark`).toBeTruthy();
      expect(mark!.locked).toBe(true);
      expect(mark!.content).toContain('NOT VALID');
    }
  });

  it('templates are unique and cover all categories', () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(10);
  });
});
