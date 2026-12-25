import { describe, it, expect } from 'vitest';
import { answer, findProducts } from '../src/engine/assistant.js';
import { pair, detectActives, isRet, isExf, isStrong } from '../src/engine/actives.js';
import { stepsFor, themeFor, weekIssues, suggestDays } from '../src/engine/schedule.js';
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
