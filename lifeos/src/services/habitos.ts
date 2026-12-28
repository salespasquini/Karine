import { useCallback, useMemo } from 'react';

import { noFuso, somarDias, type Dia } from '@/domain/calendario';
import type { Registros } from '@/domain/habitos';
import { supabase } from '@/lib/supabase';
import { lerTudo, type Area, type Registro } from './registros';
import { avisarMudanca } from './tempo-real';
import { useConsulta } from './usar-consulta';

export type Habito = Registro & { name: string; weekdays: number[]; target_count: number; unit: string | null; reminder_times: string[]; archived_at: string | null };
/** `por` separa os registros de cada pessoa: num hábito do casal, um não cumpre pelo outro. */
export type HabitoComRegistros = Habito & { desde: Dia; por: Record<string, Registros> };
const TABELAS = ['habits', 'habit_logs'] as const;
const JANELA = 120;

export function useHabitos(hoje: Dia, fuso: string, area?: Area) {
  const c = useConsulta(useCallback(async () => {
    const [h, r] = await Promise.all([
      lerTudo<Habito>((de, ate) => {
        const q = supabase.from('habits').select('*');
        return (!area ? q : area === 'minha' ? q.eq('visibility', 'private') : q.neq('visibility', 'private')).order('created_at').order('id').range(de, ate);
      }),
      lerTudo<{ habit_id: string; created_by: string | null; logged_on: Dia; count: number }>((de, ate) =>
        supabase.from('habit_logs').select('habit_id, created_by, logged_on, count').gte('logged_on', somarDias(hoje, -JANELA)).order('id').range(de, ate)),
    ]);
    return { h, r };
  }, [hoje, area]), TABELAS);
  const habitos = useMemo(() => c.dados?.h.map((h): HabitoComRegistros => {
    const por: Record<string, Registros> = {};
    for (const x of c.dados!.r) if (x.habit_id === h.id && x.created_by) (por[x.created_by] ??= {})[x.logged_on] = x.count;
    return { ...h, desde: noFuso(h.created_at, fuso).dia, por };
  }) ?? null, [c.dados, fuso]);
  return { ...c, habitos };
}

/** Grava a quantidade do dia; zero apaga o registro. */
export async function registrarHabito(id: string, eu: string, dia: Dia, quantidade: number) {
  const { error } = quantidade > 0
    ? await supabase.from('habit_logs').upsert({ habit_id: id, created_by: eu, logged_on: dia, count: quantidade }, { onConflict: 'habit_id,created_by,logged_on' })
    : await supabase.from('habit_logs').delete().eq('habit_id', id).eq('created_by', eu).eq('logged_on', dia);
  if (error) throw error;
  avisarMudanca('habit_logs');
}
