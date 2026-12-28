import { Cartao, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';

export default function Agenda() {
  const { cores } = useTema();
  return (
    <Tela>
      <Texto v="titulo">Agenda</Texto>
      <Cartao>
        <Texto v="secao">Em construção</Texto>
        <Texto cor={cores.suave}>A agenda chega na Fase 3, com dia, semana, mês e compromissos do casal.</Texto>
      </Cartao>
    </Tela>
  );
}
