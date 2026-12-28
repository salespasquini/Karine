import { describe, expect, it } from 'vitest';

import { conflitos, distribuir, livres, malaBasica, planejarEstudos, type Ocupado, type Pendencia } from '@/domain/planejamento';

const D = ['2027-03-01', '2027-03-02', '2027-03-03'];
const janela = { de: 480, ate: 1320 };
const agora = { dia: D[0]!, minuto: 600 };
const oc = (dia: string, de: number, ate: number, titulo = 'x'): Ocupado => ({ dia, de, ate, titulo });
const p = (id: string, m: Partial<Pendencia> = {}): Pendencia => ({ id, titulo: id, prioridade: 'medium', prazo: null, minutos: 60, ...m });

describe('horários livres', () => {
  it('começa em agora, respeita a janela e junta compromissos sobrepostos', () => {
    expect(livres(D[0]!, [oc(D[0]!, 660, 720), oc(D[0]!, 690, 780), oc(D[0]!, 1300, 1440)], janela, { dia: D[0]!, minuto: 607 })).toEqual([{ de: 615, ate: 660 }, { de: 780, ate: 1300 }]);
    expect(livres(D[1]!, [], janela, agora)).toEqual([janela]);
    expect(livres('2027-02-28', [], janela, agora)).toEqual([]);
    expect(livres(D[1]!, [oc(D[1]!, 0, 1440)], janela, agora)).toEqual([]);
  });
  it('acha choque só quando os horários se cruzam', () => {
    expect(conflitos([oc(D[0]!, 60, 120, 'a'), oc(D[0]!, 120, 180, 'b'), oc(D[0]!, 100, 130, 'c'), oc(D[1]!, 60, 200, 'd')]).map(([a, b]) => a.titulo + b.titulo)).toEqual(['ac', 'cb']);
  });
});

describe('distribuir', () => {
  const base = { dias: D, janela, agora, limite: 120 };
  it('nunca passa por cima de compromisso, nem do prazo, nem do limite por dia', () => {
    const ocupados = [oc(D[0]!, 600, 1200), oc(D[1]!, 480, 1000)];
    const r = distribuir({ ...base, ocupados, pendencias: [p('a', { prazo: D[1]! }), p('b', { prazo: D[0]! }), p('c'), p('d'), p('e'), p('f'), p('g')] });
    for (const b of r.blocos) {
      expect(b.de).toBeGreaterThanOrEqual(janela.de); expect(b.ate).toBeLessThanOrEqual(janela.ate);
      expect(ocupados.some((o) => o.dia === b.dia && b.de < o.ate && o.de < b.ate)).toBe(false);
      if (b.pendencia.prazo) expect(b.dia <= b.pendencia.prazo).toBe(true);
    }
    for (const d of D) expect(r.blocos.filter((b) => b.dia === d).reduce((n, b) => n + b.ate - b.de, 0)).toBeLessThanOrEqual(120);
    expect(conflitos(r.blocos.map((b) => oc(b.dia, b.de, b.ate)))).toEqual([]);
    // 60 min em D0 (depois das 20h15) e 120 em cada um dos outros dias: cabem 5 de 7.
    expect([r.blocos.length, r.fora.length]).toEqual([5, 2]);
  });
  it('ordem: pedido da pessoa, prazo, prioridade; atrasada vai no primeiro espaço', () => {
    const r = distribuir({ ...base, limite: 600, ocupados: [], pendencias: [p('baixa', { prioridade: 'low', prazo: D[1]! }), p('alta', { prioridade: 'high', prazo: D[1]! }), p('atrasada', { prazo: '2027-02-01' }), p('pedida', { antes: true })] });
    expect(r.blocos.map((b) => b.pendencia.id)).toEqual(['pedida', 'atrasada', 'alta', 'baixa']);
  });
  it('sem prazo, procura o dia mais leve', () => {
    const r = distribuir({ ...base, ocupados: [], pendencias: [p('a'), p('b'), p('c')] });
    expect(r.blocos.map((b) => b.dia)).toEqual(D);
  });
  it('dia cheio só recebe tarefa quando o prazo não deixa outro', () => {
    const ocupados = [oc(D[1]!, 480, 1230)];
    const r = distribuir({ ...base, agora: { dia: D[1]!, minuto: 0 }, ocupados, pendencias: [p('folgada', { prazo: D[2]! }), p('urgente', { prazo: D[1]!, minutos: 45 })] });
    expect(r.blocos.map((b) => [b.pendencia.id, b.dia])).toEqual([['urgente', D[1]], ['folgada', D[2]]]);
  });
  it('o que é maior que o limite do dia não é espremido', () => {
    expect(distribuir({ ...base, ocupados: [], pendencias: [p('a', { minutos: 200 })] }).fora).toHaveLength(1);
  });
});

describe('estudos', () => {
  const base = { ocupados: [], janela, agora, limite: 120, minutos: 60 };
  it('espalha em ordem e termina com revisão na véspera', () => {
    const { sessoes, fora } = planejarEstudos({ ...base, conteudos: ['A', 'B', 'C'], ate: '2027-03-08' });
    expect(fora).toEqual([]);
    expect(sessoes.map((s) => s.assunto)).toEqual(['A', 'B', 'C', null]);
    expect(sessoes[0]!.dia).toBe(D[0]);
    expect(sessoes.at(-1)).toMatchObject({ dia: '2027-03-07', revisao: true });
  });
  it('avisa o que não coube e nunca marca no dia da prova', () => {
    const r = planejarEstudos({ ...base, conteudos: ['A', 'B', 'C', 'D', 'E'], ate: D[2]! });
    expect(r.sessoes).toHaveLength(4);
    expect(r.fora).toHaveLength(2);
    expect(r.sessoes.every((s) => s.dia < D[2]!)).toBe(true);
    expect(planejarEstudos({ ...base, conteudos: ['A'], ate: D[0]! }).fora).toEqual(['A']);
  });
});

it('mala conta roupas até uma semana', () => {
  expect(malaBasica(1).map((m) => m.titulo)).toContain('Roupas para 1 dia');
  expect(malaBasica(30).map((m) => m.titulo)).toContain('Roupas para 7 dias');
});
