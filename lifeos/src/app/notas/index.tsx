import { useRouter } from 'expo-router';
import { useState } from 'react';

import { combina } from '@/domain/notas';
import { useEspaco } from '@/services/espaco';
import { useNotas } from '@/services/notas';
import { Fichas } from '@/ui/campos';
import { Botao, Campo, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { Lista } from '@/ui/itens';
import { LinhaNota } from '@/ui/lista-notas';

const tipos = [{ v: 'note', nome: 'Anotações' }, { v: 'idea', nome: 'Ideias' }, { v: 'list', nome: 'Listas' }, { v: 'favoritas', nome: 'Favoritas' }] as const;

export default function Notas() {
  const { area, dados: espaco } = useEspaco();
  const router = useRouter();
  const c = useNotas(area);
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState<(typeof tipos)[number]['v'] | null>(null);
  const [etiqueta, setEtiqueta] = useState<string | null>(null);
  const etiquetas = [...new Set(c.dados?.flatMap((n) => n.tags) ?? [])].sort();
  const lista = c.dados?.filter((n) => (!tipo || (tipo === 'favoritas' ? n.favorite : n.kind === tipo)) && (!etiqueta || n.tags.includes(etiqueta)) && combina(n, busca)) ?? null;
  const filtrando = Boolean(busca.trim() || tipo || etiqueta);
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Anotações</Texto>
      <TrocaArea />
      {c.dados?.length ? (
        <>
          <Campo rotulo="Pesquisar" value={busca} onChangeText={setBusca} autoCorrect={false} clearButtonMode="while-editing" />
          <Fichas rotulo="Mostrar" valor={tipo} opcoes={tipos} onChange={(t) => setTipo(t)} />
          {etiquetas.length ? <Fichas rotulo="Etiquetas" valor={etiqueta} opcoes={etiquetas.map((e) => ({ v: e, nome: `#${e}` }))} onChange={setEtiqueta} /> : null}
        </>
      ) : null}
      <Cartao>
        <Lista c={{ ...c, dados: lista }} vazio={filtrando ? 'Nada encontrado com esses filtros.' : area === 'minha' ? 'Nenhuma anotação só sua ainda.' : espaco?.espaco ? 'Nada compartilhado ainda.' : 'Crie o Nosso Espaço para compartilhar anotações.'}>
          {(l) => l.map((n) => <LinhaNota key={n.id} n={n} />)}
        </Lista>
      </Cartao>
      <Botao titulo="Nova anotação" onPress={() => router.push('/notas/nova')} />
    </Tela>
  );
}
