import { useCallback } from 'react';

import type { Dia } from '@/domain/calendario';
import type { Periodo } from '@/domain/metas';
import { supabase } from '@/lib/supabase';
import { lerTudo, type Area, type Registro } from './registros';
import { useConsulta } from './usar-consulta';

export type Etapa = Registro & { goal_id: string; title: string; due_on: Dia | null };
export type Meta = Registro & {
  title: string; description: string | null; period: Periodo; starts_on: Dia | null; due_on: Dia | null; priority: 'low' | 'medium' | 'high';
  target_value: number | null; current_value: number; unit: string | null; goal_milestones: Pick<Etapa, 'completed_at'>[];
};
const TABELAS = ['goals', 'goal_milestones'] as const;
export function useMetas(area?: Area) {
  return useConsulta(useCallback(() => lerTudo<Meta>((de, ate) => {
    const q = supabase.from('goals').select('*, goal_milestones(completed_at)');
    return (!area ? q : area === 'minha' ? q.eq('visibility', 'private') : q.neq('visibility', 'private')).order('due_on').order('id').range(de, ate);
  }), [area]), TABELAS);
}
