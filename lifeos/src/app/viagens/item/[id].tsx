import { useLocalSearchParams } from 'expo-router';

import type { ItemDeViagem } from '@/services/viagens';
import { FichaFilha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'title', rotulo: 'Título', tipo: 'texto', obrigatorio: true },
  { campo: 'kind', rotulo: 'Parte da viagem', tipo: 'fichas', fixa: true, opcoes: [{ v: 'booking', nome: 'Reserva' }, { v: 'itinerary', nome: 'Roteiro' }, { v: 'document', nome: 'Documento' }, { v: 'packing', nome: 'Mala' }] },
  { campo: 'starts_at', rotulo: 'Quando', tipo: 'momento', se: (v) => v.kind === 'booking' || v.kind === 'itinerary' },
  { campo: 'location', rotulo: 'Local', tipo: 'texto', se: (v) => v.kind === 'booking' || v.kind === 'itinerary' },
  { campo: 'amount_cents', rotulo: 'Valor', tipo: 'valor', se: (v) => v.kind === 'booking' || v.kind === 'itinerary' },
  { campo: 'details', rotulo: 'Detalhes, como código da reserva', tipo: 'longo' },
];
export default function TelaItemDeViagem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FichaFilha<ItemDeViagem> tabela="trip_items" id={id} campos={campos} padroes={{ amount_cents: 0 }} pai={{ campo: 'trip_id', tabela: 'trips' }} comResponsavel
    textos={{ novo: 'Novo item', editar: 'Item da viagem', este: 'este item', excluir: 'Excluir item' }} />;
}
