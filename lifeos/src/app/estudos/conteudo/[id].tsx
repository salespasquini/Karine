import { useLocalSearchParams } from 'expo-router';

import type { Conteudo } from '@/services/estudos';
import { FichaFilha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'title', rotulo: 'Conteúdo', tipo: 'texto', obrigatorio: true },
  { campo: 'due_on', rotulo: 'Estudar até', tipo: 'data' },
  { campo: 'review_on', rotulo: 'Próxima revisão', tipo: 'data' },
  { campo: 'notes', rotulo: 'Resumo ou observações', tipo: 'longo' },
];
export default function TelaConteudo() {
  const { id, disciplina } = useLocalSearchParams<{ id: string; disciplina?: string }>();
  return <FichaFilha<Conteudo> tabela="study_topics" id={id} campos={campos} pai={{ campo: 'subject_id', tabela: 'subjects', id: disciplina }}
    textos={{ novo: 'Novo conteúdo', editar: 'Conteúdo', este: 'este conteúdo', excluir: 'Excluir conteúdo' }} />;
}
