import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { diaCurto, noFuso } from '@/domain/calendario';
import { reais } from '@/domain/dinheiro';
import { ordenar } from '@/domain/tarefas';
import { inserir } from '@/services/registros';
import { useTarefas, type Tarefa } from '@/services/tarefas';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import type { ItemDeViagem, Viagem } from '@/services/viagens';
import { Botao, Campo, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { Carregar } from '@/ui/editor';
import { Barra, LinhaValor } from '@/ui/financas';
import { Itens, Lista } from '@/ui/itens';
import { LinhaTarefa } from '@/ui/linha-tarefa';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';
import { datasDaViagem } from '@/ui/viagens';

export default function TelaViagem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Carregar<Viagem> key={id} tabela="trips" id={id} sumiu="Esta viagem foi excluída ou deixou de ser compartilhada.">{(v) => <Conteudo v={v} />}</Carregar>;
}

function Conteudo({ v }: { v: Viagem }) {
  const { hoje, fuso } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const itens = useLista<ItemDeViagem>('trip_items', { igual: { trip_id: v.id } });
  const previsto = (itens.dados ?? []).reduce((t, i) => t + i.amount_cents, 0);
  const pai = { campo: 'trip_id', id: v.id };
  const abrir = (i: ItemDeViagem) => router.push({ pathname: '/viagens/item/[id]', params: { id: i.id } });
  const detalhe = (i: ItemDeViagem) => {
    const q = i.starts_at ? noFuso(i.starts_at, fuso) : null;
    const t = [q ? `${diaCurto(q.dia, hoje)}, ${q.hora}` : null, i.location, i.amount_cents ? reais(i.amount_cents) : null, i.details ? i.details.split('\n')[0] : null].filter(Boolean).join(' · ');
    return t ? <Texto v="nota">{t}</Texto> : null;
  };
  return (
    <Tela>
      <Voltar />
      <View>
        <Texto v="titulo">{v.destination}</Texto>
        <Texto cor={cores.suave}>{datasDaViagem(v, hoje)}{v.visibility === 'private' ? ' · só você vê' : ' · dos dois'}</Texto>
      </View>
      {v.lodging || v.transport || v.notes || v.budget_cents || previsto ? (
        <Cartao>
          {v.lodging ? <Texto><Texto v="nota">Hospedagem: </Texto>{v.lodging}</Texto> : null}
          {v.transport ? <Texto><Texto v="nota">Transporte: </Texto>{v.transport}</Texto> : null}
          {v.notes ? <Texto>{v.notes}</Texto> : null}
          {v.budget_cents ? (
            <View style={{ gap: 8 }}>
              <LinhaValor nome="Orçamento" valor={reais(v.budget_cents)} />
              <LinhaValor nome="Somado em reservas e roteiro" valor={reais(previsto)} />
              <Barra parte={previsto / v.budget_cents} cor={previsto > v.budget_cents ? cores.erro : cores.entrada} />
              <Texto v="nota" cor={previsto > v.budget_cents ? cores.erro : cores.suave}>{previsto > v.budget_cents ? `Passou ${reais(previsto - v.budget_cents)} do orçamento.` : `Restam ${reais(v.budget_cents - previsto)}.`}</Texto>
            </View>
          ) : previsto ? <LinhaValor nome="Somado em reservas e roteiro" valor={reais(previsto)} /> : null}
        </Cartao>
      ) : null}
      <Itens<ItemDeViagem> titulo="Reservas" tabela="trip_items" pai={pai} fixos={{ kind: 'booking' }} ordem="starts_at" rotuloNovo="Nova reserva" detalhe={detalhe} onAbrir={abrir} />
      <Itens<ItemDeViagem> titulo="Roteiro" tabela="trip_items" pai={pai} fixos={{ kind: 'itinerary' }} ordem="starts_at" rotuloNovo="Novo passeio" detalhe={detalhe} onAbrir={abrir} />
      <Itens<ItemDeViagem> titulo="Documentos" tabela="trip_items" pai={pai} fixos={{ kind: 'document' }} rotuloNovo="Novo documento" detalhe={detalhe} onAbrir={abrir} />
      <Itens<ItemDeViagem> titulo="Mala" tabela="trip_items" pai={pai} fixos={{ kind: 'packing' }} rotuloNovo="Novo item da mala" />
      <Tarefas v={v} />
      <Botao titulo="Dados da viagem" tipo="discreto" onPress={() => router.push({ pathname: '/viagens/dados/[id]', params: { id: v.id } })} />
    </Tela>
  );
}

function Tarefas({ v }: { v: Viagem }) {
  const c = useTarefas();
  const envio = useEnvio();
  const { cores } = useTema();
  const [novo, setNovo] = useState('');
  const incluir = () => {
    if (novo.trim()) void envio.enviar(async () => { await inserir<Tarefa>('tasks', { title: novo.trim(), trip_id: v.id, visibility: v.visibility === 'private' ? 'private' : 'shared' }); setNovo(''); });
  };
  return (
    <Cartao style={{ gap: 6 }}>
      <Texto v="secao">Tarefas da viagem</Texto>
      <Lista c={{ ...c, dados: c.dados?.filter((t) => t.trip_id === v.id) ?? null }} vazio="Nenhuma tarefa.">{(l) => ordenar(l).map((t) => <LinhaTarefa key={t.id} tarefa={t} />)}</Lista>
      <Campo rotulo="Nova tarefa da viagem" value={novo} onChangeText={setNovo} onSubmitEditing={incluir} returnKeyType="done" submitBehavior="submit" maxLength={200} />
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      {novo.trim() ? <Botao titulo="Incluir tarefa" tipo="discreto" onPress={incluir} ocupado={envio.ocupado} /> : null}
    </Cartao>
  );
}
