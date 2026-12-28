import { useLocalSearchParams } from 'expo-router';

import type { Pet } from '@/services/pets';
import { Ficha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'name', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 60 },
  { campo: 'species', rotulo: 'Espécie', tipo: 'categoria', lista: ['Cachorro', 'Gato', 'Ave', 'Peixe', 'Roedor', 'Outro'], obrigatorio: true },
  { campo: 'breed', rotulo: 'Raça (opcional)', tipo: 'texto' },
  { campo: 'born_on', rotulo: 'Nascimento', tipo: 'data' },
  { campo: 'weight_grams', rotulo: 'Peso em kg', tipo: 'numero', escala: 1000, casas: 3, min: 0.001, max: 500 },
  { campo: 'notes', rotulo: 'Observações', tipo: 'longo' },
];
export default function DadosDoPet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Ficha<Pet> tabela="pets" id={id} campos={campos} comResponsavel={false} textos={{ novo: 'Novo pet', editar: 'Dados do pet', este: 'este pet', excluir: 'Excluir pet e cuidados' }} />;
}
