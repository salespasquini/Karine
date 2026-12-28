import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { PRIORIDADES } from '@/domain/metas';
import type { ItemDeCompra } from '@/services/compras';
import { buscar } from '@/services/registros';
import { useConsulta } from '@/services/usar-consulta';
import { Tela, Texto, Voltar } from '@/ui/componentes';
import { Ficha, type CampoDef } from '@/ui/ficha';

const CORREDORES = ['Hortifruti', 'Carnes', 'Padaria', 'Laticínios', 'Mercearia', 'Bebidas', 'Limpeza', 'Higiene', 'Congelados', 'Outros'];
const campos: CampoDef[] = [
  { campo: 'name', rotulo: 'Item', tipo: 'texto', obrigatorio: true },
  { campo: 'quantity', rotulo: 'Quantidade', tipo: 'numero', casas: 3, min: 0.001, max: 100000, obrigatorio: true },
  { campo: 'unit', rotulo: 'Unidade (opcional), como kg ou caixa', tipo: 'texto', max: 20 },
  { campo: 'category', rotulo: 'Categoria', tipo: 'categoria', lista: CORREDORES },
  { campo: 'priority', rotulo: 'Prioridade', tipo: 'opcoes', opcoes: PRIORIDADES },
];
const TABELAS = ['shopping_items'] as const;
export default function TelaItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados } = useConsulta(useCallback(async () => ({ i: await buscar<ItemDeCompra>('shopping_items', id) }), [id]), TABELAS);
  if (!dados?.i) return <Tela><Voltar />{dados ? <Texto>Este item não está mais na lista.</Texto> : null}</Tela>;
  return <Ficha<ItemDeCompra> tabela="shopping_items" id={id} campos={campos} pai={{ campo: 'list_id', id: dados.i.list_id, visibility: dados.i.visibility }} comResponsavel
    textos={{ novo: 'Novo item', editar: 'Item', este: 'este item', excluir: 'Tirar da lista' }} />;
}
