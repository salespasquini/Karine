import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { quando } from '@/domain/datas';
import { novoId } from '@/domain/id';
import { mensagemDeErro } from '@/domain/erros';
import { excluirConversa, useConversas } from '@/services/assistente';
import { useEspaco } from '@/services/espaco';
import { useConta } from '@/services/sessao';
import { useAgora } from '@/services/usar-agora';
import { Ativar, Escrever } from '@/ui/assistente';
import { Botao, Cartao, Linha, Tela, Texto } from '@/ui/componentes';
import { avisarErro, confirmar } from '@/ui/confirmar';
import { Lista } from '@/ui/itens';
import { useTema } from '@/ui/tema';

export default function Assistente() {
  const { cores } = useTema();
  const { preferencias } = useConta();
  const { par } = useEspaco();
  const { agora, fuso } = useAgora();
  const router = useRouter();
  const c = useConversas();
  const nome = preferencias.assistant_name;
  const abrir = (texto: string) => router.push({ pathname: '/conversa/[id]', params: { id: novoId(), texto, mensagem: novoId() } });
  const excluir = async (id: string) => {
    if (await confirmar('Excluir conversa?', 'As mensagens somem. O que foi criado a partir delas continua no lugar.', 'Excluir', true)) await excluirConversa(id).catch((e) => avisarErro(mensagemDeErro(e)));
  };
  const ideias = ['O que tenho para amanhã?', 'Quanto gastei este mês?', par ? 'Como está nosso financeiro?' : 'Quais tarefas estão atrasadas?'];
  return (
    <Tela>
      <Texto v="titulo">{nome}</Texto>
      {!preferencias.assistant_enabled_at ? <Ativar nome={nome} /> : (
        <>
          <View style={{ gap: 12 }}>
            <Escrever nome={nome} onEnviar={abrir} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ideias.map((t) => (
                <Pressable key={t} accessibilityRole="button" onPress={() => abrir(t)} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5, borderColor: cores.linha, opacity: pressed ? 0.6 : 1 })}>
                  <Texto v="nota" cor={cores.tinta}>{t}</Texto>
                </Pressable>
              ))}
            </View>
          </View>
          <Cartao>
            <Texto v="secao">Conversas</Texto>
            <Lista c={c} vazio="Suas conversas ficam aqui, só para você.">
              {(l) => l.map((x) => (
                <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}><Linha titulo={x.title ?? 'Conversa'} detalhe={quando(x.updated_at, agora, fuso)} onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: x.id } })} /></View>
                  <Botao titulo="Excluir" rotulo={`Excluir conversa ${x.title ?? ''}`} tipo="discreto" estreito onPress={() => void excluir(x.id)} />
                </View>
              ))}
            </Lista>
          </Cartao>
          <Cartao><Linha titulo="Memória e permissões" detalhe="O que ela lembra e o que pode ler" onPress={() => router.push('/memoria')} /></Cartao>
        </>
      )}
    </Tela>
  );
}
