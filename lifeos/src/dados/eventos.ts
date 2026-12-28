import type { SupabaseClient } from '@supabase/supabase-js';

import type { EventoBase } from '@/domain/agenda';
import { instante, somarDias, type Dia } from '@/domain/calendario';

/** Tudo o que pode acontecer no período: avulsos que o cruzam e séries que já começaram. Serve ao aplicativo e à assistente. */
export async function lerEventos<E extends EventoBase>(db: SupabaseClient, de: Dia, ate: Dia, fuso: string): Promise<E[]> {
  const inicio = instante(somarDias(de, -1), '00:00', fuso).toISOString();
  const fim = instante(somarDias(ate, 2), '00:00', fuso).toISOString();
  const base = () => db.from('events').select('*').lt('starts_at', fim).limit(1000);
  const [avulsos, series] = await Promise.all([
    base().is('recurrence_rule', null).or(`ends_at.gte.${inicio},and(ends_at.is.null,starts_at.gte.${inicio})`),
    base().not('recurrence_rule', 'is', null),
  ]);
  if (avulsos.error) throw avulsos.error;
  if (series.error) throw series.error;
  return [...avulsos.data, ...series.data] as E[];
}
