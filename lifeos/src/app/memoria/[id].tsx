import { useLocalSearchParams } from 'expo-router';

import { TIPOS_DE_MEMORIA } from '@/domain/memoria';
import type { Memoria } from '@/services/assistente';
import { Ficha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'content', rotulo: 'O que lembrar', tipo: 'longo', obrigatorio: true, max: 500 },
  { campo: 'category', rotulo: 'Tipo', tipo: 'fichas', fixa: true, opcoes: TIPOS_DE_MEMORIA },
];
export default function TelaMemoria() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Ficha<Memoria> tabela="assistant_memories" id={id} campos={campos} padroes={{ category: 'preference' }} comResponsavel={false}
    textos={{ novo: 'Nova memória', editar: 'Memória', este: 'esta memória', excluir: 'Apagar memória' }} />;
}
