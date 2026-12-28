import { useLocalSearchParams } from 'expo-router';

import { PRIORIDADES } from '@/domain/metas';
import type { ItemDeCompra } from '@/services/compras';
import { FichaFilha, type CampoDef } from '@/ui/ficha';

const CORREDORES = ['Hortifruti', 'Carnes', 'Padaria', 'Laticínios', 'Mercearia', 'Bebidas', 'Limpeza', 'Higiene', 'Congelados', 'Outros'];
const campos: CampoDef[] = [
  { campo: 'name', rotulo: 'Item', tipo: 'texto', obrigatorio: true },
  { campo: 'quantity', rotulo: 'Quantidade', tipo: 'numero', casas: 3, min: 0.001, max: 100000, obrigatorio: true },
  { campo: 'unit', rotulo: 'Unidade (opcional), como kg ou caixa', tipo: 'texto', max: 20 },
  { campo: 'category', rotulo: 'Categoria', tipo: 'categoria', lista: CORREDORES },
  { campo: 'priority', rotulo: 'Prioridade', tipo: 'opcoes', opcoes: PRIORIDADES },
];
export default function TelaItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FichaFilha<ItemDeCompra> tabela="shopping_items" id={id} campos={campos} pai={{ campo: 'list_id', tabela: 'shopping_lists' }} comResponsavel
    textos={{ novo: 'Novo item', editar: 'Item', este: 'este item', excluir: 'Tirar da lista' }} />;
}
