// Ajuste único da rotina que já está no aparelho: vaselina sai da olheira nas noites de retinoide.
// Acha produtos e etapas por categoria e ativos, nunca por id.
import { isEye, isOcclusive, isRet } from './actives.js';

const LIPS = /l[áa]bi/i, EYE_AREA = /olheira|olhos/i;
export const FAR = 'a 1 dedo de distância dos olhos.';
const dose = (amount) => amount ? `${amount}, ${FAR}` : FAR.replace(/^a/, 'A');

export function fixRetNights(products, steps) {
  const byId = Object.fromEntries(products.map((p) => [p.id, p])), of = (s) => s.options.map((id) => byId[id]).filter(Boolean);
  const all = (s, f) => { const l = of(s); return l.length > 0 && l.every(f); }, night = steps.filter((s) => s.period === 'noite'), out = { steps: [], products: [] };
  const ret = night.filter((s) => all(s, isRet));
  if (!ret.length) return out;
  const days = [...new Set(ret.flatMap((s) => s.days))].sort((a, b) => a - b), order = Math.min(...ret.map((s) => s.order));

  // 1. Vaselina antes do retinoide: só nos cantos do nariz
  const nose = night.filter((s) => all(s, isOcclusive) && !LIPS.test(s.title) && s.order < order && s.days.some((d) => days.includes(d)));
  for (const s of nose) out.steps.push({ ...s, title: `${of(s)[0].brand} só nos cantos do nariz`, days, how: 'Camada fina nos cantos do nariz, antes do retinoide. Não passe na olheira.', withRet: true });

  // 2. Creme de olhos logo depois do sabonete
  const soap = Math.max(0, ...night.filter((s) => !s.optional && all(s, (p) => p.category === 'limpeza')).map((s) => s.order)), top = Math.min(order, ...nose.map((s) => s.order));
  const eyes = night.filter((s) => all(s, (p) => isEye(p) && p.category !== 'mascaras')), cream = products.find((p) => p.status === 'em_uso' && p.category !== 'mascaras' && isEye(p));
  const place = (o) => o > soap && o < top ? o : (soap + top) / 2, how = 'Logo após o sabonete, com a pele seca e batidinhas.';
  for (const s of eyes) out.steps.push({ ...s, active: true, optional: false, order: place(s.order), days: [...new Set([...s.days, ...days])].sort((a, b) => a - b), how });
  if (!eyes.length && cream) out.steps.push({ id: 'n-area-olhos', title: 'Creme para olheira', period: 'noite', order: place(0), days, options: [cream.id], selected: cream.id, amount: 'Meia ervilha', how, active: true });

  // 3. Retinoide longe dos olhos
  for (const s of ret) out.steps.push({ ...s, how: dose(s.amount) });

  // Fichas que ainda mandavam passar vaselina na olheira
  const occ = products.filter(isOcclusive);
  for (const p of occ) if (EYE_AREA.test(`${p.howTo} ${p.cautions} ${p.benefits}`)) out.products.push({ ...p, howTo: 'Toda noite nos lábios. Em noite de retinoide, camada fina só nos cantos do nariz, antes do ativo.', cautions: 'Não use na olheira: favorece milium.', benefits: 'Protege os cantos do nariz do retinoide e hidrata os lábios.' });
  for (const p of products.filter(isRet)) if (EYE_AREA.test(p.howTo)) { const s = ret.find((x) => x.options.includes(p.id)); out.products.push({ ...p, howTo: s ? dose(s.amount) : `No rosto, ${FAR}` }); }
  for (const p of products.filter(isEye)) for (const o of occ) { const h = (p.howTo || '').replace(` e antes do ${o.brand}`, ''); if (h !== (p.howTo || '')) out.products.push({ ...p, howTo: h }); }
  return out;
}
