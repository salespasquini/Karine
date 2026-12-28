import { useCallback } from 'react';

import type { Dia } from '@/domain/calendario';
import { supabase } from '@/lib/supabase';
import { lerTudo, type Area, type Registro } from './registros';
import { useConsulta } from './usar-consulta';

export type Nota = Registro & { kind: 'diary' | 'note' | 'idea' | 'list'; title: string | null; body: string; entry_date: Dia | null; mood: string | null; tags: string[]; favorite: boolean };
const TABELAS = ['notes'] as const;

/** Anotações, ideias e listas. O diário nunca entra aqui: tem tela própria. */
export function useNotas(area: Area) {
  return useConsulta(useCallback(() => lerTudo<Nota>((de, ate) => {
    const q = supabase.from('notes').select('*').neq('kind', 'diary');
    return (area === 'minha' ? q.eq('visibility', 'private') : q.neq('visibility', 'private')).order('updated_at', { ascending: false }).order('id').range(de, ate);
  }), [area]), TABELAS);
}
export function useDiario() {
  return useConsulta(useCallback(() => lerTudo<Nota>((de, ate) =>
    supabase.from('notes').select('*').eq('kind', 'diary').order('entry_date', { ascending: false }).order('created_at', { ascending: false }).order('id').range(de, ate)), []), TABELAS);
}
