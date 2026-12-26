import { addDays, weekOf, diffDays } from './dates.js';
import { stepsFor, themeFor } from './schedule.js';

export const logId = (date, stepId) => `${date}|${stepId}`;

// Serve aos dois módulos: ctx.periods e ctx.stepsFor trocam a grade (cabelo tem 4 momentos no dia).
// Progresso de um dia. Dias passados usam a foto da rotina daquele dia (snapshot).
export function dayProgress(date, logs, ctx, snap) {
  const done = new Set(logs.filter((l) => l.date === date).map((l) => l.stepId));
  const per = {};
  const plan = ctx.stepsFor || stepsFor, names = ctx.periods || ['manha', 'noite'];
  for (const p of names) {
    const ids = snap ? snap[p] || [] : plan(date, p, ctx).filter((s) => !s.optional).map((s) => s.id);
    per[p] = { total: ids.length, done: ids.filter((i) => done.has(i)).length };
  }
  const total = names.reduce((n, p) => n + per[p].total, 0), d = names.reduce((n, p) => n + per[p].done, 0);
  return { ...per, total, done: d, pct: total ? d / total : 0 };
}

export function rangeProgress(from, to, logs, ctx, snaps, first) {
  let total = 0, done = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (first && d < first) continue;
    const x = dayProgress(d, logs, ctx, snaps[d]); total += x.total; done += x.done;
  }
  return { total, done, pct: total ? done / total : 0 };
}

// Dias seguidos com pelo menos uma rotina (manhã ou noite) completa. Hoje em aberto não quebra.
export function streak(today, logs, ctx, snaps, first) {
  const ok = (d) => { const p = dayProgress(d, logs, ctx, snaps[d]); return (ctx.periods || ['manha', 'noite']).some((k) => p[k].total && p[k].done === p[k].total); };
  let n = ok(today) ? 1 : 0;
  for (let d = addDays(today, -1); first && d >= first && ok(d); d = addDays(d, -1)) n++;
  return n;
}

export function usage(logs, from) {
  const m = {}; for (const l of logs) if (l.date >= from) m[l.productId] = (m[l.productId] || 0) + 1; return m;
}

export function weekly(today, logs, ctx, snaps, first, n = 8) {
  const mon = weekOf(today)[0];
  return Array.from({ length: n }, (_, i) => addDays(mon, (i - n + 1) * 7)).filter((s) => !first || addDays(s, 6) >= first)
    .map((s) => { const e = addDays(s, 6); return { start: s, ...rangeProgress(s, e < today ? e : today, logs, ctx, snaps, first) }; });
}

export function treatments(logs, ctx) {
  const t = new Set(ctx.steps.filter((s) => s.group).map((s) => s.id));
  return logs.filter((l) => t.has(l.stepId)).sort((a, b) => b.date.localeCompare(a.date));
}
export { diffDays, themeFor };
