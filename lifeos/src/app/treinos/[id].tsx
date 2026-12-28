import { useLocalSearchParams } from 'expo-router';

import type { Treino } from '@/services/corpo';
import { Ficha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'modality', rotulo: 'Modalidade', tipo: 'categoria', obrigatorio: true, lista: ['Musculação', 'Corrida', 'Caminhada', 'Bicicleta', 'Pilates', 'Yoga', 'Natação', 'Dança', 'Funcional'] },
  { campo: 'starts_at', rotulo: 'Quando', tipo: 'momento', obrigatorio: true },
  { campo: 'duration_minutes', rotulo: 'Duração em minutos', tipo: 'numero', min: 1, max: 1440 },
  { campo: 'exercises', rotulo: 'Exercícios', tipo: 'itens' },
  { campo: 'notes', rotulo: 'Observações', tipo: 'longo', mais: true },
];
export default function TelaTreino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Ficha<Treino> tabela="workouts" id={id} campos={campos} comResponsavel={false} padroes={{ starts_at: new Date().toISOString(), exercises: [] }}
    textos={{ novo: 'Novo treino', editar: 'Treino', este: 'este treino', excluir: 'Excluir treino' }} />;
}
