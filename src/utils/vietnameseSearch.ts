import { normalizePracticePhone } from '../shared/practiceKey';

export const normalizeSearchText = (str?: string | null): string =>
  String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();

export function matchAndScorePlayer(query: string, fullName?: string | null, phone?: string | null): number {
  const q = normalizeSearchText(query);
  const qDigits = normalizePracticePhone(query);
  if (!q && qDigits.length < 3) return 0;

  const normName = normalizeSearchText(fullName);
  if (q && normName) {
    const lastWord = normName.slice(normName.lastIndexOf(' ') + 1);
    if (lastWord.startsWith(q) || normName.startsWith(q)) return 4;
    if (normName.includes(q)) return ` ${normName}`.includes(` ${q}`) ? 3 : 2;
    const tokens = q.split(' ');
    if (tokens.length > 1 && tokens.every((t) => normName.includes(t))) return 1;
  }
  return qDigits.length >= 3 && normalizePracticePhone(phone).includes(qDigits) ? 1 : 0;
}
