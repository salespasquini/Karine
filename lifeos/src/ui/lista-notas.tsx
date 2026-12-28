import { useRouter } from 'expo-router';

import { quando } from '@/domain/datas';
import { lerLista } from '@/domain/notas';
import { useEspaco } from '@/services/espaco';
import { useNotas, type Nota } from '@/services/notas';
import { useConta } from '@/services/sessao';
import { Linha } from './componentes';
import { Lista } from './itens';

const tipos = { note: null, idea: 'ideia', list: 'lista', diary: 'diário' } as const;

export function LinhaNota({ n }: { n: Nota }) {
  const { nomes } = useEspaco();
  const { preferencias } = useConta();
  const router = useRouter();
  const data = quando(n.updated_at, new Date(), preferencias.timezone);
  const quem = n.updated_by ?? n.created_by;
  const itens = n.kind === 'list' ? lerLista(n.body) : [];
  const detalhe = [n.visibility === 'private' ? data : `${(quem && nomes[quem]) || 'Conta removida'}, ${data}`, tipos[n.kind],
    itens.length ? `${itens.filter((i) => i.feito).length} de ${itens.length}` : null, n.favorite ? 'favorita' : null, ...n.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ');
  return <Linha titulo={n.title || itens[0]?.texto || n.body.split('\n')[0] || 'Sem título'} detalhe={detalhe} onPress={() => router.push({ pathname: '/notas/[id]', params: { id: n.id } })} />;
}

/** Cartão da tela inicial. */
export function ListaNotas({ limite }: { limite: number }) {
  const { area, dados: espaco } = useEspaco();
  const c = useNotas(area);
  const vazio = area === 'minha' ? 'Nenhuma anotação só sua ainda.' : espaco?.espaco ? 'Nada compartilhado ainda.' : 'Crie o Nosso Espaço para compartilhar anotações.';
  return <Lista c={c} vazio={vazio}>{(l) => l.slice(0, limite).map((n) => <LinhaNota key={n.id} n={n} />)}</Lista>;
}
