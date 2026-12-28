import { useCallback, useEffect, useRef, useState } from 'react';

import { mensagemDeErro } from '@/domain/erros';
import { useAoMudar } from './tempo-real';

/** Lê do banco e lê de novo quando as tabelas mudam. `buscar` precisa ser estável (useCallback). */
export function useConsulta<T>(buscar: () => Promise<T>, tabelas: readonly string[]) {
  type Estado = { de: typeof buscar; dados: T | null; erro: string | null };
  const [estado, setEstado] = useState<Estado>({ de: buscar, dados: null, erro: null });
  const pedido = useRef(0);
  const recarregar = useCallback(() => {
    const n = ++pedido.current;
    buscar().then(
      (dados) => { if (n === pedido.current) setEstado({ de: buscar, dados, erro: null }); },
      // Falha ao atualizar não apaga o que já está na tela.
      (e) => { if (n === pedido.current) setEstado((a) => ({ de: buscar, dados: a.de === buscar ? a.dados : null, erro: mensagemDeErro(e) })); },
    );
  }, [buscar]);
  useEffect(() => {
    recarregar();
    return () => { pedido.current++; };
  }, [recarregar]);
  useAoMudar(tabelas, recarregar);
  // O resultado de uma consulta nunca aparece como se fosse de outra (outro período, outra área).
  const atual = estado.de === buscar;
  return { dados: atual ? estado.dados : null, erro: atual ? estado.erro : null, recarregar };
}
