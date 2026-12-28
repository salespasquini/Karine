import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator } from 'react-native';

import { quando } from '@/domain/datas';
import { useEspaco } from '@/services/espaco';
import { listarNotas, type Nota } from '@/services/notas';
import { useConta } from '@/services/sessao';
import { useConsulta } from '@/services/usar-consulta';
import { Falha, Linha, Texto } from './componentes';
import { useTema } from './tema';

const TABELAS = ['notes'] as const;

export function ListaNotas({ limite }: { limite: number }) {
  const { area, nomes, dados: espaco } = useEspaco();
  const { preferencias } = useConta();
  const { cores } = useTema();
  const router = useRouter();
  const buscar = useCallback(() => listarNotas(area, limite), [area, limite]);
  const { dados, erro, recarregar } = useConsulta<Nota[]>(buscar, TABELAS);
  if (erro && !dados) return <Falha texto={erro} tentar={recarregar} />;
  if (!dados) return <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />;
  if (dados.length === 0) {
    return (
      <Texto cor={cores.suave}>
        {area === 'minha' ? 'Nenhuma anotação só sua ainda.' : espaco?.espaco ? 'Nada compartilhado ainda.' : 'Crie o Nosso Espaço para compartilhar anotações.'}
      </Texto>
    );
  }
  const agora = new Date();
  return dados.map((n) => {
    const data = quando(n.updated_at, agora, preferencias.timezone);
    const quem = n.updated_by ?? n.created_by;
    return (
      <Linha key={n.id} titulo={n.title || n.body.split('\n')[0] || 'Sem título'}
        detalhe={area === 'nossa' ? `${(quem && nomes[quem]) || 'Conta removida'}, ${data}` : data}
        onPress={() => router.push({ pathname: '/notas/[id]', params: { id: n.id } })} />
    );
  });
}
