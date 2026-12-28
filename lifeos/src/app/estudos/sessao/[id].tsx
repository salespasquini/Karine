import { useLocalSearchParams } from 'expo-router';

import type { Sessao } from '@/services/estudos';
import { FichaFilha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'starts_at', rotulo: 'Quando', tipo: 'momento', obrigatorio: true },
  { campo: 'duration_minutes', rotulo: 'Duração em minutos', tipo: 'numero', min: 1, max: 1440, obrigatorio: true },
  { campo: 'topic', rotulo: 'Assunto (opcional)', tipo: 'texto' },
  { campo: 'difficulty', rotulo: 'Dificuldade sentida, de 1 a 5 (opcional)', tipo: 'numero', min: 1, max: 5, mais: true },
];
export default function TelaSessao() {
  const { id, disciplina, feita } = useLocalSearchParams<{ id: string; disciplina?: string; feita?: string }>();
  return <FichaFilha<Sessao> tabela="study_sessions" id={id} campos={campos} pai={{ campo: 'subject_id', tabela: 'subjects', id: disciplina }}
    padroes={{ starts_at: new Date().toISOString(), duration_minutes: 50, ...(feita ? { completed_at: new Date().toISOString() } : {}) }}
    textos={{ novo: feita ? 'Registrar estudo' : 'Planejar estudo', editar: 'Sessão de estudo', este: 'esta sessão', excluir: 'Excluir sessão' }} />;
}
