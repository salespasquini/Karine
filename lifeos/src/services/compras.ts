import { useCallback } from 'react';

import { supabase } from '@/lib/supabase';
import { lerTudo, type Area, type Registro } from './registros';
import { useConsulta } from './usar-consulta';

export type ItemDeCompra = Registro & { list_id: string; name: string; quantity: number; unit: string | null; category: string | null; priority: 'low' | 'medium' | 'high' };
export type ListaDeCompras = Registro & { name: string; category: string; shopping_items: Pick<ItemDeCompra, 'completed_at'>[] };
const TABELAS = ['shopping_lists', 'shopping_items'] as const;
export const TIPOS_DE_LISTA = [{ v: 'market', nome: 'Supermercado' }, { v: 'pharmacy', nome: 'Farmácia' }, { v: 'home', nome: 'Casa' }, { v: 'pets', nome: 'Pets' }, { v: 'personal', nome: 'Pessoais' }, { v: 'other', nome: 'Outra' }] as const;
export function useListasDeCompras(area?: Area) {
  return useConsulta(useCallback(() => lerTudo<ListaDeCompras>((de, ate) => {
    const q = supabase.from('shopping_lists').select('*, shopping_items(completed_at)');
    return (!area ? q : area === 'minha' ? q.eq('visibility', 'private') : q.neq('visibility', 'private')).order('created_at').order('id').range(de, ate);
  }), [area]), TABELAS);
}
export const faltam = (l: ListaDeCompras) => l.shopping_items.filter((i) => !i.completed_at).length;
