import { useLocalSearchParams } from 'expo-router';

import { HUMORES } from '@/domain/notas';
import type { Nota } from '@/services/notas';
import { useAgora } from '@/services/usar-agora';
import { Ficha, type CampoDef } from '@/ui/ficha';

const campos: CampoDef[] = [
  { campo: 'entry_date', rotulo: 'Dia', tipo: 'data', obrigatorio: true },
  { campo: 'mood', rotulo: 'Como foi o dia', tipo: 'fichas', opcoes: HUMORES },
  { campo: 'title', rotulo: 'Título (opcional)', tipo: 'texto' },
  { campo: 'body', rotulo: 'Texto', tipo: 'longo', obrigatorio: true },
  { campo: 'tags', rotulo: 'Etiquetas', tipo: 'etiquetas' },
];
export default function TelaDiario() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { hoje } = useAgora();
  return <Ficha<Nota> tabela="notes" id={id} campos={campos} padroes={{ kind: 'diary', entry_date: hoje }} semPartilha="Só você lê. O diário não pode ser compartilhado."
    textos={{ novo: 'Hoje', editar: 'Diário', este: 'este registro', excluir: 'Excluir do diário' }} />;
}
