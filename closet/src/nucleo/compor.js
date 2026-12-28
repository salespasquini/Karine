// Painel de styling: posiciona as fotos recortadas sem sobrepor, mantendo a proporção de cada uma.
// Medidas em fração da largura do painel. O painel tem largura 1 e altura ALT.
import { CAT } from './vocabulario.js';
export const ALT = 1.25;
const M = 0.05, V = 0.03;
// Altura de referência de cada peça, próxima do tamanho real, para que um sapato nunca pareça maior que uma calça
const REF = { blusa: 62, camiseta: 64, camisa: 70, regata: 56, cropped: 42, body: 66, sueter: 64, cardiga: 70, casaco: 98, blazer: 74, jaqueta: 62, calca: 102, jeans: 102, short: 42, bermuda: 56, saia: 62, vestido: 112, macacao: 132, conjunto: 120, sapato: 24, tenis: 24, sandalia: 26, bota: 40, rasteira: 24, bolsa: 34, cinto: 12, acessorio: 17, outro: 40 };
const AC = { colar: 22, brinco: 10, pulseira: 10, relogio: 14, anel: 7, oculos: 9, chapeu: 18, lenco: 34, cabelo: 10, cinto: 12 };
export function tamanho(p) {
  let h = p.categoria === 'acessorio' ? AC[p.tipo_acessorio] || 17 : REF[p.categoria] || 40; const ar = p.proporcao || 0.8, g = CAT[p.categoria]?.grupo;
  if (p.comprimento === 'curto') h *= g === 'inteiro' ? 0.8 : g === 'base' && p.categoria === 'saia' ? 0.68 : 1; if (p.comprimento === 'longo' && ['saia', 'vestido'].includes(p.categoria)) h *= p.categoria === 'saia' ? 1.45 : 1.2;
  let w = h * ar; const mx = { topo: 78, terceira: 82, base: 72, inteiro: 82, calcado: 40, bolsa: 40, acessorio: 26 }[g] || 60; if (w > mx) { w = mx; h = w / ar; } return { w, h };
}
export function compor(pecas) {
  const g = (p) => CAT[p.categoria]?.grupo || 'outro', it = pecas.map((p) => ({ id: p.id, g: g(p), ...tamanho(p) })), A = { esq: [], dir: [] };
  const pega = (k) => it.filter((i) => i.g === k), topo = pega('topo'), base = pega('base'), int = pega('inteiro'), ter = pega('terceira'), sap = pega('calcado'), bol = pega('bolsa'), ace = pega('acessorio'), ou = pega('outro');
  A.esq.push(...int, ...topo, ...base, ...ou); A.dir.push(...ter);
  if (!A.esq.length) { A.esq.push(...A.dir.splice(0)); }
  // Acessórios em cima, bolsa ao centro, calçado embaixo na coluna lateral
  A.dir.push(...ace, ...bol, ...sap); if (!A.esq.length) { const m = Math.ceil(A.dir.length / 2); A.esq = A.dir.splice(0, m); }
  // Com muita coisa ao lado, o calçado desce para baixo da peça principal
  const alt = (l) => l.reduce((s, i) => s + i.h, 0);
  if (sap.length && ter.length && ter[0].h > 60 && alt(A.dir) > alt(A.esq) * 1.25) { A.dir = A.dir.filter((i) => i.g !== 'calcado'); A.esq.push(...sap); }
  const larg = (l) => Math.max(0, ...l.map((i) => i.w)), cols = [A.esq, A.dir].filter((l) => l.length), W = 1 - 2 * M - V * (cols.length - 1), H = ALT - 2 * M;
  // Uma escala só para tudo preserva as proporções entre as peças
  let k = Math.min(W / cols.reduce((s, l) => s + larg(l), 0), ...cols.map((l) => (H - V * (l.length - 1)) / alt(l))); if (cols.length === 1 && cols[0].length === 1) k = Math.min(k, 0.0125);
  // Itens pequenos ganham um pouco de presença se houver folga na coluna
  const r = [], sobra = W - cols.reduce((s, l) => s + larg(l) * k, 0); let x = M + sobra / (cols.length + 1);
  cols.forEach((l) => {
    const lw = larg(l) * k; let f = 1; const livre = H - V * (l.length - 1) - alt(l) * k, peq = l.filter((i) => ['acessorio', 'bolsa', 'calcado'].includes(i.g)), hp = alt(peq) * k; if (peq.length && livre > 0) f = Math.min(1.35, 1 + (livre * 0.6) / hp);
    const T = l.map((i) => { const s = peq.includes(i) ? Math.min(f, Math.max(1, (lw + sobra / 3) / (i.w * k))) : 1; return { ...i, W: i.w * k * s, H: i.h * k * s }; }), tot = T.reduce((s, i) => s + i.H, 0), gap = T.length > 1 ? Math.min(0.09, (H - tot) / (T.length - 1)) : 0; let y = M + Math.max(0, (H - tot - gap * (T.length - 1)) / 2);
    for (const i of T) { r.push({ id: i.id, x: x + (lw - i.W) / 2, y, w: i.W, h: i.H }); y += i.H + gap; } x += lw + V + sobra / (cols.length + 1);
  });
  return r.map((i) => ({ id: i.id, x: +i.x.toFixed(4), y: +i.y.toFixed(4), w: +i.w.toFixed(4), h: +i.h.toFixed(4) }));
}
export const sobrepoe = (a, b, e = 0.002) => a.x + a.w > b.x + e && b.x + b.w > a.x + e && a.y + a.h > b.y + e && b.y + b.h > a.y + e;
