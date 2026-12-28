import { supabase } from '@/lib/supabase';
import type { Area, Registro } from './registros';

export type Nota = Registro & { kind: 'diary' | 'note' | 'idea' | 'list'; title: string | null; body: string };

export async function listarNotas(area: Area, limite = 200): Promise<Nota[]> {
  const q = supabase.from('notes').select('*').eq('kind', 'note');
  const { data, error } = await (area === 'minha' ? q.eq('visibility', 'private') : q.neq('visibility', 'private'))
    .order('updated_at', { ascending: false }).limit(limite);
  if (error) throw error;
  return data as Nota[];
}
