import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { diaPorExtenso, saudacao } from '@/domain/datas';
import { primeiroNome } from '@/domain/pessoa';
import { useConta } from '@/services/sessao';
import { Avatar, Cartao, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';

export default function Inicio() {
  const { perfil, preferencias } = useConta();
  const { cores } = useTema();
  const [agora, setAgora] = useState(() => new Date());
  // Reabrir o app no dia seguinte não pode mostrar a data de ontem.
  useEffect(() => {
    const atualizar = () => setAgora(new Date());
    const relogio = setInterval(atualizar, 60_000);
    const estado = AppState.addEventListener('change', (e) => { if (e === 'active') atualizar(); });
    return () => { clearInterval(relogio); estado.remove(); };
  }, []);
  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Texto cor={cores.suave}>{diaPorExtenso(agora, preferencias.timezone)}</Texto>
          <Texto v="titulo">{saudacao(agora, preferencias.timezone)}, {primeiroNome(perfil.display_name)}</Texto>
        </View>
        <Avatar nome={perfil.display_name} destaque={perfil.accent} />
      </View>
      <Cartao>
        <Texto v="secao">Seu dia vai aparecer aqui</Texto>
        <Texto cor={cores.suave}>Próximo compromisso, tarefas e contas a vencer entram com a Agenda e as Tarefas, na Fase 3. Por enquanto, ajuste seu perfil e o nome da sua assistente.</Texto>
      </Cartao>
    </Tela>
  );
}
