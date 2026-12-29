// Operações puras de imagem usadas pelo worker. Sem dependência de tela, para poderem ser testadas.
export function normalizar(m) { let a = Infinity, b = -Infinity; for (const v of m) { if (v < a) a = v; if (v > b) b = v; } const d = b - a || 1; return m.map((v) => (v - a) / d); }
export const niveis = (v, a = 0.3, b = 0.85) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// Mantém a peça principal e partes de tamanho relevante (o outro pé do par); apaga ilhas soltas do fundo
export function limparIlhas(m, w, h, min = 0.06) {
  const r = new Int32Array(w * h), tam = [0], pilha = []; let n = 0;
  for (let i = 0; i < m.length; i++) { if (r[i] || m[i] < 0.35) continue; n++; let t = 0; pilha.push(i); r[i] = n; while (pilha.length) { const p = pilha.pop(), x = p % w; t++; for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < m.length && !r[q] && m[q] >= 0.35) { r[q] = n; pilha.push(q); } } tam.push(t); }
  const maior = Math.max(...tam), fica = tam.map((t) => t >= maior * min); if (n < 2) return m;
  // Pixels fracos seguem a ilha vizinha mais próxima (raio 2)
  return m.map((v, i) => { if (r[i]) return fica[r[i]] ? v : 0; if (v < 0.02) return v; const x = i % w, y = (i / w) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && fica[r[Y * w + X]] && r[Y * w + X]) return v; } return 0; });
}
export function caixa(px, w, h, lim = 24) { let a = w, b = h, c = -1, d = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > lim) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return c < 0 ? null : { x: a, y: b, w: c - a + 1, h: d - b + 1 }; }
// Exposição: só clareia fotos escuras, com o mesmo ganho nos três canais. A proporção entre as cores não muda.
export function ganhoDeLuz(px, max = 1.22) { const h = new Uint32Array(256); let n = 0; for (let i = 0; i < px.length; i += 16) { h[Math.max(px[i], px[i + 1], px[i + 2])]++; n++; } let s = 0, v = 255; for (; v > 0; v--) { s += h[v]; if (s > n * 0.03) break; } return Math.max(1, Math.min(max, 232 / v)); }
// Parte da máscara que ficou no meio do caminho entre peça e fundo. Recorte firme fica abaixo de 0,05.
export function incerteza(m) { let meio = 0, t = 0; for (const v of m) { const x = (v - 0.12) / 0.76; if (x > 0.1) { t++; if (x < 0.9) meio++; } } return t < m.length * 0.004 ? 1 : meio / t; }
