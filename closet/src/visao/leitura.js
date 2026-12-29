// Compara o vetor da foto com o vocabulário e devolve a ficha, com o que ficou em dúvida.
import dados from './vetores.json';
import { TEM, CAT } from '../nucleo/vocabulario.js';
import { completar } from '../nucleo/fichas.js';
const D = dados.d, dec = (s) => new Int8Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer), V = dec(dados.v), NORMA = dados.itens.map((_, i) => { let s = 0; for (let j = 0; j < D; j++) s += V[i * D + j] ** 2; return Math.sqrt(s); });
export const codificar = (v) => { const n = Math.hypot(...v), b = new Int8Array(v.length); v.forEach((x, i) => { b[i] = Math.max(-127, Math.min(127, Math.round((x / n) * 512))); }); return btoa(String.fromCharCode(...new Uint8Array(b.buffer))); };
export function parecidas(a, b) { const x = dec(a), y = dec(b); let s = 0, p = 0, q = 0; for (let i = 0; i < x.length; i++) { s += x[i] * y[i]; p += x[i] ** 2; q += y[i] ** 2; } return s / Math.sqrt(p * q || 1); }
export function classificar(vetor, grupo, escala = 50, cru = false) {
  const v = typeof vetor === 'string' ? dec(vetor) : vetor, n = Math.hypot(...v), m = {};
  dados.itens.forEach(([g, id], i) => { if (g !== grupo) return; let s = 0; for (let j = 0; j < D; j++) s += v[j] * V[i * D + j]; s /= n * NORMA[i]; if (!(m[id] >= s)) m[id] = s; });
  if (cru) return Object.entries(m).map(([id, s]) => ({ id, s }));
  const mx = Math.max(...Object.values(m)); let t = 0; for (const k in m) t += m[k] = Math.exp(escala * (m[k] - mx)); return Object.entries(m).map(([id, x]) => ({ id, p: x / t })).sort((a, b) => b.p - a.p);
}
// `conhecidas`: peças já no closet. Correções feitas à mão ensinam as próximas leituras parecidas.
export function ler(vetor, cores, conhecidas = []) {
  const cat = classificar(vetor, 'categoria'); let categoria = cat[0].id, certeza = cat[0].p, aprendeu = false; const duvidas = [];
  const viz = conhecidas.filter((p) => p.vetor && p.manuais?.includes('categoria')).map((p) => [parecidas(vetor, p.vetor), p]).sort((a, b) => b[0] - a[0])[0];
  if (viz && viz[0] > 0.86 && cat.slice(0, 5).some((c) => c.id === viz[1].categoria)) { categoria = viz[1].categoria; certeza = Math.max(0.7, certeza); aprendeu = true; }
  if (certeza < 0.55) duvidas.push('categoria');
  const T = TEM(categoria), um = (g, min) => { const r = classificar(vetor, g, 60)[0]; return r.p >= min ? r.id : ''; }, g = CAT[categoria].grupo;
  const f = { categoria, ...cores, estampa: 'lisa', tecido: um('tecido', 0.4), estilos: classificar(vetor, 'estilo', 60).filter((e, i) => i < 2 && e.p > 0.18).map((e) => e.id) };
  const es = classificar(vetor, 'estampa', 60)[0]; if (es.id !== 'lisa' && es.p >= (['calcado', 'bolsa', 'acessorio'].includes(g) ? 0.85 : 0.5)) f.estampa = es.id;
  if (T.gola) f.gola = um('gola', 0.4); if (T.manga) f.manga = um('manga', 0.4); if (T.modelagem) f.modelagem = um('modelagem', 0.4); if (T.comprimento) f.comprimento = um('comprimento', 0.4);
  if (T.salto) f.salto = categoria === 'tenis' || categoria === 'rasteira' ? 'baixo' : classificar(vetor, 'salto', 60)[0].id === 'sim' ? 'alto' : categoria === 'bota' ? 'medio' : 'baixo';
  if (T.tipoAcessorio) { const t = classificar(vetor, 'tipoAcessorio')[0]; f.tipo_acessorio = t.id === 'cinto' ? 'colar' : t.id; if (t.p < 0.5) duvidas.push('tipo_acessorio'); }
  if (categoria === 'jeans') f.tecido = 'jeans'; if (['sapato', 'sandalia', 'rasteira', 'bolsa', 'cinto'].includes(categoria) && !['camurca', 'cetim', 'paete', 'pelo', 'jeans', 'veludo'].includes(f.tecido)) f.tecido = 'couro'; if (categoria === 'tenis' || (g === 'acessorio' && categoria !== 'cinto' && f.tipo_acessorio !== 'lenco' && !(f.tipo_acessorio === 'chapeu' && ['trico', 'pelo'].includes(f.tecido)))) f.tecido = '';
  return { ficha: completar(f), certeza, aprendeu, duvidas, opcoes: cat.slice(0, 4).map((c) => c.id) };
}
// Gatilho sensível de propósito: quem decide se há corpo é o segmentador, no worker
export const temPessoa = (vetor) => classificar(vetor, 'cena', 60).find((c) => c.id === 'pessoa').p > 0.015;
