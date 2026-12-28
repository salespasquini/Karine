import { alterar, type Registro } from '@/services/registros';
import { Botao, Texto } from './componentes';
import { useTema } from './tema';
import { useEnvio } from './usar-envio';

/** Tira das escolhas sem apagar o passado. */
export function Arquivar<T extends Registro & { archived_at: string | null }>({ tabela, registro }: { tabela: string; registro: T }) {
  const envio = useEnvio();
  const { cores } = useTema();
  const arquivado = registro.archived_at !== null;
  return (
    <>
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      <Botao titulo={arquivado ? 'Desarquivar' : 'Arquivar'} tipo="discreto" ocupado={envio.ocupado}
        onPress={() => void envio.enviar(async () => { await alterar<T>(tabela, registro, { archived_at: arquivado ? null : new Date().toISOString() } as Partial<T>); })} />
    </>
  );
}
