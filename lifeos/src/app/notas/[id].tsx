import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { escreverLista, lerLista } from '@/domain/notas';
import type { Nota } from '@/services/notas';
import { alterar, inserir } from '@/services/registros';
import { Botao, Campo, Opcoes, Texto } from '@/ui/componentes';
import { Carregar, Editor, usePartilhaInicial, useRascunho, type Partilha } from '@/ui/editor';
import { Marca } from '@/ui/itens';
import { useTema } from '@/ui/tema';

const textos = { novo: 'Nova anotação', editar: 'Anotação', este: 'esta anotação', excluir: 'Excluir anotação' };
const tipos = [{ v: 'note', nome: 'Anotação' }, { v: 'idea', nome: 'Ideia' }, { v: 'list', nome: 'Lista' }] as const;
type Rascunho = Partilha & { kind: 'note' | 'idea' | 'list'; title: string; body: string; tags: string; favorite: boolean };
const ler = (n: Nota): Rascunho => ({
  kind: n.kind === 'diary' ? 'note' : n.kind, title: n.title ?? '', body: n.body, tags: n.tags.join(', '), favorite: n.favorite, visibility: n.visibility, assigned_to: n.assigned_to,
});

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
  const rascunho = useRascunho<Nota, Rascunho>(atual, { kind: 'note', title: '', body: '', tags: '', favorite: false, ...usePartilhaInicial() }, ler);
  const { r, mudar } = rascunho;
  return (
    <Editor tabela="notes" textos={textos} rascunho={rascunho} valido={Boolean(r.title.trim() || r.body.trim())}
      gravar={(base, x) => {
        const v = { ...x, title: x.title.trim() || null, tags: [...new Set(x.tags.split(',').map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean))] };
        return base ? alterar<Nota>('notes', base, v) : inserir<Nota>('notes', v);
      }}>
      <Opcoes rotulo="Tipo" semRotulo valor={r.kind} opcoes={tipos}
        onChange={(kind) => mudar({ kind, body: kind === 'list' ? escreverLista(lerLista(r.body)) : r.kind === 'list' ? lerLista(r.body).map((i) => i.texto).join('\n') : r.body })} />
      <Campo rotulo="Título" value={r.title} onChangeText={(title) => mudar({ title })} maxLength={200} />
      {r.kind === 'list' ? <ItensDaLista corpo={r.body} onChange={(body) => mudar({ body })} />
        : <Campo rotulo="Texto" value={r.body} onChangeText={(body) => mudar({ body })} multiline textAlignVertical="top" linhas={6} />}
      <Campo rotulo="Etiquetas" value={r.tags} onChangeText={(tags) => mudar({ tags })} autoCapitalize="none" placeholder="separe por vírgula" />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Marca rotulo="Favorita" feita={r.favorite} onPress={async () => mudar({ favorite: !r.favorite })} />
        <Texto>Favorita</Texto>
      </View>
    </Editor>
  );
}

function ItensDaLista({ corpo, onChange }: { corpo: string; onChange(c: string): void }) {
  const itens = lerLista(corpo);
  const { cores } = useTema();
  const [novo, setNovo] = useState('');
  const incluir = () => { if (novo.trim()) { onChange(escreverLista([...itens, { texto: novo.trim(), feito: false }])); setNovo(''); } };
  return (
    <View style={{ gap: 4 }}>
      {itens.map((i, n) => (
        <View key={`${n}-${i.texto}`} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Marca rotulo={`Marcar ${i.texto}`} feita={i.feito} onPress={async () => onChange(escreverLista(itens.map((x, m) => (m === n ? { ...x, feito: !x.feito } : x))))} />
          <Texto cor={i.feito ? cores.suave : cores.tinta} style={{ flex: 1, textDecorationLine: i.feito ? 'line-through' : 'none' }}>{i.texto}</Texto>
          <Botao titulo="Tirar" rotulo={`Tirar ${i.texto}`} tipo="discreto" estreito onPress={() => onChange(escreverLista(itens.filter((_, m) => m !== n)))} />
        </View>
      ))}
      <Campo rotulo="Novo item" value={novo} onChangeText={setNovo} onSubmitEditing={incluir} returnKeyType="done" submitBehavior="submit" maxLength={300} />
      {novo.trim() ? <Botao titulo="Incluir item" tipo="discreto" onPress={incluir} /> : null}
    </View>
  );
}
