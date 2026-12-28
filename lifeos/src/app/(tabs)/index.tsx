import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { diaPorExtenso, saudacao } from '@/domain/datas';
import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import { useConta } from '@/services/sessao';
import { Avatar, Botao, Cartao, Linha, Tela, Texto } from '@/ui/componentes';
import { Historico, TrocaArea } from '@/ui/compartilhado';
import { useTema } from '@/ui/tema';
import { ListaNotas } from '@/ui/lista-notas';

export default function Inicio() {
  const { perfil, preferencias } = useConta();
  const { cores } = useTema();
  const { area } = useEspaco();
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
        <Avatar pessoa={perfil} />
      </View>
      <TrocaArea />
      {area === 'minha' ? <MinhaArea /> : <Nossa />}
    </Tela>
  );
}

function Anotacoes({ titulo }: { titulo: string }) {
  const router = useRouter();
  return (
    <Cartao>
      <Texto v="secao">{titulo}</Texto>
      <ListaNotas limite={3} />
      <Botao titulo="Nova anotação" tipo="discreto" onPress={() => router.push('/notas/nova')} />
    </Cartao>
  );
}

function MinhaArea() {
  const { codigoConvite } = useConta();
  const { dados } = useEspaco();
  const router = useRouter();
  return (
    <>
      {codigoConvite && dados && !dados.espaco ? (
        <Cartao>
          <Linha titulo="Você tem um convite" detalhe="Veja quem convidou e decida" icone={{ ios: 'envelope', android: 'mail', web: 'mail' }}
            onPress={() => router.push('/espaco')} />
        </Cartao>
      ) : null}
      <Anotacoes key="minha" titulo="Minhas anotações" />
    </>
  );
}

function Nossa() {
  const { dados, eu, par } = useEspaco();
  const { cores } = useTema();
  const router = useRouter();
  if (!dados) return null;
  if (!dados.espaco) {
    return (
      <Cartao>
        <Texto v="secao">Um lugar para vocês dois</Texto>
        <Texto cor={cores.suave}>Crie o espaço e convide, ou use o código que você recebeu.</Texto>
        <Botao titulo="Começar" onPress={() => router.push('/espaco')} />
      </Cartao>
    );
  }
  return (
    <>
      <Cartao>
        <Linha titulo={dados.espaco.name} detalhe={par ? `${primeiroNome(eu.display_name)} e ${primeiroNome(par.display_name)}` : 'Convide a outra pessoa'}
          icone={{ ios: 'person.2', android: 'group', web: 'group' }} onPress={() => router.push('/espaco')} />
      </Cartao>
      <Anotacoes key="nossa" titulo="Nossas anotações" />
      <Cartao>
        <Texto v="secao">Atividade recente</Texto>
        <Historico limite={5} vazio="Quando algo for compartilhado, as mudanças aparecem aqui." />
      </Cartao>
    </>
  );
}
