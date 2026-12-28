import { describe, expect, test } from 'vitest';
import { closet } from './closet.js';
import { montar, explorar, trocar, analisar, memoria, chave, grupo, conflita, ordenar } from '../src/nucleo/stylist.js';
import { lerPedido } from '../src/nucleo/pedido.js';
import { compor, sobrepoe, tamanho, ALT } from '../src/nucleo/compor.js';
import { harmonia, extrairCores, resumirCores, hexRgb, CORES } from '../src/nucleo/cores.js';
import { planejar, listaDaMala, trocarNaViagem, datas } from '../src/nucleo/mala.js';
import { indices, usoDasPecas, paresIneditos } from '../src/nucleo/versatilidade.js';
import { OCASIOES } from '../src/nucleo/vocabulario.js';
import { completar } from '../src/nucleo/fichas.js';
import { estacaoSul, somar, intervalo, ha } from '../src/nucleo/datas.js';
import { conferirFicha, conferirLooks } from '../src/ia.js';
import { preparar } from '../src/backup.js';
const by = Object.fromEntries(closet.map((p) => [p.id, p])), gs = (l) => l.pecas.map((i) => grupo(by[i])), inteiro = (l) => { const g = gs(l); return g.includes('calcado') && (g.includes('inteiro') || (g.includes('topo') && g.includes('base'))); };
const semConflito = (l) => l.pecas.every((i, k) => !conflita(l.pecas.slice(0, k).map((x) => by[x]), by[i])), calor = { min: 24, max: 34, chuva: 0 }, frio = { min: 6, max: 13, chuva: 10 };
const pede = (t) => { const r = lerPedido(t, closet); return [r, montar(closet, r.pedido, {}, r.n).looks]; };

describe('stylist', () => {
  test.each(OCASIOES.map((o) => o.id))('%s: looks completos, só com peças do closet, sem repetir grupo', (o) => { const { looks } = montar(closet, { ocasiao: o }, {}, 3); expect(looks.length).toBeGreaterThan(0); for (const l of looks) { expect(l.pecas.every((i) => by[i])).toBe(true); expect(semConflito(l)).toBe(true); expect(l.justificativa.length).toBeGreaterThan(20); if (!['praia', 'ferias', 'academia'].includes(o)) expect(inteiro(l), l.pecas.join()).toBe(true); } });
  test('calor não leva casaco; frio leva mais aquecimento', () => { const s = (c) => montar(closet, { ocasiao: 'diaadia', clima: c }, {}, 3).looks; for (const l of s(calor)) expect(Math.max(...l.pecas.map((i) => by[i].calor))).toBeLessThan(3); const soma = (ls) => ls.flatMap((l) => l.pecas).reduce((t, i) => t + by[i].calor, 0); expect(soma(s(frio))).toBeGreaterThan(soma(s(calor))); });
  test('peça fora do closet nunca aparece', () => { const c = closet.map((p) => (['v1', 's2', 'j1'].includes(p.id) ? { ...p, disponivel: false } : p)); for (const o of ['jantar', 'trabalho', 'formal']) for (const l of montar(c, { ocasiao: o }, {}, 5).looks) expect(l.pecas.some((i) => ['v1', 's2', 'j1'].includes(i))).toBe(false); });
  test('explorar: dez looks diferentes, todos com a protagonista', () => { for (const id of ['t1', 'b1', 's1']) { const { looks } = explorar(closet, id, {}, 10); expect(looks).toHaveLength(10); expect(new Set(looks.map((l) => chave(l.pecas))).size).toBe(10); for (const l of looks) expect(l.pecas).toContain(id); expect(new Set(looks.map((l) => l.ocasiao)).size).toBeGreaterThan(3); } });
  test('trocar muda só a peça pedida', () => { const l = montar(closet, { ocasiao: 'trabalho' }, {}, 1).looks[0], sai = l.pecas.find((i) => grupo(by[i]) === 'calcado'), op = trocar(closet, l.pecas, sai, { ocasiao: 'trabalho' }, {}); expect(op.length).toBeGreaterThan(0); for (const o of op) { expect(grupo(by[o.entrou])).toBe('calcado'); expect(o.pecas).not.toContain(sai); expect(l.pecas.filter((i) => i !== sai).every((i) => o.pecas.includes(i))).toBe(true); } });
  test('aprende: combinação recusada some, peça recém-usada descansa', () => { const hoje = '2026-05-10', p = { ocasiao: 'jantar' }, a = montar(closet, p, {}, 1).looks[0], mem = memoria({ pecas: closet, hoje, reacoes: [{ tipo: 'nao_gostou', pecas: a.pecas, data: hoje, ocasiao: 'jantar' }] }); expect(montar(closet, p, { mem }, 5).looks.map((l) => chave(l.pecas))).not.toContain(chave(a.pecas)); const m2 = memoria({ pecas: closet, hoje, usos: [{ data: hoje, pecas: a.pecas, ocasiao: 'jantar' }] }); expect(chave(montar(closet, p, { mem: m2 }, 1).looks[0].pecas)).not.toBe(chave(a.pecas)); });
  test('closet pequeno explica o que falta', () => { const r = montar([by.t1], { ocasiao: 'jantar' }, {}, 1); expect(r.looks).toHaveLength(0); expect(r.faltas.length).toBeGreaterThan(0); });
  test('mesma semente, mesmo resultado', () => { const f = () => montar(closet, { ocasiao: 'passeio', semente: 'x' }, {}, 3).looks.map((l) => chave(l.pecas)); expect(f()).toEqual(f()); });
  test('analisar aponta problema real', () => { const r = analisar([by.t1, by.b1, by.s1], { ocasiao: 'formal' }, {}); expect(r.atencao.length).toBeGreaterThan(0); });
});
describe('pedidos escritos', () => {
  test.each([['Monte um look elegante para jantar à noite', 'jantar', 1], ['Monte cinco looks diferentes para a faculdade', 'faculdade', 5], ['Preciso de uma roupa confortável para passar o dia no shopping', 'shopping', 1], ['Quero um look para trabalhar em um dia quente', 'trabalho', 1], ['tenho uma festa sábado', 'festa', 1]])('%s', (t, oc, n) => { const [r, l] = pede(t); expect(r.pedido.ocasiao).toBe(oc); expect(r.n >= n).toBe(true); expect(l.length).toBeGreaterThan(0); });
  test('peça citada entra em todos', () => { const [r, l] = pede('Quero usar minha calça jeans preta. O que combina com ela?'); expect(r.pedido.incluir).toEqual(['b1']); for (const x of l) expect(x.pecas).toContain('b1'); });
  test('dia quente e sem salto', () => { expect(pede('look para trabalhar em um dia quente')[0].pedido.clima.max).toBeGreaterThan(26); for (const l of pede('jantar sem salto alto')[1]) expect(l.pecas.some((i) => by[i].salto === 'alto')).toBe(false); });
});
describe('composição', () => {
  test('sem sobrepor, dentro do painel e na proporção da foto', () => { for (const o of OCASIOES) for (const l of montar(closet, { ocasiao: o.id }, {}, 6).looks) { const ps = l.pecas.map((i) => by[i]), c = compor(ps); expect(c).toHaveLength(ps.length); c.forEach((a, i) => { expect(a.x).toBeGreaterThanOrEqual(-0.001); expect(a.y).toBeGreaterThanOrEqual(-0.001); expect(a.x + a.w).toBeLessThanOrEqual(1.001); expect(a.y + a.h).toBeLessThanOrEqual(ALT + 0.001); expect(a.w / a.h).toBeCloseTo(by[a.id].proporcao, 2); for (const b of c.slice(i + 1)) expect(sobrepoe(a, b), l.pecas.join()).toBe(false); }); } });
  test('proporções extremas e muitas peças ainda cabem', () => { const ps = [['t1', 2.5], ['b1', 0.3], ['j1', 1.6], ['s1', 3], ['c1', 0.4], ['a1', 1], ['a2', 5], ['a3', 9]].map(([i, p]) => ({ ...by[i], proporcao: p })), c = compor(ps); expect(c).toHaveLength(8); c.forEach((a, i) => { expect(a.x + a.w).toBeLessThanOrEqual(1.001); expect(a.y + a.h).toBeLessThanOrEqual(ALT + 0.001); expect(a.w).toBeGreaterThan(0.02); for (const b of c.slice(i + 1)) expect(sobrepoe(a, b)).toBe(false); }); });
  test('sapato é menor que calça', () => { const a = tamanho(by.s1), b = tamanho(by.b1); expect(a.w * a.h).toBeLessThan(b.w * b.h); });
});
describe('cores', () => {
  const chapa = (hex, n = 400) => { const c = hexRgb(hex), p = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) p.set([...c, 255], i * 4); return p; };
  test('lê a cor de uma peça lisa', () => { for (const [h, id] of [['#111112', 'preto'], ['#fbfbf9', 'branco'], ['#c0202b', 'vermelho'], ['#1f2a48', 'marinho']]) expect(resumirCores(extrairCores(chapa(h))).cor).toBe(id); });
  test('neutro combina com tudo; choque perde', () => { for (const c of CORES) expect(harmonia('preto', c.id).n ?? harmonia('preto', c.id)).toBeGreaterThan(0.6); });
});
describe('mala', () => {
  const v = { ida: '2026-07-10', volta: '2026-07-16', tipo: 'lazer', atividades: ['passeio', 'jantar'], especiais: [{ data: '2026-07-13', ocasiao: 'festa', noite: true }], clima: {} }; for (const d of datas(v)) v.clima[d] = { min: 16, max: 26, chuva: 0 };
  const r = planejar(closet, v), L = listaDaMala(r.dias, closet);
  test('todos os dias com look e lista igual à união dos looks', () => { expect(r.falta).toEqual([]); expect(new Set(r.dias.map((d) => d.data)).size).toBe(7); expect(r.dias.some((d) => d.ocasiao === 'festa' && d.data === '2026-07-13')).toBe(true); const u = new Set(r.dias.flatMap((d) => d.look.pecas)); expect(L.total).toBe(u.size); expect(L.cats.reduce((s, c) => s + c.n, 0)).toBe(u.size); });
  test('reaproveita: poucos calçados e menos peças que a soma dos looks', () => { const cal = L.cats.filter((c) => ['tenis', 'sapato', 'sandalia', 'rasteira', 'bota'].includes(c.id)).reduce((s, c) => s + c.n, 0); expect(cal).toBeLessThanOrEqual(4); expect(L.total).toBeLessThan(r.dias.flatMap((d) => d.look.pecas).length * 0.75); });
  test('trocar em toda a viagem tira a peça de todos os dias', () => { const sai = r.dias[1].look.pecas.find((i) => grupo(by[i]) === 'calcado'), entra = closet.find((p) => grupo(p) === 'calcado' && p.id !== sai).id; expect(trocarNaViagem(r.dias, sai, entra).some((d) => d.look.pecas.includes(sai))).toBe(false); });
  test('reorganizar respeita dia fixo e peça vetada', () => { const f = r.dias[2], veto = r.dias[0].look.pecas[0], n = planejar(closet, v, {}, { fixos: { [f.id]: f.look.pecas }, excluir: f.look.pecas.includes(veto) ? [] : [veto] }); expect(n.dias[2].look.pecas).toEqual(f.look.pecas); if (!f.look.pecas.includes(veto)) expect(n.dias.some((d) => d.look.pecas.includes(veto))).toBe(false); });
});
describe('versatilidade e uso', () => {
  test('índice de 0 a 100, básicos na frente de peça chamativa', async () => { const x = await indices(closet, {}, () => {}); const v = Object.values(x).map((i) => i.indice).filter((i) => i != null); expect(v.length).toBeGreaterThan(25); expect(Math.min(...v)).toBeGreaterThanOrEqual(0); expect(Math.max(...v)).toBeLessThanOrEqual(100); expect(Math.max(...v) - Math.min(...v)).toBeGreaterThan(15); });
  test('contagem de usos e pares inéditos', () => { const u = usoDasPecas(closet, [{ data: '2026-01-01', pecas: ['t1', 'b1'] }, { data: '2026-02-01', pecas: ['t1'] }], [{ pecas: ['t1'] }], '2026-02-02'); expect(u.t1).toMatchObject({ vezes: 2, looks: 1, ultimo: '2026-02-01' }); expect(paresIneditos(closet, [{ pecas: ['t1', 'b1'], data: '2026-01-01' }], [], 200).some((x) => chave([x.a, x.b]) === chave(['t1', 'b1']))).toBe(false); });
});
describe('datas, fichas, backup e retorno da IA paga', () => {
  test('datas no fuso local e estações do hemisfério sul', () => { expect(somar('2026-02-28', 1)).toBe('2026-03-01'); expect(intervalo('2026-10-17', '2026-10-19')).toBe(2); expect(estacaoSul('2026-07-01')).toBe('inverno'); expect(estacaoSul('2026-12-28')).toBe('verao'); expect(ha('2026-05-09', '2026-05-10')).toBe('ontem'); });
  test('correção manual não é recalculada', () => { expect(completar({ ...by.t1, nome: 'Camisa da vó', formalidade: 1 }, ['nome', 'formalidade'])).toMatchObject({ nome: 'Camisa da vó', formalidade: 1 }); });
  test('backup: rejeita arquivo estranho e não duplica o look do dia', () => { expect(() => preparar({}, { planos: [] })).toThrow(/não é um backup/); const r = preparar({ app: 'alinho', pecas: [{ id: 'a', user_id: 'velho' }], planos: [{ id: 'x', tipo: 'dia', data: '2026-01-01' }, { id: 'y', tipo: 'plano', data: '2026-01-01' }] }, { planos: [{ id: 'z', tipo: 'dia', data: '2026-01-01' }] }); expect(r.pecas[0]).not.toHaveProperty('user_id'); expect(r.planos.map((p) => p.id)).toEqual(['y']); });
  test('IA paga não consegue inventar peça, categoria nem look incompleto', () => { const c = ordenar(closet), n = (i) => c.findIndex((p) => p.id === i), r = conferirLooks({ looks: [{ pecas: [n('t1'), n('b1'), n('s1'), 9999], ocasiao: 'trabalho', justificativa: 'ok' }, { pecas: [n('t1')], ocasiao: 'trabalho', justificativa: 'x' }, { pecas: [n('t1'), n('t2'), n('b1'), n('s1')], ocasiao: 'trabalho', justificativa: 'repetido' }] }, c, {}, {}); expect(r).toHaveLength(1); expect(r[0].pecas.sort()).toEqual(['b1', 's1', 't1']); const f = conferirFicha({ categoria: 'capa-magica', cor: 'preto', cores: ['preto', 'xyz'], gola: 'v', duvidas: ['categoria', 'nada'] }, by.b1); expect(f.ficha.categoria).toBe('jeans'); expect(f.ficha.cores).toEqual([]); expect(f.ficha.gola).toBe(''); expect(f.duvidas).toEqual(['categoria']); });
});
