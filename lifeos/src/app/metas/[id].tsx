import { useLocalSearchParams } from 'expo-router';

import { PERIODOS, periodoDe, PRIORIDADES, type Periodo } from '@/domain/metas';
import type { Etapa, Meta } from '@/services/metas';
import { useAgora } from '@/services/usar-agora';
import { Ficha, type CampoDef } from '@/ui/ficha';
import { Itens } from '@/ui/itens';

const campos: CampoDef[] = [
  { campo: 'title', rotulo: 'Meta', tipo: 'texto', obrigatorio: true },
  { campo: 'period', rotulo: 'Período', tipo: 'fichas', fixa: true, opcoes: PERIODOS },
  { campo: 'due_on', rotulo: 'Prazo', tipo: 'data' },
  { campo: 'prazo', rotulo: '', tipo: 'aviso', texto: 'Sem prazo, vale o fim do período escolhido.', se: (r) => !r.due_on },
  { campo: 'priority', rotulo: 'Prioridade', tipo: 'opcoes', opcoes: PRIORIDADES },
  { campo: 'target_value', rotulo: 'Número a alcançar (opcional)', tipo: 'numero', casas: 2, min: 0.01, max: 1e9 },
  { campo: 'current_value', rotulo: 'Quanto já foi', tipo: 'numero', casas: 2, obrigatorio: true, max: 1e9, se: (r) => Boolean(r.target_value) },
  { campo: 'unit', rotulo: 'Unidade, como km ou livros', tipo: 'texto', max: 30, se: (r) => Boolean(r.target_value) },
  { campo: 'description', rotulo: 'Descrição', tipo: 'longo', mais: true },
];
export default function TelaMeta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { hoje } = useAgora();
  return <Ficha<Meta> tabela="goals" id={id} campos={campos} padroes={{ period: 'month', priority: 'medium', current_value: 0 }}
    textos={{ novo: 'Nova meta', editar: 'Meta', este: 'esta meta', excluir: 'Excluir meta' }}
    preparar={(v) => ({ ...v, due_on: v.due_on ?? periodoDe(v.period as Periodo, hoje).ate })}
    depois={(m) => <Itens<Etapa> titulo="Etapas" tabela="goal_milestones" pai={{ campo: 'goal_id', id: m.id }} rotuloNovo="Nova etapa" />} />;
}
