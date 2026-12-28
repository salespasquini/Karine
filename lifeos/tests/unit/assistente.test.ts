import { describe, expect, it } from 'vitest';

import { centavosDe } from '@/domain/dinheiro';
import { novoId } from '@/domain/id';
import { conferir, inteiro, lista, objeto, talvez, texto, um } from '../../servidor/base';

describe('valor escrito por alguém', () => {
  it.each([['180', 18000], ['R$ 1.234,56', 123456], ['89,9', 8990], ['12.50', 1250], ['1.500', 150000], ['0,07', 7], ['1.000.000', 100000000]])('%s', (t, c) => expect(centavosDe(t)).toBe(c));
  it.each(['', 'cento e oitenta', '1,234.56', '12,345', '-5', '1.23.4', '99999999999999'])('recusa “%s”', (t) => expect(centavosDe(t)).toBeNull());
});

describe('conferência dos parâmetros', () => {
  const e = objeto({ a: texto(''), b: talvez(um('', ['x', 'y'])), c: lista('', inteiro('')) });
  it('aceita só o combinado', () => {
    expect(conferir(e, { a: 'oi', b: null, c: [1] })).toBeNull();
    expect(conferir(e, { a: 'oi', b: 'z', c: [] })).toMatch(/b: opção/);
    expect(conferir(e, { a: 'oi', b: 'x', c: [1.5] })).toMatch(/c: tipo/);
    expect(conferir(e, { a: 'oi', b: 'x' })).toMatch(/falta “c”/);
    expect(conferir(e, { a: 'oi', b: 'x', c: [], owner_id: '1' })).toMatch(/owner_id/);
    expect(conferir(e, { a: 'oi', b: 'x', c: [], ['__proto__x']: 1 })).toMatch(/não existe/);
  });
});

it('ids do aparelho têm o formato do banco e não se repetem', () => {
  const l = Array.from({ length: 500 }, novoId);
  expect(l.every((x) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x))).toBe(true);
  expect(new Set(l).size).toBe(500);
});
