import { addDays, weekOf, diffDays } from './dates.js';
import { stepsFor, themeFor } from './schedule.js';

export const logId = (date, stepId) => `${date}|${stepId}`;

// Progresso de um dia. Dias passados usam a foto da rotina daquele dia (snapshot).
export function dayProgress(date, logs, ctx, snap) {
  const done = new Set(logs.filter((l) => l.date === date).map((l) => l.stepId));
  const per = {};
  for (const p of ['manha', 'noite']) {
    const ids = snap ? snap[p] : stepsFor(date, p, ctx).filter((s) => !s.optional).map((s) => s.id);
    per[p] = { total: ids.length, done: ids.filter((i) => done.has(i)).length };
  }
  const total = per.manha.total + per.noite.total, d = per.manha.done + per.noite.done;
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
  const ok = (d) => { const p = dayProgress(d, logs, ctx, snaps[d]); return (p.manha.total && p.manha.done === p.manha.total) || (p.noite.total && p.noite.done === p.noite.total); };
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
