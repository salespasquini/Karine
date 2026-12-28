import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useSessao, useConta } from '@/services/sessao';
import type { Memoria } from '@/services/assistente';
import { useLista } from '@/services/usar-lista';
import { TIPOS_DE_MEMORIA } from '@/domain/memoria';
import { Botao, Cartao, Linha, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { Lista } from '@/ui/itens';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const simNao = [{ v: 'nao', nome: 'Não' }, { v: 'sim', nome: 'Sim' }] as const;

export default function TelaMemoria() {
  const router = useRouter();
  const { cores } = useTema();
  const { preferencias } = useConta();
  const { mudarPreferencias } = useSessao();
  const envio = useEnvio();
  const c = useLista<Memoria>('assistant_memories', {});
  const nome = preferencias.assistant_name;
  const grupo = (titulo: string, vazio: string, privada: boolean) => (
    <Cartao>
      <Texto v="secao">{titulo}</Texto>
      <Lista c={{ ...c, dados: c.dados?.filter((m) => (m.visibility === 'private') === privada) ?? null }} vazio={vazio}>
        {(l) => l.map((m) => <Linha key={m.id} titulo={m.content} detalhe={TIPOS_DE_MEMORIA.find((t) => t.v === m.category)?.nome} onPress={() => router.push({ pathname: '/memoria/[id]', params: { id: m.id } })} />)}
      </Lista>
    </Cartao>
  );
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Memória e permissões</Texto>
      <Texto cor={cores.suave}>O que {nome} leva em conta nas conversas livres, quando o computador de casa está ligado. Você pode mudar ou apagar quando quiser.</Texto>
      <Botao titulo="Nova memória" onPress={() => router.push('/memoria/nova')} />
      {grupo('Só minha', 'Nada guardado ainda.', true)}
      {grupo('De nós dois', 'Nada guardado ainda. O que entra aqui os dois veem.', false)}
      <Cartao>
        <Texto v="secao">O que ela pode ler</Texto>
        <Texto v="nota">Agenda, tarefas, finanças e os outros módulos ela já consulta quando você pede. Estes dois dependem de você.</Texto>
        <Opcoes rotulo="Anotações" valor={preferencias.assistant_reads_notes ? 'sim' : 'nao'} opcoes={simNao} onChange={(v) => void envio.enviar(() => mudarPreferencias({ assistant_reads_notes: v === 'sim' }))} />
        <Opcoes rotulo="Diário" valor={preferencias.assistant_reads_diary ? 'sim' : 'nao'} opcoes={simNao} onChange={(v) => void envio.enviar(() => mudarPreferencias({ assistant_reads_diary: v === 'sim' }))} />
        {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      </Cartao>
      <Cartao><Linha titulo="Computador de casa" detalhe={preferencias.assistant_home_ai ? 'Usando para frases livres' : 'Opcional: entender frases livres, sem custo'} onPress={() => router.push('/computador')} /></Cartao>
      {preferencias.assistant_enabled_at ? (
        <View><Botao titulo={`Desativar ${nome}`} tipo="perigo" desligado={envio.ocupado} onPress={() => void envio.enviar(() => mudarPreferencias({ assistant_enabled_at: null }))} /></View>
      ) : null}
    </Tela>
  );
}
