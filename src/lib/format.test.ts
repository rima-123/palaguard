import { describe, expect, it } from 'vitest';
import { dayLabel, hhmm, scale, temp, worstLevel } from './format';

describe('format', () => {
  it('formats temperatures with a real minus sign', () => {
    expect(temp(-2.04)).toBe('\u22122.0\u00b0C');
    expect(temp(1.25)).toBe('1.3\u00b0C');
    expect(temp(-0.04)).toBe('0.0\u00b0C');
  });
  it('extracts the clock time', () => {
    expect(hhmm('2026-12-18T17:28')).toBe('17:28');
    expect(hhmm(null)).toBe('');
  });
  it('labels calendar dates without time zone drift', () => {
    expect(dayLabel('2026-12-18', 'en')).toBe('Fri 18 Dec');
    expect(dayLabel('2027-01-01', 'hi')).toBe('शुक्र 1 जन');
  });
  it('picks the worst level', () => {
    expect(worstLevel(['none', 'high', 'watch'])).toBe('high');
    expect(worstLevel([])).toBe('none');
  });
  it('scales linearly and handles a flat domain', () => {
    expect(scale(5, 0, 10, 0, 100)).toBe(50);
    expect(scale(5, 5, 5, 0, 100)).toBe(50);
  });
});
