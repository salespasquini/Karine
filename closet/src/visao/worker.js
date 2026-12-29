// Worker de visão: recorta, trata e reconhece, uma foto por vez, fora da tela principal.
import * as ort from 'onnxruntime-web/wasm';
import { MODELOS } from './modelos.js';
import { normalizar, niveis, limparIlhas, caixa, ganhoDeLuz, incerteza } from './imagem.js';
import { classificar, codificar } from './leitura.js';
import { ajustesPara, desvioDeCor, giroConfiavel, inclinacao, limparBorda, luzPeloFundo, medir, relatorio, transformar, tratar } from './melhorar.js';
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1; ort.env.logLevel = 'error';
let aberta = null, base = './';

async function baixar(k) {
  const m = MODELOS[k], url = new URL(m.url, base).href, c = await caches.open('alinho-modelos').catch(() => null), tem = await c?.match(url); if (tem) return tem.arrayBuffer();
  const r = await fetch(url); if (!r.ok) throw new Error('modelo ' + r.status);
  const partes = []; let n = 0, ult = 0; const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; partes.push(value); n += value.length; if (n - ult > 1.5e6) { ult = n; postMessage({ tipo: 'baixando', nome: m.nome, pct: Math.min(0.99, n / m.bytes) }); } }
  const b = new Blob(partes); await c?.put(url, new Response(b)).catch(() => {}); postMessage({ tipo: 'baixando', nome: null }); return b.arrayBuffer();
}
// Só um modelo aberto por vez: o pico de memória no celular é o do maior, não a soma
async function sessao(k) { if (aberta?.k === k) return aberta.s; if (aberta) { await aberta.s.release(); aberta = null; } const s = await ort.InferenceSession.create(await baixar(k), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); aberta = { k, s }; return s; }

const tela = (w, h) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return [c, x]; };
async function abrir(blob, max) { const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(b.width, b.height)), w = Math.round(b.width * k), h = Math.round(b.height * k), [c, x] = tela(w, h); x.drawImage(b, 0, 0, w, h); b.close(); return [c, x, w, h]; }
function tensor(src, n, media, desvio, max = false) { const [, x] = tela(n, n); x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.drawImage(src, 0, 0, n, n); const p = x.getImageData(0, 0, n, n).data, t = new Float32Array(3 * n * n); let m = 255; if (max) { m = 1; for (let i = 0; i < p.length; i += 4) m = Math.max(m, p[i], p[i + 1], p[i + 2]); } for (let i = 0; i < n * n; i++) for (let c = 0; c < 3; c++) t[c * n * n + i] = (p[i * 4 + c] / m - media[c]) / desvio[c]; return new ort.Tensor('float32', t, [1, 3, n, n]); }
const IN = [[0.485, 0.456, 0.406], [0.229, 0.224, 0.225]];
async function rodar(k, t) { const s = await sessao(k), r = await s.run({ [s.inputNames[0]]: t }); return r; }
// Aumenta a máscara com suavização e devolve um canal por pixel
function ampliar(m, n, w, h) { const [a, x] = tela(n, n), d = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { d.data[i * 4] = Math.round(m[i] * 255); d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); const [, y] = tela(w, h); y.drawImage(a, 0, 0, w, h); const p = y.getImageData(0, 0, w, h).data, o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = p[i * 4] / 255; return o; }

// Repete a cor do contorno em volta da foto: peça encostada na borda confunde o recorte
function comMargem(c) {
  const { width: w, height: h } = c, p = Math.round(Math.max(w, h) * 0.14), d = c.getContext('2d').getImageData(0, 0, w, h).data, cs = [[], [], []], passo = Math.max(1, Math.round((w + h) / 800));
  const por = (x, y) => { for (let k = 0; k < 3; k++) cs[k].push(d[(y * w + x) * 4 + k]); }; for (let x = 0; x < w; x += passo) { por(x, 2); por(x, h - 3); } for (let y = 0; y < h; y += passo) { por(2, y); por(w - 3, y); }
  const [o, x] = tela(w + 2 * p, h + 2 * p); x.fillStyle = `rgb(${cs.map((l) => l.sort((a, b) => a - b)[l.length >> 1])})`; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, p, p); return [o, p];
}
async function prever(c, leve) { const n = leve ? 320 : 1024, r = await rodar(leve ? 'leve' : 'recorte', leve ? tensor(c, n, ...IN, true) : tensor(c, n, [0.5, 0.5, 0.5], [1, 1, 1])), m = normalizar(Float32Array.from(Object.values(r)[0].data.subarray(0, n * n))); return { m, n, g: incerteza(m) }; }
// Máscara no tamanho da foto. Se o modelo ficou em dúvida, tenta com margem e depois com o modelo leve, e fica com o recorte mais firme.
async function mascara(c, w, h, leve) {
  const cheia = (r, p) => { const m = limparIlhas(r.m, r.n, r.n); if (!p) return ampliar(m, r.n, w, h); const W = w + 2 * p, g = ampliar(m, r.n, W, h + 2 * p), o = new Float32Array(w * h); for (let y = 0; y < h; y++) o.set(g.subarray((y + p) * W + p, (y + p) * W + p + w), y * w); return o; };
  let r = await prever(c, leve), p = 0; if (r.g > 0.12) { const [cm, pm] = comMargem(c), tentar = async (l) => { const s = await prever(cm, l); if (s.g < r.g) { r = s; p = pm; } }; await tentar(leve); if (r.g > 0.25 && !leve) await tentar(true); }
  return { al: cheia(r, p), incerto: r.g > 0.2 };
}
const codif = async (c, tipo = 'image/webp', q = 0.92) => { const b = await c.convertToBlob({ type: tipo, quality: q }); return b.type === tipo ? b : c.convertToBlob({ type: 'image/png' }); };
export async function finalizar(c, x, w, h) {
  const b = caixa(x.getImageData(0, 0, w, h).data, w, h); if (!b || b.w < 12 || b.h < 12) return null;
  const f = 0.015 * Math.max(b.w, b.h), W = b.w + 2 * f, H = b.h + 2 * f, k = Math.min(1, 1100 / Math.max(W, H)), faz = (s) => { const [o, y] = tela(Math.max(1, Math.round(W * s)), Math.max(1, Math.round(H * s))); y.drawImage(c, b.x, b.y, b.w, b.h, f * s, f * s, b.w * s, b.h * s); return o; };
  return { tratada: await codif(faz(k)), miniatura: await codif(faz(Math.min(k, 380 / Math.max(W, H)))), proporcao: +(W / H).toFixed(4), corte: [(b.x - f) / w, (b.y - f) / h, W / w, H / h].map((v) => +v.toFixed(5)), tela: faz(Math.min(k, 520 / Math.max(W, H))) };
}
function aplicar(x, w, h, al, ganho) { const d = x.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < al.length; i++) { const a = niveis(al[i]); p[i * 4 + 3] = Math.round(a * 255); if (ganho > 1.02) for (let c = 0; c < 3; c++) p[i * 4 + c] = Math.min(255, p[i * 4 + c] * ganho); } x.putImageData(d, 0, 0); }

async function recortar({ foto, leve }) {
  const [c, x, w, h] = await abrir(foto, 1600), ganho = ganhoDeLuz(x.getImageData(0, 0, w, h).data);
  const [oc, ox] = tela(w, h); ox.drawImage(c, 0, 0); const original = await oc.convertToBlob({ type: 'image/jpeg', quality: 0.88 });
  const { al, incerto } = await mascara(c, w, h, leve); aplicar(x, w, h, al, ganho);
  const r = await finalizar(c, x, w, h); if (!r) return { original, vazio: true };
  const { tela: t, ...img } = r; return { original, ...img, incerto, pixels: t.getContext('2d').getImageData(0, 0, t.width, t.height).data };
}
async function reconhecer({ tratada }) {
  const b = await createImageBitmap(tratada), n = Math.ceil(Math.max(b.width, b.height) * 1.06), [q, x] = tela(n, n); x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.drawImage(b, (n - b.width) / 2, (n - b.height) / 2);
  const r = await rodar('reconhecimento', tensor(q, 224, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5])), t = r.image_embeds || r.pooler_output || Object.values(r).find((v) => v.dims.length === 2); return { vetor: codificar(t.data) };
}
// Classes do segformer: 1 chapéu, 3 óculos, 4 blusa, 5 saia, 6 calça, 7 vestido, 8 cinto, 9-10 sapatos, 16 bolsa, 17 lenço
const CLASSES = { topo: [4, 7], terceira: [4, 7], base: [5, 6], inteiro: [4, 5, 6, 7], calcado: [9, 10], bolsa: [16], acessorio: [1, 3, 8, 17] };
const CORPO = [2, 11, 12, 13, 14, 15];
// Com `tratada`, parte da peça já recortada (a posição dela na original vem em `corte`). `conferir`: só mexe se houver mesmo um corpo na foto.
async function tirarPessoa({ foto, tratada, corte = [0, 0, 1, 1], grupo, leve, conferir }) {
  const [c, x, w, h] = await abrir(tratada || foto, 1600), ganho = tratada ? 1 : ganhoDeLuz(x.getImageData(0, 0, w, h).data), L = Math.ceil(Math.max(w, h) * 1.06), ox = Math.round((L - w) / 2), oy = Math.round((L - h) / 2), [q, y] = tela(L, L); y.fillStyle = '#fff'; y.fillRect(0, 0, L, L); y.drawImage(c, ox, oy);
  const r = Object.values(await rodar('corpo', tensor(q, 512, ...IN)))[0], [, K, H, W] = r.dims, d = r.data, cl = CLASSES[grupo] || CLASSES.inteiro, m = new Float32Array(H * W), pele = new Float32Array(H * W); let area = 0, corpo = 0, roupas = 0, parcial = false;
  for (let i = 0; i < H * W; i++) { let t = 0, s = 0, mx = -Infinity, km = 0; for (let k = 0; k < K; k++) if (d[k * H * W + i] > mx) { mx = d[k * H * W + i]; km = k; } for (let k = 0; k < K; k++) { const e = Math.exp(d[k * H * W + i] - mx); t += e; if (cl.includes(k)) s += e; if (CORPO.includes(k)) pele[i] += e; } m[i] = s / t; pele[i] /= t; if (m[i] > 0.5) area++; if (CORPO.includes(km)) corpo++; else if (km) roupas++; }
  if (conferir && corpo < 0.045 * roupas) return { semCorpo: true }; 
  // Peça que o segmentador não conhece: tira só rosto, cabelo e pele, e pede conferência
  if (area < H * W * 0.03) { if (corpo < 0.045 * roupas) return { nada: true }; parcial = true; for (let i = 0; i < m.length; i++) m[i] = 1 - pele[i]; }
  const g = ampliar(limparIlhas(m, W, H, grupo === 'calcado' ? 0.2 : 0.08), W, L, L), al = new Float32Array(w * h), px = x.getImageData(0, 0, w, h).data, geral = tratada ? null : (await mascara(c, w, h, leve)).al;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; al[k] = Math.min(g[(j + oy) * L + i + ox] * 1.1, geral ? geral[k] : 1); }
  if (tratada) { const im = x.getImageData(0, 0, w, h); for (let i = 0; i < al.length; i++) im.data[i * 4 + 3] = Math.round(px[i * 4 + 3] * niveis(al[i])); x.putImageData(im, 0, 0); } else aplicar(x, w, h, al, ganho);
  const f = await finalizar(c, x, w, h); if (!f) return { nada: true }; const { tela: t, ...img } = f, k = f.corte; return { ...img, parcial, corte: [corte[0] + k[0] * corte[2], corte[1] + k[1] * corte[3], k[2] * corte[2], k[3] * corte[3]].map((v) => +v.toFixed(5)), pixels: t.getContext('2d').getImageData(0, 0, t.width, t.height).data };
}
// Depois da edição manual: recebe a imagem já apagada/restaurada e refaz corte, centralização e miniatura
async function refazer({ imagem }) { const [c, x, w, h] = await abrir(imagem, 1600), f = await finalizar(c, x, w, h); if (!f) return { vazio: true }; const { tela: t, ...img } = f; return { ...img, pixels: t.getContext('2d').getImageData(0, 0, t.width, t.height).data }; }

// Melhoria sem gerar imagem: volta aos pixels da foto original, usa o recorte aprovado como molde e corrige posição e luz.
async function melhorar({ original, recorte, corte = [0, 0, 1, 1], ficha, grupo, variante = 0, manual }) {
  const [o, ox, w, h] = await abrir(original, 1600), ro = await createImageBitmap(recorte), X = corte[0] * w, Y = corte[1] * h, LW = corte[2] * w, LH = corte[3] * h, k = Math.min(1, 1100 / Math.max(LW, LH)), W = Math.max(8, Math.round(LW * k)), H = Math.max(8, Math.round(LH * k)), [c, x] = tela(W, H);
  const s = 200 / Math.max(w, h), sw = Math.round(w * s), sh = Math.round(h * s), [, p1] = tela(sw, sh), [, p2] = tela(sw, sh); p1.drawImage(o, 0, 0, sw, sh); p2.drawImage(ro, X * s, Y * s, LW * s, LH * s);
  const teto = ganhoDeLuz(ox.getImageData(0, 0, w, h).data, 1.5), luz = manual?.luz ?? Math.min(luzPeloFundo(p1.getImageData(0, 0, sw, sh).data, p2.getImageData(0, 0, sw, sh).data), teto);
  x.drawImage(ro, 0, 0, W, H); ro.close(); const molde = x.getImageData(0, 0, W, H).data; let cheio = 0; for (let i = 3; i < molde.length; i += 4) if (molde[i] > 127) cheio++; if (cheio > W * H * 0.985 || cheio < W * H * 0.01) return { semRecorte: true };
  x.globalCompositeOperation = 'source-in'; x.drawImage(o, X, Y, LW, LH, 0, 0, W, H); let px = limparBorda(x.getImageData(0, 0, W, H).data, W, H, !['pelo', 'renda', 'transparente', 'trico', 'paete'].includes(ficha.tecido));
  const roupa = ['topo', 'base', 'inteiro', 'terceira'].includes(grupo), m = medir(px, W, H), aj = { ...ajustesPara(ficha, grupo, m, luz, variante), ...(manual || {}) }; let quarto = 0, deitada = false, e = { giro: 0, simetria: 1 };
  if (manual) { quarto = manual.quarto || 0; e.giro = manual.giro || 0; e.simetria = roupa ? inclinacao(px, W, H, quarto, 0).simetria : 1; }
  else if (roupa) {
    const a = inclinacao(px, W, H), b = inclinacao(px, W, H, 90), lado = b.simetria > a.simetria + 0.05 && b.simetria >= 0.8, nota = async (g) => { const t = transformar(px, W, H, { giro: g }), [q, y] = tela(t.w, t.h); y.putImageData(new ImageData(t.px, t.w, t.h), 0, 0); const { vetor } = await reconhecer({ tratada: await q.convertToBlob({ type: 'image/png' }) }); return classificar(vetor, 'categoria', 0, true).find((z) => z.id === ficha.categoria)?.s || 0; };
    try { if (lado) { const [p, n] = [await nota(90), await nota(270)]; if (Math.abs(p - n) > 0.005) quarto = p > n ? 90 : 270; else deitada = true; } else { const [p, n] = [await nota(0), await nota(180)]; if (n > p + 0.02) quarto = 180; } } catch { deitada = lado; }
    e = quarto === 90 || quarto === 270 ? inclinacao(px, W, H, quarto) : quarto ? { ...a } : a; if (!giroConfiavel(e)) e = { ...e, giro: 0 };
  }
  const t = transformar(px, W, H, { giro: quarto + e.giro, pv: aj.pv || 0, ph: aj.ph || 0 }); let r = tratar(t.px, t.w, t.h, aj);
  // Trava: se a cor média saiu do lugar, desfaz os ajustes de sombra e fica só com posição e exposição
  if (!aj.calor && desvioDeCor(t.px, r) > 0.015) { aj.vincos = 0; aj.nivelar = 0; aj.nitidez = 0; r = tratar(t.px, t.w, t.h, aj); }
  const [f, y] = tela(t.w, t.h); y.putImageData(new ImageData(r, t.w, t.h), 0, 0); const z = await finalizar(f, y, t.w, t.h); if (!z) return { semRecorte: true };
  return { tratada: z.tratada, miniatura: z.miniatura, proporcao: z.proporcao, variante, ajustes: { luz: +aj.luz.toFixed(2), vincos: aj.vincos, nivelar: aj.nivelar, nitidez: aj.nitidez, calor: aj.calor || 0, pv: aj.pv || 0, ph: aj.ph || 0, quarto, giro: e.giro }, problemas: relatorio({ m, aj, escura: teto > 1.4, giro: e.giro, quarto, deitada, simetria: e.simetria, grupo, corte, manual: !!manual }) };
}

const ACOES = { recortar, reconhecer, tirarPessoa, refazer, melhorar }; let fila = Promise.resolve();
self.onmessage = ({ data: { id, acao, dados, base: b } }) => { if (b) base = b; fila = fila.then(async () => { try { postMessage({ id, ok: await ACOES[acao](dados) }); } catch (e) { postMessage({ id, erro: String(e?.message || e) }); } }); };
