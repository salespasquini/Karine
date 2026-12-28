// O motor da stylist. Trabalha só com peças cadastradas: avalia pares (cor, estampa, proporção, estilo,
// formalidade), monta looks completos, pesa ocasião, clima e histórico, e explica as escolhas.
import { CAT, OCA, INTENCOES, nomeDe, ESTILOS, ESTAMPAS } from './vocabulario.js';
import { COR, harmonia, favorece } from './cores.js';

export const grupo = (p) => CAT[p.categoria]?.grupo || 'outro';
const ESTAMPADA = (p) => p.estampa && p.estampa !== 'lisa', corpo = (p) => ['topo', 'base', 'inteiro', 'terceira'].includes(grupo(p));
const dias = (a, b) => Math.round((new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 864e5);
const lim = (v) => Math.max(0, Math.min(1, v));
export const chave = (ids) => [...ids].sort().join('|');
function semente(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }

// ---------- Par de peças ----------
const cache = new WeakMap();
export function par(a, b) {
  let m = cache.get(a); if (!m) cache.set(a, m = new WeakMap()); let r = m.get(b); if (r) return r;
  r = avaliarPar(a, b); m.set(b, r); let n = cache.get(b); if (!n) cache.set(b, n = new WeakMap()); n.set(a, r); return r;
}
function avaliarPar(a, b) {
  const h = harmonia(a.cor, b.cor); let cor = h.n;
  // Uma cor secundária que se repete na outra peça amarra o look
  const eco = (a.cores || []).includes(b.cor) || (b.cores || []).includes(a.cor); if (eco) cor = Math.max(cor, 0.93);
  let est = 1; const A = ESTAMPADA(a), B = ESTAMPADA(b);
  if (A && B) {
    const comum = eco || a.cor === b.cor || (a.cores || []).some((c) => (b.cores || []).includes(c)), mansa = [a, b].some((p) => ['listrada', 'poa', 'xadrez'].includes(p.estampa));
    est = a.estampa === b.estampa ? (a.cor === b.cor ? 0.6 : 0.25) : mansa && comum ? 0.72 : mansa ? 0.42 : 0.2;
    if (!corpo(a) || !corpo(b)) est = Math.min(1, est + 0.25);
  } else if (A || B) est = 0.95;
  const df = Math.abs(a.formalidade - b.formalidade); let form = df <= 0.5 ? 1 : df <= 1 ? 0.88 : df <= 1.5 ? 0.7 : df <= 2 ? 0.45 : 0.12;
  // Alfaiataria com tênis ou camiseta é contraste intencional, não erro
  const hl = [a, b].some((p) => p.categoria === 'blazer') && [a, b].some((p) => ['tenis', 'camiseta', 'jeans'].includes(p.categoria)); if (hl) form = Math.max(form, 0.82);
  const e1 = a.estilos || [], e2 = b.estilos || [], com = e1.filter((e) => e2.includes(e)).length;
  let sty = !e1.length || !e2.length ? 0.7 : com ? 0.85 + 0.15 * Math.min(1, com / 2) : 0.6;
  if ((e1.includes('esportivo') && (e2.includes('romantico') || e2.includes('elegante')) || e2.includes('esportivo') && (e1.includes('romantico') || e1.includes('elegante'))) && !hl) sty = Math.min(sty, 0.42);
  const sil = silhueta(a, b);
  const n = cor * 0.34 + est * 0.18 + form * 0.2 + sty * 0.13 + sil.n * 0.15;
  return { n: Math.min(n, est < 0.3 || form < 0.2 || cor < 0.35 ? 0.45 : 1), cor, tipo: eco ? 'eco' : h.tipo, est, form, sty, sil, hl };
}
function silhueta(a, b) {
  const ga = grupo(a), gb = grupo(b), g = (x) => (ga === x ? a : gb === x ? b : null), t = g('topo'), s = g('base'), k = g('calcado'), j = g('terceira'), v = g('inteiro');
  if (t && s) {
    if (t.categoria === 'cropped' && s.modelagem === 'ampla') return { n: 1, por: 'cropped' };
    if (t.modelagem === 'ajustada' && ['ampla', 'evase'].includes(s.modelagem)) return { n: 1, por: 'justoamplo' };
    if (t.modelagem === 'ampla' && s.modelagem === 'ajustada') return { n: 0.96, por: 'amplojusto' };
    if (t.modelagem === 'ampla' && s.modelagem === 'ampla') return { n: 0.45, por: '' };
    if (t.modelagem === 'ajustada' && s.modelagem === 'ajustada') return { n: 0.72, por: '' };
    if (t.modelagem === 'ampla' && s.categoria === 'saia' && s.comprimento !== 'curto') return { n: 0.6, por: '' };
    return { n: 0.86, por: t.modelagem === 'reta' && s.modelagem === 'reta' ? 'reta' : '' };
  }
  if (k && (s || v)) {
    const p = s || v;
    if (p.comprimento === 'medio' && k.categoria === 'bota' && p.categoria !== 'calca') return { n: 0.9, por: 'midibota' };
    if (p.comprimento === 'longo' && k.categoria === 'bota' && ['short', 'bermuda'].includes(p.categoria)) return { n: 0.6, por: '' };
    if (['ampla', 'evase'].includes(p.modelagem) && k.salto === 'alto') return { n: 1, por: 'alonga' };
    if (p.comprimento === 'medio' && k.salto === 'alto') return { n: 0.96, por: 'alonga' };
    return { n: 0.84, por: '' };
  }
  if (j) { const p = t || v || s; if (p?.modelagem === 'ampla' && j.modelagem === 'ajustada') return { n: 0.5, por: '' }; if (p?.categoria === 'vestido' && p.comprimento === 'longo' && j.categoria === 'casaco') return { n: 0.75, por: '' }; return { n: 0.9, por: 'camada' }; }
  return { n: 0.85, por: '' };
}

// ---------- Clima ----------
export function sensacao(c) { if (!c) return null; const { min, max } = c; return c.noite ? min * 0.7 + max * 0.3 : min * 0.35 + max * 0.65; }
const alvoCalor = (t) => (t >= 30 ? 1.2 : t >= 26 ? 2 : t >= 22 ? 3 : t >= 18 ? 4.3 : t >= 14 ? 5.8 : t >= 9 ? 7.5 : 9);
export function calorDoLook(ps) { let s = 0; for (const p of ps) { const g = grupo(p); if (g === 'inteiro') s += p.calor * 2; else if (['topo', 'base', 'terceira'].includes(g)) s += p.calor; else if (p.tipo_acessorio === 'lenco') s += 0.8; } return s; }
function climaPeca(p, c) {
  const t = sensacao(c); if (t == null) return 1; const g = grupo(p); let n = 1;
  if (corpo(p) && t >= 26 && p.calor >= 3) n -= 0.6; if (grupo(p) === 'base' && t >= 27 && p.calor >= 2) n -= 0.25; if (corpo(p) && t >= 30 && p.calor >= 2.5) n -= 0.3;
  if (t < 16 && g !== 'terceira' && corpo(p) && p.calor <= 0.5) n -= 0.35; if (t < 15 && ['short'].includes(p.categoria)) n -= 0.4;
  if (g === 'calcado') { if (t < 15 && ['sandalia', 'rasteira'].includes(p.categoria)) n -= 0.6; if (t >= 28 && p.categoria === 'bota') n -= 0.55; if (c.chuva >= 50 && (['sandalia', 'rasteira'].includes(p.categoria) || p.tecido === 'camurca')) n -= 0.4; }
  if (p.tipo_acessorio === 'lenco' && t >= 22 && !['cetim', 'linho', 'transparente'].includes(p.tecido)) n -= 1.4;
  if (p.tipo_acessorio === 'chapeu' && t >= 21 && ['trico', 'pelo'].includes(p.tecido)) n -= 1.4;
  if (c.chuva >= 60 && ['camurca', 'cetim'].includes(p.tecido) && g !== 'acessorio') n -= 0.15;
  return Math.max(-0.5, n);
}

// ---------- Aprendizado ----------
// Transforma histórico de uso e reações em pesos. Reações antigas perdem força.
export function memoria({ usos = [], reacoes = [], looks = [], pecas = [], hoje }) {
  const m = { peca: {}, par: {}, atributo: {}, look: {}, ultimo: {}, vezes: {}, combos: {}, emLook: new Set() }, by = Object.fromEntries(pecas.map((p) => [p.id, p]));
  for (const u of usos) { const d = dias(hoje, u.data); if (d < 0) continue; for (const id of u.pecas) { m.ultimo[id] = Math.min(m.ultimo[id] ?? 1e4, d); m.vezes[id] = (m.vezes[id] || 0) + 1; } const k = chave(u.pecas.filter((i) => by[i] && corpo(by[i]))); m.combos[k] = Math.min(m.combos[k] ?? 1e4, d); }
  const soma = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  const PESO = { aceitou: 1, gostou: 1, salvou: 0.8, usou: 1, nao_gostou: -1.4, outra: -0.25, trocou: -0.9 };
  for (const r of reacoes) {
    const w = (PESO[r.tipo] || 0) * 0.5 ** (Math.max(0, dias(hoje, r.data)) / 90), ps = r.pecas.map((i) => by[i]).filter(Boolean);
    if (r.tipo === 'trocou') { const p = by[r.peca_id]; if (p) { soma(m.peca, p.id, w * 0.5); for (const q of ps) if (q.id !== p.id) soma(m.par, chave([p.id, q.id]), w * 0.6); } continue; }
    soma(m.look, chave(r.pecas), w);
    for (const p of ps) { soma(m.peca, p.id, w * 0.18); if (corpo(p)) { soma(m.atributo, 'cor:' + p.cor, w * 0.12); soma(m.atributo, 'cat:' + p.categoria, w * 0.1); if (ESTAMPADA(p)) soma(m.atributo, 'est:' + p.estampa, w * 0.15); } for (const e of p.estilos || []) soma(m.atributo, 'sty:' + e, w * 0.06); }
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) soma(m.par, chave([ps[i].id, ps[j].id]), w * 0.3);
  }
  for (const l of looks) for (const id of l.pecas) m.emLook.add(id);
  return m;
}
const VAZIA = memoria({ hoje: '2000-01-01' }), sat = (x) => Math.tanh(x || 0);
const DESCANSO = { topo: 7, inteiro: 10, base: 4, terceira: 3, calcado: 2, bolsa: 1, acessorio: 2 };

// ---------- Nota de uma peça e de um look ----------
function notaPeca(p, x) {
  if (x.notas.has(p.id)) return x.notas.get(p.id);
  const { o, pedido: q, mem, perfil } = x; let n = 0; const alvo = x.alvo;
  n += 0.4 * (1 - Math.min(1, Math.abs(p.formalidade - alvo) / 2)); if (p.formalidade < x.min - 0.5) n -= 0.35 * (x.min - p.formalidade); if (p.formalidade > x.max + 0.5) n -= 0.3 * (p.formalidade - x.max);
  if (p.ocasioes?.includes(o.id)) n += 0.12; else if (p.ocasioes?.length) n -= 0.12;
  const e = p.estilos || []; n += 0.12 * Math.min(2, e.filter((s) => x.estilos.includes(s)).length); n += 0.06 * e.filter((s) => (perfil.estilos || []).includes(s)).length;
  if (x.conforto > 0.6) { if (p.salto === 'alto') n -= 0.45 * x.conforto; if (p.modelagem === 'ajustada' && p.tecido !== 'algodao') n -= 0.06; if (p.categoria === 'tenis' || p.salto === 'baixo') n += 0.08; }
  if (o.id === 'trabalho' && (e[0] === 'sensual' || ['cropped', 'short'].includes(p.categoria) || p.tecido === 'transparente' || (p.comprimento === 'curto' && ['saia', 'vestido'].includes(p.categoria)))) n -= 0.45;
  if (x.sobrio && (ESTAMPADA(p) || p.tecido === 'paete')) n -= 0.15;
  n += 0.6 * (climaPeca(p, x.clima) - 1); if (x.estacao && p.estacoes?.length && !p.estacoes.includes(x.estacao) && !x.clima) n -= 0.2;
  if (['topo', 'inteiro', 'terceira'].includes(grupo(p))) n += 0.08 * favorece(p.cor, perfil.cartela);
  if (p.favorita) n += 0.05;
  n += 0.22 * sat(mem.peca[p.id]) + 0.12 * sat((mem.atributo['cor:' + p.cor] || 0) + (mem.atributo['cat:' + p.categoria] || 0) + (mem.atributo['est:' + p.estampa] || 0) + e.reduce((s, k) => s + (mem.atributo['sty:' + k] || 0), 0));
  const d = mem.ultimo[p.id], desc = DESCANSO[grupo(p)] || 3; if (!q.ignorarUso && d != null && d < desc) n -= 0.3 * (1 - d / desc);
  if (q.esquecidas) { const v = mem.vezes[p.id] || 0; n += v === 0 ? 0.3 : d > 60 ? 0.2 : -0.12; }
  if (q.semSalto && p.salto === 'alto') n -= 2; if (q.liso && ESTAMPADA(p)) n -= 1; if (q.estampado && ESTAMPADA(p) && corpo(p)) n += 0.3;
  if (q.cores?.length && corpo(p)) n += q.cores.includes(p.cor) ? 0.4 : (p.cores || []).some((c) => q.cores.includes(c)) ? 0.15 : 0;
  if (q.colorido && corpo(p)) n += COR[p.cor]?.neutro ? -0.08 : 0.22; if (q.neutro) n += COR[p.cor]?.neutro ? 0.1 : -0.35;
  n += q.bonus?.(p) || 0; x.notas.set(p.id, n); return n;
}
const RELEVA = { topo: 1, base: 1, inteiro: 1, terceira: 0.9, calcado: 0.75, bolsa: 0.5, acessorio: 0.35, outro: 0.5 };
export function avaliar(ps, x) {
  let s = 0, w = 0, pior = 1; const cores = new Set(), est = [];
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const r = par(ps[i], ps[j]), k = RELEVA[grupo(ps[i])] * RELEVA[grupo(ps[j])]; let n = r.n + 0.1 * sat(x.mem.par[chave([ps[i].id, ps[j].id])]); s += n * k; w += k; if (k > 0.3) pior = Math.min(pior, n); }
  const pares = w ? s / w : 0.7; let pn = 0, pw = 0;
  for (const p of ps) { const k = RELEVA[grupo(p)]; pn += notaPeca(p, x) * k; pw += k; if (!COR[p.cor]?.neutro) cores.add(p.cor); if (ESTAMPADA(p) && corpo(p)) est.push(p); }
  let n = pares * 0.62 + pior * 0.13 + (pn / pw) * 0.42;
  if (cores.size > 3) n -= 0.1 * (cores.size - 3); if (est.length > 2) n -= 0.25;
  if (x.sobrio && cores.size > 1) n -= 0.05;
  const t = sensacao(x.clima); let folga = 0; if (t != null) { folga = calorDoLook(ps) - alvoCalor(t); n -= Math.min(0.35, (folga < 0 ? 0.055 * -folga : 0.075 * folga)); }
  const c = x.mem.combos[chave(ps.filter(corpo).map((p) => p.id))]; if (c != null && !x.pedido.ignorarUso) n -= c < 21 ? 0.22 : 0.05; if (x.pedido.ineditas && c != null) n -= 0.4;
  n += 0.12 * sat(x.mem.look[chave(ps.map((p) => p.id))]);
  return { n, pares, pior, folga };
}
export const nota100 = (n) => Math.round(lim((n - 0.45) / 0.55) * 100);

// ---------- Contexto do pedido ----------
export function contexto(pedido = {}, { mem, perfil } = {}) {
  const o = OCA[pedido.ocasiao] || OCA.diaadia, it = (pedido.intencoes || []).map((i) => INTENCOES.find((z) => z.id === i)).filter(Boolean), desl = it.reduce((s, i) => s + i.form, 0) + (pedido.form || 0);
  return { pedido, o, mem: mem || VAZIA, perfil: perfil || {}, clima: pedido.clima || null, estacao: pedido.estacao, alvo: Math.max(1, Math.min(5, o.alvo + desl)), min: o.min + Math.min(desl, 0) + Math.max(0, desl) * 0.5, max: Math.min(5, o.max + Math.max(desl, 0)), estilos: [...new Set([...it.flatMap((i) => i.estilos), ...(pedido.estilos || []), ...(it.length ? [] : o.estilos)])], conforto: Math.max(it.some((i) => i.id === 'elegante' || i.id === 'sofisticado') ? o.conforto * 0.6 : o.conforto, ...it.map((i) => i.conforto), pedido.conforto || 0), sobrio: pedido.sobrio || it.some((i) => i.sobrio), notas: new Map() };
}

// ---------- Montagem ----------
const slot = (p) => { const g = grupo(p); return g === 'acessorio' ? 'acessorio:' + (p.categoria === 'cinto' ? 'cinto' : p.tipo_acessorio || 'x') : g; };
export function conflita(ps, p) { const s = slot(p), g = grupo(p); return ps.some((q) => q.id === p.id || slot(q) === s || (g === 'inteiro' && ['topo', 'base'].includes(grupo(q))) || (['topo', 'base'].includes(g) && grupo(q) === 'inteiro')); }

export function candidatos(closet, x) {
  const q = x.pedido, limite = q.leve ? 6 : 60, fora = new Set(q.excluir || []), fixas = (q.incluir || []).map((id) => closet.find((p) => p.id === id)).filter(Boolean), fx = new Set(fixas.map((p) => p.id));
  const uso = closet.filter((p) => !fx.has(p.id) && !fora.has(p.id) && p.disponivel !== false && grupo(p) !== 'outro' && !(q.semCategorias || []).includes(p.categoria)), G = {};
  for (const p of uso) (G[grupo(p)] ||= []).push(p);
  for (const k in G) G[k].sort((a, b) => notaPeca(b, x) - notaPeca(a, x));
  const cab = (k, n) => (G[k] || []).filter((p) => !(k === 'calcado' || k === 'bolsa' || k === 'acessorio') || notaPeca(p, x) > -0.6).slice(0, n);
  const tem = (g) => fixas.some((p) => grupo(p) === g), nuc = [];
  // 1. Núcleo: cima + baixo, ou peça inteira
  if (tem('inteiro') || (tem('topo') && tem('base'))) nuc.push([...fixas]);
  else {
    const T = tem('topo') ? [null] : cab('topo', q.leve ? 14 : 45), B = tem('base') ? [null] : cab('base', q.leve ? 14 : 35);
    for (const t of T) for (const b of B) { const l = [...fixas, t, b].filter(Boolean); if (l.some((p) => grupo(p) === 'topo') && l.some((p) => grupo(p) === 'base')) nuc.push(l); }
    if (!tem('topo') && !tem('base')) for (const v of cab('inteiro', q.leve ? 8 : 30)) nuc.push([...fixas, v]);
  }
  let F = nuc.map((ps) => ({ ps, ...avaliar(ps, x) })).sort((a, b) => b.n - a.n).slice(0, limite);
  const t = sensacao(x.clima);
  // 2. Camadas em volta do núcleo. O calçado sempre entra; o resto só se não prejudicar o look.
  const crescer = (gr, k, obrig, min = 0) => {
    const cs = cab(gr, q.leve ? 8 : 24); if (!cs.length) return;
    F = F.flatMap((l) => {
      if (l.ps.some((p) => grupo(p) === gr) && gr !== 'acessorio') return [l];
      const op = cs.filter((p) => !conflita(l.ps, p)).map((p) => ({ ps: [...l.ps, p], ...avaliar([...l.ps, p], x) })).sort((a, b) => b.n - a.n);
      const bons = op.slice(0, k).filter((c) => obrig === true || c.n >= l.n + min); return (obrig === true && op.length) || (obrig === 'seBoa' && bons.length) ? bons : [l, ...bons];
    }).sort((a, b) => b.n - a.n).slice(0, limite * 2);
  };
  if (!q.semTerceira) crescer('terceira', 2, t != null && t < 15, t != null && t < 21 ? -0.02 : t != null && t > 26 ? 0.03 : x.alvo >= 3.3 ? -0.015 : 0.008);
  crescer('calcado', 3, true); crescer('bolsa', 2, 'seBoa', -0.03); crescer('acessorio', 2, false, -0.012); if (!q.leve) crescer('acessorio', 1, false, x.sobrio ? 0.01 : -0.004);
  return F;
}

// Escolhe n looks bons e diferentes entre si: outra base, outra proposta, outra paleta.
export function escolher(F, n, x, rnd, piso = 0.12) {
  if (!F.length) return []; const fix = new Set(x.pedido.incluir || []), topo = Math.max(...F.map((f) => f.n)), res = [], pool = F.filter((f) => f.n > topo - piso - (n > 4 ? 0.1 : 0)).map((f) => ({ ...f, r: f.n + rnd() * 0.025 }));
  while (res.length < n && pool.length) {
    let bi = 0, bn = -9;
    pool.forEach((f, i) => {
      let pen = 0; for (const r of res) { const a = f.ps.filter((p) => corpo(p) && !fix.has(p.id)), ig = a.filter((p) => r.ps.includes(p)).length, ex = f.ps.filter((p) => !corpo(p) && !fix.has(p.id) && r.ps.includes(p)).length; pen = Math.max(pen, (a.length ? 0.26 * ig / a.length : 0) + 0.03 * ex); if (a.length && ig === a.length) pen = 1; }
      if (f.r - pen > bn) { bn = f.r - pen; bi = i; }
    });
    if (bn < topo - 0.5) break; res.push(pool.splice(bi, 1)[0]);
  }
  return res;
}
const TETO_RUIM = 0.5;
export function montar(closet, pedido = {}, amb = {}, n = 1) {
  const x = contexto(pedido, amb), F = candidatos(closet, x), L = escolher(F, n, x, semente(pedido.semente ?? '0')).filter((l) => l.pares > TETO_RUIM || (pedido.incluir || []).length);
  return { looks: L.map((l) => pronto(l, x)), faltas: faltas(closet, x, L) };
}
function pronto(l, x) {
  const ps = ordenar(l.ps); return { pecas: ps.map((p) => p.id), nota: nota100(l.n), pares: l.pares, ocasiao: x.o.id, estilo: estiloDoLook(ps), formalidade: media(ps), motivos: explicar(ps, x, l), justificativa: explicar(ps, x, l).slice(0, 3).join(' '), aviso: aviso(ps, x, l) };
}
const media = (ps) => { const c = ps.filter((p) => corpo(p) || grupo(p) === 'calcado'); return c.reduce((s, p) => s + p.formalidade, 0) / (c.length || 1); };
const ORD = ['terceira', 'topo', 'inteiro', 'base', 'calcado', 'bolsa', 'acessorio', 'outro'];
export const ordenar = (ps) => [...ps].sort((a, b) => ORD.indexOf(grupo(a)) - ORD.indexOf(grupo(b)));
export function estiloDoLook(ps) { const c = {}; for (const p of ps) (p.estilos || []).forEach((e, i) => { c[e] = (c[e] || 0) + RELEVA[grupo(p)] / (i + 1); }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || 'casual'; }

// Até dez produções com a mesma peça, cada uma com proposta própria (ocasião + intenção)
export const PROPOSTAS = [['diaadia', 'casual'], ['trabalho', 'elegante'], ['jantar', 'sofisticado'], ['faculdade', 'casual'], ['passeio', 'confortavel'], ['festa', null], ['almoco', null], ['encontro', null], ['formal', 'elegante'], ['shopping', 'confortavel'], ['viagem', 'confortavel'], ['ferias', 'casual']];
export function explorar(closet, id, amb = {}, n = 10, extra = {}) {
  const by = Object.fromEntries(closet.map((p) => [p.id, p])), res = [], nuc = (l) => l.pecas.filter((i) => i !== id && by[i] && corpo(by[i])), op = PROPOSTAS.map(([ocasiao, i]) => ({ ocasiao, L: montar(closet, { ...extra, ocasiao, intencoes: i ? [i] : [], incluir: [id], ignorarUso: true, semente: id + ocasiao }, amb, 6).looks }));
  const repete = (l) => Math.max(0, ...res.map((r) => { const a = nuc(l), b = nuc(r); if (chave(a) === chave(b)) { const f = l.pecas.filter((i) => r.pecas.includes(i)).length / Math.max(l.pecas.length, r.pecas.length); return a.length ? 1 : f; } return a.length ? 0.45 * a.filter((i) => b.includes(i)).length / a.length : 0; }));
  for (let rodada = 0; rodada < 2 && res.length < n; rodada++) for (const o of op) { if (res.length >= n) break; const l = o.L.filter((k) => !res.includes(k)).map((k) => [k, k.nota / 100 - repete(k)]).filter(([k]) => repete(k) < (rodada ? 0.9 : 0.75) && k.pares > 0.72).sort((a, b) => b[1] - a[1])[0]; if (l) res.push(l[0]); }
  return { looks: res, faltas: res.length < n ? [`Encontrei ${res.length} ${res.length === 1 ? 'produção realmente boa' : 'produções realmente diferentes'} com esta peça. Com mais peças cadastradas, surgem outras.`] : [] };
}

// Avalia um look escolhido à mão, com a mesma régua
export function analisar(ps, pedido, amb) {
  if (!ps.length) return null; const x = contexto({ ignorarUso: true, ...pedido }, amb), a = avaliar(ps, x), out = pronto({ ps, ...a }, x), tens = [];
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const r = par(ps[i], ps[j]), k = RELEVA[grupo(ps[i])] * RELEVA[grupo(ps[j])]; if (k < 0.3) continue; const m = Math.min(r.cor, r.est, r.form, r.sil.n); if (m < 0.5) tens.push([m, ponto(ps[i], ps[j], r, m)]); }
  return { ...out, atencao: tens.sort((a, b) => a[0] - b[0]).slice(0, 2).map((t) => t[1]) };
}
function ponto(a, b, r, m) {
  const A = nm(a), B = nm(b);
  if (m === r.est) return `${maiusc(A)} e ${B} disputam atenção: duas estampas sem uma cor em comum.`;
  if (m === r.cor) return `As cores de ${A} e ${B} criam tensão. Uma peça neutra entre elas acalma o look.`;
  if (m === r.form) return `${maiusc(A)} e ${B} têm níveis de formalidade distantes.`;
  return `${maiusc(A)} e ${B} são amplas ao mesmo tempo e podem esconder a silhueta.`;
}
// Troca uma peça mantendo o resto. `evitar`: ids já recusados.
export function trocar(closet, ids, sai, pedido = {}, amb = {}, evitar = [], n = 6) {
  const by = Object.fromEntries(closet.map((p) => [p.id, p])), alvo = by[sai], fica = ids.filter((i) => i !== sai).map((i) => by[i]).filter(Boolean), x = contexto(pedido, amb), g = alvo && grupo(alvo);
  const mesmo = closet.filter((p) => p.id !== sai && !evitar.includes(p.id) && p.disponivel !== false && grupo(p) === g && !conflita(fica, p));
  return mesmo.map((p) => { const ps = [...fica, p]; return pronto({ ps, ...avaliar(ps, x) }, x); }).sort((a, b) => b.nota - a.nota || b.pares - a.pares).slice(0, n).map((l) => ({ ...l, entrou: l.pecas.find((i) => !ids.includes(i)) }));
}

// ---------- Explicações ----------
const nm = (p) => { const c = CAT[p.categoria], f = p.categoria === 'acessorio' ? (p.tipo_acessorio === 'pulseira' ? 'f' : 'm') : c.g; return `${f === 'f' ? 'a' : 'o'} ${minusc(p.nome || c.nome)}`; };
const de = (p) => nm(p).replace(/^a /, 'da ').replace(/^o /, 'do ');
const minusc = (s) => s[0].toLowerCase() + s.slice(1), maiusc = (s) => s[0].toUpperCase() + s.slice(1), nc = (c) => COR[c]?.nome.toLowerCase();
export function explicar(ps, x, l) {
  const g = (k) => ps.find((p) => grupo(p) === k), out = [], add = (w, t) => out.push([w, t]);
  const T = g('topo') || g('inteiro'), B = g('base'), J = g('terceira'), K = g('calcado'), S = g('bolsa'), roupa = ps.filter(corpo), cor = [...new Set(roupa.filter((p) => !COR[p.cor]?.neutro).map((p) => p.cor))];
  if (T && B) {
    const r = par(T, B), a = nc(T.cor), b = nc(B.cor);
    const t = { eco: `${maiusc(nm(ESTAMPADA(T) ? T : B))} repete uma cor ${de(ESTAMPADA(T) ? B : T)}, e isso amarra as duas peças.`, mono: T.cor === B.cor ? `O ${a} de ponta a ponta forma uma coluna de cor que alonga a silhueta.` : `${maiusc(a)} e ${b} são tons da mesma família, um monocromático com profundidade.`, contraste: `O contraste entre ${a} e ${b} deixa o look nítido e fácil de ler.`, neutros: `${maiusc(a)} com ${b}: neutros que conversam sem esforço.`, base: `O ${nc(COR[T.cor]?.neutro ? T.cor : B.cor)} serve de base e deixa o ${nc(COR[T.cor]?.neutro ? B.cor : T.cor)} ser o ponto de cor.`, analogo: `${maiusc(a)} e ${b} são cores vizinhas, uma combinação suave.`, complementar: `${maiusc(a)} e ${b} são cores opostas no círculo cromático: uma realça a outra.`, triade: `${maiusc(a)} com ${b} é uma mistura mais ousada, para dias de personalidade.` }[r.tipo];
    if (t) add(r.cor, t);
    const s = { cropped: 'O cropped marca a cintura e equilibra o volume da parte de baixo.', justoamplo: `${maiusc(nm(T))}, mais ${T.modelagem === 'ajustada' ? 'rente ao corpo' : 'seca'}, equilibra a amplitude ${de(B)}.`, amplojusto: `O volume fica em cima e ${nm(B)} afina a base, uma proporção equilibrada.`, reta: 'As linhas retas deixam a silhueta limpa.' }[r.sil.por]; if (s) add(r.sil.por === 'reta' ? 0.6 : 0.92, s);
  } else if (T) add(0.8, `${maiusc(nm(T))} resolve o look sozinh${CAT[T.categoria].g === 'f' ? 'a' : 'o'} e deixa os acessórios darem o tom.`);
  const E = roupa.filter(ESTAMPADA); if (E.length === 1 && roupa.length > 1) add(0.87, `A estampa ${nomeDe(ESTAMPAS, E[0].estampa).toLowerCase()} é a protagonista; o resto fica liso para não competir.`); else if (E.length === 2 && par(E[0], E[1]).est > 0.6) add(0.9, 'O mix de estampas funciona porque uma delas é discreta e as duas dividem uma cor.');
  if (J) add(0.86, J.categoria === 'blazer' && ps.some((p) => ['jeans', 'tenis', 'camiseta'].includes(p.categoria)) ? `${maiusc(nm(J))} estrutura as peças casuais e sobe o nível do look.` : `${maiusc(nm(J))} entra como terceira peça e dá acabamento.`);
  if (K) { const p = B || g('inteiro'), r = p && par(p, K); if (r?.sil.por === 'alonga') add(0.88, `O salto ${de(K)} alonga a perna com ${nm(p)}.`); else if (K.categoria === 'tenis' && media(ps) >= 2.7) add(0.84, `${maiusc(nm(K))} tira a formalidade na medida.`); if (S && S.cor === K.cor) add(0.89, `Bolsa e calçado em ${nc(K.cor)} dão unidade.`); }
  if (x.clima) { const t = Math.round(sensacao(x.clima)), ok = Math.abs(l.folga) < 2; if (ok) add(0.9, t >= 26 ? `São peças leves, boas para os ${Math.round(x.clima.max)} °C previstos.` : t >= 19 ? `O peso das peças serve para uma variação de ${Math.round(x.clima.min)} a ${Math.round(x.clima.max)} °C.` : `As camadas seguram a mínima de ${Math.round(x.clima.min)} °C.`); }
  if (cor.length === 0 && roupa.length > 1 && !(T && B)) add(0.7, 'A paleta neutra é atemporal.');
  const esq = roupa.find((p) => !x.mem.vezes[p.id]); if (x.pedido.esquecidas && esq) add(0.99, `É uma chance de estrear ${nm(esq)}, que ainda não tem uso registrado.`);
  if (T && x.perfil.cartela && favorece(T.cor, x.perfil.cartela) > 0.55) add(0.86, `${maiusc(nc(T.cor))} perto do rosto favorece a sua cartela.`);
  return out.sort((a, b) => b[0] - a[0]).map((o) => o[1]);
}
function aviso(ps, x, l) {
  const t = sensacao(x.clima); if (t != null && l.folga < -2.6) return ps.some((p) => grupo(p) === 'terceira') ? 'Pode faltar agasalho para esse clima.' : 'Leve um agasalho: o look é leve para esse clima.'; if (t != null && l.folga > 2.8) return 'Pode ficar quente para esse clima.';
  if (x.clima?.chuva >= 60) return 'Há chance de chuva. Leve guarda-chuva.'; return '';
}
// O que falta no closet para atender ao pedido. Informa, sem sugerir compra.
function faltas(closet, x, L) {
  const tem = (g) => closet.some((p) => grupo(p) === g && p.disponivel !== false), f = [];
  if (!L.length) { if (!tem('inteiro') && !(tem('topo') && tem('base'))) f.push('Cadastre ao menos uma parte de cima e uma de baixo, ou um vestido, para eu montar looks.'); else f.push('Não encontrei uma combinação que funcione com essas condições. Tente soltar um dos critérios.'); return f; }
  if (!tem('calcado')) f.push('Ainda não há calçados cadastrados, então os looks saem sem eles.');
  const m = L.reduce((s, l) => s + media(l.ps), 0) / L.length; if (m < x.min - 0.4) f.push(`As peças do seu closet são mais informais do que ${x.o.nome.toLowerCase()} costuma pedir. Este é o melhor equilíbrio que encontrei.`); else if (m > x.max + 0.6) f.push('Seu closet tende ao arrumado para essa ocasião. Escolhi o mais descontraído.');
  if (L.every((l) => l.folga < -3)) f.push('Faltam peças quentes cadastradas para esse frio.');
  return f;
}
export const nomeEstilo = (id) => nomeDe(ESTILOS, id);
