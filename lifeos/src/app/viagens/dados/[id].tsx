import { useLocalSearchParams } from 'expo-router';

import type { Viagem } from '@/services/viagens';
import { Ficha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'destination', rotulo: 'Destino', tipo: 'texto', obrigatorio: true },
  { campo: 'starts_on', rotulo: 'Ida', tipo: 'data' }, { campo: 'ends_on', rotulo: 'Volta', tipo: 'data' },
  { campo: 'aviso', rotulo: '', tipo: 'aviso', texto: 'A volta precisa ser no dia da ida ou depois.', se: (v) => Boolean(v.starts_on && v.ends_on && String(v.ends_on) < String(v.starts_on)) },
  { campo: 'lodging', rotulo: 'Hospedagem (opcional)', tipo: 'texto', max: 500 }, { campo: 'transport', rotulo: 'Transporte (opcional)', tipo: 'texto', max: 500 },
  { campo: 'budget_cents', rotulo: 'Orçamento', tipo: 'valor' },
  { campo: 'notes', rotulo: 'Observações', tipo: 'longo', mais: true },
];
export default function DadosDaViagem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Ficha<Viagem> tabela="trips" id={id} campos={campos} valido={(v) => !v.ends_on || (Boolean(v.starts_on) && String(v.starts_on) <= String(v.ends_on))}
    preparar={(v) => ({ ...v, budget_cents: v.budget_cents || null })}
    textos={{ novo: 'Nova viagem', editar: 'Dados da viagem', este: 'esta viagem', excluir: 'Excluir viagem' }} />;
}
