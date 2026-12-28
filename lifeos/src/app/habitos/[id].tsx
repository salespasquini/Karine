import { useLocalSearchParams } from 'expo-router';

import type { Habito } from '@/services/habitos';
import { Arquivar } from '@/ui/arquivar';
import { Ficha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'name', rotulo: 'Hábito', tipo: 'texto', obrigatorio: true },
  { campo: 'weekdays', rotulo: 'Dias', tipo: 'dias' },
  { campo: 'target_count', rotulo: 'Quantas vezes por dia', tipo: 'numero', obrigatorio: true, min: 1, max: 1000 },
  { campo: 'unit', rotulo: 'Unidade (opcional), como copos ou páginas', tipo: 'texto', max: 30 },
  { campo: 'reminder_times', rotulo: 'Horários', tipo: 'horarios', mais: true },
];
export default function TelaHabito() {
  const { id, nome } = useLocalSearchParams<{ id: string; nome?: string }>();
  return <Ficha<Habito> tabela="habits" id={id} campos={campos} comResponsavel={false} padroes={{ name: nome ?? null, weekdays: [0, 1, 2, 3, 4, 5, 6], target_count: 1, reminder_times: [] }}
    textos={{ novo: 'Novo hábito', editar: 'Hábito', este: 'este hábito', excluir: 'Excluir hábito' }} depois={(h) => <Arquivar tabela="habits" registro={h} />} />;
}
