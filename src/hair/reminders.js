import { addDays, diffDays, iso, dow, listPt, fmtFull, DAYS } from '../engine/dates.js';
import { expiryStatus, missingInfo, LOW } from '../engine/expiry.js';
import { dayProgress } from '../engine/stats.js';
import { hairDay, hairTheme, HTHEMES, isTreatDay, treatsOn, PERIODS } from './schedule.js';
import { HPERIODS } from './catalog.js';

export const DEFAULT_HAIR_REMINDERS = {
  tratamento: { on: true, time: '18:00' }, banho: { on: false, time: '19:00' }, noturno: { on: false, time: '22:00' },
  foto: { on: true, time: '10:00', every: 30 }, validade: { on: true, time: '10:00', before: 30 }, reposicao: { on: true, time: '10:00' },
};
const hm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const missingHair = (p) => [...missingInfo(p), ...(p.status === 'em_uso' && /não informad/i.test(p.brand) ? ['marca'] : [])];
export const treatNames = (date, ctx) => listPt(treatsOn(date, ctx).map((s) => s.product.name));

export function hairPending(now, { ctx, logs, snaps, lastPhoto, reminders: r }) {
  const today = iso(now), t = hm(now), out = [], pr = dayProgress(today, logs, ctx, snaps[today]), th = hairTheme(today, ctx), done = new Set(logs.filter((l) => l.date === today).map((l) => l.stepId));
  const left = treatsOn(today, ctx).filter((s) => !done.has(s.id));
  if (r.tratamento.on && t >= r.tratamento.time && isTreatDay(th) && left.length) out.push({ id: 'h-trat', kind: 'h-routine', title: HTHEMES[th].title, text: listPt(left.map((s) => s.product.name)) });
  if (r.banho.on && t >= r.banho.time && pr.banho.done < pr.banho.total) out.push({ id: 'h-banho', kind: 'h-routine', title: 'Cabelo no banho', text: `${pr.banho.total - pr.banho.done} etapas` });
  if (r.noturno.on && t >= r.noturno.time && pr.noite.done < pr.noite.total) out.push({ id: 'h-noite', kind: 'h-routine', title: 'Cuidado noturno do cabelo', text: listPt(hairDay(today, ctx).filter((s) => s.period === 'noite').map((s) => s.product.name)) });
  for (const p of ctx.products) {
    if (p.status !== 'em_uso') continue; const e = expiryStatus(p, today);
    if (r.validade.on && e && e.days <= r.validade.before) out.push({ id: 'hv' + p.id, kind: 'h-product', product: p.id, title: p.name, text: e.days < 0 ? `Venceu em ${fmtFull(e.date)}` : `Vence em ${e.days} ${e.days === 1 ? 'dia' : 'dias'}` });
    if (r.reposicao.on && p.remaining != null && p.remaining <= LOW) out.push({ id: 'hr' + p.id, kind: 'h-product', product: p.id, title: p.name, text: `Acabando: cerca de ${p.remaining}%` });
  }
  if (r.foto.on && ctx.products.length && (!lastPhoto || diffDays(lastPhoto, today) >= r.foto.every)) out.push({ id: 'h-foto', kind: 'h-photo', title: 'Foto do cabelo', text: lastPhoto ? `A última foi há ${diffDays(lastPhoto, today)} dias` : 'Registre a primeira para comparar depois' });
  const miss = ctx.products.filter((p) => missingHair(p).length);
  if (miss.length) out.push({ id: 'h-info', kind: 'h-missing', title: 'Dados dos produtos de cabelo', text: `Faltam em ${miss.length} produtos` });
  return out;
}
// Próximo bloco do dia que ainda tem etapas
export function nextHair(now, { ctx, logs, snaps }) {
  const today = iso(now), pr = dayProgress(today, logs, ctx, snaps[today]), h = now.getHours();
  const p = PERIODS.find((k) => pr[k].done < pr[k].total && !(k === 'acordar' && h >= 14));
  if (p) return { period: p, date: today, text: HPERIODS[p] };
  for (let i = 1; i < 8; i++) { const d = addDays(today, i), f = hairDay(d, ctx).find((s) => !s.optional); if (f) return { period: f.period, date: d, text: HPERIODS[f.period] }; }
  return null;
}
export function hairUpcoming(now, { ctx, lastPhoto, reminders: r }, days = 14) {
  const today = iso(now), out = [], at = (d, t) => { const [y, m, dd] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number); return new Date(y, m - 1, dd, h, mi); };
  const add = (d, t, title, body) => { const w = at(d, t); if (w > now) out.push({ at: w, title, body }); };
  if (!ctx.products.length) return out;
  for (let i = 0; i < days; i++) {
    const d = addDays(today, i), th = hairTheme(d, ctx), day = hairDay(d, ctx).filter((s) => !s.optional);
    if (r.tratamento.on && isTreatDay(th)) add(d, r.tratamento.time, `Cabelo: ${HTHEMES[th].title.toLowerCase()}`, treatNames(d, ctx));
    if (r.banho.on && day.some((s) => s.period === 'banho')) add(d, r.banho.time, 'Cabelo no banho', listPt(day.filter((s) => s.period === 'banho').map((s) => s.product.name)));
    if (r.noturno.on && day.some((s) => s.period === 'noite')) add(d, r.noturno.time, 'Cuidado noturno do cabelo', listPt(day.filter((s) => s.period === 'noite').map((s) => s.product.name)));
  }
  if (r.foto.on) { let d = lastPhoto ? addDays(lastPhoto, r.foto.every) : today; if (d < today) d = today; add(at(d, r.foto.time) > now ? d : addDays(d, 1), r.foto.time, 'Foto do cabelo', 'Mesma luz, mesmo ângulo.'); }
  for (const p of ctx.products) {
    if (p.status !== 'em_uso') continue; const e = expiryStatus(p, today);
    if (r.validade.on && e && e.days >= 0) add(e.days > r.validade.before ? addDays(e.date, -r.validade.before) : addDays(today, 1), r.validade.time, 'Validade chegando', `${p.name} vence em ${fmtFull(e.date)}.`);
    if (r.reposicao.on && p.remaining != null && p.remaining <= LOW) add(addDays(today, 1), r.reposicao.time, 'Hora de repor', `${p.name} está acabando.`);
  }
  return out;
}
// Eventos para o Calendário do iPhone: semanais, e mensais para o que cai só uma vez no mês
export function hairEvents(now, { ctx, lastPhoto, reminders: r }) {
  const today = iso(now), out = [], BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], weekly = { ...ctx, steps: ctx.steps.filter((s) => !s.nth?.length), days: {} };
  const add = (uid, date, time, title, desc, rule) => out.push([uid, date, time, title, desc, rule]);
  if (!ctx.products.length) return out;
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i), th = hairTheme(d, weekly), day = hairDay(d, weekly).filter((s) => !s.optional), wk = `FREQ=WEEKLY;BYDAY=${BY[dow(d)]}`;
    if (r.tratamento.on && isTreatDay(th)) add('cabelo-' + BY[dow(d)], d, r.tratamento.time, `Cabelo: ${HTHEMES[th].title.toLowerCase()}`, 'Abra o app para ver os produtos de hoje.', wk);
    if (r.banho.on && day.some((s) => s.period === 'banho')) add('cabelo-banho-' + BY[dow(d)], d, r.banho.time, 'Cabelo no banho', 'Abra o app e siga as etapas.', wk);
    if (r.noturno.on && day.some((s) => s.period === 'noite')) add('cabelo-noite-' + BY[dow(d)], d, r.noturno.time, 'Cuidado noturno do cabelo', 'Abra o app e siga as etapas.', wk);
  }
  if (r.tratamento.on) for (const s of ctx.steps.filter((x) => x.active && x.group === 'tratamento' && x.nth?.length)) for (const wd of s.days) {
    const d = Array.from({ length: 70 }, (_, i) => addDays(today, i)).find((x) => dow(x) === wd && s.nth.includes(Math.ceil(+x.slice(8) / 7)));
    if (d) add(`cabelo-${s.id}-${wd}`, d, r.tratamento.time, `Cabelo: ${s.title.toLowerCase()}`, `Só neste ${DAYS[wd]} do mês.`, `FREQ=MONTHLY;BYDAY=${s.nth.map((n) => n + BY[wd]).join(',')}`);
  }
  if (r.foto.on) { let d = lastPhoto ? addDays(lastPhoto, r.foto.every) : today; if (d < today) d = today; add('cabelo-foto', d, r.foto.time, 'Foto do cabelo', 'Mesma luz, mesmo ângulo.', `FREQ=DAILY;INTERVAL=${r.foto.every}`); }
  for (const p of ctx.products) { const e = p.status === 'em_uso' && expiryStatus(p, today); if (r.validade.on && e && e.days >= 0) { const d = addDays(e.date, -r.validade.before); add('cabelo-val-' + p.id, d < today ? today : d, r.validade.time, `Validade: ${p.name}`, `Vence em ${fmtFull(e.date)}.`); } }
  return out;
}
