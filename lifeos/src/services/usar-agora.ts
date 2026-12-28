import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { noFuso } from '@/domain/calendario';
import { useConta } from './sessao';

/** Relógio da tela: anda a cada minuto e se acerta quando o app volta ao primeiro plano. */
export function useAgora() {
  const fuso = useConta().preferencias.timezone;
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const atualizar = () => setAgora(new Date());
    const relogio = setInterval(atualizar, 60_000);
    const estado = AppState.addEventListener('change', (e) => { if (e === 'active') atualizar(); });
    return () => { clearInterval(relogio); estado.remove(); };
  }, []);
  return { agora, fuso, hoje: noFuso(agora, fuso).dia };
}
