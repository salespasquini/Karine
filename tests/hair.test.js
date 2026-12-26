import { describe, expect, it } from 'vitest';
import { hasProtein, pairHair, treatOf } from '../src/hair/catalog.js';
import { hairDay, hairIssues, hairSteps, hairTheme, nextTreats, nthOf, PERIODS, planCount } from '../src/hair/schedule.js';
import { DEFAULT_HAIR_REMINDERS, hairEvents, hairPending, hairUpcoming } from '../src/hair/reminders.js';
import { hairAnswer } from '../src/hair/assistant.js';
import { toICS, upcoming, DEFAULT_REMINDERS } from '../src/engine/reminders.js';
import { dayProgress } from '../src/engine/stats.js';
import { iso } from '../src/engine/dates.js';

// Produtos fictícios, só para teste
const P = (id, category, o = {}) => ({ id, name: `Produto ${id}`, brand: 'Teste', category, ingredients: [], status: 'em_uso', benefits: '', howTo: 'Use.', frequency: '', cautions: '', nickname: [], actives: [], ...o });
const products = [P('sa', 'shampoo'), P('sb', 'shampoo'), P('mh', 'm_hidratacao'), P('mn', 'm_nutricao', { ingredients: ['Aminoácidos'] }), P('pr', 'outros', { treat: 'reconstrucao' }), P('cr', 'creme'), P('lv', 'leavein'), P('ge', 'ondas', { heat: true, expiresAt: '2027-01-10' })];
const S = (id, period, days, options, o = {}) => ({ id, title: id, period, order: 10, days, options, selected: options[0], amount: 'Pouco', how: '', active: true, ...o });
const ctxOf = (steps, ps = products) => ({ mod: 'hair', products: ps, steps, days: {}, byId: Object.fromEntries(ps.map((p) => [p.id, p])), periods: PERIODS, stepsFor: hairSteps });
const T = { group: 'tratamento' };
const base = [S('sh', 'banho', [1, 3, 5, 0], ['sa', 'sb'], { rotate: true }), S('h', 'banho', [3], ['mh'], T), S('n', 'banho', [0], ['mn'], { ...T, nth: [1, 3, 4, 5] }), S('r', 'finalizacao', [0], ['pr'], { ...T, nth: [2] }), S('c', 'banho', [3], ['cr']), S('l', 'finalizacao', [1], ['lv']), S('g', 'finalizacao', [0, 1, 2, 3, 4, 5, 6], ['ge'])];
const ctx = ctxOf(base), env = (o = {}) => ({ ctx, logs: [], snaps: {}, first: '2026-12-26', now: new Date(2026, 11, 27, 12), reminders: DEFAULT_HAIR_REMINDERS, ...o });

describe('cronograma capilar', () => {
  it('semana do mês e rodízio', () => {
    expect([nthOf('2027-01-03'), nthOf('2027-01-10'), nthOf('2027-01-31')]).toEqual([1, 2, 5]);
    const seq = ['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-03', '2027-01-04'].map((d) => hairDay(d, ctx).find((s) => s.id === 'sh').product.id);
    expect(seq).toEqual(seq[0] === 'sa' ? ['sa', 'sb', 'sa', 'sb', 'sa'] : ['sb', 'sa', 'sb', 'sa', 'sb']);
  });
  it('reconstrução só no 2º domingo, sem a máscara', () => {
    expect(hairTheme('2027-01-10', ctx)).toBe('reconstrucao'); expect(hairDay('2027-01-10', ctx).map((s) => s.product.id)).not.toContain('mn');
    expect(hairTheme('2027-01-17', ctx)).toBe('nutricao'); expect(planCount('2026-12-28', 28, ctx)).toMatchObject({ hidratacao: 4, reconstrucao: 1, nutricao: 3 });
    expect(hairIssues('2026-12-28', ctx)).toEqual([]);
  });
  it('nem todo produto entra em toda lavagem', () => { for (const d of ['2026-12-28', '2026-12-29', '2026-12-30']) expect(hairDay(d, ctx).length).toBeLessThan(products.length); });
  it('acusa reconstrução toda semana e sobreposição', () => {
    const bad = ctxOf([...base.filter((s) => s.id !== 'r'), S('r', 'finalizacao', [0], ['pr'], T)]), iss = hairIssues('2026-12-28', bad);
    expect(iss.find((x) => x.recon).why).toContain('7 dias'); expect(iss.some((x) => [x.a.id, x.b.id].includes('mn') && !x.recon)).toBe(true);
    expect(hairAnswer('Estou fazendo reconstrução com muita frequência?', env({ ctx: bad })).text).toMatch(/^Sim/);
  });
  it('troca do dia não muda os outros dias', () => { const c = { ...ctx, days: { '2026-12-28': { sh: 'sb' } } }; expect(hairDay('2026-12-28', c).find((s) => s.id === 'sh').product.id).toBe('sb'); expect(hairDay('2027-01-04', c)).toEqual(hairDay('2027-01-04', ctx)); });
  it('pausado sai do plano', () => { const ps = products.map((p) => p.id === 'mh' ? { ...p, status: 'pausado' } : p); expect(hairTheme('2026-12-30', ctxOf(base, ps))).toBe('lavagem'); });
  it('combinações e tipos', () => { const b = ctx.byId; expect(pairHair(b.mh, b.mn)[0].level).toBe('evitar'); expect(pairHair(b.cr, b.lv)[0].level).toBe('cuidado'); expect(pairHair(b.sa, b.ge)).toEqual([]); expect(treatOf(b.pr)).toBe('reconstrucao'); expect(hasProtein(b.mn)).toBe(true); });
  it('progresso com quatro momentos', () => { const n = hairDay('2026-12-28', ctx).length, p = dayProgress('2026-12-28', [{ date: '2026-12-28', stepId: 'sh' }], ctx); expect(p.total).toBe(n); expect(p.done).toBe(1); expect(p.banho).toEqual({ total: 1, done: 1 }); });
});
describe('lembretes de cabelo', () => {
  it('pendências separadas', () => { const l = hairPending(new Date(2026, 11, 30, 19), env()); expect(l.map((x) => x.id)).toEqual(expect.arrayContaining(['h-trat', 'hvge', 'h-foto', 'h-info'])); expect(l.every((x) => x.kind.startsWith('h-'))).toBe(true); });
  it('agenda junta com a da pele, em ordem', () => { const now = new Date(2026, 11, 27, 12), sk = { products: [], steps: [], overrides: [], settings: {}, byId: {} }, l = upcoming(now, { ctx: sk, reminders: DEFAULT_REMINDERS, extra: hairUpcoming(now, env()) }); expect(l.some((x) => x.title.startsWith('Cabelo:'))).toBe(true); expect(l.map((x) => +x.at)).toEqual([...l].map((x) => +x.at).sort((a, b) => a - b)); });
  it('calendário mensal para a reconstrução', () => { const now = new Date(2026, 11, 27, 12), t = toICS(now, { ctx: { products: [], steps: [], overrides: [], settings: {}, byId: {} }, reminders: DEFAULT_REMINDERS, events: hairEvents(now, env()) }); expect(t).toContain('FREQ=MONTHLY;BYDAY=2SU'); expect(t).toContain('20270110T180000'); expect(t).toContain('BYDAY=1SU,3SU,4SU,5SU'); });
});
describe('assistente de cabelo', () => {
  const q = (t, o) => hairAnswer(t, env(o));
  it('nove perguntas pedidas', () => {
    expect(q('Qual tratamento devo fazer hoje?').text).toMatch(/nutrição.*Produto mn/s); expect(q('Qual máscara devo usar na próxima lavagem?').text).toContain('Produto mn');
    expect(q('Quais produtos meus são de nutrição?').products.map((p) => p.id)).toEqual(['mn']); expect(q('Qual leave-in devo usar?').products.map((p) => p.id)).toEqual(['lv']);
    expect(q('Estou fazendo reconstrução com muita frequência?').text).toMatch(/^Não/); expect(q('Quais produtos posso combinar?').products.length).toBeGreaterThan(0);
    expect(q('Quais produtos ainda não estão sendo aproveitados?').text).toContain('Todos'); expect(q('Como posso melhorar a definição das minhas ondas?').products.map((p) => p.id)).toEqual(['ge']);
    expect(q('Qual produto está próximo do vencimento?').products.map((p) => p.id)).toEqual(['ge']);
  });
  it('queda vai para o dermatologista', () => expect(q('Meu cabelo está caindo muito').text).toMatch(/dermatologista/));
  it('diário muda a sugestão', () => expect(q('Qual tratamento devo fazer hoje?', { lastDiary: { date: '2026-12-26', m: { ressecamento: 4 } } }).text).toContain('ressecado'));
  it('datas válidas', () => expect(nextTreats(iso(new Date(2026, 11, 27)), ctx)[0].t).toBe('nutricao'));
});
