import { useLocalSearchParams } from 'expo-router';

import { PRIORIDADES } from '@/domain/metas';
import type { Projeto } from '@/services/projetos';
import { Ficha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'name', rotulo: 'Projeto', tipo: 'texto', obrigatorio: true },
  { campo: 'due_on', rotulo: 'Prazo', tipo: 'data' },
  { campo: 'priority', rotulo: 'Prioridade', tipo: 'opcoes', opcoes: PRIORIDADES },
  { campo: 'starts_on', rotulo: 'Início', tipo: 'data', mais: true },
  { campo: 'description', rotulo: 'Descrição', tipo: 'longo', mais: true },
];
export default function DadosDoProjeto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Ficha<Projeto> tabela="projects" id={id} campos={campos} padroes={{ priority: 'medium' }} valido={(v) => !v.starts_on || !v.due_on || String(v.starts_on) <= String(v.due_on)}
    textos={{ novo: 'Novo projeto', editar: 'Dados do projeto', este: 'este projeto', excluir: 'Excluir projeto' }} />;
}
