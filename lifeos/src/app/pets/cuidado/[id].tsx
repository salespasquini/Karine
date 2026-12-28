import { useLocalSearchParams } from 'expo-router';

import { TIPOS_DE_CUIDADO, type Cuidado } from '@/services/pets';
import { FichaFilha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'kind', rotulo: 'Tipo', tipo: 'fichas', fixa: true, opcoes: TIPOS_DE_CUIDADO },
  { campo: 'title', rotulo: 'Título', tipo: 'texto', obrigatorio: true },
  { campo: 'due_at', rotulo: 'Quando', tipo: 'momento' },
  { campo: 'dosage', rotulo: 'Dose prescrita', tipo: 'texto', se: (v) => v.kind === 'medication' || v.kind === 'deworming' },
  { campo: 'recurrence_rule', rotulo: 'Repetir', tipo: 'repeticao', base: 'due_at' },
  { campo: 'notes', rotulo: 'Observações', tipo: 'longo', mais: true },
];
export default function TelaCuidado() {
  const { id, pet } = useLocalSearchParams<{ id: string; pet?: string }>();
  return <FichaFilha<Cuidado> tabela="pet_care_records" id={id} campos={campos} padroes={{ kind: 'vaccine' }} pai={{ campo: 'pet_id', tabela: 'pets', id: pet }} comResponsavel
    preparar={(v) => ({ ...v, recurrence_rule: v.due_at ? v.recurrence_rule : null })}
    textos={{ novo: 'Novo cuidado', editar: 'Cuidado', este: 'este cuidado', excluir: 'Excluir cuidado' }} />;
}
