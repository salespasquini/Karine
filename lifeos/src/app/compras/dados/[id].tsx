import { useLocalSearchParams } from 'expo-router';

import { TIPOS_DE_LISTA, type ListaDeCompras } from '@/services/compras';
import { Ficha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'name', rotulo: 'Nome da lista', tipo: 'texto', obrigatorio: true, max: 80 },
  { campo: 'category', rotulo: 'Tipo', tipo: 'fichas', fixa: true, opcoes: TIPOS_DE_LISTA },
];
export default function DadosDaLista() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Ficha<ListaDeCompras> tabela="shopping_lists" id={id} campos={campos} padroes={{ category: 'market' }} comResponsavel={false}
    textos={{ novo: 'Nova lista', editar: 'Dados da lista', este: 'esta lista', excluir: 'Excluir lista' }} />;
}
