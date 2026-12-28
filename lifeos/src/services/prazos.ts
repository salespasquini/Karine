import { useCallback } from 'react';

import type { Dia } from '@/domain/calendario';
import { supabase } from '@/lib/supabase';
import type { Visibilidade } from './registros';
import { useConsulta } from './usar-consulta';

export type Prazo = {
  kind: 'exam' | 'assignment' | 'study' | 'review' | 'topic' | 'pet_care' | 'trip_start' | 'trip_end' | 'trip_item' | 'goal' | 'project' | 'project_task';
  record_table: string; record_id: string; title: string; day: Dia; at: string | null;
  visibility: Visibilidade; assigned_to: string | null; owner_id: string; created_by: string | null;
};
const TABELAS = ['exams', 'study_sessions', 'study_topics', 'subjects', 'pet_care_records', 'pets', 'trips', 'trip_items', 'goals', 'projects', 'project_tasks'] as const;
/** Provas, cuidados, viagens, metas e projetos com data no período. */
export function usePrazos(de: Dia, ate: Dia, fuso: string) {
  return useConsulta(useCallback(async () => {
    const { data, error } = await supabase.rpc('day_items', { p_from: de, p_to: ate, p_tz: fuso });
    if (error) throw error;
    return data as Prazo[];
  }, [de, ate, fuso]), TABELAS);
}
