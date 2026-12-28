import { describe, expect, it } from 'vitest';

import { faturaDe, lerCentavos, parcelas, parteDe, reais, situacaoFatura } from '@/domain/dinheiro';

describe('dinheiro', () => {
  it('escreve e lê centavos sem vírgula flutuante', () => {
    expect(reais(0)).toBe('R$ 0,00');
    expect(reais(123456789)).toBe('R$ 1.234.567,89');
    expect(reais(100000)).toBe('R$ 1.000,00');
    expect(reais(-5)).toBe('−R$ 0,05');
    expect(lerCentavos('R$ 1.234,56')).toBe(123456);
    expect(lerCentavos('')).toBe(0);
  });
  it('parcelas e partes somam o total', () => {
    for (const total of [1, 99, 100, 10001, 999999999]) for (const n of [1, 3, 7, 12]) expect(parcelas(total, n).reduce((a, b) => a + b)).toBe(total);
    expect(parteDe(1001, 5000)).toBe(501);
    expect(parteDe(10000, 3333)).toBe(3333);
    expect(parteDe(9_000_000_000_000, 6000)).toBe(5_400_000_000_000);
  });
  it('fatura pelo dia da compra', () => {
    expect(faturaDe('2027-01-04', 5, 12)).toEqual({ mes: '2027-01-01', fechaEm: '2027-01-05', venceEm: '2027-01-12' });
    expect(faturaDe('2027-01-05', 5, 12).mes).toBe('2027-02-01');
    expect(faturaDe('2027-12-26', 25, 2)).toEqual({ mes: '2028-02-01', fechaEm: '2028-01-25', venceEm: '2028-02-02' });
    expect(faturaDe('2027-01-05', 5, 12, -1).mes).toBe('2027-01-01');
  });
  it('situação da fatura', () => {
    const f = { closes_on: '2027-01-05', due_on: '2027-01-12', total_cents: 100, paid_cents: 40 };
    expect(situacaoFatura(f, '2027-01-04')).toBe('aberta');
    expect(situacaoFatura(f, '2027-01-12')).toBe('fechada');
    expect(situacaoFatura(f, '2027-01-13')).toBe('atrasada');
    expect(situacaoFatura({ ...f, paid_cents: 100 }, '2027-01-13')).toBe('paga');
  });
});
