import { useState } from 'react';

import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import type { Registro } from '@/services/registros';
import { Opcoes } from './componentes';

/** Treino e sono são de uma pessoa. No espaço do casal, escolhe-se de quem ver; os números nunca se misturam. */
export function useDeQuem<T extends Registro>(dados: T[] | null) {
  const { area, eu, par } = useEspaco();
  const [quem, setQuem] = useState(eu.id);
  const alvo = area === 'minha' ? eu.id : quem;
  const escolha = area === 'nossa' && par
    ? <Opcoes rotulo="De quem" semRotulo valor={alvo} opcoes={[eu, par].map((p) => ({ v: p.id, nome: primeiroNome(p.display_name) }))} onChange={setQuem} /> : null;
  return { escolha, lista: dados?.filter((r) => r.owner_id === alvo) ?? null };
}
