import { useCallback, useEffect, useRef, useState } from 'react';

import { mensagemDeErro } from '@/domain/erros';
import { useAoMudar } from './tempo-real';

/** Lê do banco e lê de novo quando as tabelas mudam. `buscar` precisa ser estável (useCallback). */
export function useConsulta<T>(buscar: () => Promise<T>, tabelas: readonly string[]) {
  const [estado, setEstado] = useState<{ dados: T | null; erro: string | null }>({ dados: null, erro: null });
  const pedido = useRef(0);
  const recarregar = useCallback(() => {
    const n = ++pedido.current;
    buscar().then(
      (dados) => { if (n === pedido.current) setEstado({ dados, erro: null }); },
      // Falha ao atualizar não apaga o que já está na tela.
      (e) => { if (n === pedido.current) setEstado((a) => ({ ...a, erro: mensagemDeErro(e) })); },
    );
  }, [buscar]);
  useEffect(() => {
    setEstado({ dados: null, erro: null });
    recarregar();
    return () => { pedido.current++; };
  }, [recarregar]);
  useAoMudar(tabelas, recarregar);
  return { ...estado, recarregar };
}
