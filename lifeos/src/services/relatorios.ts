import { useCallback } from 'react';

import { lerRelatorio, type Escopo } from '@/dados/relatorio';
import type { Dia } from '@/domain/calendario';
import { supabase } from '@/lib/supabase';
import { useEspaco } from './espaco';
import { useAgora } from './usar-agora';
import { useConsulta } from './usar-consulta';

export type { Escopo, Relatorio } from '@/dados/relatorio';
const TABELAS = ['events', 'tasks', 'habits', 'habit_logs', 'study_sessions', 'workouts', 'sleep_logs', 'goals', 'goal_milestones', 'project_tasks', 'projects', 'shopping_items', 'pet_care_records', 'trips', 'transactions'] as const;
export function useRelatorioDeVida(de: Dia, ate: Dia, escopo: Escopo, mes: boolean) {
  const { eu, par } = useEspaco();
  const { hoje, fuso } = useAgora();
  const parId = par?.id ?? null;
  return useConsulta(useCallback(() => lerRelatorio(supabase, { de, ate, escopo, eu: eu.id, par: parId, fuso, hoje, mes }), [de, ate, escopo, eu.id, parId, fuso, hoje, mes]), TABELAS);
}
