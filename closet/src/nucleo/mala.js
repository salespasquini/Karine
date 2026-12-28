// Mala inteligente: monta os looks da viagem reaproveitando peças e deduz a lista da mala a partir deles.
import { CATEGORIAS, CAT } from './vocabulario.js';
import { montar, grupo } from './stylist.js';
import { somar } from './datas.js';
export const datas = (v) => { const r = []; for (let d = v.ida; d <= v.volta && r.length < 60; d = somar(d, 1)) r.push(d); return r; };
const TIPO = { lazer: 'passeio', praia: 'ferias', trabalho: 'trabalho', cidade: 'passeio', campo: 'passeio', evento: 'jantar' };
export const TIPOS_VIAGEM = [['lazer', 'Lazer'], ['praia', 'Praia'], ['cidade', 'Cidade'], ['campo', 'Campo ou frio'], ['trabalho', 'Trabalho'], ['evento', 'Evento']];
// Um compromisso por dia, mais o que for marcado para a noite ou como ocasião especial
export function roteiro(v) {
  const ds = datas(v), at = v.atividades?.length ? v.atividades : [TIPO[v.tipo] || 'passeio'], leves = at.filter((a) => !['jantar', 'festa', 'formal', 'encontro'].includes(a)), noite = at.filter((a) => ['jantar', 'festa', 'encontro'].includes(a)), out = [];
  ds.forEach((d, i) => {
    const ponta = ds.length > 2 && (i === 0 || i === ds.length - 1); out.push({ id: d + '-d', data: d, ocasiao: ponta ? 'viagem' : leves.length ? leves[(i - (ds.length > 2 ? 1 : 0)) % leves.length] : TIPO[v.tipo] || 'passeio' });
    if (noite.length && !ponta && (i % 2 === (ds.length > 2 ? 1 : 0) || ds.length <= 3)) out.push({ id: d + '-n', data: d, ocasiao: noite[Math.floor(i / 2) % noite.length], noite: true });
  });
  for (const [k, e] of (v.especiais || []).entries()) if (e.data >= v.ida && e.data <= v.volta) { const j = out.findIndex((o) => o.data === e.data && !!o.noite === (e.noite !== false)); if (j >= 0) out.splice(j, 1); out.push({ id: `${e.data}-e${k}`, data: e.data, ocasiao: e.ocasiao, noite: e.noite !== false, especial: e.nome || true }); }
  return out.sort((a, b) => a.data.localeCompare(b.data) || !!a.noite - !!b.noite);
}
const TETO = (g, n) => ({ topo: n > 9 ? 3 : n > 5 ? 2 : 1, inteiro: n > 8 ? 2 : 1, base: Math.max(3, Math.ceil(n / 3)), terceira: 99, calcado: 99, bolsa: 99, acessorio: 99 }[g] || 9);
// `fixos`: { idDoDia: [peças] } que não mudam. `excluir`: peças que não vão. `indices`: versatilidade, se já calculada.
export function planejar(closet, v, amb = {}, { fixos = {}, excluir = [], indices = {}, semente = 1 } = {}) {
  const dias = roteiro(v), nd = datas(v).length, uso = {}, by = Object.fromEntries(closet.map((p) => [p.id, p])), res = {}, limSap = nd <= 3 ? 2 : nd <= 8 ? 3 : 4, limBolsa = nd <= 4 ? 1 : 2, anterior = {}, conta = (g) => Object.keys(uso).filter((i) => grupo(by[i]) === g).length;
  const usar = (d, ps) => { for (const i of ps) if (by[i]) { uso[i] = (uso[i] || 0) + 1; (anterior[i] ||= []).push(d.data); } };
  for (const d of dias) if (fixos[d.id]) { const ps = fixos[d.id].filter((i) => by[i]); if (ps.length) { res[d.id] = { pecas: ps, fixo: true }; usar(d, ps); } }
  const falta = [];
  // As ocasiões mais exigentes escolhem primeiro; o resto se apoia no que já vai na mala
  for (const d of [...dias].sort((a, b) => !!b.especial - !!a.especial || !!b.noite - !!a.noite || a.data.localeCompare(b.data))) {
    if (res[d.id]) continue; const c = v.clima?.[d.data];
    const bonus = (p) => {
      const g = grupo(p), n = uso[p.id] || 0; let b = ((indices[p.id]?.indice ?? 50) - 50) / 250;
      if (n >= TETO(g, nd)) return -2; if (n) b += { calcado: 0.45, bolsa: 0.5, terceira: 0.35, base: 0.28, acessorio: 0.12, topo: nd > 5 ? -0.02 : -0.3, inteiro: -0.25 }[g] || 0;
      if (g === 'calcado' && !n && conta('calcado') >= limSap) b -= 0.9; if (g === 'bolsa' && !n && conta('bolsa') >= limBolsa) b -= 0.7; if (g === 'terceira' && !n && conta('terceira') >= (nd > 7 ? 3 : 2)) b -= 0.6; if (g === 'base' && !n && conta('base') >= Math.max(1, Math.ceil(nd / 2.5))) b -= 0.35;
      if (['topo', 'inteiro', 'base'].includes(g) && (anterior[p.id] || []).some((x) => Math.abs((new Date(x) - new Date(d.data)) / 864e5) <= 1)) b -= g === 'base' ? 0.12 : 0.5; return b;
    };
    const ped = { ocasiao: d.ocasiao, clima: c && { ...c, noite: d.noite }, excluir, bonus, ignorarUso: true, semente: d.id + semente };
    const feitos = Object.values(res).map((r) => r.pecas), nucleo = (ps) => ps.filter((i) => ['topo', 'base', 'inteiro'].includes(grupo(by[i]))).sort().join(), ja = new Set(feitos.map(nucleo));
    let ls = montar(closet, ped, amb, 4).looks; const l = ls.find((k) => !ja.has(nucleo(k.pecas))) || ls[0]; if (!l) { falta.push(d.id); continue; }
    res[d.id] = l; usar(d, l.pecas);
  }
  return { dias: dias.map((d) => ({ ...d, look: res[d.id] || null })), falta };
}
export function listaDaMala(plano, closet, extras = []) {
  const by = Object.fromEntries(closet.map((p) => [p.id, p])), uso = {}; for (const d of plano) for (const i of d.look?.pecas || []) if (by[i]) uso[i] = (uso[i] || 0) + 1; for (const i of extras) if (by[i]) uso[i] ||= 0;
  const cats = CATEGORIAS.map((c) => ({ id: c.id, itens: Object.keys(uso).filter((i) => by[i].categoria === c.id).map((i) => ({ id: i, usos: uso[i] })) })).filter((c) => c.itens.length).map((c) => ({ ...c, nome: c.itens.length === 1 ? CAT[c.id].nome : CAT[c.id].plural, n: c.itens.length }));
  return { cats, total: Object.keys(uso).length };
}
// Troca uma peça em toda a viagem ou só em um dia. Os looks tocados ficam fixos; os demais podem ser reorganizados.
export function trocarNaViagem(plano, sai, entra, soDia) { return plano.map((d) => (d.look?.pecas.includes(sai) && (!soDia || d.id === soDia) ? { ...d, look: { ...d.look, pecas: d.look.pecas.includes(entra) ? d.look.pecas.filter((i) => i !== sai) : d.look.pecas.map((i) => (i === sai ? entra : i)), fixo: true } } : d)); }
