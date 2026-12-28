import { useCallback } from 'react';

import type { ItemDePlano, Proposta, Quem, TipoDePlano } from '@/dados/planos';
import { salvarProposta } from '@/dados/planos';
import { ler } from '@/dados/paginas';
import { supabase } from '@/lib/supabase';
import { useEspaco } from './espaco';
import { avisarMudanca } from './tempo-real';
import { useAgora } from './usar-agora';
import { useConsulta } from './usar-consulta';

export type Plano = { id: string; kind: TipoDePlano; title: string; items: ItemDePlano[]; notes: string[]; status: 'pending' | 'applied' | 'discarded'; applied_count: number | null; created_at: string; expires_at: string };
const TABELAS = ['plans'] as const;
export const usePlano = (id: string) => useConsulta(useCallback(async () => ({ plano: await ler<Plano | null>(supabase.from('plans').select('*').eq('id', id).maybeSingle()) }), [id]), TABELAS);
export const usePlanosPendentes = () => useConsulta(useCallback(() => ler<Pick<Plano, 'id' | 'title' | 'created_at' | 'items'>[]>(
  supabase.from('plans').select('id, title, created_at, items').eq('status', 'pending').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(10)), []), TABELAS);

export function useQuem(): () => Quem {
  const { eu } = useEspaco();
  const { fuso } = useAgora();
  return () => ({ db: supabase, eu: eu.id, fuso, agora: new Date() });
}
export async function guardar(p: Proposta): Promise<string> {
  const id = await salvarProposta(supabase, p);
  avisarMudanca('plans');
  return id;
}
export async function aplicarPlano(id: string, itens: number[]) {
  await ler(supabase.rpc('apply_plan', { p_id: id, p_items: itens }));
  avisarMudanca('*');
}
export async function descartarPlano(id: string) {
  await ler(supabase.from('plans').update({ status: 'discarded' }).eq('id', id));
  avisarMudanca('plans');
}
