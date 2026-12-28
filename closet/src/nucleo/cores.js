// Cor em OKLCH (perceptual): L luminosidade 0-1, C intensidade, H matiz em graus.
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gama = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export function rgbOklab(r, g, b) {
  r = lin(r / 255); g = lin(g / 255); b = lin(b / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function oklabRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((c) => Math.round(255 * gama(Math.min(1, Math.max(0, c)))));
}
export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const rgbHex = (c) => '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
export function lch(hex) { const [L, a, b] = rgbOklab(...hexRgb(hex)); return { L, C: Math.hypot(a, b), H: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 }; }

// neutro: combina com tudo. t: temperatura (1 quente, -1 fria, 0 neutra)
export const CORES = [
  ['preto', 'Preto', '#1b1b1d', 1, 0], ['branco', 'Branco', '#f6f6f5', 1, 0], ['offwhite', 'Off-white', '#ece4d4', 1, 1], ['cinza', 'Cinza', '#8b8c8f', 1, 0], ['cinzaclaro', 'Cinza-claro', '#c3c4c6', 1, 0], ['chumbo', 'Chumbo', '#46484c', 1, 0],
  ['bege', 'Bege', '#cbb594', 1, 1], ['nude', 'Nude', '#d9b3a0', 1, 1], ['caramelo', 'Caramelo', '#a9713c', 1, 1], ['marrom', 'Marrom', '#5d4030', 1, 1], ['marinho', 'Azul-marinho', '#222f4e', 1, -1], ['jeans', 'Azul jeans', '#5b7596', 1, -1],
  ['azulclaro', 'Azul-claro', '#a5c6e3', 0, -1], ['azul', 'Azul', '#2b62bd', 0, -1], ['turquesa', 'Turquesa', '#2ea6a8', 0, -1], ['verdeclaro', 'Verde-claro', '#afd3ae', 0, 0], ['verde', 'Verde', '#2f8a4e', 0, 0], ['verdeescuro', 'Verde-escuro', '#1f4a37', 0, -1], ['militar', 'Verde-militar', '#6a6a41', 1, 1],
  ['amareloclaro', 'Amarelo-claro', '#f2e39a', 0, 1], ['amarelo', 'Amarelo', '#f0c62b', 0, 1], ['mostarda', 'Mostarda', '#c08f22', 0, 1], ['laranja', 'Laranja', '#e6752a', 0, 1], ['terracota', 'Terracota', '#b1573a', 0, 1], ['coral', 'Coral', '#f0806a', 0, 1], ['vermelho', 'Vermelho', '#c3212c', 0, 0], ['vinho', 'Vinho', '#661b2c', 0, 0],
  ['rosaclaro', 'Rosa-claro', '#efc3cc', 0, -1], ['rosa', 'Rosa', '#df7e9e', 0, -1], ['pink', 'Pink', '#d62a80', 0, -1], ['lilas', 'Lilás', '#bfa8da', 0, -1], ['roxo', 'Roxo', '#67398f', 0, -1], ['dourado', 'Dourado', '#c9a24a', 1, 1], ['prateado', 'Prateado', '#b9bcc1', 1, -1],
].map(([id, nome, hex, neutro, t]) => ({ id, nome, hex, neutro: !!neutro, t, ...lch(hex) }));
export const COR = Object.fromEntries(CORES.map((c) => [c.id, c]));

const METAL = new Set(['dourado', 'prateado', 'jeans']); // só entram por escolha ou pelo tecido
// Tons de tecido real, mais apagados que a amostra: evitam que azul-acinzentado, rosé e taupe virem cinza ou caramelo
const TONS = { turquesa: ['#5d848e', '#3f7075', '#4e7f80'], azulclaro: ['#91b1d1', '#a1c8d2', '#8aa7b5'], jeans: ['#4e6a88'], azul: ['#4a7596', '#6b8098', '#3d5f85'], marinho: ['#3b4857', '#26313e', '#33425c'], rosa: ['#c48a8a', '#b57678'], rosaclaro: ['#dba9a7', '#d8b4b4'], nude: ['#c1988d', '#d3a58a', '#b98a78'], bege: ['#a8967f', '#b9a993', '#948579'], caramelo: ['#986349', '#b77359'], marrom: ['#726357', '#81654b', '#7a6659', '#402c23'], militar: ['#56563a', '#7d7a55', '#454a33'], verdeescuro: ['#33473c'], verde: ['#5b8a68'], vinho: ['#7a3a44', '#4d2028'], roxo: ['#5a4a70'], lilas: ['#a294b5'], mostarda: ['#a98a45'], offwhite: ['#dcd5c8'] };
const LAB = CORES.flatMap((c) => [c.hex, ...(TONS[c.id] || [])].map((h) => [c, rgbOklab(...hexRgb(h))]));
export function nomearCor(rgb, { jeans = false } = {}) {
  const [L, a, b] = rgbOklab(...rgb), C = Math.hypot(a, b); let m = null, d = 9;
  for (const [c, [l2, a2, b2]] of LAB) {
    if (METAL.has(c.id) && !(jeans && c.id === 'jeans')) continue;
    // matiz pesa mais que luminosidade: sombra de tecido não deve mudar o nome da cor
    const x = Math.hypot((L - l2) * 0.8, (a - a2) * 2, (b - b2) * 2) + (C < 0.02 && c.C > 0.035 ? 0.1 : 0); if (x < d) { d = x; m = c; }
  }
  return m.id;
}

// Cores da peça a partir dos pixels RGBA do recorte. Devolve [{cor, hex, parte}] em ordem de presença.
export function extrairCores(px, opts = {}) {
  const pts = [], passo = Math.max(1, Math.floor(px.length / 4 / 6000)) * 4;
  for (let i = 0; i < px.length; i += passo) if (px[i + 3] > 235) pts.push(rgbOklab(px[i], px[i + 1], px[i + 2]));
  if (pts.length < 20) return [];
  const ord = [...pts].sort((a, b) => a[0] - b[0]), K = 6; let cs = Array.from({ length: K }, (_, i) => [...ord[Math.floor((i + 0.5) / K * ord.length)]]), g = [];
  for (let it = 0; it < 12; it++) {
    g = cs.map(() => [0, 0, 0, 0]);
    for (const p of pts) { let k = 0, d = 9; cs.forEach((c, i) => { const x = (p[0] - c[0]) ** 2 * 0.6 + (p[1] - c[1]) ** 2 * 3 + (p[2] - c[2]) ** 2 * 3; if (x < d) { d = x; k = i; } }); const s = g[k]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
    cs = cs.map((c, i) => (g[i][3] ? [0, 1, 2].map((j) => g[i][j] / g[i][3]) : c));
  }
  const por = {};
  cs.forEach((c, i) => { if (!g[i][3]) return; const rgb = oklabRgb(c), cor = nomearCor(rgb, opts), n = g[i][3] / pts.length, o = (por[cor] ||= { cor, parte: 0, rgb: [0, 0, 0] }); o.parte += n; o.rgb = o.rgb.map((v, j) => v + rgb[j] * n); });
  // Sombras: preto/chumbo pequenos junto de cor escura, ou tons vizinhos da mesma família, não contam como cor extra
  return Object.values(por).map((o) => ({ cor: o.cor, parte: o.parte, hex: rgbHex(o.rgb.map((v) => Math.round(v / o.parte))) })).sort((a, b) => b.parte - a.parte);
}
const FAMILIA = [['preto', 'chumbo', 'marinho'], ['branco', 'offwhite', 'cinzaclaro'], ['cinza', 'cinzaclaro', 'chumbo'], ['bege', 'offwhite', 'nude', 'caramelo'], ['marrom', 'caramelo', 'chumbo'], ['azul', 'marinho', 'jeans', 'azulclaro'], ['verde', 'verdeescuro', 'verdeclaro', 'militar'], ['vermelho', 'vinho', 'coral', 'terracota'], ['rosa', 'rosaclaro', 'pink'], ['roxo', 'lilas'], ['amarelo', 'amareloclaro', 'mostarda'], ['laranja', 'coral', 'terracota']];
export const parentes = (a, b) => a === b || FAMILIA.some((f) => f.includes(a) && f.includes(b));
// Mesma cor com mais ou menos luz: dobra, sombra e brilho do tecido
function sombra(x, y) { const a = lch(x.hex), b = lch(y.hex), dl = Math.abs(a.L - b.L); if (Math.max(a.C, b.C) < 0.035) return dl < 0.32; if (Math.min(a.C, b.C) < 0.018) return dl < 0.22 && Math.max(a.C, b.C) < 0.05; const dh = Math.abs(a.H - b.H); return Math.min(dh, 360 - dh) < 24 && dl < 0.42; }
export function resumirCores(lista) {
  if (!lista.length) return { cor: 'preto', hex: '#1b1b1d', cores: [] };
  const gs = []; for (const x of lista) { const g = gs.find((k) => sombra(k[0], x)); g ? g.push(x) : gs.push([x]); }
  const R = gs.map((g) => { const t = g.reduce((s, x) => s + x.parte ** 2, 0), hex = g.length === 1 ? g[0].hex : rgbHex([0, 1, 2].map((i) => Math.round(g.reduce((s, x) => s + hexRgb(x.hex)[i] * x.parte ** 2, 0) / t))); return { hex, cor: g.length === 1 ? g[0].cor : g[0].cor === 'jeans' ? 'jeans' : nomearCor(hexRgb(hex)), parte: g.reduce((s, x) => s + x.parte, 0) }; }).sort((a, b) => b.parte - a.parte), [p, ...r] = R;
  return { cor: p.cor, hex: p.hex, cores: [...new Set(r.filter((x) => x.parte >= 0.13 && !parentes(x.cor, p.cor)).map((x) => x.cor))].slice(0, 3) };
}


const dH = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
// Harmonia entre duas cores: nota de 0 a 1 e o esquema que a explica
export function harmonia(x, y) {
  const a = COR[x], b = COR[y]; if (!a || !b) return { n: 0.6, tipo: 'neutro' };
  const claro = Math.abs(a.L - b.L);
  if (a.neutro && b.neutro) {
    if (x === y) return { n: 0.84, tipo: 'mono' };
    if (new Set([x, y, 'preto', 'marinho']).size === 2) return { n: 0.62, tipo: 'proximo' };
    if ((x === 'preto' && y === 'marrom') || (y === 'preto' && x === 'marrom')) return { n: 0.66, tipo: 'proximo' };
    return { n: claro > 0.35 ? 0.95 : a.t * b.t < 0 && claro < 0.15 ? 0.68 : 0.86, tipo: claro > 0.35 ? 'contraste' : 'neutros' };
  }
  if (a.neutro || b.neutro) { const c = a.neutro ? b : a, n = a.neutro ? a : b; return { n: n.t * c.t < 0 && n.C > 0.03 ? 0.82 : claro > 0.12 ? 0.93 : 0.85, tipo: 'base' }; }
  if (x === y) return { n: 0.86, tipo: 'mono' };
  const h = dH(a.H, b.H), forte = a.C > 0.13 && b.C > 0.13;
  if (h < 28) return { n: claro > 0.1 ? 0.88 : 0.72, tipo: 'mono' };
  if (h < 62) return { n: forte ? 0.72 : 0.8, tipo: 'analogo' };
  if (h > 148) return { n: forte ? 0.68 : 0.82, tipo: 'complementar' };
  if (h > 105 && h < 135) return { n: forte ? 0.48 : 0.64, tipo: 'triade' };
  return { n: forte ? 0.3 : 0.5, tipo: 'tensao' };
}
// Coloração pessoal: quanto a cor perto do rosto favorece a cartela informada
export const CARTELAS = [['', 'Não sei'], ['primavera', 'Primavera (quente e clara)'], ['verao', 'Verão (fria e suave)'], ['outono', 'Outono (quente e profunda)'], ['inverno', 'Inverno (fria e intensa)']];
export function favorece(cor, cartela) {
  const c = COR[cor]; if (!c || !cartela) return 0;
  const quente = cartela === 'primavera' || cartela === 'outono'; let n = c.t * (quente ? 0.6 : -0.6);
  if (cartela === 'primavera') n += c.L > 0.7 ? 0.4 : c.L < 0.35 ? -0.4 : 0;
  if (cartela === 'verao') n += c.C < 0.1 && c.L > 0.55 ? 0.4 : cor === 'preto' || c.C > 0.18 ? -0.4 : 0;
  if (cartela === 'outono') n += c.L < 0.65 && c.C > 0.04 ? 0.4 : cor === 'preto' ? -0.3 : 0;
  if (cartela === 'inverno') n += cor === 'preto' || cor === 'branco' || c.C > 0.16 ? 0.6 : c.t === 1 ? -0.2 : 0;
  return Math.max(-1, Math.min(1, n));
}
