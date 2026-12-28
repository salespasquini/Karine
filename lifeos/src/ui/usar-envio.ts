import { useState } from 'react';

import { mensagemDeErro } from '@/domain/erros';

/** Estado de um envio: evita toque duplo e guarda a mensagem de erro. */
export function useEnvio() {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const enviar = async (f: () => Promise<void>): Promise<boolean> => {
    if (ocupado) return false;
    setOcupado(true);
    setErro(null);
    try { await f(); return true; } catch (e) { setErro(mensagemDeErro(e)); return false; } finally { setOcupado(false); }
  };
  return { ocupado, erro, enviar };
}
