import { useLocalSearchParams } from 'expo-router';

import type { Curso } from '@/services/estudos';
import { Ficha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'name', rotulo: 'Curso', tipo: 'texto', obrigatorio: true },
  { campo: 'institution', rotulo: 'Instituição (opcional)', tipo: 'texto' },
  { campo: 'starts_on', rotulo: 'Início', tipo: 'data', mais: true }, { campo: 'ends_on', rotulo: 'Término', tipo: 'data', mais: true },
];
export default function TelaCurso() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Ficha<Curso> tabela="courses" id={id} campos={campos} comResponsavel={false} valido={(v) => !v.starts_on || !v.ends_on || String(v.starts_on) <= String(v.ends_on)}
    textos={{ novo: 'Novo curso', editar: 'Curso', este: 'este curso', excluir: 'Excluir curso e disciplinas' }} />;
}
