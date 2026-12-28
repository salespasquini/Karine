import type { Evento } from '@/domain/historico';
import { supabase } from '@/lib/supabase';
import { avisarMudanca } from './tempo-real';

export type Visibilidade = 'private' | 'shared' | 'shared_assigned';
export type Registro = {
  id: string;
  owner_id: string;
  visibility: Visibilidade;
  assigned_to: string | null;
  created_by: string | null;
  created_at: string;
  updated_by: string | null;
  updated_at: string;
  completed_by: string | null;
  completed_at: string | null;
};
export type Area = 'minha' | 'nossa';

/** Mesmo formato dos erros do banco, para a mensagem chegar inteira à tela. */
const recusa = (message: string) => Object.assign(new Error(message), { code: 'P0001' });

export async function buscar<T extends Registro>(tabela: string, id: string, colunas = '*'): Promise<T | null> {
  const { data, error } = await supabase.from(tabela).select(colunas).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as T | null;
}

export async function inserir<T extends Registro>(tabela: string, valores: Partial<T>): Promise<T> {
  const { data, error } = await supabase.from(tabela).insert(valores as never).select().single();
  if (error) throw error;
  avisarMudanca(tabela);
  return data as T;
}

/** Só grava se ninguém mexeu no registro desde que ele foi lido. */
export async function alterar<T extends Registro>(tabela: string, lido: T, mudancas: Partial<T>): Promise<T> {
  const { data, error } = await supabase.from(tabela).update(mudancas as never)
    .eq('id', lido.id).eq('updated_at', lido.updated_at).select().maybeSingle();
  if (error) throw error;
  if (!data) throw recusa('Este registro mudou em outro aparelho. Veja a versão atual antes de salvar.');
  avisarMudanca(tabela);
  return data as T;
}

export async function excluir(tabela: string, id: string) {
  const { error } = await supabase.from(tabela).delete().eq('id', id);
  if (error) throw error;
  avisarMudanca(tabela);
}

export async function listarHistorico(limite: number, registro?: string): Promise<Evento[]> {
  let q = supabase.from('audit_logs').select('id, table_name, record_id, label, action, actor_id, changes, created_at');
  if (registro) q = q.eq('record_id', registro);
  const { data, error } = await q.order('id', { ascending: false }).limit(limite);
  if (error) throw error;
  return data as Evento[];
}

const PAGINA = 1000;
/** O Supabase devolve no máximo mil linhas por vez; aqui vêm todas. */
export async function lerTudo<T>(pagina: (de: number, ate: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const tudo: T[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await pagina(de, de + PAGINA - 1);
    if (error) throw error;
    const linhas = data as T[];
    tudo.push(...linhas);
    if (linhas.length < PAGINA) return tudo;
  }
}
