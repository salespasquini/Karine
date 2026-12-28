import type { SupabaseClient } from '@supabase/supabase-js';

import { ler } from './base';
import { ACOES, ESQUEMA, instrucoesDaCasa, SISTEMA_RESUMO, type Pedido } from './pedido';
import { plano } from './tempo';

/** A IA roda no computador da casa. Aqui só se deixa o pedido na fila e se espera a resposta. */
export const casaPronta = (db: SupabaseClient): Promise<boolean> => ler<boolean>(db.rpc('home_ai_ready'));

type Trabalho = { sistema: string; mensagem: string; esquema?: object; limite: number };
async function pedir(db: SupabaseClient, trabalho: Trabalho, prazo: number): Promise<string | null> {
  const { id } = await ler<{ id: string }>(db.from('ai_jobs').insert({ payload: trabalho } as never).select('id').single());
  try {
    while (Date.now() < prazo) {
      await new Promise((ok) => setTimeout(ok, 400));
      const x = await ler<{ status: string; result: string | null } | null>(db.from('ai_jobs').select('status, result').eq('id', id).maybeSingle());
      if (!x || x.status === 'failed') return null;
      if (x.status === 'done') return x.result;
    }
    return null;
  } finally {
    // O texto não fica guardado na fila depois de usado.
    await db.from('ai_jobs').delete().eq('id', id);
  }
}

/** O que a IA devolveu só vale se couber no vocabulário e se `trecho` for mesmo o que a pessoa escreveu. */
export function conferirLeitura(bruto: string | null, texto: string): Pedido[] | null {
  let r: { pedidos: Pedido[] };
  try { r = JSON.parse(bruto ?? '') as { pedidos: Pedido[] }; } catch { return null; }
  if (!r || !Array.isArray(r.pedidos) || !r.pedidos.length || r.pedidos.length > 4) return null;
  const limpo = (s: string) => plano(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const dito = limpo(texto);
  const pedidos = [];
  for (const p of r.pedidos) {
    if (!p || !ACOES.includes(p.acao as never) || typeof p.trecho !== 'string' || typeof p.titulo !== 'string') return null;
    const t = limpo(p.trecho);
    if (!t || !dito.includes(t)) { if (r.pedidos.length > 1) continue; p.trecho = texto; }
    // Título com palavra que a pessoa não disse é invenção: volta a valer o que está no trecho.
    const palavras = limpo(p.titulo).split(' ').filter((x) => x.length > 3);
    const inventou = palavras.some((x) => !dito.includes(x.slice(0, 4)));
    pedidos.push({ acao: p.acao, trecho: p.trecho, titulo: inventou ? '' : p.titulo.trim().slice(0, 200) });
  }
  return pedidos.length ? pedidos : null;
}

export async function lerPelaCasa(db: SupabaseClient, texto: string, par: string | null, prazo: number): Promise<Pedido[] | null> {
  return conferirLeitura(await pedir(db, { sistema: instrucoesDaCasa(par), mensagem: texto.slice(0, 1500), esquema: ESQUEMA, limite: 400 }, prazo), texto);
}
export const resumirPelaCasa = (db: SupabaseClient, textos: string, prazo: number): Promise<string | null> => pedir(db, { sistema: SISTEMA_RESUMO, mensagem: textos.slice(0, 7000), limite: 350 }, prazo);
export const conversarPelaCasa = (db: SupabaseClient, sistema: string, texto: string, prazo: number): Promise<string | null> => pedir(db, { sistema, mensagem: texto.slice(0, 5000), limite: 300 }, prazo);
