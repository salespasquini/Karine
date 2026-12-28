import { useConta } from '@/services/sessao';
import { Cartao, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';

export default function Assistente() {
  const { cores } = useTema();
  const { preferencias } = useConta();
  return (
    <Tela>
      <Texto v="titulo">{preferencias.assistant_name}</Texto>
      <Cartao>
        <Texto v="secao">Em construção</Texto>
        <Texto cor={cores.suave}>A assistente chega na Fase 7, quando já houver agenda, tarefas e finanças para ela operar de verdade.</Texto>
      </Cartao>
    </Tela>
  );
}
