import { useLocalSearchParams } from 'expo-router';

import type { Nota } from '@/services/notas';
import { alterar, inserir } from '@/services/registros';
import { Campo } from '@/ui/componentes';
import { Carregar, Editor, usePartilhaInicial, useRascunho, type Partilha } from '@/ui/editor';

const textos = { novo: 'Nova anotação', editar: 'Anotação', este: 'esta anotação', excluir: 'Excluir anotação' };
type Rascunho = Partilha & { title: string; body: string };
const ler = (n: Nota): Rascunho => ({ title: n.title ?? '', body: n.body, visibility: n.visibility, assigned_to: n.assigned_to });

export default function TelaNota() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (id === 'nova') return <Formulario atual={null} />;
  return (
    <Carregar<Nota> key={id} tabela="notes" id={id} sumiu="Esta anotação foi excluída ou deixou de ser compartilhada.">
      {(n) => <Formulario atual={n} />}
    </Carregar>
  );
}

function Formulario({ atual }: { atual: Nota | null }) {
  const rascunho = useRascunho(atual, { title: '', body: '', ...usePartilhaInicial() }, ler);
  const { r, mudar } = rascunho;
  return (
    <Editor tabela="notes" textos={textos} rascunho={rascunho} valido={Boolean(r.title.trim() || r.body.trim())}
      gravar={(base, x) => {
        const v = { ...x, title: x.title.trim() || null };
        return base ? alterar<Nota>('notes', base, v) : inserir<Nota>('notes', { ...v, kind: 'note' });
      }}>
      <Campo rotulo="Título" value={r.title} onChangeText={(title) => mudar({ title })} maxLength={200} />
      <Campo rotulo="Texto" value={r.body} onChangeText={(body) => mudar({ body })} multiline textAlignVertical="top" linhas={6} />
    </Editor>
  );
}
