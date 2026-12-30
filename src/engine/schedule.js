import { addDays, diffDays, dow, DAYS, listPt } from './dates.js';
import { analyzeSet, isExf, isEye, isOcclusive, isRet, isStrong, pair } from './actives.js';
import { SUNDAY_TEXT, applyCleaning, cleaningText, exfoliates, skipsExfoliation } from './cleaning.js';

export const RAMP_DAYS = 14;
export const inRamp = (date, st = {}) => !st.routineStart || diffDays(st.routineStart, date) < RAMP_DAYS;

const weekIdx = (anchor, date) => Math.floor(diffDays(anchor, date) / 7);
export function occurs(step, date, st) {
  if (!step.active || !step.days.includes(dow(date))) return false;
  if (step.phase === 'adaptacao' && !inRamp(date, st)) return false;
  if (step.phase === 'plena' && inRamp(date, st)) return false;
  if (step.everyWeeks > 1) {
    const anchor = step.anchor || st.biweeklyAnchor;
    if (!anchor) return false;
    const w = weekIdx(addDays(anchor, -dow(anchor)), date);
    if (((w % step.everyWeeks) + step.everyWeeks) % step.everyWeeks) return false;
  }
  return true;
}

// Escolhe qual produto da etapa usar: o selecionado, outro em uso, ou a reserva.
export function pick(step, byId) {
  const opts = step.options.map((id) => byId[id]).filter(Boolean);
  return opts.find((p) => p.id === step.selected && p.status === 'em_uso')
    || opts.find((p) => p.status === 'em_uso')
    || opts.find((p) => p.status === 'pausado' && p.reserve) || null;
}

export const overrideFor = (date, overrides = []) => overrides.find((o) => date >= o.start && date <= o.end) || null;
export const OVERRIDES = {
  recuperacao: { title: 'Recuperação', text: 'Sem retinoides, ácidos nem esfoliantes. Só limpeza, reparo e protetor calmante.' },
  evento: { title: 'Véspera de evento', text: 'Sem retinoide nem esfoliante. Máscara e hidratante calmante.' },
  limpeza_pro: { title: 'Limpeza profissional', text: '3 dias antes e 3 depois: sem retinoides, ácidos nem esfoliantes. No dia e no seguinte, também sem clareador, sem maquiagem e com protetor sem álcool nem perfume.' },
};

const isTreat = (s) => s.group === 'tratamento' || s.group === 'semanal';
export function stepsFor(date, period, ctx) {
  const { steps, products, settings = {}, overrides = [] } = ctx;
  const byId = ctx.byId || Object.fromEntries(products.map((p) => [p.id, p]));
  const due = steps.filter((s) => s.period === period && occurs(s, date, settings));
  const ids = new Set(due.map((s) => s.id));
  let out = due.filter((s) => !(s.skipWhen && ids.has(s.skipWhen))).map((s) => ({ ...s, product: pick(s, byId) })).filter((s) => s.product);
  const ov = overrideFor(date, overrides);
  if (ov?.type === 'limpeza_pro') out = applyCleaning(out, date, period, ov, products, byId);
  else if (ov) {
    // Segurança por ativo, não por id: vale também para produtos que você cadastrar.
    out = out.filter((s) => !isTreat(s) && !isStrong(s.product) && !(s.product.local && isExf(s.product)));
    if (ov.type !== 'evento') out = out.filter((s) => ['limpeza', 'hidratacao', 'protecao', 'espinha'].includes(s.product.category));
    const swap = (cat, tags) => {
      const alt = products.find((p) => p.status === 'em_uso' && p.category === cat && tags.every((t) => p.actives.includes(t)));
      // Reaplicação opcional e sem irritantes fica como está: trocar repetiria o protetor principal
      const keep = (s) => cat === 'protecao' && s.optional && !s.product.actives.some((a) => ['alcool', 'fragrancia'].includes(a));
      if (alt) out = out.map((s) => s.product.category === cat && !keep(s) && !s.product.local && s.id !== 'n-labios' ? { ...s, product: alt, amount: cat === 'protecao' ? s.amount : 'Camada fina' } : s);
    };
    if (period === 'manha' && ov.type !== 'evento') swap('protecao', ['protetor', 'pantenol']);
    if (period === 'noite') {
      const care = ov.type === 'recuperacao' ? products.find((p) => p.status === 'em_uso' && p.category === 'hidratacao' && p.actives.includes('pantenol') && p.actives.includes('zinco')) : null;
      const calm = care || products.find((p) => p.status === 'em_uso' && p.category === 'hidratacao' && p.actives.includes('bisabolol'));
      if (calm) {
        out = out.filter((s) => s.product.category !== 'hidratacao' || s.id === 'n-labios');
        out.push({ id: `ov-calm`, title: 'Hidratante reparador', period, order: 70, options: [calm.id], product: calm, amount: 'Camada fina', how: calm.howTo, days: [], virtual: true });
      }
      if (ov.type === 'evento') {
        out = out.filter((s) => s.product.category !== 'mascaras');
        const mask = products.find((p) => p.status === 'em_uso' && p.actives.includes('pdrn'));
        if (mask) out.push({ id: 'ov-mask', title: 'Máscara para dormir', period, order: 80, options: [mask.id], product: mask, amount: '1 máscara', how: mask.howTo, days: [], virtual: true });
      }
    }
  }
  if (skipsExfoliation(date, overrides)) out = out.filter((s) => !exfoliates(s.product) || s.product.local);
  // A barreira do nariz só existe junto com o retinoide; a olheira fica com o creme de olhos
  const ret = out.some((s) => isRet(s.product));
  if (!ret) out = out.filter((s) => !s.withRet);
  else out = out.map((s) => { if (!isEye(s.product) || s.product.category === 'mascaras') return s; const o = products.find((p) => p.status === 'em_uso' && isOcclusive(p)); return { ...s, note: `O ${s.product.name} protege a olheira. Não use ${o?.brand || 'vaselina'} nela: favorece milium.` }; });
  return out.sort((a, b) => a.order - b.order);
}

// Aviso do dia: o que está pausado e por quê
export function pauseNote(date, ctx) {
  const ov = overrideFor(date, ctx.overrides);
  if (!ov) return skipsExfoliation(date, ctx.overrides) ? { title: 'Depois da limpeza de pele', text: SUNDAY_TEXT } : null;
  if (ov.type !== 'limpeza_pro') return { ov, title: OVERRIDES[ov.type].title, text: OVERRIDES[ov.type].text };
  const all = (c) => new Map(['manha', 'noite'].flatMap((p) => stepsFor(date, p, c)).map((s) => [s.product.id, s.product])), now = all(ctx);
  return { ov, title: OVERRIDES[ov.type].title, text: cleaningText(date, ov, [...all({ ...ctx, overrides: [] }).values()].filter((p) => !now.has(p.id))) };
}

export const THEMES = {
  retinoide: { title: 'Noite de retinoide', short: 'Retinoide' },
  esfoliacao: { title: 'Noite de limpeza profunda', short: 'Limpeza' },
  acido: { title: 'Noite de clareamento', short: 'Clareamento' },
  leve: { title: 'Noite leve', short: 'Leve' },
  descanso: { title: 'Noite de descanso', short: 'Descanso' },
  recuperacao: { title: 'Noite de recuperação', short: 'Recuperação' },
  evento: { title: 'Véspera de evento', short: 'Evento' },
  limpeza_pro: { title: 'Limpeza profissional', short: 'Pausa' },
};
export function themeFor(date, ctx) {
  const ov = overrideFor(date, ctx.overrides);
  if (ov) return ov.type;
  const main = stepsFor(date, 'noite', ctx).filter((s) => !s.optional && isTreat(s)).map((s) => s.product);
  if (main.some(isRet)) return 'retinoide';
  if (main.some((p) => ['esfoliacao', 'aparelhos', 'mascaras'].includes(p.category))) return 'esfoliacao';
  if (main.some(isStrong)) return 'acido';
  return main.length ? 'leve' : 'descanso';
}

export const issuesFor = (date, period, ctx) => analyzeSet(stepsFor(date, period, ctx).filter((s) => !s.optional).map((s) => s.product));

// Verifica as próximas semanas inteiras (pega também o rodízio quinzenal e a adaptação)
export function weekIssues(from, ctx, days = 28) {
  const seen = new Map();
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    for (const per of ['manha', 'noite']) for (const x of issuesFor(date, per, ctx)) {
      const k = [x.a.id, x.b.id, x.level].sort().join('|');
      if (!seen.has(k)) seen.set(k, { ...x, dates: [] });
      seen.get(k).dates.push(date);
    }
  }
  return [...seen.values()].sort((a, b) => (b.level === 'evitar') - (a.level === 'evitar'));
}

// Sugere os melhores dias para um produto entrar na rotina da noite.
export function suggestDays(product, ctx, from, want = 1) {
  const others = { ...ctx, steps: ctx.steps.filter((s) => !s.options.includes(product.id)) };
  const strongOn = {}, res = [];
  for (let d = 0; d < 7; d++) strongOn[d] = false;
  const info = Array.from({ length: 28 }, (_, i) => addDays(from, i)).map((date) => {
    const ps = stepsFor(date, 'noite', others).filter((s) => !s.optional).map((s) => s.product);
    if (ps.some(isStrong)) strongOn[dow(date)] = true;
    return { d: dow(date), ps };
  });
  for (let d = 0; d < 7; d++) {
    let worst = 0, reason = '';
    for (const x of info.filter((y) => y.d === d)) for (const p of x.ps) for (const r of pair(product, p)) {
      const w = r.level === 'evitar' ? 100 : r.level === 'cuidado' ? 8 : 0;
      if (w > worst) { worst = w; reason = `${p.name}: ${r.why}`; }
    }
    if (isStrong(product)) {
      if (strongOn[d]) worst = Math.max(worst, 20);
      worst += (strongOn[(d + 1) % 7] ? 3 : 0) + (strongOn[(d + 6) % 7] ? 3 : 0);
    }
    res.push({ day: d, cost: worst, reason });
  }
  const ok = res.filter((r) => r.cost < 100).sort((a, b) => a.cost - b.cost || a.day - b.day);
  return { best: ok.slice(0, want).map((r) => r.day), blocked: res.filter((r) => r.cost >= 100), ranked: ok };
}

// Descreve o que muda entre a adaptação e a rotina plena
export function rampText(ctx) {
  const byId = ctx.byId || Object.fromEntries(ctx.products.map((p) => [p.id, p])), on = (s) => DAYS[s.days[0]];
  const say = (phase, verb) => ctx.steps.filter((s) => s.active && s.phase === phase && byId[s.selected]).map((s) => `${on(s)} ${verb} ${byId[s.selected].name}`);
  const now = say('adaptacao', 'com'), later = say('plena', 'com');
  return `${now.length ? `${listPt(now)}.` : 'menos noites de tratamento.'}${later.length ? ` Depois, ${listPt(later)}.` : ''}`;
}
