import { describe, it, expect } from 'vitest';
import { answer, findProducts } from '../src/engine/assistant.js';
import { pair, detectActives, isRet, isExf, isStrong } from '../src/engine/actives.js';
import { stepsFor, themeFor, weekIssues, suggestDays, pauseNote } from '../src/engine/schedule.js';
import { cleaningRule } from '../src/engine/cleaning.js';
import { fixRetNights } from '../src/engine/retnights.js';
import { addDays, addMonths, weekOf } from '../src/engine/dates.js';
import { expiryOf } from '../src/engine/expiry.js';
import { toICS, upcoming, DEFAULT_REMINDERS, pending } from '../src/engine/reminders.js';
import { dayProgress, streak, logId } from '../src/engine/stats.js';

// Base fictícia de teste: nada pessoal no repositório.
const P = (id, name, brand, category, actives, x = {}) => ({ id, name, brand, category, actives, ingredients: actives, benefits: '', howTo: '', frequency: '', status: 'em_uso', ...x });
const products = [
  P('wash', 'Sabonete Azul', 'MarcaA', 'limpeza', ['limpeza_suave']),
  P('ret', 'Noturno Um', 'MarcaB', 'tratamento', ['retinoide']),
  P('ret2', 'Noturno Dois', 'MarcaC', 'tratamento', ['retinoide']),
  P('acid', 'Tonico Glow', 'MarcaB', 'tratamento', ['aha', 'niacinamida']),
  P('scrub', 'Grãos Finos', 'MarcaD', 'esfoliacao', ['esfoliante_fisico']),
  P('tool', 'Aparelho Sonic', 'MarcaE', 'aparelhos', ['esfoliante_fisico']),
  P('calm', 'Creme Paz', 'MarcaB', 'hidratacao', ['bisabolol', 'pantenol']),
  P('spf', 'Sol Leve', 'MarcaF', 'protecao', ['protetor']),
  P('spf2', 'Sol Sensivel', 'MarcaF', 'protecao', ['protetor', 'pantenol']),
];
const S = (id, period, order, days, options, x = {}) => ({ id, title: id, period, order, days, options, selected: options[0], active: true, amount: '1', how: '', ...x });
const A = [0, 1, 2, 3, 4, 5, 6];
const steps = [S('m1', 'manha', 1, A, ['wash']), S('m2', 'manha', 2, A, ['spf', 'spf2']), S('n1', 'noite', 1, A, ['wash']),
  S('t1', 'noite', 5, [1], ['ret'], { group: 'tratamento' }), S('t1f', 'noite', 5, [5], ['ret'], { group: 'tratamento', phase: 'plena' }), S('t2f', 'noite', 5, [5], ['ret2'], { group: 'tratamento', phase: 'adaptacao' }),
  S('t3', 'noite', 5, [4], ['acid'], { group: 'tratamento' }), S('ex', 'noite', 5, [0], ['scrub'], { group: 'semanal', skipWhen: 'tool' }), S('tool', 'noite', 5, [0], ['tool'], { group: 'semanal', everyWeeks: 2 }), S('n9', 'noite', 9, A, ['calm'])];
const settings = { routineStart: '2026-12-28', biweeklyAnchor: '2027-01-10' };
const ctx = { products, steps, settings, overrides: [] };
const ids = (d, p = 'noite', c = ctx) => stepsFor(d, p, c).map((s) => s.product.id);
const env = (h = 21, c = ctx, logs = []) => ({ ctx: c, logs, snaps: {}, first: '2026-12-28', now: new Date(2027, 0, 4, h), gaps: [] });

describe('calendário', () => {
  it('respeita adaptação e fase plena', () => { expect(ids('2027-01-01')).toContain('ret2'); expect(ids('2027-01-08')).toContain('ret2'); expect(ids('2027-01-15')).toContain('ret'); expect(ids('2027-01-15')).not.toContain('ret2'); });
  it('quinzenal substitui o esfoliante, também antes da âncora', () => { expect(ids('2027-01-03')).toContain('scrub'); expect(ids('2027-01-10')).toEqual(['wash', 'tool', 'calm']); expect(ids('2027-01-17')).toContain('scrub'); expect(ids('2027-01-24')).toContain('tool'); expect(ids('2026-12-27')).toContain('tool'); });
  it('nenhum conflito forte em 12 semanas', () => expect(weekIssues('2026-12-28', ctx, 84).filter((x) => x.level === 'evitar')).toEqual([]));
  it('detecta conflito quando criado', () => { const c = { ...ctx, steps: [...steps, S('bad', 'noite', 5, [1], ['acid'])] }; expect(weekIssues('2027-01-04', c)[0].level).toBe('evitar'); });
  it('troca quando o produto acaba', () => { const c = { ...ctx, products: products.map((p) => p.id === 'spf' ? { ...p, status: 'finalizado' } : p) }; expect(ids('2027-01-04', 'manha', c)).toContain('spf2'); });
  it('recuperação tira tudo que é forte e troca o protetor', () => {
    for (const type of ['recuperacao', 'limpeza_pro', 'evento']) { const c = { ...ctx, overrides: [{ type, start: '2026-12-01', end: '2027-03-01' }] };
      for (let i = 0; i < 28; i++) expect(stepsFor(addDays('2027-01-04', i), 'noite', c).some((s) => isStrong(s.product))).toBe(false); }
    expect(ids('2027-01-04', 'manha', { ...ctx, overrides: [{ type: 'recuperacao', start: '2027-01-04', end: '2027-01-06' }] })).toContain('spf2');
  });
  it('sugere dia sem conflito para novo ativo', () => { const novo = P('n', 'X', 'Y', 'tratamento', ['retinoide']); const r = suggestDays(novo, ctx, '2027-01-11'); expect(r.blocked.map((b) => b.day).sort()).toEqual([0, 1, 4, 5]); expect([2, 3, 6]).toContain(r.best[0]); });
  it('temas', () => expect(weekOf('2027-01-13').map((d) => themeFor(d, ctx))).toEqual(['retinoide', 'descanso', 'descanso', 'acido', 'retinoide', 'descanso', 'esfoliacao']));
});
describe('ativos', () => {
  it('lê INCI', () => { expect(detectActives('Aqua, Niacinamide, Salicylic Acid, Retinal, Parfum')).toEqual(expect.arrayContaining(['niacinamida', 'bha', 'retinoide', 'fragrancia'])); expect(detectActives('Aqua, Cetearyl Alcohol, Stearyl Alcohol, Glycerin')).toEqual([]); });
  it('regras', () => { expect(pair(products[1], products[2])[0].level).toBe('evitar'); expect(pair(products[1], products[3])[0].level).toBe('evitar'); expect(pair(products[1], products[6])[0].level).toBe('ok'); expect(isRet(products[1]) && !isExf(products[1])).toBe(true); });
});
describe('datas, validade, progresso', () => {
  it('meses curtos', () => { expect(addMonths('2026-08-31', 6)).toBe('2027-02-28'); expect(expiryOf({ openedAt: '2026-01-10', paoMonths: 12, expiresAt: '2026-06-01' })).toBe('2026-06-01'); expect(expiryOf({})).toBe(null); });
  it('sequência', () => { const logs = ['2027-01-02', '2027-01-03'].flatMap((d) => ['m1', 'm2'].map((s) => ({ id: logId(d, s), date: d, stepId: s }))); expect(streak('2027-01-04', logs, ctx, {}, '2026-12-28')).toBe(2); expect(dayProgress('2027-01-03', logs, ctx).manha).toEqual({ total: 2, done: 2 }); });
});
describe('lembretes', () => {
  const e = { ctx, reminders: DEFAULT_REMINDERS, lastPhoto: null, logs: [], snaps: {} };
  it('ics válido', () => { const s = toICS(new Date(2027, 0, 4, 9), e); expect(s.match(/BEGIN:VEVENT/g).length).toBe(s.match(/END:VEVENT/g).length); expect(s).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO'); expect(s).toContain('DTSTART:20270104T213000'); expect(Math.max(...s.split('\r\n').map((l) => new TextEncoder().encode(l).length))).toBeLessThanOrEqual(75); });
  it('nativo só no futuro e até 60', () => { const u = upcoming(new Date(2027, 0, 4, 9), e); expect(u.length).toBeLessThanOrEqual(60); expect(u.every((x) => x.at > new Date(2027, 0, 4, 9))).toBe(true); });
  it('pendências por horário', () => { expect(pending(new Date(2027, 0, 4, 8), e).map((x) => x.id)).toContain('manha'); expect(pending(new Date(2027, 0, 4, 22), e).map((x) => x.id)).toEqual(expect.arrayContaining(['noite', 'trat', 'foto'])); });
});
describe('assistente', () => {
  const T = (q, h, c, l) => answer(q, env(h, c, l)).text;
  it('acha produtos', () => expect(findProducts('posso usar noturno um com tonico glow', products).map((p) => p.id)).toEqual(expect.arrayContaining(['ret', 'acid'])));
  it('perguntas pedidas', () => {
    expect(T('Qual é minha rotina de hoje?')).toContain('Noturno Um');
    expect(T('Qual sérum devo utilizar agora?')).toContain('Noturno Um');
    expect(T('Posso combinar Noturno Um e Tonico Glow?')).toContain('noites separadas');
    expect(T('Qual produto da minha coleção contém niacinamida?')).toContain('Tonico Glow');
    expect(T('Qual produto contém niacinamida?')).toContain('Tonico Glow');
    expect(T('Estou utilizando muitos ativos esfoliantes?')).toContain('com esfoliante');
    expect(T('Quais produtos ainda não estão incluídos na minha rotina?')).toMatch(/Todos os produtos|fora da rotina/);
    expect(T('Como está minha frequência de cuidados?')).toContain('ainda não marcou');
    expect(T('Qual produto está próximo do vencimento?')).toContain('validade');
  });
  it('marca ambígua nunca recebe sinal verde', () => { const t = T('posso usar MarcaB com Grãos Finos?'); expect(t).toContain('Depende do produto'); expect(t).toContain('Evite na mesma noite'); });
  it('não inventa', () => { expect(T('Qual produto tem ceramida?')).toContain('Nenhum produto cadastrado'); expect(T('qual a capital da França')).toContain('Não entendi'); });
});

// Rotina fictícia no formato antigo: vaselina na olheira nas noites de retinoide
const rp = [...products,
  P('oleo', 'Oleo Um', 'MarcaG', 'limpeza', ['oleo_limpeza']), P('vas', 'Geleia', 'MarcaV', 'hidratacao', ['oclusivo'], { howTo: 'Camada fina na olheira.', cautions: '', benefits: '' }),
  P('olhos', 'Creme Olhar', 'MarcaH', 'tratamento', ['peptideo', 'clareador'], { description: 'Creme para a área dos olhos.' }), P('eyemask', 'Eye Mask', 'MarcaI', 'mascaras', ['aloe']),
  P('labial', 'Sol labial', 'MarcaF', 'protecao', ['protetor', 'fragrancia'], { local: true }), P('spfalc', 'Sol Aguado', 'MarcaJ', 'protecao', ['protetor', 'alcool', 'fragrancia']),
  P('claro', 'Tom Claro', 'MarcaK', 'tratamento', ['niacinamida', 'tranexamico', 'clareador']), P('nia', 'Nia 10', 'MarcaL', 'tratamento', ['niacinamida', 'zinco']), P('prep', 'Primer', 'MarcaM', 'preparacao', ['aloe']),
  P('arg', 'Barro', 'MarcaN', 'mascaras', ['argila']), P('gelmask', 'Mascara Gel', 'MarcaO', 'mascaras', ['pdrn']), P('sec', 'Secativo', 'MarcaP', 'espinha', ['bha'], { local: true }), P('pat', 'Patch', 'MarcaQ', 'espinha', ['bha'], { local: true }), P('amol', 'Amolecedor', 'MarcaR', 'esfoliacao', ['emoliente_cravos'])];
const old = [S('sab', 'manha', 1, A, ['wash']), S('mask', 'manha', 2, A, ['eyemask'], { optional: true }), S('clarear', 'manha', 3, A, ['claro']), S('olhos-m', 'manha', 4, A, ['olhos']), S('make', 'manha', 5, A, ['prep'], { optional: true }), S('sol', 'manha', 6, A, ['spfalc', 'spf', 'spf2']), S('boca', 'manha', 7, A, ['labial']),
  S('ol', 'noite', 1, A, ['oleo']), S('sab-n', 'noite', 3, A, ['wash']), S('olhos-n', 'noite', 3.5, A, ['olhos']), S('qualquer', 'noite', 4, [1, 3, 5], ['vas'], { title: 'Proteção da olheira' }),
  S('r1', 'noite', 5, [1, 5], ['ret'], { group: 'tratamento', amount: '1 ervilha' }), S('r2', 'noite', 5, [3], ['ret2'], { group: 'tratamento', amount: 'Pontinhos de 2 mm' }), S('n-t', 'noite', 5, [2], ['nia'], { group: 'tratamento' }), S('ac', 'noite', 5, [4], ['acid'], { group: 'tratamento' }),
  S('esf', 'noite', 5, [0], ['scrub'], { group: 'semanal' }), S('arg-n', 'noite', 5.5, [0], ['arg'], { group: 'semanal' }), S('sec-n', 'noite', 6, A, ['sec'], { optional: true }), S('hid', 'noite', 7, A, ['calm']), S('gm', 'noite', 8, A, ['gelmask'], { optional: true }), S('pt', 'noite', 8.5, A, ['pat'], { optional: true }), S('labios', 'noite', 9, A, ['vas'], { title: 'Lábios' })];
const merge = (a, b) => a.map((x) => b.find((y) => y.id === x.id) || x).concat(b.filter((y) => !a.some((x) => x.id === y.id)));
const fx = fixRetNights(rp, old), rc = { products: merge(rp, fx.products), steps: merge(old, fx.steps), settings, overrides: [] };
describe('noites de retinoide sem vaselina na olheira', () => {
  it('seg, qua e sex: creme de olhos depois do sabonete e vaselina só no nariz', () => {
    for (const d of ['2027-01-18', '2027-01-20', '2027-01-22']) {
      const st = stepsFor(d, 'noite', rc), at = (id) => st.findIndex((s) => s.id === id);
      expect(at('olhos-n')).toBe(at('sab-n') + 1); expect(at('qualquer')).toBeGreaterThan(at('olhos-n'));
      expect(isRet(st[at('qualquer') + 1].product)).toBe(true);
      expect(st[at('qualquer')].title).toBe('MarcaV só nos cantos do nariz');
      expect(st.some((s) => /olheira/i.test(s.title) && s.product.id === 'vas')).toBe(false);
      expect(st[at('olhos-n')].note).toBe('O Creme Olhar protege a olheira. Não use MarcaV nela: favorece milium.');
    }
    expect(ids('2027-01-19', 'noite', rc).filter((x) => x === 'vas').length).toBe(1);
    expect(stepsFor('2027-01-19', 'noite', rc).some((s) => s.note)).toBe(false);
  });
  it('dose e distância dos olhos em cada retinoide; lábios não mudam', () => {
    const how = (id) => rc.steps.find((s) => s.id === id).how;
    expect(how('r1')).toBe('1 ervilha, a 1 dedo de distância dos olhos.'); expect(how('r2')).toBe('Pontinhos de 2 mm, a 1 dedo de distância dos olhos.');
    expect(rc.steps.find((s) => s.id === 'labios')).toEqual(old.find((s) => s.id === 'labios'));
    expect(rc.products.find((p) => p.id === 'vas').cautions).toContain('Não use na olheira');
  });
  it('cria a etapa se faltar creme de olhos à noite, e não mexe em quem não usa retinoide', () => {
    const s = fixRetNights(rp, old.filter((x) => x.id !== 'olhos-n')).steps.find((x) => x.selected === 'olhos'); expect(s.days).toEqual([1, 3, 5]); expect(s.order).toBeGreaterThan(3); expect(s.order).toBeLessThan(4);
    expect(fixRetNights(rp, old.filter((x) => !['r1', 'r2'].includes(x.id))).steps).toEqual([]);
  });
  it('assistente responde sobre milium', () => { for (const q of ['o que fazer com milium?', 'apareceram bolinhas brancas embaixo dos olhos']) { const t = answer(q, env(21, rc)).text; expect(t).toContain('Evite oclusivos grossos na olheira'); expect(t).toContain('distância dos olhos'); expect(t).toContain('Não esprema'); expect(t).toMatch(/limpeza de pele ou no dermatologista/); } });
});
describe('pausa da limpeza de pele', () => {
  const on = (D) => ({ ...rc, overrides: [{ type: 'limpeza_pro', start: addDays(D, -3), end: addDays(D, 3) }] });
  const D = '2027-01-20', c = on(D), M = (r) => ids(addDays(D, r), 'manha', c), N = (r) => ids(addDays(D, r), 'noite', c);
  const never = ['ret', 'ret2', 'acid', 'scrub', 'arg', 'nia', 'sec', 'amol', 'tool'];
  it('valor padrão pelos ativos, e o ajuste manual vence', () => {
    const r = Object.fromEntries(rp.map((p) => [p.id, cleaningRule(p)]));
    for (const id of never) expect([id, r[id]]).toEqual([id, 'bloqueado']);
    for (const id of ['wash', 'oleo', 'calm', 'vas', 'olhos', 'eyemask', 'labial', 'pat', 'spf', 'spf2']) expect([id, r[id]]).toEqual([id, 'livre']);
    for (const id of ['spfalc', 'claro', 'prep', 'gelmask']) expect([id, r[id]]).toEqual([id, 'antes_depois']);
    const x = { ...c, products: c.products.map((p) => p.id === 'claro' ? { ...p, limpezaPro: 'livre' } : p.id === 'calm' ? { ...p, limpezaPro: 'bloqueado' } : p) };
    expect(ids(D, 'manha', x)).toContain('claro'); expect(ids(D, 'noite', x)).not.toContain('calm');
  });
  it('de D-3 a D+3: nada bloqueado; limpeza, calmante e lábios sempre', () => {
    for (const base of ['2027-01-18', '2027-01-20', '2027-01-21', '2027-01-24']) for (let r = -3; r <= 3; r++) {
      const k = on(base), d = addDays(base, r), m = ids(d, 'manha', k), n = ids(d, 'noite', k);
      expect([...m, ...n].filter((x) => never.includes(x))).toEqual([]);
      expect(m).toEqual(expect.arrayContaining(['wash', 'labial'])); expect(n).toEqual(expect.arrayContaining(['oleo', 'wash', 'calm', 'pat']));
      expect(n.filter((x) => x === 'vas').length).toBe(1); // só nos lábios
    }
  });
  it('D-3', () => { expect(M(-3)).toEqual(['wash', 'eyemask', 'claro', 'olhos', 'prep', 'spfalc', 'labial']); expect(N(-3)).toEqual(['oleo', 'wash', 'olhos', 'calm', 'gelmask', 'pat', 'vas']); });
  it('D: protetor calmante, sem maquiagem, sem creme de olhos à noite', () => { expect(M(0)).toEqual(['wash', 'olhos', 'spf2', 'labial']); expect(N(0)).toEqual(['oleo', 'wash', 'calm', 'pat', 'vas']); });
  it('D+1: creme de olhos volta só à noite', () => { expect(M(1)).toEqual(['wash', 'eyemask', 'spf2', 'labial']); expect(N(1)).toEqual(['oleo', 'wash', 'olhos', 'calm', 'pat', 'vas']); });
  it('D+2 e D+3: volta tudo, menos o bloqueado', () => { for (const r of [2, 3]) { expect(M(r)).toEqual(M(-3)); expect(N(r)).toEqual(N(-3)); } });
  it('domingo seguinte sem esfoliação, e só ele', () => {
    expect(N(4)).not.toContain('scrub'); expect(N(4)).toContain('arg'); expect(pauseNote(addDays(D, 4), c).text).toContain('Sem esfoliação'); expect(N(11)).toContain('scrub'); expect(pauseNote(addDays(D, 11), c)).toBe(null);
    const q = on('2027-01-21'); expect(ids('2027-01-24', 'noite', q)).not.toContain('scrub'); expect(ids('2027-01-31', 'noite', q)).not.toContain('scrub'); expect(ids('2027-02-07', 'noite', q)).toContain('scrub');
  });
  it('o aviso diz o que parou, e nunca falta protetor', () => {
    const t = pauseNote(D, c).text; expect(t).toContain('Tom Claro'); expect(t).toContain('Noturno Dois'); expect(t).not.toContain('Creme Paz');
    const so = { ...c, products: c.products.filter((p) => !['spf', 'spf2'].includes(p.id)) }; expect(ids(D, 'manha', so)).toContain('spfalc');
  });
});

describe('reaplicação opcional do protetor', () => {
  const all = [0, 1, 2, 3, 4, 5, 6];
  const ps = [P('a-bastao', 'Bastão Sol', 'MarcaA', 'protecao', ['protetor']), P('fluido', 'Fluido Sol', 'MarcaB', 'protecao', ['protetor', 'alcool']), P('calmo', 'Calmo Sol', 'MarcaC', 'protecao', ['protetor', 'pantenol']), P('reserva', 'Reserva Sol', 'MarcaD', 'protecao', ['protetor'])];
  const st = [{ id: 'principal', title: 'Protetor', period: 'manha', order: 50, days: all, options: ['fluido', 'reserva', 'calmo'], selected: 'fluido', active: true }, { id: 'reaplicar', title: 'Reaplicar', period: 'manha', order: 55, days: all, options: ['a-bastao'], selected: 'a-bastao', active: true, optional: true }];
  const run = (type, list = ps, date = '2027-01-07') => stepsFor(date, 'manha', { products: list, steps: st, settings: {}, overrides: type ? [{ type, start: '2027-01-04', end: '2027-01-10' }] : [] }).map((s) => s.product.id);
  it('não troca o principal nem repete o calmante', () => {
    expect(run()).toEqual(['fluido', 'a-bastao']);
    for (const t of ['recuperacao', 'limpeza_pro']) expect(run(t)).toEqual(['calmo', 'a-bastao']);
  });
  it('sem o calmante, o principal usa a própria reserva antes do bastão', () => expect(run('limpeza_pro', ps.filter((p) => p.id !== 'calmo'))).toEqual(['reserva', 'a-bastao']));
});
