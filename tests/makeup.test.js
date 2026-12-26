import { describe, expect, it } from 'vitest';
import { missingMake, oldEye, tonesOf, usable, washStatus, brushesOf } from '../src/makeup/catalog.js';
import { bestFor, forEffect, match } from '../src/makeup/combos.js';
import { buildLook, lookOptions, suggestKit } from '../src/makeup/studio.js';
import { makeAnswer } from '../src/makeup/assistant.js';
import { makePending } from '../src/makeup/reminders.js';
import { ALL_LESSONS, LESSONS } from '../src/makeup/lessons.js';

const today = '2027-03-10';
const P = (id, category, o = {}) => ({ id, name: `Teste ${id}`, brand: 'Marca Teste', category, mod: 'make', status: 'em_uso', color: '', ...o });
const col = [
  P('primer1', 'primer'), P('base1', 'base', { color: 'Bege', texture: 'liquido' }), P('corr1', 'corretivo', { color: 'Bege' }), P('verde1', 'corretivo_cor', { color: 'Verde', noAuto: true }),
  P('po1', 'po_solto', { color: 'Translúcido', texture: 'po' }), P('blushA', 'blush', { color: 'Pêssego', texture: 'po', finish: 'natural' }), P('blushB', 'blush', { color: 'Rosa', texture: 'creme', finish: 'cremoso' }), P('duo', 'blush', { tones: ['coral', 'bronze'], uses: ['contorno'] }),
  P('pal', 'paleta', { tones: ['marrom', 'champagne'] }), P('batomM', 'batom', { color: 'Marrom', finish: 'matte' }), P('batomV', 'batom', { color: 'Vinho', finish: 'vinilico' }), P('glossN', 'gloss', { color: 'Nude' }),
  P('mask1', 'mascara', { color: 'Preta' }), P('mask2', 'mascara', { color: 'Marrom' }), P('linA', 'delineador', { color: 'Preto' }), P('linOld', 'delineador', { color: 'Preto', boughtAt: '2024-01-01' }),
  P('fix1', 'fixador'), P('gota', 'esponja'), P('puf', 'esponja', { puff: true }), P('pinc', 'pincel', { brushes: ['blush'] }), P('parado', 'batom', { color: 'Vermelho', status: 'pausado' }), P('vencido', 'gloss', { color: 'Rosa', expiresAt: '2027-01-01' }),
];
const env = { products: col, skin: [{ id: 's1', name: 'Protetor teste', brand: 'X', category: 'protecao', status: 'em_uso', howTo: 'Passe.' }], today, prefs: {} };
const aenv = { ctx: { products: col, byId: Object.fromEntries(col.map((p) => [p.id, p])) }, today, profile: {}, skin: env.skin, kits: {} };
const ids = (l) => l.steps.map((s) => s.ref.id);

describe('ficha', () => {
  it('lê a família da cor pelo nome, sem inventar', () => { expect(tonesOf(P('a', 'batom', { color: 'Terracota rosado' }))).toContain('terracota'); expect(tonesOf(P('a', 'blush', { color: 'Nome Fantasia' }))).toEqual([]); });
  it('acusa cor sem família, datas e formatos', () => { expect(missingMake(P('a', 'blush', { color: 'Nome Fantasia' }))).toContain('família da cor'); expect(missingMake(P('a', 'batom'))).toEqual(['cor', 'data de abertura', 'validade']); expect(missingMake(P('a', 'pincel'))).toEqual(['formatos']); });
  it('produto de olho antigo sem data fica fora', () => { const o = col.find((p) => p.id === 'linOld'); expect(oldEye(o, today)).toBe(true); expect(usable(o, today)).toBe(false); expect(usable({ ...o, openedAt: '2027-02-01' }, today)).toBe(true); });
  it('lavagem de pincéis', () => { expect(washStatus(P('a', 'pincel', { brushes: ['base'], washedAt: '2027-03-01' }), today)).toMatchObject({ every: 7, late: true }); expect(brushesOf(col.find((p) => p.id === 'puf'))).toEqual(['puff']); });
});
describe('estúdio', () => {
  it('só usa produto cadastrado, em uso e dentro da validade, em toda ocasião e estilo', () => {
    const occ = ['faculdade', 'trabalho', 'dia', 'almoco', 'jantar', 'encontro', 'festa', 'casamento', 'formatura', 'evento_dia', 'evento_noite', 'fotos', 'viagem'], sty = ['natural', 'clean', 'softglam', 'classica', 'elegante', 'romantica', 'delicada', 'marcante', 'esfumada', 'glam', 'criativa'], ok = new Set([...col.filter((p) => usable(p, today) && !p.noAuto).map((p) => p.id), 's1']);
    for (const occasion of occ) for (const style of sty) for (const few of [false, true]) { const l = buildLook({ occasion, style, few }, env); expect(ids(l).every((i) => ok.has(i))).toBe(true); expect(ids(l)).not.toContain('verde1'); expect(l.steps.every((s) => s.how && s.tool)).toBe(true); expect(l.name && l.desc && l.fix.length).toBeTruthy(); }
  });
  it('três opções diferentes', () => { const l = lookOptions({ occasion: 'faculdade' }, env, 3); expect(l).toHaveLength(3); expect(new Set(l.map((x) => ids(x).join())).size).toBe(3); });
  it('parte do produto escolhido', () => expect(ids(buildLook({ occasion: 'jantar', anchor: 'batomV' }, env))).toContain('batomV'));
  it('cremoso antes do pó, pó antes do blush em pó', () => { const s = (a) => { const l = buildLook({ occasion: 'dia', style: 'natural', anchor: a }, env).steps.map((x) => x.slot); return l.indexOf('blush') - l.indexOf('po'); }; expect(s('blushB')).toBeLessThan(0); expect(s('blushA')).toBeGreaterThan(0); });
  it('explica o que falta e não recomenda compra', () => { const l = buildLook({ occasion: 'festa', style: 'glam' }, { ...env, products: col.filter((p) => ['blushA', 'batomM'].includes(p.id)) }); expect(l.missing.map((m) => m.slot)).toEqual(expect.arrayContaining(['base', 'corretivo', 'mascara'])); expect(JSON.stringify(l)).not.toMatch(/compre|comprar/i); });
  it('puff com pó, esponja com base', () => { const l = buildLook({ occasion: 'trabalho' }, env).steps, t = (s) => l.find((x) => x.slot === s)?.toolRef?.id; expect(t('po')).toBe('puf'); expect(t('base')).toBe('gota'); });
  it('nécessaire respeita o limite e só tem itens da coleção', () => { for (const [k, n] of [['faculdade', 4], ['viagem', 9], ['festa', 7]]) { const s = suggestKit(k, env); expect(s.items.length).toBeLessThanOrEqual(n); expect(s.items.every((x) => col.some((p) => p.id === x.id && usable(p, today)))).toBe(true); expect(new Set(s.items.map((x) => x.id)).size).toBe(s.items.length); } });
  it('coleção vazia não quebra', () => { expect(buildLook({ occasion: 'dia' }, { ...env, products: [] })).toBe(null); expect(suggestKit('dia', { ...env, products: [] }).items).toEqual([]); });
});
describe('combinação', () => {
  const g = (i) => col.find((p) => p.id === i);
  it('compara cores e pede a cor quando falta', () => { expect(match(g('batomM'), g('blushA')).score).toBeGreaterThanOrEqual(4); expect(match(g('batomM'), P('x', 'blush'))).toBe(null); });
  it('melhores pares e efeitos', () => { expect(bestFor(g('batomM'), col)[0].m.score).toBeGreaterThanOrEqual(4); expect(forEffect('rosada', col).map((x) => x.p.id)).toContain('blushB'); });
});
describe('assistente', () => {
  const a = (q) => makeAnswer(q, aenv);
  it('monta looks pedidos em conversa', () => {
    expect(a('Monte uma maquiagem para jantar usando meus produtos').looks[0].occasion).toBe('jantar');
    expect(a('Quero uma maquiagem elegante, mas discreta').looks[0].style).toBe('elegante');
    expect(a('Monte três opções de maquiagem para a faculdade').looks).toHaveLength(3);
    expect(a('Quero uma maquiagem que destaque meus olhos').looks[0].focus).toBe('olhos');
    expect(a('Monte uma maquiagem completa utilizando poucos produtos').looks[0].few).toBe(true);
  });
  it('compara blush com batom', () => { const r = a('Qual dos meus blushes combina com Teste batomM?'); expect(r.products[0].id).toBe('batomM'); expect(r.products.slice(1).every((p) => p.category === 'blush')).toBe(true); expect(r.products.length).toBeGreaterThan(1); });
  it('pergunta qual batom quando há mais de um', () => expect(a('Qual dos meus blushes combina com esse batom?').text).toMatch(/Qual deles/));
  it('técnica, viagem e cuidados', () => {
    expect(a('Como faço um esfumado com minha paleta?').products.map((p) => p.id)).toContain('pal');
    expect(a('Como utilizar corretamente meu corretivo?').text).toMatch(/1\./);
    expect(a('Quais produtos devo levar para uma viagem?').action.props.kind).toBe('viagem');
    expect(a('meu olho está ardendo com o rímel').text).toMatch(/Retire/);
    expect(a('qual pincel uso para o blush?').products.map((p) => p.id)).toEqual(['pinc']);
    expect(a('xyz qwerty').suggest).toBe(true);
  });
});
it('aulas: 6 módulos, todas completas', () => { expect(LESSONS).toHaveLength(6); expect(new Set(ALL_LESSONS.map((l) => l.id)).size).toBe(ALL_LESSONS.length); expect(ALL_LESSONS.every((l) => l.steps.length && l.why && l.err)).toBe(true); });
it('lembretes de maquiagem', () => { const l = makePending(new Date(2027, 2, 10, 9), { ctx: aenv.ctx }); expect(l.map((x) => x.id)).toEqual(expect.arrayContaining(['mvvencido', 'molinOld'])); expect(l.some((x) => x.kind === 'm-wash')).toBe(false); });
