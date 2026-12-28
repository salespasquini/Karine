import { useCallback, useMemo } from 'react';

import { expandir, type EventoBase } from '@/domain/agenda';
import { lerEventos } from '@/dados/eventos';
import type { Dia } from '@/domain/calendario';
import { supabase } from '@/lib/supabase';
import type { Registro } from './registros';
import { avisarMudanca } from './tempo-real';
import { useConsulta } from './usar-consulta';

export type Evento = Registro & EventoBase & { title: string; description: string | null; location: string | null; category: string | null; reminder_minutes: number[]; external_source: string | null };
const TABELAS = ['events'] as const;

export function useEventos(de: Dia, ate: Dia, fuso: string) {
  const buscar = useCallback(() => lerEventos(supabase, de, ate, fuso) as Promise<Evento[]>, [de, ate, fuso]);
  const c = useConsulta(buscar, TABELAS);
  const ocorrencias = useMemo(() => (c.dados ? expandir(c.dados, de, ate, fuso) : null), [c.dados, de, ate, fuso]);
  return { ...c, ocorrencias };
}

/** Tira um dia da série e devolve o id do compromisso avulso que ficou no lugar. */
export async function separarDia(e: Evento, dia: Dia): Promise<string> {
  const { data, error } = await supabase.rpc('detach_event', { p_id: e.id, p_day: dia, p_updated_at: e.updated_at });
  if (error) throw error;
  avisarMudanca('events');
  return data as string;
}
