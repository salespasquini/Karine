import { describe, expect, it } from 'vitest';

import { sequencia, taxa } from '@/domain/habitos';
import { periodoDe, progresso } from '@/domain/metas';
import { duracao, idade, porDia, porSemana, proximaRevisao, resumoDoSono } from '@/domain/vida';
import { combina, escreverLista, lerLista } from '@/domain/notas';

describe('hábitos', () => {
  // 2026-12-28 é segunda.
  const h = { weekdays: [1, 3, 5], target_count: 2, desde: '2026-12-01' };
  it('sequência pula dias fora do plano e não quebra com hoje em aberto', () => {
    const r = { '2026-12-25': 2, '2026-12-23': 3, '2026-12-21': 1 };
    expect(sequencia(h, r, '2026-12-28')).toBe(2);
    expect(sequencia(h, { ...r, '2026-12-28': 2 }, '2026-12-28')).toBe(3);
    expect(sequencia(h, r, '2026-12-29')).toBe(0);
  });
  it('taxa conta só dias previstos desde a criação', () => {
    expect(taxa({ ...h, desde: '2026-12-21' }, { '2026-12-23': 2, '2026-12-24': 9 }, '2026-12-01', '2026-12-28')).toEqual({ feitos: 1, previstos: 4 });
  });
});
describe('metas', () => {
  it('períodos do calendário', () => {
    expect(periodoDe('quarter', '2027-05-10')).toEqual({ de: '2027-04-01', ate: '2027-06-30' });
    expect(periodoDe('semester', '2027-12-31')).toEqual({ de: '2027-07-01', ate: '2027-12-31' });
    expect(periodoDe('month', '2028-02-10').ate).toBe('2028-02-29');
    expect(periodoDe('year', '2027-05-10').ate).toBe('2027-12-31');
    expect(periodoDe('week', '2026-12-28').ate).toBe('2027-01-02');
  });
  it('progresso por número, por etapas ou desconhecido', () => {
    const m = { completed_at: null, target_value: null, current_value: 0 };
    expect(progresso(m, [])).toBeNull();
    expect(progresso(m, [{ completed_at: 'x' }, { completed_at: null }])).toBe(0.5);
    expect(progresso({ ...m, target_value: 10, current_value: 15 }, [])).toBe(1);
    expect(progresso({ ...m, completed_at: 'x' }, [])).toBe(1);
  });
});
it('listas em texto vão e voltam; busca ignora acento', () => {
  const l = [{ texto: 'pão', feito: true }, { texto: 'café', feito: false }];
  expect(lerLista(escreverLista(l))).toEqual(l);
  expect(lerLista('solto')).toEqual([{ texto: 'solto', feito: false }]);
  expect(combina({ title: 'Ideia', body: 'Avó', tags: ['família'] }, 'avo FAMILIA')).toBe(true);
  expect(combina({ title: 'Ideia', body: '', tags: [] }, 'avo')).toBe(false);
});

describe('estudos, treinos, sono e pets', () => {
  it('durações e idades por extenso', () => {
    expect([45, 60, 90, 125].map(duracao)).toEqual(['45 min', '1h', '1h30', '2h05']);
    expect(idade('2026-12-20', '2026-12-28')).toBe('menos de um mês');
    expect(idade('2025-12-28', '2026-12-28')).toBe('1 ano');
    expect(idade('2025-10-28', '2026-12-27')).toBe('1 ano e 1 mês');
    expect(idade('2020-12-29', '2026-12-28')).toBe('5 anos');
  });
  it('soma por dia e por semana, com zeros onde não houve nada', () => {
    const i = [{ dia: '2026-12-28', valor: 30 }, { dia: '2026-12-28', valor: 20 }, { dia: '2026-12-20', valor: 5 }];
    expect(porDia(i, '2026-12-28', 3).map((x) => x.valor)).toEqual([0, 0, 50]);
    expect(porSemana(i, '2026-12-28', 2).map((x) => [x.chave, x.valor])).toEqual([['2026-12-20', 5], ['2026-12-27', 50]]);
  });
  it('revisões espaçadas terminam', () => {
    expect([0, 1, 4].map((n) => proximaRevisao(n, '2026-12-28'))).toEqual(['2026-12-29', '2027-01-04', '2027-02-26']);
    expect(proximaRevisao(5, '2026-12-28')).toBeNull();
  });
  it('média do sono ignora qualidade não informada', () => {
    const n = (h: number, quality: number | null) => ({ slept_at: '2027-01-01T00:00:00Z', woke_at: `2027-01-01T0${h}:00:00Z`, quality });
    expect(resumoDoSono([n(6, 4), n(8, null)])).toEqual({ noites: 2, minutos: 420, qualidade: 4 });
    expect(resumoDoSono([])).toBeNull();
  });
});
