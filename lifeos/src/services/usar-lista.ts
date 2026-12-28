import { useCallback } from 'react';

import { supabase } from '@/lib/supabase';
import { lerTudo, type Area, type Registro } from './registros';
import { useConsulta } from './usar-consulta';

/** Lista de uma tabela, sempre em dia. `igual` e `ordem` são estáveis pelo conteúdo, não pela referência. */
export function useLista<T extends Registro>(tabela: string, o: { area?: Area; igual?: Record<string, string>; ordem?: string; desc?: boolean; colunas?: string } = {}) {
  const chave = JSON.stringify(o);
  const buscar = useCallback(() => {
    const { area, igual = {}, ordem = 'created_at', desc = false, colunas = '*' } = JSON.parse(chave) as typeof o;
    return lerTudo<T>((de, ate) => {
      let q = supabase.from(tabela).select(colunas);
      for (const [c, v] of Object.entries(igual)) q = q.eq(c, v);
      if (area) q = area === 'minha' ? q.eq('visibility', 'private') : q.neq('visibility', 'private');
      return q.order(ordem, { ascending: !desc, nullsFirst: false }).order('id').range(de, ate);
    });
  }, [tabela, chave]);
  return useConsulta(buscar, tabelasDe(tabela));
}
const memo = new Map<string, readonly string[]>();
const tabelasDe = (t: string) => { const l = memo.get(t) ?? [t]; memo.set(t, l); return l; };
