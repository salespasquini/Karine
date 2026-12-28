import { useCallback } from 'react';

import { chaveDoBanco, enderecoDoBanco, supabase } from '@/lib/supabase';
import type { Registro } from './registros';
import { avisarMudanca } from './tempo-real';
import { useConsulta } from './usar-consulta';

export type CartaoFeito = { fez: 'criou' | 'alterou' | 'concluiu' | 'reabriu' | 'excluiu' | 'registrou'; tabela: string; id: string; titulo: string; detalhe?: string };
export type Marca = { tipo: 'feito'; cartao: CartaoFeito } | { tipo: 'confirmar'; acao: string } | { tipo: 'plano'; plano: { id: string; titulo: string; itens: number } };
export type Mensagem = { id: string; role: 'user' | 'assistant'; content: string; tool_data: { marcas?: Marca[] } | null; created_at: string };
export type Acao = { id: string; summary: string; status: 'pending' | 'running' | 'done' | 'failed' | 'cancelled'; result: string | null; expires_at: string };
export type Conversa = { id: string; title: string | null; updated_at: string };
export type Memoria = Registro & { category: string; content: string };

async function ler<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw error;
  return data as T;
}

const TABELAS_CONVERSA = ['ai_messages', 'assistant_actions'] as const;
export function useConversa(id: string) {
  return useConsulta(useCallback(async () => {
    const [mensagens, acoes] = await Promise.all([
      ler<Mensagem[]>(supabase.from('ai_messages').select('id, role, content, tool_data, created_at').eq('conversation_id', id).order('created_at', { ascending: false }).limit(200)),
      ler<Acao[]>(supabase.from('assistant_actions').select('id, summary, status, result, expires_at').eq('conversation_id', id)),
    ]);
    return { mensagens: mensagens.reverse(), acoes: Object.fromEntries(acoes.map((a) => [a.id, a])) as Record<string, Acao> };
  }, [id]), TABELAS_CONVERSA);
}
const TABELAS_LISTA = ['ai_messages'] as const;
export const useConversas = () => useConsulta(useCallback(() => ler<Conversa[]>(supabase.from('ai_conversations').select('id, title, updated_at').order('updated_at', { ascending: false }).limit(100)), []), TABELAS_LISTA);
export async function excluirConversa(id: string) {
  await ler(supabase.from('ai_conversations').delete().eq('id', id));
  avisarMudanca('ai_messages');
}

/** Erro da função já vem escrito para a pessoa; `codigo` diz à tela o que fazer. */
export class ErroDaAssistente extends Error { constructor(mensagem: string, public codigo: string) { super(mensagem); } }
async function chamar(corpo: object) {
  const { error } = await supabase.functions.invoke('assistente', { body: corpo });
  // O que ela fez pode estar em qualquer módulo.
  avisarMudanca('*');
  if (!error) return;
  const resposta: unknown = (error as { context?: unknown }).context;
  if (resposta instanceof Response) {
    const d = await resposta.json().catch(() => null) as { erro?: string; codigo?: string } | null;
    if (d?.erro) throw new ErroDaAssistente(d.erro, d.codigo ?? 'recusa');
    if (resposta.status === 404) throw new ErroDaAssistente('A assistente ainda não foi instalada no Supabase. O passo a passo está em docs/INSTALACAO.md.', 'ausente');
    if (resposta.status === 409) return;
  }
  throw new ErroDaAssistente('A conexão caiu antes da resposta.', 'rede');
}
/** `conversa` e `mensagem` nascem no aparelho: reenviar a mesma não executa nada duas vezes. */
export const enviarMensagem = (m: { conversa: string; mensagem: string; texto: string }) => chamar(m);
export const confirmarAcao = (id: string) => chamar({ confirmar: id });
export async function cancelarAcao(id: string) {
  await ler(supabase.from('assistant_actions').update({ status: 'cancelled' }).eq('id', id));
  avisarMudanca('assistant_actions');
}

export type Computador = { id: string; user_id: string; created_at: string; seen_at: string | null };
export const useComputadores = () => useConsulta(useCallback(() => ler<Computador[]>(supabase.from('home_computers').select('id, user_id, created_at, seen_at')), []), ['home_computers']);
/** Junta endereço, chave pública e código secreto em uma linha só, para colar uma vez no computador. */
export async function gerarCodigoDoComputador(): Promise<string> {
  const codigo = await ler<string>(supabase.rpc('connect_home_computer'));
  avisarMudanca('home_computers');
  return `${codigo}.${btoa(JSON.stringify([enderecoDoBanco(), chaveDoBanco()]))}`;
}
export async function desligarComputador(id: string) {
  await ler(supabase.from('home_computers').delete().eq('id', id));
  avisarMudanca('home_computers');
}
