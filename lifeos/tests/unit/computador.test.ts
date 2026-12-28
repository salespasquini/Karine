import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { conferirLeitura } from '../../servidor/casa';
import { ACOES } from '../../servidor/pedido';
import { bancoValido } from '@/domain/banco';

const raiz = join(import.meta.dirname, '../..');
describe('pacote do computador', () => {
  it('leva as mesmas instruções que o servidor usa', () => { execFileSync(process.execPath, [join(raiz, 'scripts/computador.mjs'), '--conferir'], { stdio: 'pipe' }); });
  it('os pedidos de teste só esperam ações que existem', () => {
    const t = readFileSync(join(raiz, 'computador/codigo/casos.mjs'), 'utf8');
    const l = [...t.matchAll(/^ {2}\['.*?', \[(.*?)\], \[/gm)].flatMap((m) => m[1]!.replace(/'/g, '').split(/, |\|/));
    expect(l.length).toBeGreaterThan(40);
    for (const a of l) expect(ACOES).toContain(a);
  });
  it('tudo vem de endereços conhecidos, com versão e assinatura travadas', () => {
    const m = JSON.parse(readFileSync(join(raiz, 'computador/codigo/modelo.json'), 'utf8'));
    expect(m.url).toMatch(/^https:\/\/huggingface\.co\/[^/]+\/[^/]+\/resolve\/[0-9a-f]{40}\//);
    expect(m.sha256).toMatch(/^[0-9a-f]{64}$/);
    const t = JSON.parse(readFileSync(join(raiz, 'computador/codigo/package-lock.json'), 'utf8'));
    for (const [n, p] of Object.entries(t.packages) as [string, { resolved?: string; integrity?: string }][]) if (n) { expect(p.resolved).toMatch(/^https:\/\/registry\.npmjs\.org\//); expect(p.integrity).toBeTruthy(); }
  });
});

describe('o que volta da IA', () => {
  const l = (...p: [string, string, string][]) => JSON.stringify({ pedidos: p.map(([trecho, acao, titulo]) => ({ trecho, acao, titulo })) });
  it('só aceita as palavras da pessoa', () => {
    expect(conferirLeitura(l(['paguei 45 de uber', 'despesa', 'Uber'], ['30 na padaria', 'despesa', 'Padaria']), 'paguei 45 de uber e 30 na padaria')).toHaveLength(2);
    // Valor trocado no trecho: num pedido só, vale a mensagem original; entre vários, o pedido inventado cai.
    expect(conferirLeitura(l(['paguei 450 de uber', 'despesa', 'Uber']), 'paguei 45 de uber')![0]!.trecho).toBe('paguei 45 de uber');
    expect(conferirLeitura(l(['paguei 45 de uber', 'despesa', 'Uber'], ['transferi 900', 'despesa', 'Pix']), 'paguei 45 de uber')).toHaveLength(1);
    expect(conferirLeitura(l(['x', 'apagar_tudo', '']), 'x')).toBeNull();
    expect(conferirLeitura('não sou json', 'x')).toBeNull();
  });
});

describe('endereço do banco', () => {
  it('recusa a chave secreta', () => {
    const url = 'https://abcdefgh.supabase.co';
    expect(bancoValido({ url, chave: 'sb_publishable_abcdefghijkl' })).toBeNull();
    expect(bancoValido({ url, chave: 'sb_secret_abcdefghijkl' })).toMatch(/secreta/);
    expect(bancoValido({ url, chave: `eyJh.${btoa('{"role":"service_role"}').replace(/=/g, '')}.x` })).toMatch(/secreta/);
    expect(bancoValido({ url: 'https://outro.site', chave: 'sb_publishable_abcdefghijkl' })).toMatch(/endereço/);
  });
});
