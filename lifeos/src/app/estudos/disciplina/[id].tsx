import { useLocalSearchParams } from 'expo-router';

import type { Curso, Disciplina } from '@/services/estudos';
import { useLista } from '@/services/usar-lista';
import { Tela, Voltar } from '@/ui/componentes';
import { Ficha, type CampoDef } from '@/ui/ficha';

export default function TelaDisciplina() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados: cursos } = useLista<Curso>('courses', { ordem: 'name' });
  if (!cursos) return <Tela><Voltar /></Tela>;
  const campos: CampoDef[] = [
    { campo: 'name', rotulo: 'Disciplina', tipo: 'texto', obrigatorio: true },
    ...(cursos.length ? [{ campo: 'course_id', rotulo: 'Curso', tipo: 'fichas' as const, opcoes: cursos.map((c) => ({ v: c.id, nome: c.name })) }] : []),
    { campo: 'teacher', rotulo: 'Quem dá aula (opcional)', tipo: 'texto' },
    { campo: 'dificuldade', rotulo: '', tipo: 'aviso', texto: 'A dificuldade ajuda a planejar: matéria difícil recebe mais tempo.' },
    { campo: 'difficulty', rotulo: 'Dificuldade, de 1 a 5', tipo: 'numero', min: 1, max: 5 },
  ];
  return <Ficha<Disciplina> tabela="subjects" id={id} campos={campos} comResponsavel={false}
    herda={(v) => { const c = cursos.find((x) => x.id === v.course_id); return c ? { visibility: c.visibility, texto: c.visibility === 'private' ? 'Só você vê, como o curso.' : 'Vocês dois veem, como o curso.' } : null; }}
    textos={{ novo: 'Nova disciplina', editar: 'Disciplina', este: 'esta disciplina', excluir: 'Excluir disciplina' }} />;
}
