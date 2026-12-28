import { describe, expect, it } from 'vitest';

import { diaPorExtenso, saudacao } from '@/domain/datas';
import { mensagemDeErro } from '@/domain/erros';
import { autoria, iniciais, primeiroNome } from '@/domain/pessoa';
import { erroEmail, erroSenhaNova } from '@/domain/validacao';
import { emBlocos, type Cofre } from '@/lib/blocos';

const SP = 'America/Sao_Paulo';

describe('datas', () => {
  it('saudação segue o fuso da pessoa, não o do aparelho', () => {
    expect(saudacao(new Date('2027-01-10T14:59:00Z'), SP)).toBe('Bom dia');
    expect(saudacao(new Date('2027-01-10T15:00:00Z'), SP)).toBe('Boa tarde');
    expect(saudacao(new Date('2027-01-10T21:00:00Z'), SP)).toBe('Boa noite');
    expect(saudacao(new Date('2027-01-10T07:59:00Z'), SP)).toBe('Boa noite');
  });
  it('a data vira à meia-noite local', () => {
    expect(diaPorExtenso(new Date('2027-01-11T02:00:00Z'), SP)).toBe('Domingo, 10 de janeiro');
  });
});

describe('pessoa', () => {
  it('nome e iniciais', () => {
    expect(primeiroNome('  Ana Clara Souza ')).toBe('Ana');
    expect(iniciais('Ana Clara Souza')).toBe('AS');
    expect(iniciais('élio')).toBe('É');
  });
  it('autoria nos três exemplos da especificação', () => {
    const nomes = { k: 'Karine', b: 'Bruno' };
    const r = { created_by: 'k', updated_by: null, completed_by: null, completed_at: null };
    expect(autoria(r, nomes)).toBe('Criado por Karine.');
    expect(autoria({ ...r, updated_by: 'b' }, nomes)).toBe('Criado por Karine. Última alteração por Bruno.');
    expect(autoria({ ...r, updated_by: 'b', completed_by: 'b', completed_at: 'x' }, nomes)).toBe('Criado por Karine. Concluído por Bruno.');
    expect(autoria({ ...r, created_by: null }, nomes)).toBe('Criado por conta removida.');
  });
});

describe('validação e erros', () => {
  it('campos', () => {
    expect(erroEmail(' a@b.co ')).toBeUndefined();
    expect(erroEmail('a@b')).toBeTruthy();
    expect(erroSenhaNova('123456789')).toBeTruthy();
  });
  it('nunca mostra texto técnico', () => {
    expect(mensagemDeErro({ code: 'P0001', message: 'Convite não encontrado.' })).toBe('Convite não encontrado.');
    expect(mensagemDeErro({ message: 'Database error saving new user' })).toMatch(/Convite/);
    expect(mensagemDeErro({ code: '42501', message: 'permission denied for table x' })).toBe('Não foi possível concluir. Tente de novo.');
    expect(mensagemDeErro(new TypeError('Network request failed'))).toMatch(/conexão/);
    expect(mensagemDeErro(undefined)).toBeTruthy();
  });
});

describe('cofre em blocos', () => {
  const memoria = () => {
    const m = new Map<string, string>();
    let falharEm = Infinity, n = 0;
    const cofre: Cofre = {
      ler: async (k) => m.get(k) ?? null,
      gravar: async (k, v) => { if (++n >= falharEm) throw new Error('sem espaço'); expect(v.length).toBeLessThanOrEqual(2048); m.set(k, v); },
      apagar: async (k) => { m.delete(k); },
    };
    return { m, cofre, falhar: (em: number) => { n = 0; falharEm = em; } };
  };
  const longo = 'ção🌿'.repeat(1500);

  it('vai e volta com acentos, sem deixar restos', async () => {
    const { m, cofre } = memoria();
    const c = emBlocos(cofre);
    await c.setItem('s', longo);
    expect(await c.getItem('s')).toBe(longo);
    await c.setItem('s', 'curto');
    expect(await c.getItem('s')).toBe('curto');
    expect(m.size).toBe(2);
    await c.removeItem('s');
    expect(m.size).toBe(0);
    expect(await c.getItem('s')).toBeNull();
  });
  it('gravação interrompida mantém a sessão anterior', async () => {
    const { cofre, falhar } = memoria();
    const c = emBlocos(cofre);
    await c.setItem('s', 'antiga');
    falhar(3);
    await expect(c.setItem('s', longo)).rejects.toThrow();
    expect(await c.getItem('s')).toBe('antiga');
  });
  it('gravações simultâneas não se misturam', async () => {
    const { cofre } = memoria();
    const c = emBlocos(cofre);
    await Promise.all([c.setItem('s', longo), c.setItem('s', 'final')]);
    expect(await c.getItem('s')).toBe('final');
  });
});
