import { useLocalSearchParams } from 'expo-router';

import { PRIORIDADES } from '@/domain/metas';
import type { TarefaDeProjeto } from '@/services/projetos';
import { FichaFilha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'title', rotulo: 'Tarefa', tipo: 'texto', obrigatorio: true },
  { campo: 'stage', rotulo: 'Etapa do projeto (opcional)', tipo: 'texto', max: 60 },
  { campo: 'status', rotulo: 'Andamento', tipo: 'opcoes', opcoes: [{ v: 'todo', nome: 'A fazer' }, { v: 'doing', nome: 'Fazendo' }, { v: 'done', nome: 'Feito' }] },
  { campo: 'due_date', rotulo: 'Prazo', tipo: 'data' },
  { campo: 'priority', rotulo: 'Prioridade', tipo: 'opcoes', opcoes: PRIORIDADES },
  { campo: 'description', rotulo: 'Descrição', tipo: 'longo', mais: true },
];
export default function TelaTarefaDeProjeto() {
  const { id, projeto, etapa } = useLocalSearchParams<{ id: string; projeto?: string; etapa?: string }>();
  return <FichaFilha<TarefaDeProjeto> tabela="project_tasks" id={id} campos={campos} padroes={{ status: 'todo', priority: 'medium', stage: etapa ?? null }}
    pai={{ campo: 'project_id', tabela: 'projects', id: projeto }} comResponsavel
    textos={{ novo: 'Nova tarefa', editar: 'Tarefa do projeto', este: 'esta tarefa', excluir: 'Excluir tarefa' }} />;
}
