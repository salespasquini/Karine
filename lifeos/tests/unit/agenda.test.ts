import { describe, expect, it } from 'vitest';

import { blocosDoDia, doDia, expandir, horario, type EventoBase } from '@/domain/agenda';
import { diaCurto, diaDaSemana, gradeDoMes, instante, noFuso, somarMeses, tituloDoDia } from '@/domain/calendario';
import { cartoesDe, mover } from '@/domain/painel';
import { descreverRegra, escreverRegra, lerRegra, ocorrencias, primeiroDia, type Regra } from '@/domain/recorrencia';
import { agrupar, proximaData, type TarefaBase } from '@/domain/tarefas';

const SP = 'America/Sao_Paulo';
const ev = (m: Partial<EventoBase>): EventoBase => ({
  id: 'e', starts_at: '2027-01-04T22:00:00Z', ends_at: '2027-01-04T23:00:00Z', all_day: false, timezone: SP, recurrence_rule: null, excluded_dates: [], ...m,
});

describe('calendário', () => {
  it('dias, meses e grade', () => {
    expect(diaDaSemana('2027-01-01')).toBe(5);
    expect(diaDaSemana('1969-12-28')).toBe(0);
    expect(somarMeses('2027-01-31', 1)).toBe('2027-02-28');
    expect(somarMeses('2027-01-15', -1)).toBe('2026-12-15');
    const g = gradeDoMes('2027-02-10');
    expect([g[0]![0], g.at(-1)![6]]).toEqual(['2027-01-31', '2027-03-06']);
    expect(gradeDoMes('2026-02-10')).toHaveLength(4);
    expect(tituloDoDia('2027-01-01', '2026-12-31')).toBe('Amanhã');
    expect(tituloDoDia('2027-01-08', '2026-12-31')).toBe('Sexta-feira, 8 de janeiro de 2027');
    expect(diaCurto('2027-01-11', '2026-12-28')).toBe('seg, 11 jan');
    expect(diaCurto('2028-01-11', '2026-12-28')).toBe('ter, 11 jan 2028');
  });
  it('fusos, inclusive na virada do horário de verão', () => {
    expect(instante('2027-01-10', '00:00', SP).toISOString()).toBe('2027-01-10T03:00:00.000Z');
    expect(noFuso('2027-01-10T02:59:00Z', SP)).toEqual({ dia: '2027-01-09', hora: '23:59' });
    for (const [d, h, utc] of [['2027-03-13', '12:00', '17'], ['2027-03-14', '12:00', '16'], ['2027-11-07', '12:00', '17']] as const) {
      expect(instante(d, h, 'America/New_York').toISOString()).toBe(`${d}T${utc}:00:00.000Z`);
    }
  });
});

describe('repetição', () => {
  const r = (t: string) => lerRegra(t) as Regra;
  it('lê e escreve o mesmo texto', () => {
    for (const t of ['FREQ=DAILY', 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR;UNTIL=20270301', 'FREQ=YEARLY']) expect(escreverRegra(r(t))).toBe(t);
    expect(lerRegra('FREQ=HOURLY')).toBeNull();
  });
  it('semanal com vários dias, a cada duas semanas e com fim', () => {
    expect(ocorrencias('2027-01-06', r('FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,WE'), '2027-01-01', '2027-02-10'))
      .toEqual(['2027-01-06', '2027-01-10', '2027-01-20', '2027-01-24', '2027-02-03', '2027-02-07']);
    expect(ocorrencias('2027-01-04', r('FREQ=WEEKLY;UNTIL=20270111'), '2027-01-01', '2027-12-31')).toEqual(['2027-01-04', '2027-01-11']);
  });
  it('dia 31 pula meses curtos; 29/02 só em ano bissexto', () => {
    expect(ocorrencias('2027-01-31', r('FREQ=MONTHLY'), '2027-01-01', '2027-06-01')).toEqual(['2027-01-31', '2027-03-31', '2027-05-31']);
    expect(ocorrencias('2024-02-29', r('FREQ=YEARLY'), '2024-01-01', '2032-12-31')).toEqual(['2024-02-29', '2028-02-29', '2032-02-29']);
  });
  it('a primeira data respeita os dias escolhidos', () => {
    expect(primeiroDia('2027-01-06', r('FREQ=WEEKLY;BYDAY=TU'))).toBe('2027-01-12');
    expect(primeiroDia('2027-01-05', r('FREQ=WEEKLY;BYDAY=TU'))).toBe('2027-01-05');
  });
  it('descreve em português', () => {
    expect(descreverRegra(r('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'), '2027-01-04')).toBe('Toda semana: segunda a sexta');
    expect(descreverRegra(r('FREQ=MONTHLY;INTERVAL=3;UNTIL=20271231'), '2027-01-05')).toBe('A cada 3 meses, no dia 5, até 31/12/2027');
  });
});

describe('ocorrências na agenda', () => {
  it('tira os dias separados da série e mantém o horário local', () => {
    const l = expandir([ev({ recurrence_rule: 'FREQ=WEEKLY', excluded_dates: ['2027-01-11'] })], '2027-01-01', '2027-01-20', SP);
    expect(l.map((o) => [o.de, horario(o)])).toEqual([['2027-01-04', '19:00 às 20:00'], ['2027-01-18', '19:00 às 20:00']]);
    const ny = ev({ timezone: 'America/New_York', starts_at: '2027-03-08T14:00:00Z', ends_at: '2027-03-08T15:00:00Z', recurrence_rule: 'FREQ=WEEKLY' });
    expect(expandir([ny], '2027-03-08', '2027-03-15', 'America/New_York').map((o) => o.horaInicio)).toEqual(['09:00', '09:00']);
  });
  it('vários dias aparecem em todos; terminar à meia-noite não ocupa o dia seguinte', () => {
    const viagem = ev({ all_day: true, starts_at: '2027-01-10T03:00:00Z', ends_at: '2027-01-13T03:00:00Z' });
    const l = expandir([viagem], '2027-01-12', '2027-01-20', 'Asia/Tokyo');
    expect([l[0]!.de, l[0]!.ate]).toEqual(['2027-01-10', '2027-01-12']);
    expect(doDia(l, '2027-01-13')).toEqual([]);
    const festa = expandir([ev({ starts_at: '2027-01-10T23:00:00Z', ends_at: '2027-01-11T03:00:00Z' })], '2027-01-01', '2027-01-31', SP);
    expect(festa[0]!.ate).toBe('2027-01-10');
    expect(blocosDoDia(festa, '2027-01-10')[0]).toMatchObject({ topo: 1200, altura: 240 });
  });
  it('choques de horário ficam lado a lado; o resto ocupa a largura toda', () => {
    const h = (id: string, a: string, b: string) => ev({ id, starts_at: `2027-01-10T${a}:00-03:00`, ends_at: `2027-01-10T${b}:00-03:00` });
    const l = expandir([h('a', '09:00', '11:00'), h('b', '10:00', '12:00'), h('c', '11:00', '12:00'), h('d', '14:00', '15:00')], '2027-01-10', '2027-01-10', SP);
    expect(blocosDoDia(l, '2027-01-10').map((b) => [b.ocorrencia.evento.id, b.coluna, b.colunas])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 0, 2], ['d', 0, 1]]);
  });
});

describe('painel', () => {
  it('padrão, ordem salva e cartões desconhecidos', () => {
    expect(cartoesDe('nossa', [])).toHaveLength(10);
    expect(cartoesDe('nossa', { nossa: ['tarefas', 'x', 'tarefas'] })).toEqual(['tarefas']);
    expect(cartoesDe('nossa', { nossa: [] })).toEqual([]);
    expect(cartoesDe('minha', { nossa: [] })[0]).toBe('atalhos');
    expect(mover(['a', 'b', 'c'], 'c', -1)).toEqual(['a', 'c', 'b']);
    expect(mover(['a', 'b'], 'a', -1)).toEqual(['a', 'b']);
  });
});

describe('tarefas', () => {
  const t = (m: Partial<TarefaBase>): TarefaBase => ({ id: 't', title: 't', due_date: null, due_time: null, priority: 'medium', completed_at: null, recurrence_rule: null, created_at: '1', ...m });
  it('grupos e ordem', () => {
    const g = agrupar([t({ id: 'sem' }), t({ id: 'hoje-m', due_date: '2027-01-10' }), t({ id: 'hoje-a', due_date: '2027-01-10', priority: 'high' }),
      t({ id: 'velha', due_date: '2027-01-01' }), t({ id: 'feita', due_date: '2027-01-01', completed_at: 'x' }), t({ id: 'longe', due_date: '2027-02-01' })], '2027-01-10');
    expect(g.map((x) => [x.nome, x.tarefas.map((y) => y.id).join()])).toEqual([['Atrasadas', 'velha'], ['Hoje', 'hoje-a,hoje-m'], ['Mais adiante', 'longe'], ['Sem prazo', 'sem'], ['Concluídas', 'feita']]);
  });
  it('próxima data não acumula atrasos', () => {
    expect(proximaData({ due_date: '2027-01-01', recurrence_rule: 'FREQ=DAILY' }, '2027-01-10')).toBe('2027-01-10');
    expect(proximaData({ due_date: '2027-01-10', recurrence_rule: 'FREQ=DAILY' }, '2027-01-10')).toBe('2027-01-11');
    expect(proximaData({ due_date: '2027-01-10', recurrence_rule: 'FREQ=DAILY;UNTIL=20270110' }, '2027-01-10')).toBeNull();
  });
});
