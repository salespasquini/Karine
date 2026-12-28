import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { diaCurto } from '@/domain/calendario';
import { useEspaco } from '@/services/espaco';
import { useProjetos } from '@/services/projetos';
import { useAgora } from '@/services/usar-agora';
import { Botao, Cartao, Linha, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { Barra } from '@/ui/financas';
import { Lista } from '@/ui/itens';
import { useTema } from '@/ui/tema';

export default function Projetos() {
  const { area } = useEspaco();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const c = useProjetos(area);
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Trabalho e projetos</Texto>
      <TrocaArea />
      <Lista c={c} vazio={area === 'nossa' ? 'Nenhum projeto do casal ainda.' : 'Nenhum projeto ainda.'}>
        {(l) => [...l].sort((a, b) => Number(Boolean(a.completed_at)) - Number(Boolean(b.completed_at))).map((p) => {
          const feitas = p.project_tasks.filter((t) => t.completed_at).length;
          return (
            <Cartao key={p.id} style={{ gap: 10 }}>
              <Linha titulo={p.name} onPress={() => router.push({ pathname: '/projetos/[id]', params: { id: p.id } })}
                detalhe={[p.completed_at ? 'encerrado' : p.project_tasks.length ? `${feitas} de ${p.project_tasks.length} tarefas` : 'sem tarefas', p.due_on ? `até ${diaCurto(p.due_on, hoje).toLowerCase()}` : null, p.priority === 'high' ? 'prioridade alta' : null].filter(Boolean).join(' · ')} />
              {p.project_tasks.length ? <View><Barra parte={feitas / p.project_tasks.length} cor={cores.entrada} /></View> : null}
            </Cartao>
          );
        })}
      </Lista>
      <Botao titulo="Novo projeto" onPress={() => router.push('/projetos/dados/novo')} />
    </Tela>
  );
}
