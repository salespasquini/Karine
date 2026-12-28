import { useCallback } from 'react';

import type { Dia } from '@/domain/calendario';
import type { Prioridade } from '@/domain/tarefas';
import { supabase } from '@/lib/supabase';
import { lerTudo, type Area, type Registro } from './registros';
import type { Situacao } from './tarefas';
import { useConsulta } from './usar-consulta';

export type TarefaDeProjeto = Registro & { project_id: string; stage: string | null; title: string; description: string | null; due_date: Dia | null; priority: Prioridade; status: Situacao };
export type Projeto = Registro & { name: string; description: string | null; starts_on: Dia | null; due_on: Dia | null; priority: Prioridade; project_tasks: Pick<TarefaDeProjeto, 'completed_at'>[] };
const TABELAS = ['projects', 'project_tasks'] as const;
export function useProjetos(area?: Area) {
  return useConsulta(useCallback(() => lerTudo<Projeto>((de, ate) => {
    const q = supabase.from('projects').select('*, project_tasks(completed_at)');
    return (!area ? q : area === 'minha' ? q.eq('visibility', 'private') : q.neq('visibility', 'private')).order('due_on').order('id').range(de, ate);
  }), [area]), TABELAS);
}
