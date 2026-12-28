import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';

type Ouvinte = (tabela: string) => void;
const ouvintes = new Set<Ouvinte>();
const TUDO = '*';
const avisar = (tabela: string) => ouvintes.forEach((f) => f(tabela));
/** Depois de gravar neste aparelho: a tela se atualiza sem esperar o servidor avisar. */
export const avisarMudanca = avisar;

/**
 * Um canal só para o app inteiro. O servidor aplica a RLS a cada linha antes de enviar.
 * O aviso não carrega dados: quem ouve consulta o banco de novo, então nada depende da ordem de chegada.
 */
export function abrirTempoReal(): () => void {
  const canal = supabase.channel('lifeos')
    .on('postgres_changes', { event: '*', schema: 'public' }, (p) => {
      avisar(p.table);
      // Quando o par deixa de compartilhar, a linha some sem evento próprio; o histórico conta qual tabela mudou.
      const origem: unknown = p.table === 'audit_logs' && 'table_name' in p.new ? p.new.table_name : null;
      if (typeof origem === 'string') avisar(origem);
    })
    // Ao conectar ou reconectar, pode ter havido mudança que não vimos.
    .subscribe((estado) => { if (estado === 'SUBSCRIBED') avisar(TUDO); });
  const app = AppState.addEventListener('change', (e) => { if (e === 'active') avisar(TUDO); });
  return () => { app.remove(); void supabase.removeChannel(canal); };
}

/** Chama `f` quando alguma das tabelas muda, juntando avisos próximos em um só. */
export function useAoMudar(tabelas: readonly string[], f: () => void) {
  const atual = useRef(f);
  useEffect(() => { atual.current = f; });
  const chave = tabelas.join(',');
  useEffect(() => {
    const lista = chave.split(',');
    let espera: ReturnType<typeof setTimeout> | undefined;
    const ouvir: Ouvinte = (t) => {
      if (t !== TUDO && !lista.includes(t)) return;
      clearTimeout(espera);
      espera = setTimeout(() => atual.current(), 120);
    };
    ouvintes.add(ouvir);
    return () => { clearTimeout(espera); ouvintes.delete(ouvir); };
  }, [chave]);
}
