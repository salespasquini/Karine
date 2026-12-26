import { diffDays, fmtFull, iso, listPt } from '../engine/dates.js';
import { expiryStatus } from '../engine/expiry.js';
import { hexOf, isTool, missingMake, oldEye, tonesOf, washStatus } from './catalog.js';

export const colorsOf = (products, n) => { const out = []; for (const cat of ['batom', 'blush', 'gloss', 'paleta', 'contorno', 'sombra', 'lapis_labial']) for (const p of products) if (p.category === cat && p.status === 'em_uso') for (const t of tonesOf(p)) { const h = hexOf(t); if (!['translucido', 'preto', 'branco', 'multicor'].includes(t) && !out.includes(h)) out.push(h); } return out.length ? out.slice(0, n) : ['#E58AA0', '#C9957C', '#B1573B'].slice(0, n); };
export function makePending(now, { ctx }) {
  const today = iso(now), out = [], use = ctx.products.filter((p) => p.status === 'em_uso');
  for (const p of use) {
    const e = isTool(p) ? null : expiryStatus(p, today);
    if (e && e.days <= 30) out.push({ id: 'mv' + p.id, kind: 'm-product', product: p.id, title: p.name, text: e.days < 0 ? `Venceu em ${fmtFull(e.date)}` : `Vence em ${e.days} ${e.days === 1 ? 'dia' : 'dias'}` });
    else if (oldEye(p, today)) out.push({ id: 'mo' + p.id, kind: 'm-product', product: p.id, title: p.name, text: `Comprado há ${Math.floor(diffDays(p.boughtAt, today) / 365)} anos. Confira a validade` });
    if (p.remaining != null && p.remaining <= 20) out.push({ id: 'mr' + p.id, kind: 'm-product', product: p.id, title: p.name, text: `Acabando: cerca de ${p.remaining}%` });
  }
  // Só cobra lavagem de quem já começou a registrar
  const late = use.filter((p) => washStatus(p, today)?.late); if (late.length) out.push({ id: 'mw', kind: 'm-wash', title: 'Lavar pincéis e esponjas', text: listPt(late.slice(0, 3).map((p) => p.name)) });
  const col = use.filter((p) => missingMake(p).some((x) => /cor/.test(x))); if (col.length) out.push({ id: 'mc', kind: 'm-missing', title: 'Informar cores da maquiagem', text: `Faltam em ${col.length} ${col.length === 1 ? 'produto' : 'produtos'}` });
  return out;
}
