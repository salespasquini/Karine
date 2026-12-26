import { addDays, diffDays, dow, parse } from '../engine/dates.js';
import { occurs } from '../engine/schedule.js';
import { pairHair, treatOf, TREATS } from './catalog.js';

export const PERIODS = ['acordar', 'banho', 'finalizacao', 'noite'];
// 1 = primeira vez que esse dia da semana aparece no mês
export const nthOf = (date) => Math.ceil(parse(date).getDate() / 7);
export const due = (s, date) => occurs(s, date, {}) && (!s.nth?.length || s.nth.includes(nthOf(date)));

// Rodízio: conta quantas vezes a etapa já caiu, para alternar os produtos em ordem
const EPOCH = '2024-01-01';
const turn = (s, date) => { const ds = [...s.days].sort((a, b) => (a || 7) - (b || 7)); return Math.floor(diffDays(EPOCH, date) / 7) * ds.length + ds.indexOf(dow(date)); };
export function pickHair(s, date, ctx) {
  const live = s.options.map((id) => ctx.byId[id]).filter((p) => p?.status === 'em_uso'), chosen = ctx.days?.[date]?.[s.id];
  return live.find((p) => p.id === chosen) || (s.rotate && live.length ? live[turn(s, date) % live.length] : live.find((p) => p.id === s.selected) || live[0]) || null;
}
export function hairDay(date, ctx) {
  const list = ctx.steps.filter((s) => due(s, date)), ids = new Set(list.filter((s) => s.options.some((o) => ctx.byId[o]?.status === 'em_uso')).map((s) => s.id));
  const all = list.filter((s) => !(s.skipWhen && ids.has(s.skipWhen))).map((s) => ({ ...s, product: pickHair(s, date, ctx) })).filter((s) => s.product);
  const main = new Set(all.filter((s) => !s.optional).map((s) => s.product.id));
  return all.filter((s) => !(s.optional && main.has(s.product.id))).sort((a, b) => PERIODS.indexOf(a.period) - PERIODS.indexOf(b.period) || a.order - b.order);
}
export const hairSteps = (date, period, ctx) => hairDay(date, ctx).filter((s) => s.period === period);

export const HTHEMES = {
  reconstrucao: { title: 'Dia de reconstrução', short: 'Reconstrução', l: 'R' }, nutricao: { title: 'Dia de nutrição', short: 'Nutrição', l: 'N' }, hidratacao: { title: 'Dia de hidratação', short: 'Hidratação', l: 'H' },
  brilho: { title: 'Dia de brilho', short: 'Brilho', l: 'B' }, detox: { title: 'Limpeza do couro cabeludo', short: 'Couro', l: 'C' },
  lavagem: { title: 'Dia de lavagem', short: 'Lavagem', l: '' }, leve: { title: 'Dia leve, sem shampoo', short: 'Leve', l: '' }, livre: { title: 'Sem cuidado programado', short: 'Livre', l: '' },
};
export const T_ORDER = ['reconstrucao', 'nutricao', 'hidratacao', 'brilho', 'detox'];
export const treatsOn = (date, ctx) => hairDay(date, ctx).filter((s) => !s.optional && treatOf(s.product) && s.group === 'tratamento');
export function hairTheme(date, ctx) {
  const d = hairDay(date, ctx).filter((s) => !s.optional), t = d.filter((s) => s.group === 'tratamento').map((s) => treatOf(s.product));
  return T_ORDER.find((k) => t.includes(k)) || (d.some((s) => s.product.category === 'shampoo') ? 'lavagem' : d.length ? 'leve' : 'livre');
}
export const isTreatDay = (t) => T_ORDER.includes(t);
export const nextTreats = (from, ctx, days = 35) => Array.from({ length: days }, (_, i) => addDays(from, i)).flatMap((date) => treatsOn(date, ctx).map((s) => ({ date, s, t: treatOf(s.product) })));

// Confere excesso de reconstrução e sobreposições nas próximas semanas
export const RECON_GAP = 14;
export function hairIssues(from, ctx, days = 42) {
  const seen = new Map(), put = (k, x, date) => { if (!seen.has(k)) seen.set(k, { ...x, dates: [] }); seen.get(k).dates.push(date); };
  let last = null;
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i), ps = hairDay(date, ctx).filter((s) => !s.optional && s.period !== 'acordar').map((s) => s.product);
    ps.forEach((a, x) => ps.slice(x + 1).forEach((b) => pairHair(a, b).forEach((r) => put([a.id, b.id, r.level].sort().join('|'), r, date))));
    const r = ps.find((p) => treatOf(p) === 'reconstrucao');
    if (r) { if (last && diffDays(last.date, date) < RECON_GAP) put('recon', { level: 'evitar', a: last.p, b: r, why: `Reconstruções com ${diffDays(last.date, date)} dias de intervalo. Dê pelo menos ${RECON_GAP}, porque o excesso de proteína endurece e quebra o fio.`, recon: true }, date); last = { date, p: r }; }
  }
  return [...seen.values()].sort((a, b) => (b.level === 'evitar') - (a.level === 'evitar'));
}
export const planCount = (from, days, ctx) => { const m = Object.fromEntries(Object.keys(TREATS).map((k) => [k, 0])); for (const x of nextTreats(from, ctx, days)) m[x.t]++; return m; };
const ORD = ['', '1º', '2º', '3º', '4º', '5º'];
export const nthText = (s) => s.nth?.length ? `${s.nth.map((n) => ORD[n]).join(' e ')} do mês` : '';
