import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';
import { listarPerfis, type Perfil } from './conta';
import type { Area } from './registros';
import { useSessao } from './sessao';
import { abrirTempoReal } from './tempo-real';
import { useConsulta } from './usar-consulta';

export type Convite = { id: string; email: string; expires_at: string };
type Dados = { espaco: { id: string; name: string } | null; pessoas: Perfil[]; convite: Convite | null };

async function carregar(): Promise<Dados> {
  const [e, pessoas, c] = await Promise.all([
    supabase.from('households').select('id, name').maybeSingle(),
    listarPerfis(),
    supabase.from('invitations').select('id, email, expires_at').is('accepted_at', null).is('revoked_at', null)
      .gt('expires_at', new Date().toISOString()).limit(1).maybeSingle(),
  ]);
  if (e.error) throw e.error;
  if (c.error) throw c.error;
  return { espaco: e.data, pessoas, convite: c.data };
}

async function chamar<T>(funcao: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(funcao, args);
  if (error) throw error;
  return data as T;
}
export const criarEspaco = (nome: string) => chamar<string>('create_household', { p_name: nome });
export const cancelarConvite = (id: string) => chamar<null>('revoke_invitation', { p_id: id });
export const aceitarConvite = (codigo: string) => chamar<string>('accept_invitation', { p_code: codigo });
export const sairDoEspaco = () => chamar<null>('leave_household');
export async function convidar(email: string): Promise<string> {
  const [linha] = await chamar<{ code: string }[]>('create_invitation', { p_email: email });
  if (!linha) throw new Error('convite sem código');
  return linha.code;
}
export async function verConvite(codigo: string) {
  const [linha] = await chamar<{ household_name: string; inviter_name: string | null }[]>('invitation_preview', { p_code: codigo });
  return linha ?? null;
}
export async function renomearEspaco(id: string, name: string) {
  const { error } = await supabase.from('households').update({ name }).eq('id', id).select('id').single();
  if (error) throw error;
}

type Espaco = {
  /** null enquanto carrega. */
  dados: Dados | null;
  erro: string | null;
  recarregar(): void;
  eu: Perfil;
  par: Perfil | null;
  nomes: Record<string, string>;
  area: Area;
  mudarArea(a: Area): void;
};
const Contexto = createContext<Espaco | null>(null);
export function useEspaco(): Espaco {
  const e = use(Contexto);
  if (!e) throw new Error('useEspaco fora de EspacoProvider');
  return e;
}

const TABELAS = ['households', 'household_members', 'profiles'] as const;

/**
 * Fica sempre montado, mesmo sem conta: entrar e sair desta árvore remontaria a navegação
 * e faria a pessoa perder a tela em que está (por exemplo, a de nova senha).
 */
export function EspacoProvider({ children }: { children: ReactNode }) {
  const perfil = useSessao().conta?.perfil ?? null;
  const id = perfil?.id ?? null;
  const [area, mudarArea] = useState<Area>('minha');
  const buscar = useCallback(() => (id ? carregar() : Promise.resolve(null)), [id]);
  const { dados, erro, recarregar } = useConsulta(buscar, TABELAS);
  useEffect(() => {
    mudarArea('minha');
    return id ? abrirTempoReal() : undefined;
  }, [id]);
  const valor = useMemo(() => {
    if (!perfil) return null;
    const par = dados?.pessoas.find((p) => p.id !== perfil.id) ?? null;
    const nomes = Object.fromEntries([perfil, ...(par ? [par] : [])].map((p) => [p.id, p.display_name]));
    return { dados, erro, recarregar, eu: perfil, par, nomes, area, mudarArea };
  }, [dados, erro, recarregar, perfil, area]);
  return <Contexto value={valor}>{children}</Contexto>;
}
