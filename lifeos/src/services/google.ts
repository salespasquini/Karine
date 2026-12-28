import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { ler } from '@/dados/paginas';
import { supabase } from '@/lib/supabase';
import { useConta } from './sessao';
import { avisarMudanca } from './tempo-real';
import { useConsulta } from './usar-consulta';

export type Ligacao = { connected_at: string | null; synced_at: string | null; last_error: string | null; send_mine: boolean; ligada: boolean };
const TABELAS = ['google_connections'] as const;
export const useLigacaoGoogle = () => useConsulta(useCallback(async (): Promise<{ g: Ligacao | null }> => {
  const g = await ler<(Omit<Ligacao, 'ligada'> & { token: string | null }) | null>(supabase.from('google_connections').select('connected_at, synced_at, last_error, send_mine, token').maybeSingle());
  return { g: g && { connected_at: g.connected_at, synced_at: g.synced_at, last_error: g.last_error, send_mine: g.send_mine, ligada: g.token !== null } };
}, []), TABELAS);

const recusa = (m: string) => Object.assign(new Error(m), { code: 'P0001' });
async function chamar<T>(corpo: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke('google', { body: corpo });
  if (!error) return data as T;
  const r: unknown = (error as { context?: unknown }).context;
  if (r instanceof Response) {
    const d = await r.json().catch(() => null) as { erro?: string } | null;
    throw recusa(d?.erro ?? (r.status === 404 ? 'Esta parte ainda não foi instalada no Supabase. O passo a passo está em docs/INSTALACAO.md.' : 'Não foi possível concluir. Tente de novo.'));
  }
  throw recusa('Sem conexão. Tente de novo.');
}
export type Resultado = { importados?: number; atualizados?: number; enviados?: number; removidos?: number; completo?: boolean; em_andamento?: boolean };
const depois = async (p: Promise<Resultado>) => { try { return await p; } finally { avisarMudanca('events'); avisarMudanca('google_connections'); } };
export const sincronizarGoogle = () => depois(chamar<Resultado>({ acao: 'sincronizar' }));

/** Abre o Google no navegador do próprio iPhone. Devolve null se a pessoa desistir. */
export async function ligarGoogle(): Promise<Resultado | null> {
  const { url } = await chamar<{ url: string }>({ acao: 'iniciar', web: Platform.OS === 'web' });
  // Na web o Google abre no lugar do app e volta para esta mesma tela, com o código no endereço.
  if (Platform.OS === 'web') { window.location.assign(url); return new Promise(() => undefined); }
  const r = await WebBrowser.openAuthSessionAsync(url, 'lifeos://google');
  if (r.type !== 'success') return null;
  const p = new URLSearchParams(r.url.split('?')[1] ?? '');
  if (p.get('error')) return null;
  return concluirGoogle(p.get('code'), p.get('state'));
}
export const concluirGoogle = (code: string | null, state: string | null) => depois(chamar<Resultado>({ acao: 'concluir', code, state }));
export const desligarGoogle = (apagar: boolean) => depois(chamar<Resultado>({ acao: 'desligar', apagar }));
export async function enviarMeus(valor: boolean, eu: string) {
  await ler(supabase.from('google_connections').update({ send_mine: valor }).eq('user_id', eu).select('user_id'));
  avisarMudanca('google_connections');
}

const INTERVALO = 15 * 60_000;
/** Ao abrir o app, e a cada volta a ele, se a última vez já passou de 15 minutos. */
export function useGoogleEmDia() {
  const { id } = useConta();
  useEffect(() => {
    const ver = async () => {
      const g = await ler<{ synced_at: string | null } | null>(supabase.from('google_connections').select('synced_at').eq('user_id', id).not('token', 'is', null).maybeSingle());
      if (g && Date.now() - Date.parse(g.synced_at ?? '1970-01-01') > INTERVALO) await sincronizarGoogle();
    };
    // Falha aqui não interrompe ninguém; a tela da Google Agenda mostra o que houve.
    const tentar = () => { void ver().catch(() => undefined); };
    tentar();
    const s = AppState.addEventListener('change', (e) => { if (e === 'active') tentar(); });
    return () => s.remove();
  }, [id]);
}
