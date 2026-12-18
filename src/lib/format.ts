import type { Lang, Level } from './types';

/** "2026-12-18T17:28" to "17:28" */
export const hhmm = (t: string | null | undefined): string => (t ? t.slice(11, 16) : '');

/** Temperature with one decimal and a real minus sign. */
export function temp(c: number): string {
  const v = Math.round(c * 10) / 10;
  const s = Math.abs(v).toFixed(1);
  return `${v < 0 ? '\u2212' : ''}${s}\u00b0C`;
}

const DAYS: Record<Lang, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
};
const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  hi: ['जन', 'फ़र', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'],
};

/** "2026-12-18" to "Fri 18 Dec". Parsed as a plain calendar date, no time zone shift. */
export function dayLabel(date: string, lang: Lang): string {
  const [y, m, d] = date.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[lang][dow]} ${d} ${MONTHS[lang][m - 1]}`;
}

export const LEVEL_ORDER: Level[] = ['none', 'watch', 'high', 'severe'];

export function worstLevel(levels: Level[]): Level {
  return levels.reduce<Level>((w, l) => (LEVEL_ORDER.indexOf(l) > LEVEL_ORDER.indexOf(w) ? l : w), 'none');
}

/** Map a value into SVG pixel space. */
export function scale(v: number, d0: number, d1: number, r0: number, r1: number): number {
  if (d1 === d0) return (r0 + r1) / 2;
  return r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
}
