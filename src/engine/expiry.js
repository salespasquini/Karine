import { addMonths, diffDays } from './dates.js';
export function expiryOf(p) {
  const pao = p.openedAt && p.paoMonths ? addMonths(p.openedAt, p.paoMonths) : null;
  const all = [pao, p.expiresAt].filter(Boolean).sort();
  return all[0] || null;
}
export function expiryStatus(p, today) {
  const date = expiryOf(p); if (!date) return null;
  const days = diffDays(today, date);
  return { date, days, level: days < 0 ? 'vencido' : days <= 30 ? 'perto' : 'ok' };
}
export const LOW = 20;
export const missingInfo = (p) => p.status === 'em_uso' && p.category !== 'aparelhos' ? [!p.openedAt && 'data de abertura', !p.paoMonths && !p.expiresAt && 'validade'].filter(Boolean) : [];
