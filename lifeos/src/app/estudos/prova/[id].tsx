import { useLocalSearchParams } from 'expo-router';

import type { Prova } from '@/services/estudos';
import { FichaFilha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'kind', rotulo: 'Tipo', tipo: 'opcoes', opcoes: [{ v: 'exam', nome: 'Prova' }, { v: 'assignment', nome: 'Trabalho' }] },
  { campo: 'title', rotulo: 'Título', tipo: 'texto', obrigatorio: true },
  { campo: 'scheduled_at', rotulo: 'Data', tipo: 'momento', padrao: '19:00' },
  { campo: 'topics', rotulo: 'O que cai', tipo: 'longo' },
  { campo: 'weight', rotulo: 'Peso', tipo: 'numero', casas: 2, max: 1000, mais: true },
  { campo: 'grade', rotulo: 'Nota', tipo: 'numero', casas: 2, max: 1000, mais: true },
];
export default function TelaProva() {
  const { id, disciplina, tipo } = useLocalSearchParams<{ id: string; disciplina?: string; tipo?: string }>();
  return <FichaFilha<Prova> tabela="exams" id={id} campos={campos} padroes={{ kind: tipo === 'assignment' ? 'assignment' : 'exam' }} pai={{ campo: 'subject_id', tabela: 'subjects', id: disciplina }}
    textos={{ novo: 'Nova prova ou trabalho', editar: 'Prova ou trabalho', este: 'este registro', excluir: 'Excluir' }} />;
}
