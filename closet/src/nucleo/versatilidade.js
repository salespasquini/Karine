// Índice de versatilidade: não conta combinações possíveis, conta as que funcionam.
// 45% parceiros que combinam bem, 30% ocasiões em que rende um bom look, 25% qualidade dos melhores looks.
import { OCASIOES } from './vocabulario.js';
import { par, montar, grupo, chave } from './stylist.js';
const PARCEIROS = { topo: ['base', 'terceira', 'calcado'], base: ['topo', 'terceira', 'calcado'], inteiro: ['terceira', 'calcado', 'bolsa'], terceira: ['topo', 'base', 'inteiro'], calcado: ['base', 'inteiro', 'topo'], bolsa: ['topo', 'base', 'inteiro', 'calcado'], acessorio: ['topo', 'inteiro', 'base'], outro: [] };
export const BOM = 0.88;
export function parceiros(p, closet) { const g = PARCEIROS[grupo(p)]; return closet.filter((q) => q.id !== p.id && g.includes(grupo(q))).map((q) => ({ p: q, n: par(p, q).n })).sort((a, b) => b.n - a.n); }
export function indice(p, closet, amb) {
  const ps = parceiros(p, closet), bons = ps.filter((x) => x.n >= BOM); if (!ps.length) return { id: p.id, indice: null, bons: 0, total: 0, ocasioes: [], melhores: [] };
  const oc = [], notas = [];
  for (const o of OCASIOES) { const l = montar(closet, { ocasiao: o.id, incluir: [p.id], ignorarUso: true, leve: true }, { perfil: amb?.perfil }, 1).looks[0]; if (l && l.nota >= 78 && l.pares >= 0.85 && l.formalidade >= o.min - 0.35 && l.formalidade <= o.max + 0.35) oc.push(o.id); if (l) notas.push(l.nota); }
  notas.sort((a, b) => b - a); const q = notas.slice(0, 3).reduce((s, n) => s + n, 0) / (Math.min(3, notas.length) || 1) / 100;
  // Com poucas peças no closet a proporção engana: a confiança cresce até 8 parceiros
  const fr = bons.length / ps.length * Math.min(1, 0.4 + ps.length / 13);
  return { id: p.id, indice: Math.round(100 * (0.45 * fr + 0.3 * Math.min(1, oc.length / 9) + 0.25 * q)), bons: bons.length, total: ps.length, ocasioes: oc, melhores: bons.slice(0, 8).map((x) => x.p.id) };
}
export const faixa = (n) => (n == null ? 'Sem dados' : n >= 75 ? 'Coringa' : n >= 58 ? 'Versátil' : n >= 40 ? 'Específica' : 'Difícil de combinar');
// Em fatias, para não travar a tela
export async function indices(closet, amb, aoAndar) {
  const r = {}; let t = performance.now();
  for (let i = 0; i < closet.length; i++) { r[closet[i].id] = indice(closet[i], closet, amb); if (performance.now() - t > 24) { aoAndar?.(i / closet.length); await new Promise((f) => setTimeout(f)); t = performance.now(); } }
  return r;
}
export function usoDasPecas(pecas, usos, looks, hoje) {
  const m = Object.fromEntries(pecas.map((p) => [p.id, { vezes: 0, ultimo: null, looks: 0 }]));
  for (const u of usos) if (u.data <= hoje) for (const i of u.pecas) if (m[i]) { m[i].vezes++; if (!m[i].ultimo || u.data > m[i].ultimo) m[i].ultimo = u.data; }
  for (const l of looks) for (const i of l.pecas) if (m[i]) m[i].looks++;
  return m;
}
// Pares que funcionam muito bem e nunca saíram juntos, nem em look salvo
export function paresIneditos(closet, usos, looks, n = 12) {
  const vistos = new Set(); for (const l of [...usos, ...looks]) for (const a of l.pecas) for (const b of l.pecas) if (a < b) vistos.add(a + '|' + b);
  const T = closet.filter((p) => grupo(p) === 'topo'), B = closet.filter((p) => grupo(p) === 'base'), r = []; for (const t of T) for (const b of B) { const k = chave([t.id, b.id]), v = par(t, b); if (!vistos.has(k) && v.n >= 0.87) r.push({ a: t.id, b: b.id, n: v.n }); }
  const cont = {}; return r.sort((a, b) => b.n - a.n).filter((x) => (cont[x.a] = (cont[x.a] || 0) + 1) <= 2 && (cont[x.b] = (cont[x.b] || 0) + 1) <= 3).slice(0, n);
}
