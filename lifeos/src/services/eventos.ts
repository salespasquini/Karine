import { useCallback, useMemo } from 'react';

import { expandir, type EventoBase } from '@/domain/agenda';
import { instante, somarDias, type Dia } from '@/domain/calendario';
import { supabase } from '@/lib/supabase';
import type { Registro } from './registros';
import { avisarMudanca } from './tempo-real';
import { useConsulta } from './usar-consulta';

export type Evento = Registro & EventoBase & { title: string; description: string | null; location: string | null; category: string | null };
const TABELAS = ['events'] as const;

/** Tudo o que pode acontecer no período: avulsos que o cruzam e séries que já começaram. */
async function listarEventos(de: Dia, ate: Dia, fuso: string): Promise<Evento[]> {
  const inicio = instante(somarDias(de, -1), '00:00', fuso).toISOString();
  const fim = instante(somarDias(ate, 2), '00:00', fuso).toISOString();
  const base = () => supabase.from('events').select('*').lt('starts_at', fim).limit(1000);
  const [avulsos, series] = await Promise.all([
    base().is('recurrence_rule', null).or(`ends_at.gte.${inicio},and(ends_at.is.null,starts_at.gte.${inicio})`),
    base().not('recurrence_rule', 'is', null),
  ]);
  if (avulsos.error) throw avulsos.error;
  if (series.error) throw series.error;
  return [...avulsos.data, ...series.data] as Evento[];
}

export function useEventos(de: Dia, ate: Dia, fuso: string) {
  const buscar = useCallback(() => listarEventos(de, ate, fuso), [de, ate, fuso]);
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
