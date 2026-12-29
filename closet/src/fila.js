// Fila de cadastro: guarda as fotos no aparelho, processa em segundo plano e sobrevive a fechar o app.
import { useEffect, useState } from 'preact/hooks';
import { local, E, salvarPeca } from './dados.js';
import { extrairCores, resumirCores } from './nucleo/cores.js';
import { completar } from './nucleo/fichas.js';
import { CAT } from './nucleo/vocabulario.js';
import { iso } from './nucleo/datas.js';
import { ler, temPessoa } from './visao/leitura.js';

let F = { itens: [], baixando: null, leve: localStorage.getItem('alinho-leve') === '1' }; const ouv = new Set(), avisa = (p) => { F = { ...F, ...p }; ouv.forEach((f) => f(F)); };
export function useFila() { const [s, set] = useState(F); useEffect(() => { ouv.add(set); set(F); return () => ouv.delete(set); }, []); return s; }
const muda = async (id, p) => { if (!F.itens.some((i) => i.id === id)) return; avisa({ itens: F.itens.map((i) => (i.id === id ? { ...i, ...p } : i)) }); await gravar(id); };
// No iOS, guardar ArrayBuffer é mais confiável do que Blob
const emBuf = async (b) => b && { t: b.type, b: await b.arrayBuffer() }, emBlob = (x) => x && new Blob([x.b], { type: x.t }), BL = ['foto', 'original', 'tratada', 'miniatura', 'base', 'baseMini'];
let aoTerminar = () => {}; export const quandoTerminar = (f) => { aoTerminar = f; };
async function gravar(id) { const i = F.itens.find((x) => x.id === id); if (!i) return; const o = { ...i }; delete o.url; delete o.pixels; for (const k of BL) o[k] = await emBuf(i[k]); if (F.itens.some((x) => x.id === id)) await local.fila.put(o).catch((e) => console.warn('fila', e)); }
const previa = (i) => ({ ...i, url: URL.createObjectURL(i.miniatura || i.foto) });

// ---------- Worker ----------
let w = null, n = 0; const esp = new Map();
function motor() { if (w) return w; w = new Worker(new URL('./visao/worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { if (data.tipo === 'baixando') return avisa({ baixando: data.nome ? data : null }); const p = esp.get(data.id); esp.delete(data.id); data.erro ? p?.no(new Error(data.erro)) : p?.ok(data.ok); }; w.onerror = (e) => { for (const p of esp.values()) p.no(new Error(e.message || 'worker')); esp.clear(); w = null; }; return w; }
export const visao = (acao, dados) => new Promise((ok, no) => { const id = ++n; esp.set(id, { ok, no }); motor().postMessage({ id, acao, dados, base: document.baseURI }); });
const reiniciar = () => { w?.terminate(); w = null; esp.clear(); };
export const usarLeve = (v) => { localStorage.setItem('alinho-leve', v ? '1' : '0'); avisa({ leve: v }); };
// Se o recorte em alta derrubar o app por falta de memória, a marca fica e a próxima abertura usa o modo leve
async function protegido(acao, dados) {
  if (!F.leve) localStorage.setItem('alinho-emcurso', '1');
  try { return await visao(acao, { ...dados, leve: F.leve }); } catch (e) { if (F.leve || /modelo|fetch|network|load failed/i.test(e.message) && !navigator.onLine) throw e; reiniciar(); return await visao(acao, { ...dados, leve: true }); } finally { localStorage.removeItem('alinho-emcurso'); }
}
const tons = (px, jeans) => resumirCores(extrairCores(px, { jeans }));

async function recortar(i) { await muda(i.id, { estado: 'recortando' }); const r = await protegido('recortar', { foto: i.foto }); if (r.vazio) return muda(i.id, { estado: 'pronta', original: r.original, semRecorte: true, tratada: r.original, miniatura: r.original, proporcao: 0.8, corte: [0, 0, 1, 1], ficha: completar({ categoria: 'outro', cor: 'preto' }), duvidas: ['categoria', 'recorte'], opcoes: [] }); await muda(i.id, { estado: 'recortada', original: r.original, tratada: r.tratada, miniatura: r.miniatura, proporcao: r.proporcao, corte: r.corte, incerto: r.incerto, pixels: r.pixels, url: URL.createObjectURL(r.miniatura) }); }
async function reconhecer(i) {
  await muda(i.id, { estado: 'reconhecendo' }); let img = i, vetor = '';
  const basica = tons(i.pixels), sem = () => ({ ficha: completar({ categoria: 'blusa', ...basica }), duvidas: ['categoria'], opcoes: ['blusa', 'calca', 'vestido', 'sapato'] }); let l;
  try {
    vetor = (await visao('reconhecer', { tratada: i.tratada })).vetor; l = ler(vetor, basica, E.pecas);
    if (temPessoa(vetor)) { const s = await protegido('tirarPessoa', { tratada: i.tratada, corte: i.corte, conferir: true, grupo: CAT[l.ficha.categoria].grupo }).catch((e) => { console.warn('corpo', e.message); return null; }); if (s?.tratada) { const antes = l; img = { ...i, ...s, url: URL.createObjectURL(s.miniatura) }; vetor = (await visao('reconhecer', { tratada: s.tratada })).vetor; l = ler(vetor, tons(s.pixels), E.pecas); if (l.duvidas.includes('categoria') && !antes.duvidas.includes('categoria')) l = { ...l, ficha: completar({ ...l.ficha, categoria: antes.ficha.categoria }), duvidas: [] }; if (s.parcial) l.duvidas.push('recorte'); } else if (!s?.semCorpo) l.duvidas.push('recorte'); }
    if (l.ficha.tecido === 'jeans') l = ler(vetor, tons(img.pixels, true), E.pecas);
  } catch (e) { console.warn('reconhecimento', e); l = { ...sem(), semModelo: true }; }
  if (i.incerto && img === i) l.duvidas.push('recorte');
  await muda(i.id, { ...l, estado: 'pronta', vetor, tratada: img.tratada, miniatura: img.miniatura, proporcao: img.proporcao, corte: img.corte, pixels: null, url: img.url });
}
let rodando = false;
// Devolve a memória dos modelos quando ninguém está usando
export const descansar = () => setTimeout(() => { if (!rodando && !esp.size) reiniciar(); }, 20000);
async function andar() {
  if (rodando) return; rodando = true;
  // Recorta tudo, depois reconhece tudo: evita trocar de modelo a cada foto
  for (;;) { const i = F.itens.find((x) => x.estado === 'espera') || F.itens.find((x) => x.estado === 'recortada'); if (!i) break; try { await (i.estado === 'espera' ? recortar : reconhecer)(i); } catch (e) { console.warn('fila', e); await muda(i.id, { estado: 'erro', erro: navigator.onLine === false ? 'Sem internet para baixar os modelos.' : 'Não consegui ler esta foto.' }); } }
  rodando = false; aoTerminar(F.itens.filter((i) => i.estado === 'pronta' && !i.semRecorte && !i.melhoria).map((i) => i.id)); if (!F.itens.some((i) => i.estado !== 'pronta')) descansar();
}
export async function retomar() {
  if (localStorage.getItem('alinho-emcurso')) { localStorage.removeItem('alinho-emcurso'); usarLeve(true); }
  const l = await local.fila.orderBy('criado').toArray(); avisa({ itens: l.map((o) => { const i = { ...o }; for (const k of BL) i[k] = emBlob(o[k]); if (['recortando', 'recortada', 'reconhecendo', 'erro'].includes(i.estado)) i.estado = 'espera'; if (i.estado === 'salvando') i.estado = 'pronta'; return previa(i); }) }); andar();
}
export async function adicionar(arquivos) {
  const t = Date.now(), novos = [...arquivos].filter((f) => f.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name)).map((f, k) => previa({ id: crypto.randomUUID(), criado: t + k, estado: 'espera', foto: f, nomeArquivo: f.name }));
  avisa({ itens: [...F.itens, ...novos] }); navigator.storage?.persist?.(); andar(); for (const i of novos) await gravar(i.id); return novos.length;
}
export const editarItem = (id, ficha, manuais) => { const i = F.itens.find((x) => x.id === id), m = [...new Set([...(i.ficha.manuais || []), ...manuais])]; return muda(id, { ficha: { ...completar({ ...i.ficha, ...ficha }, m), manuais: m }, duvidas: (i.duvidas || []).filter((d) => !manuais.includes(d)) }); };
export const novaImagem = (id, r) => muda(id, { tratada: r.tratada, miniatura: r.miniatura, proporcao: r.proporcao, corte: r.corte, url: URL.createObjectURL(r.miniatura), semRecorte: false, base: null, baseMini: null, melhoria: null, duvidas: (F.itens.find((x) => x.id === id).duvidas || []).filter((d) => d !== 'recorte') });
// Melhoria aprovada antes de salvar: o recorte vai junto para o closet
export const melhorarItem = (id, r) => { const i = itemDaFila(id); if (i.estado === 'salvando') throw new Error('Esta peça está sendo salva. Tente de novo em instantes.'); const b = i.base || i.tratada, m = i.baseMini || i.miniatura; return muda(id, { base: b, baseMini: m, tratada: r.tratada, miniatura: r.miniatura, proporcao: r.proporcao, melhoria: { proporcao: i.melhoria?.proporcao || i.proporcao, ajustes: r.ajustes, em: iso() }, url: URL.createObjectURL(r.miniatura) }); };
export const ocupada = () => rodando;
export const tentarDeNovo = (id) => muda(id, { estado: 'espera', erro: '' }).then(andar);
export async function descartar(id) { avisa({ itens: F.itens.filter((i) => i.id !== id) }); await local.fila.delete(id); }
export async function salvarTudo(ids) { let ok = 0, erro = ''; for (const id of ids) { const i = F.itens.find((x) => x.id === id); if (!i || i.estado !== 'pronta') continue; await muda(id, { estado: 'salvando' }); try { await salvarPeca(i); await descartar(id); ok++; } catch (e) { erro = e.message; await muda(id, { estado: 'pronta' }); } } return { ok, erro }; }
export const itemDaFila = (id) => F.itens.find((i) => i.id === id);
