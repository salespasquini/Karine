// Melhoria de fotos sem gerar nada: cada pixel do resultado vem da foto original, só mudando de lugar (giro e perspectiva)
// ou de claridade (luz e sombra dos vincos). Os três canais recebem sempre o mesmo ganho, então a cor da peça não muda.
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const SRGB = Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const c = i / 4096; return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); });
const cod = (v) => SRGB[v >= 1 ? 4096 : (v * 4096 + 0.5) | 0];

// ---------- Silhueta ----------
const N = 96;
// Amostra a máscara em uma grade N×N já girada, centrada na peça. `giro` em graus, sentido horário.
function silhueta(px, w, h) { const pts = [], passo = Math.max(1, Math.round(Math.max(w, h) / 160)); let sx = 0, sy = 0; for (let y = 0; y < h; y += passo) for (let x = 0; x < w; x += passo) if (px[(y * w + x) * 4 + 3] > 127) { pts.push(x, y); sx += x; sy += y; } const n = pts.length / 2 || 1, cx = sx / n, cy = sy / n; let r = 1; for (let i = 0; i < pts.length; i += 2) r = Math.max(r, Math.hypot(pts[i] - cx, pts[i + 1] - cy)); return { pts, cx, cy, r }; }
function espelho({ pts, cx, cy, r }, giro) {
  const a = giro * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = (N / 2 - 2) / r, g = new Uint8Array(N * N); let n = 0;
  for (let i = 0; i < pts.length; i += 2) { const x = pts[i] - cx, y = pts[i + 1] - cy, X = Math.round((x * c - y * s) * k + N / 2), Y = Math.round((x * s + y * c) * k + N / 2); if (!g[Y * N + X]) { g[Y * N + X] = 1; n++; } }
  let m = 0; for (let e = N - 8; e <= N + 8; e++) { let ig = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const z = e - x; if (g[y * N + x] && z >= 0 && z < N && g[y * N + z]) ig++; } m = Math.max(m, ig / (2 * n - ig)); } return m;
}
// Roupa estendida é parecida dos dois lados. O giro que deixa a silhueta mais simétrica é o que põe a peça reta.
export function inclinacao(px, w, h, base = 0, max = 32) {
  const s = silhueta(px, w, h), nota = (a) => espelho(s, base + a) - Math.abs(a) * 0.0006, zero = espelho(s, base); let m = 0, v = zero;
  for (let a = -max; a <= max; a += 2) { const n = nota(a); if (n > v) { v = n; m = a; } } for (const a of [m - 1, m - 0.5, m + 0.5, m + 1]) { const n = nota(a); if (n > v) { v = n; m = a; } }
  return { giro: m, simetria: +v.toFixed(3), ganho: +(v - zero).toFixed(3), noLimite: Math.abs(m) >= max - 1 };
}

// ---------- Geometria ----------
// giro em graus; pv e ph corrigem o trapézio de foto tirada de longe ou de lado (-0,3 a 0,3)
export function transformar(px, w, h, { giro = 0, pv = 0, ph = 0 } = {}) {
  if (!giro && !pv && !ph) return { px: new Uint8ClampedArray(px), w, h };
  const a = giro * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), folga = 1 + Math.max(Math.abs(pv), Math.abs(ph)), W = Math.ceil((Math.abs(w * c) + Math.abs(h * s)) * folga), H = Math.ceil((Math.abs(w * s) + Math.abs(h * c)) * folga), o = new Uint8ClampedArray(W * H * 4);
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    let u = X + 0.5 - W / 2, v = Y + 0.5 - H / 2; const U = u * (1 + pv * (2 * v / H)), Vv = v * (1 + ph * (2 * u / W)); u = U; v = Vv;
    const x = u * c + v * s + w / 2 - 0.5, y = -u * s + v * c + h / 2 - 0.5, x0 = Math.floor(x), y0 = Math.floor(y); if (x0 < -1 || y0 < -1 || x0 >= w || y0 >= h) continue; const fx = x - x0, fy = y - y0; let R = 0, G = 0, B = 0, A = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const xx = x0 + i, yy = y0 + j; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const p = (yy * w + xx) * 4, k = (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * px[p + 3]; A += k; R += px[p] * k; G += px[p + 1] * k; B += px[p + 2] * k; }
    if (A > 0.5) { const q = (Y * W + X) * 4; o[q] = R / A; o[q + 1] = G / A; o[q + 2] = B / A; o[q + 3] = A; }
  } return { px: o, w: W, h: H };
}

// ---------- Médias dentro da peça ----------
function media1(src, w, h, r) { // média móvel nas duas direções, em O(1) por pixel
  const t = new Float32Array(src.length), o = new Float32Array(src.length);
  for (let y = 0; y < h; y++) { const b = y * w; let s = 0; for (let x = 0; x <= Math.min(r, w - 1); x++) s += src[b + x]; for (let x = 0; x < w; x++) { t[b + x] = s; if (x + r + 1 < w) s += src[b + x + r + 1]; if (x - r >= 0) s -= src[b + x - r]; } }
  const s = new Float64Array(w); for (let y = 0; y <= Math.min(r, h - 1); y++) for (let x = 0; x < w; x++) s[x] += t[y * w + x];
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) o[y * w + x] = s[x]; if (y + r + 1 < h) for (let x = 0; x < w; x++) s[x] += t[(y + r + 1) * w + x]; if (y - r >= 0) for (let x = 0; x < w; x++) s[x] -= t[(y - r) * w + x]; } return o;
}
const naPeca = (v, m, w, h, r) => { const a = new Float32Array(v.length); for (let i = 0; i < a.length; i++) a[i] = v[i] * m[i]; const s = media1(a, w, h, r), n = media1(m, w, h, r); for (let i = 0; i < s.length; i++) s[i] = n[i] > 0.5 ? s[i] / n[i] : v[i]; return s; };
const suave = (v, m, w, h, r) => naPeca(naPeca(v, m, w, h, r), m, w, h, r);
// Separa o tecido liso do que é desenho: estampa, logo, botão e etiqueta mudam de tom ou têm contraste forte; vinco só muda a claridade.
// Devolve 1 no tecido e 0 no desenho, com transição suave. O desenho nunca é alisado.
function tecido(px, { m, L, s }, w, h) {
  const n = w * h, r = Math.max(3, Math.round(s * 0.1)), a = new Float32Array(n), b = new Float32Array(n); let g = m;
  for (let i = 0; i < n; i++) if (m[i]) { const p = i * 4, R = LIN[px[p]] + 0.006, G = LIN[px[p + 1]] + 0.006, B = LIN[px[p + 2]] + 0.006, t = R + G + B; a[i] = R / t; b[i] = G / t; }
  const fa = suave(a, m, w, h, 1), fb = suave(b, m, w, h, 1), fl = suave(L, m, w, h, 1);
  for (let v = 0; v < 3; v++) { const A = naPeca(a, g, w, h, r), B = naPeca(b, g, w, h, r), M = naPeca(L, g, w, h, r), q = new Float32Array(n); for (let i = 0; i < n; i++) if (m[i]) { const tol = 0.03 + 0.0012 / (Math.exp(L[i]) + 0.02); q[i] = Math.hypot(fa[i] - A[i], fb[i] - B[i]) < tol && Math.abs(fl[i] - M[i]) < 0.62 ? 1 : 0; } g = q; }
  const d = Math.max(1, Math.round(s * 0.006)), fora = new Float32Array(n); for (let i = 0; i < n; i++) fora[i] = m[i] && !g[i] ? 1 : 0; const perto = media1(media1(fora, w, h, d), w, h, d), T = (2 * d + 1) ** 4, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = g[i] * lim(1 - 5 * perto[i] / T, 0, 1); return { g, peso: o };
}
function preparar(px, w, h) { const n = w * h, m = new Float32Array(n), L = new Float32Array(n); let area = 0; for (let i = 0; i < n; i++) { const p = i * 4; m[i] = px[p + 3] > 200 ? 1 : 0; area += m[i]; L[i] = Math.log(0.2126 * LIN[px[p]] + 0.7152 * LIN[px[p + 1]] + 0.0722 * LIN[px[p + 2]] + 0.02); } return { m, L, area, s: Math.sqrt(area) || 1 }; }
const faixas = (s) => [Math.max(1, Math.round(s * 0.0025)), Math.max(4, Math.round(s * 0.075))];

// Quanto a claridade cai de um lado ao outro da peça (plano ajustado por mínimos quadrados, ignorando estampa e detalhes)
function plano({ m, L }, w, h) {
  let k = [0, 0, 0], sd = Infinity; const P = Math.max(1, Math.round(Math.sqrt(w * h) / 160));
  for (let volta = 0; volta < 4; volta++) {
    const A = [0, 0, 0, 0, 0, 0], b = [0, 0, 0]; let n = 0, e2 = 0;
    for (let y = 0; y < h; y += P) for (let x = 0; x < w; x += P) { const i = y * w + x; if (!m[i]) continue; const u = 2 * x / w - 1, v = 2 * y / h - 1, e = L[i] - (k[0] + k[1] * u + k[2] * v); if (volta && Math.abs(e) > 1.6 * sd) continue; A[0]++; A[1] += u; A[2] += v; A[3] += u * u; A[4] += u * v; A[5] += v * v; b[0] += L[i]; b[1] += u * L[i]; b[2] += v * L[i]; }
    const d = A[0] * (A[3] * A[5] - A[4] ** 2) - A[1] * (A[1] * A[5] - A[4] * A[2]) + A[2] * (A[1] * A[4] - A[3] * A[2]); if (Math.abs(d) < 1e-6) return { k: [0, 0, 0], sd: 1 };
    const D = (p, q, r) => (p * (A[3] * A[5] - A[4] ** 2) - A[1] * (q * A[5] - A[4] * r) + A[2] * (q * A[4] - A[3] * r)) / d; k = [D(...b), (A[0] * (b[1] * A[5] - A[4] * b[2]) - b[0] * (A[1] * A[5] - A[4] * A[2]) + A[2] * (A[1] * b[2] - b[1] * A[2])) / d, (A[0] * (A[3] * b[2] - b[1] * A[4]) - A[1] * (A[1] * b[2] - b[1] * A[2]) + b[0] * (A[1] * A[4] - A[3] * A[2])) / d];
    for (let y = 0; y < h; y += P) for (let x = 0; x < w; x += P) { const i = y * w + x; if (!m[i]) continue; n++; e2 += (L[i] - (k[0] + k[1] * (2 * x / w - 1) + k[2] * (2 * y / h - 1))) ** 2; } sd = Math.sqrt(e2 / (n || 1)) || 1e-3;
  } return { k, sd };
}
// Medidas da foto, para dizer o que está errado e quanto corrigir
export function medir(px, w, h) {
  const d = preparar(px, w, h), [a, b] = faixas(d.s), { g, peso } = tecido(px, d, w, h), fina = suave(d.L, g, w, h, a), base = suave(d.L, g, w, h, b); let v = 0, q = 0, nit = 0, nn = 0, est = 0, liso = 0; const ls = [];
  for (let i = 0; i < d.m.length; i++) if (d.m[i]) { if (peso[i] > 0.5) { v += (fina[i] - base[i]) ** 2; liso++; } q++; if (px[i * 4] > 250 && px[i * 4 + 1] > 250 && px[i * 4 + 2] > 250) est++; if (i % 7 === 0) ls.push(d.L[i]); const x = i % w; if (x > 0 && x < w - 1 && i >= w && i < d.m.length - w && d.m[i - 1] && d.m[i + 1] && d.m[i - w] && d.m[i + w]) { nit += Math.abs(4 * d.L[i] - d.L[i - 1] - d.L[i + 1] - d.L[i - w] - d.L[i + w]); nn++; } }
  ls.sort((x, y) => x - y); const pl = plano(d, w, h);
  return { vincos: +Math.sqrt(v / (liso || 1)).toFixed(4), nitidez: +(nit / (nn || 1)).toFixed(4), estourada: +(est / (q || 1)).toFixed(3), queda: +(2 * Math.hypot(pl.k[1], pl.k[2])).toFixed(3), mediana: ls.length ? +Math.exp(ls[ls.length >> 1]).toFixed(4) : 0, lado: Math.round(d.s), liso: +(liso / (q || 1)).toFixed(2) };
}
// Clareia, nivela a luz, reduz a sombra dos vincos e recupera a nitidez. `ajuste`: { luz, nivelar, vincos, nitidez, calor }
export function tratar(px, w, h, { luz = 1, nivelar = 0, vincos = 0, nitidez = 0, calor = 0 } = {}) {
  const d = preparar(px, w, h), [a, b] = faixas(d.s), n = w * h, K = new Float32Array(n), o = new Uint8ClampedArray(px);
  if (vincos || nitidez) { const T = vincos ? tecido(px, d, w, h) : null, fina = T && suave(d.L, T.g, w, h, a), base = T && suave(d.L, T.g, w, h, b), fin = nitidez ? suave(d.L, d.m, w, h, 1) : null; for (let i = 0; i < n; i++) if (d.m[i]) { if (vincos) K[i] -= vincos * T.peso[i] * (fina[i] - base[i]); if (nitidez) K[i] += lim(nitidez * (T ? 1 - 0.8 * T.peso[i] : 1) * (d.L[i] - fin[i]), -0.18, 0.18); } }
  if (nivelar) { const { k } = plano(d, w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) K[y * w + x] -= lim(nivelar * (k[1] * (2 * x / w - 1) + k[2] * (2 * y / h - 1)), -0.4, 0.4); }
  // A claridade média da peça fica onde estava: nem o alisamento nem o nivelamento podem escurecer ou desbotar a cor
  let s0 = 0, s1 = 0; for (let i = 0; i < n; i++) if (d.m[i]) { const y = Math.exp(d.L[i]) - 0.02; s0 += y; s1 += y * Math.exp(K[i]); } const eq = s1 > 0 ? s0 / s1 : 1, g = LIN[Math.round(255 / Math.max(1, luz))] , gl = luz > 1 ? 1 / g : 1, cr = 1 + 0.18 * calor, cb = 1 - 0.18 * calor;
  for (let i = 0; i < n; i++) { const p = i * 4; if (!px[p + 3]) continue; let r = LIN[px[p]], v = LIN[px[p + 1]], z = LIN[px[p + 2]]; const mx = Math.max(r, v, z) || 1, k = Math.min(Math.exp(K[i]) * eq * gl, Math.max(1, 1 / mx)); r *= k * cr; v *= k; z *= k * cb; o[p] = cod(r); o[p + 1] = cod(v); o[p + 2] = cod(z); }
  return o;
}
// Só mexe na linha fina entre a peça e o fundo: tule, renda, pelo e franja são largos e semitransparentes de verdade, e ficam como estão.
// Contorno: apara a franja semitransparente e troca a cor do fundo que sobrou nela pela cor da própria peça, logo ao lado
export function limparBorda(px, w, h, aparar = true) {
  const n = w * h, o = new Uint8ClampedArray(px), dentro = new Float32Array(n), R = [0, 1, 2].map(() => new Float32Array(n)); let r = Math.max(2, Math.round(Math.max(w, h) / 420)), tem = 0;
  const al = new Float32Array(n); for (let i = 0; i < n; i++) al[i] = px[i * 4 + 3] / 255; const viz = media1(al, w, h, r), T = (2 * r + 1) ** 2;
  for (let i = 0; i < n; i++) if (viz[i] >= T * 0.985) { dentro[i] = 1; tem++; for (let c = 0; c < 3; c++) R[c][i] = px[i * 4 + c]; } if (tem < n * 0.01) return o;
  const vazio = new Float32Array(n); for (let i = 0; i < n; i++) vazio[i] = al[i] < 0.05 ? 1 : 0; const fora = media1(vazio, w, h, r + 1), miolo = media1(dentro, w, h, r + 2);
  const q = r * 2 + 1, D = media1(dentro, w, h, q), C = R.map((x) => media1(x, w, h, q));
  for (let i = 0; i < n; i++) { const p = i * 4; if (!px[p + 3] || dentro[i] || fora[i] < 0.5 || miolo[i] < 0.5) continue; const a = al[i], f = a >= 0.98 ? 0.35 : 1; if (D[i] > 0.5) for (let c = 0; c < 3; c++) o[p + c] = px[p + c] * (1 - f) + (C[c][i] / D[i]) * f; if (!aparar) continue; const t = lim((a - 0.35) / 0.6, 0, 1); o[p + 3] = Math.round(255 * t * t * (3 - 2 * t)); } return o;
}
// Trava de fidelidade: tom e saturação médios antes e depois. Só compara cor, porque a claridade pode ter sido corrigida.
export function desvioDeCor(a, b) { const c = (px) => { let r = 0, g = 0, z = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { r += LIN[px[i]]; g += LIN[px[i + 1]]; z += LIN[px[i + 2]]; } const s = r + g + z || 1; return [r / s, g / s, z / s]; }, x = c(a), y = c(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }

// ---------- Decisões ----------
// Peça escura não é foto escura. Só clareia sozinho se o fundo serve de referência: neutro e claro, mas apagado pela falta de luz.
// Recebe a foto e a máscara da peça em tamanho reduzido. Sem referência devolve 1 e a decisão fica com a pessoa.
export function luzPeloFundo(px, mask, max = 1.35) {
  const v = []; for (let i = 0; i < px.length; i += 4) if (mask[i + 3] < 10) v.push([0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2], (Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2])) / (Math.max(px[i], px[i + 1], px[i + 2]) || 1)]);
  if (v.length < px.length / 4 * 0.05) return 1; v.sort((a, b) => a[0] - b[0]); const topo = v.slice(Math.floor(v.length * 0.7)), ref = v[Math.floor(v.length * 0.95)][0], croma = topo.reduce((s, x) => s + x[1], 0) / topo.length;
  return ref < 85 || croma > 0.2 ? 1 : lim(222 / ref, 1, max);
}
const ROUPA = ['topo', 'base', 'inteiro', 'terceira'];
// Vinco de tecido liso é defeito da foto. Em jeans lavado, renda, tricô ou pelo, a variação de claridade é a própria peça.
const ALISAR = { jeans: 0.25, couro: 0.2, camurca: 0.2, veludo: 0.25, cetim: 0.45, moletom: 0.5, trico: 0, renda: 0, transparente: 0, pelo: 0, paete: 0 };
export const VARIANTES = [['Equilibrada', 1], ['Mais suave', 0.45], ['Mais forte', 1.5]];
export function ajustesPara(ficha, grupo, m, luz, variante = 0) {
  const f = VARIANTES[variante % VARIANTES.length][1], roupa = ROUPA.includes(grupo), lisa = !ficha.estampa || ficha.estampa === 'lisa', quase = ficha.estampa === 'grafica', jeans = ['jeans'].includes(ficha.categoria) || ficha.tecido === 'jeans';
  let v = !roupa || (!lisa && !quase) ? 0 : jeans ? ALISAR.jeans : ALISAR[ficha.tecido] ?? 0.65; if (['saia', 'vestido'].includes(ficha.categoria)) v *= 0.7; if (m.liso < 0.45) v = 0;
  return { luz, vincos: +lim(v * f, 0, 0.95).toFixed(2), nivelar: roupa && lisa && !(ficha.cores || []).length && m.queda > 0.3 ? +lim(0.5 * f, 0, 0.8).toFixed(2) : 0, nitidez: +(0.4 * Math.min(1, f)).toFixed(2), calor: 0 };
}
// Só gira se a simetria melhorar de verdade; quanto maior o giro, mais evidência
export const giroConfiavel = (e) => !e.noLimite && Math.abs(e.giro) >= 1 && e.simetria >= (Math.abs(e.giro) > 15 ? 0.86 : 0.8) && e.ganho >= 0.008 + 0.0035 * Math.abs(e.giro);
// O que foi encontrado. `feito`: true corrigido, 'parte' reduzido, false não dá para corrigir sem inventar
export function relatorio({ m, aj, escura, giro, quarto, deitada, simetria, grupo, corte, manual }) {
  const r = [], add = (feito, texto) => r.push({ feito, texto }), roupa = ROUPA.includes(grupo);
  if (quarto) add(true, quarto === 180 ? 'Estava de cabeça para baixo' : 'Estava deitada'); if (deitada) add(false, 'Parece deitada, mas não tenho certeza do lado. Use “Girar”'); if (Math.abs(giro) >= 1) add(true, `${manual ? 'Girada' : 'Endireitada'} em ${String(Math.abs(giro)).replace('.', ',')}°`);
  if (aj.luz > 1.04) add(true, 'Foto escura, clareada. Confira se a cor está fiel'); if (aj.nivelar) add(true, 'Luz desigual, nivelada');
  if (roupa && m.vincos > 0.05 && m.liso >= 0.45) aj.vincos ? add('parte', 'Vincos suavizados') : 0;
  if (aj.luz <= 1.04 && escura && !manual) add(false, 'A foto parece escura, mas não clareei para não arriscar a cor. Se precisar, use “Luz” em Ajustar à mão');
  if (m.estourada > 0.2) add(false, 'Há partes estouradas: o detalhe se perdeu na foto'); if (m.lado < 330) add(false, 'Foto pequena: fotografe mais de perto para ter nitidez');
  if (roupa && corte && (corte[0] < 0.001 || corte[1] < 0.001 || corte[0] + corte[2] > 0.999 || corte[1] + corte[3] > 0.999)) add(false, 'A peça encosta na borda da foto e pode estar cortada');
  if (roupa && simetria < 0.76) add(false, 'Parece dobrada ou caída para um lado. Estique e fotografe de novo');
  add(true, 'Contorno limpo, peça centralizada'); return r;
}
