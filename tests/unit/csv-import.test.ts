import { describe, expect, it } from 'vitest';
import { parseCsv } from '@/lib/csv/import';
import { csvTemplate } from '@/lib/csv/templates';

describe('parseCsv', () => {
  it('parses a simple csv', () => {
    const csv = 'a,b,c\n1,"x,y",3\n';
    const rows = parseCsv(csv);
    expect(rows).toEqual([{ a: '1', b: 'x,y', c: '3' }]);
  });

  it('handles escaped quotes', () => {
    const csv = 'name\n"He said ""hi"""\n';
    const rows = parseCsv(csv);
    expect(rows[0].name).toBe('He said "hi"');
  });

  it('produces csv templates with header + example row', () => {
    const t = csvTemplate('material_batches');
    const lines = t.split('\n').filter(Boolean);
    expect(lines.length).toBe(2);
    expect(lines[0].split(',').length).toBeGreaterThan(3);
  });
});
