// Ponte com a IA avançada (opcional). Tudo o que volta é conferido contra o closet e o vocabulário antes de ser usado.
import { pedirIA } from './dados.js';
import { CATEGORIAS, CAT, COMPRIMENTOS, ESTAMPAS, ESTILOS, GOLAS, MANGAS, MODELAGENS, OCASIOES, TECIDOS, TIPOS_ACESSORIO, TEM } from './nucleo/vocabulario.js';
import { COR, CORES } from './nucleo/cores.js';
import { analisar, conflita, grupo } from './nucleo/stylist.js';
import { completar } from './nucleo/fichas.js';
export const iaLigada = () => localStorage.getItem('alinho-ia') === '1';
const ids = (l) => l.map((x) => x.id), CAMPOS = { categoria: ids(CATEGORIAS), tipo_acessorio: ids(TIPOS_ACESSORIO), cor: ids(CORES), cores: ids(CORES), estampa: ids(ESTAMPAS), tecido: ids(TECIDOS), modelagem: ids(MODELAGENS), comprimento: ids(COMPRIMENTOS), gola: ids(GOLAS), manga: ids(MANGAS), estilos: ids(ESTILOS) };
export function conferirFicha(r, local) {
  const f = { ...local }; for (const [k, v] of Object.entries(CAMPOS)) if (Array.isArray(r[k])) f[k] = r[k].filter((x) => v.includes(x)).slice(0, 3); else if (v.includes(r[k]) || r[k] === '') f[k] = r[k] || (['categoria', 'cor', 'estampa'].includes(k) ? local[k] : ''); if (f.cor !== local.cor) f.hex = COR[f.cor].hex; f.cores = f.cores.filter((c) => c !== f.cor);
  const T = TEM(f.categoria); for (const k of ['gola', 'manga', 'modelagem', 'comprimento']) if (!T[k]) f[k] = ''; f.detalhes = String(r.detalhes || '').slice(0, 300); return { ficha: completar({ ...f, nome: '', formalidade: undefined, calor: undefined, estacoes: undefined, ocasioes: undefined }), duvidas: (r.duvidas || []).filter((d) => d === 'categoria' || (d === 'tipo_acessorio' && T.tipoAcessorio)) };
}
export async function fichaPelaIA(blob, local) { const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return conferirFicha(await pedirIA({ modo: 'ficha', imagem: btoa(s), tipo: blob.type, campos: CAMPOS }), local); }
const linha = (p, i) => `${i}: ${p.nome} | ${CAT[p.categoria].nome} | grupo ${grupo(p)} | ${[p.cor, ...p.cores].map((c) => COR[c]?.nome).join('+')} | ${p.estampa} | ${[p.tecido, p.modelagem, p.comprimento, p.manga].filter(Boolean).join(', ')} | ${p.estilos.join(', ')} | formalidade ${p.formalidade} | aquece ${p.calor}`;
export function conferirLooks(r, closet, q, amb) {
  const vistos = new Set(); return (r.looks || []).map((l) => { const ps = []; for (const n of l.pecas) { const p = closet[n]; if (p && !conflita(ps, p)) ps.push(p); } const g = ps.map(grupo), k = ps.map((p) => p.id).sort().join(); if (!(g.includes('inteiro') || (g.includes('topo') && g.includes('base'))) || (q.incluir || []).some((i) => !ps.some((p) => p.id === i)) || vistos.has(k)) return null; vistos.add(k); return { ...analisar(ps, { ...q, ocasiao: l.ocasiao }, amb), pecas: ps.map((p) => p.id), ocasiao: l.ocasiao, justificativa: String(l.justificativa).slice(0, 500) }; }).filter(Boolean);
}
export async function looksPelaIA(closet, texto, q, n, amb, mostrados = []) {
  const C = closet.filter((p) => p.disponivel && !(q.excluir || []).includes(p.id)), num = (ps) => ps.map((i) => C.findIndex((p) => p.id === i)).filter((i) => i >= 0);
  const L = conferirLooks(await pedirIA({ modo: 'stylist', pedido: texto, n, clima: q.clima, hoje: q.hoje, incluir: num(q.incluir || []), evitar: mostrados.map(num), ocasioes: ids(OCASIOES), preferencias: { estilos: amb.perfil?.estilos, coloracao: amb.perfil?.cartela }, pecas: C.map(linha) }), C, q, amb); if (!L.length) throw new Error('A IA não encontrou um look válido.'); return L;
}
