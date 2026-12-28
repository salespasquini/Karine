import { instante, noFuso, type Dia } from '@/domain/calendario';
import { lerRegra, proxima } from '@/domain/recorrencia';
import { supabase } from '@/lib/supabase';
import type { Registro } from './registros';
import { avisarMudanca } from './tempo-real';

export type Pet = Registro & { name: string; species: string; breed: string | null; born_on: Dia | null; weight_grams: number | null; notes: string | null };
export type Cuidado = Registro & { pet_id: string; kind: 'vaccine' | 'visit' | 'bath' | 'deworming' | 'medication' | 'other'; title: string; due_at: string | null; recurrence_rule: string | null; dosage: string | null; notes: string | null };
export const TIPOS_DE_CUIDADO = [{ v: 'vaccine', nome: 'Vacina' }, { v: 'visit', nome: 'Consulta' }, { v: 'bath', nome: 'Banho' }, { v: 'deworming', nome: 'Vermífugo' }, { v: 'medication', nome: 'Medicamento' }, { v: 'other', nome: 'Outro' }] as const;

/** Marca como feito. Se o cuidado se repete, o banco cria o próximo na mesma hora do dia. */
export async function marcarCuidado(c: Cuidado, hoje: Dia, fuso: string) {
  const regra = lerRegra(c.recurrence_rule);
  const l = c.due_at ? noFuso(c.due_at, fuso) : null;
  const dia = regra && l ? proxima(l.dia, regra, l.dia, hoje) : null;
  const { error } = c.completed_at ? await supabase.rpc('reopen_pet_care', { p_id: c.id })
    : await supabase.rpc('complete_pet_care', { p_id: c.id, p_next: dia && l ? instante(dia, l.hora, fuso).toISOString() : null });
  if (error) throw error;
  avisarMudanca('pet_care_records');
}
