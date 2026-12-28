import type { Dia } from '@/domain/calendario';
import { proximaData, type TarefaBase } from '@/domain/tarefas';
import { supabase } from '@/lib/supabase';
import type { Registro } from './registros';
import { avisarMudanca } from './tempo-real';
import { useConsulta } from './usar-consulta';

export type Situacao = 'todo' | 'doing' | 'done';
export type Tarefa = Registro & TarefaBase & { parent_id: string | null; description: string | null; category: string | null; status: Situacao; room: string | null; trip_id: string | null };
export type TarefaComEtapas = Tarefa & { etapas: Tarefa[] };
export const TABELA_TAREFAS = ['tasks'] as const;

/** Abertas e as concluídas nos últimos 30 dias, com as etapas de cada uma. */
async function listarTarefas(): Promise<TarefaComEtapas[]> {
  const desde = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [t, e] = await Promise.all([
    supabase.from('tasks').select('*').is('parent_id', null).or(`completed_at.is.null,completed_at.gte.${desde}`).limit(1000),
    supabase.from('tasks').select('*').not('parent_id', 'is', null).order('position').order('created_at').limit(1000),
  ]);
  if (t.error) throw t.error;
  if (e.error) throw e.error;
  const porPai = new Map<string, Tarefa[]>();
  for (const x of e.data as Tarefa[]) porPai.set(x.parent_id!, [...(porPai.get(x.parent_id!) ?? []), x]);
  return (t.data as Tarefa[]).map((x) => ({ ...x, etapas: porPai.get(x.id) ?? [] }));
}
export const useTarefas = () => useConsulta(listarTarefas, TABELA_TAREFAS);

export async function listarEtapas(id: string): Promise<Tarefa[]> {
  const { data, error } = await supabase.from('tasks').select('*').eq('parent_id', id).order('position').order('created_at');
  if (error) throw error;
  return data as Tarefa[];
}

export async function concluir(t: Tarefa, hoje: Dia) {
  const { error } = await supabase.rpc('complete_task', { p_id: t.id, p_next: proximaData(t, hoje) });
  if (error) throw error;
  avisarMudanca('tasks');
}
export async function reabrir(t: Tarefa) {
  const { error } = await supabase.rpc('reopen_task', { p_id: t.id });
  if (error) throw error;
  avisarMudanca('tasks');
}
