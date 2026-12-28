import { describe, expect, it } from 'vitest';

import { expandir } from '@/domain/agenda';
import { ligado, montarAvisos, type Fontes, type Regras } from '@/domain/avisos';
import { instante, noFuso } from '@/domain/calendario';

const fuso = 'America/Sao_Paulo';
const hoje = '2027-03-01';
const nada: Fontes = { ocorrencias: [], tarefas: [], contas: [], faturas: [], habitos: [], prazos: [] };
const r: Regras = { agora: instante(hoje, '10:00', fuso), hoje, fuso, eu: 'k', nomes: { k: 'Karine', b: 'Bruno' }, horaDoAviso: '09:00:00', ajustes: {}, dias: 14 };
const base = { visibility: 'private', assigned_to: null, created_by: 'k' };
const ver = (f: Partial<Fontes>, m: Partial<Regras> = {}) => montarAvisos({ ...nada, ...f }, { ...r, ...m }).map((a) => { const q = noFuso(a.quando, fuso); return `${q.dia.slice(5)} ${q.hora} ${a.titulo} | ${a.corpo.replace(/\n/g, ' / ')}`; });
const ev = (m: object, de = '2027-03-02', h = '19:00') => expandir([{ ...base, id: 'e', title: 'Prova', location: null, starts_at: instante(de, h, fuso).toISOString(), ends_at: instante(de, '20:00', fuso).toISOString(), all_day: false, timezone: fuso, recurrence_rule: null, excluded_dates: [], reminder_minutes: [], ...m }], hoje, '2027-03-15', fuso);

describe('lembretes', () => {
  it('compromisso: antes da hora, em cada repetição, só o que ainda vem', () => {
    expect(ver({ ocorrencias: ev({ reminder_minutes: [30, 1440], recurrence_rule: 'FREQ=WEEKLY;UNTIL=20270309' }) })).toEqual([
      '03-01 19:00 Prova | Amanhã, às 19:00', '03-02 18:30 Prova | Às 19:00', '03-08 19:00 Prova | Amanhã, às 19:00', '03-09 18:30 Prova | Às 19:00']);
  });
  it('dia inteiro avisa na hora escolhida e não repete', () => {
    const e = ev({ all_day: true, ends_at: instante('2027-03-04', '00:00', fuso).toISOString(), reminder_minutes: [0, 30, 1440] }, '2027-03-03', '00:00');
    expect(ver({ ocorrencias: e })).toEqual(['03-02 09:00 Prova | Amanhã, dia inteiro', '03-03 09:00 Prova | Hoje, dia inteiro']);
  });
  it('o que está com o par não me avisa; o que é dos dois diz quem criou e quem responde', () => {
    const t = { id: 't', title: 'Ração', due_date: '2027-03-02', due_time: '18:00:00', created_by: 'b' };
    expect(ver({ tarefas: [{ ...t, visibility: 'shared_assigned', assigned_to: 'b' }] })).toEqual([]);
    expect(ver({ tarefas: [{ ...t, visibility: 'shared_assigned', assigned_to: 'k' }] })).toEqual(['03-02 17:30 Ração | Tarefa para as 18:00 / Criado por Bruno · Responsável: você']);
    expect(ver({ tarefas: [{ ...t, visibility: 'shared', assigned_to: null }] })[0]).toContain('Sem responsável');
  });
  it('contas e faturas; receita não', () => {
    const c = { ...base, id: 'c', kind: 'expense', description: 'Luz', due_on: '2027-03-05', payer_id: 'k' };
    expect(ver({ contas: [c, { ...c, id: 'd', kind: 'income' }, { ...c, id: 'e', payer_id: 'b' }], faturas: [{ id: 'f', cartao: 'Nubank', due_on: '2027-03-10' }] })).toEqual([
      '03-04 09:00 Luz | Conta que vence amanhã', '03-05 09:00 Luz | Conta que vence hoje', '03-07 09:00 Fatura Nubank | Vence em 3 dias', '03-10 09:00 Fatura Nubank | Vence hoje']);
  });
  it('hábito nos dias dele, sem insistir no que já foi feito hoje', () => {
    const h = { ...base, id: 'h', name: 'Ler', weekdays: [1, 3], reminder_times: ['21:00'], feitoHoje: true };
    expect(ver({ habitos: [h] }, { dias: 7 })).toEqual(['03-03 21:00 Ler | Hora do seu hábito', '03-08 21:00 Ler | Hora do seu hábito']);
    expect(ver({ habitos: [{ ...h, feitoHoje: false }] }, { dias: 1 })).toHaveLength(1);
  });
  it('prova, estudo, pet e viagem', () => {
    const p = (kind: string, title: string, day: string, h: string | null) => ({ ...base, kind, title, day, at: h && instante(day, h, fuso).toISOString(), record_table: 'x', record_id: kind });
    expect(ver({ prazos: [p('exam', 'P1', '2027-03-04', '19:00'), p('study', 'Estudar', '2027-03-02', '08:00'), p('pet_care', 'Vacina', '2027-03-03', '10:00'), p('trip_start', 'Natal', '2027-03-06', null), p('goal', 'Meta', '2027-03-06', null)] })).toEqual([
      '03-02 07:50 Estudar | Começa em 10 minutos', '03-03 09:00 P1 | Prova amanhã', '03-03 09:30 Vacina | Em meia hora', '03-04 17:00 P1 | Em duas horas', '03-05 09:00 Natal | Amanhã. Confira a mala e os documentos']);
  });
  it('tipo desligado some; ajuste estranho não derruba', () => {
    expect(ver({ ocorrencias: ev({ reminder_minutes: [30] }) }, { ajustes: { eventos: false } })).toEqual([]);
    expect([ligado(null, 'pets'), ligado([], 'pets'), ligado({ pets: true }, 'pets')]).toEqual([true, true, true]);
  });
});
