import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { COMODOS, SERVICOS } from '@/domain/casa';
import { diaExiste, type Dia } from '@/domain/calendario';
import { lerRegra, primeiroDia } from '@/domain/recorrencia';
import type { Prioridade } from '@/domain/tarefas';
import { alterar, excluir, inserir } from '@/services/registros';
import { listarEtapas, TABELA_TAREFAS, type Tarefa } from '@/services/tarefas';
import { useAgora } from '@/services/usar-agora';
import { useConsulta } from '@/services/usar-consulta';
import { CampoOpcional, EscolhaCategoria, EscolhaRepeticao, MaisOpcoes } from '@/ui/campos';
import { Botao, Campo, Cartao, Falha, Opcoes, Texto } from '@/ui/componentes';
import { Carregar, Editor, usePartilhaInicial, useRascunho, type Partilha } from '@/ui/editor';
import { Marcador } from '@/ui/linha-tarefa';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const textos = { novo: 'Nova tarefa', editar: 'Tarefa', este: 'esta tarefa', excluir: 'Excluir tarefa' };
const prioridades = [{ v: 'low', nome: 'Baixa' }, { v: 'medium', nome: 'Média' }, { v: 'high', nome: 'Alta' }] as const;

type Rascunho = Partilha & {
  title: string; description: string; category: string | null; due_date: Dia | null; due_time: string | null; priority: Prioridade; recurrence_rule: string | null; room: string | null;
};
const ler = (t: Tarefa): Rascunho => ({
  title: t.title, description: t.description ?? '', category: t.category, due_date: t.due_date, due_time: t.due_time?.slice(0, 5) ?? null,
  priority: t.priority, recurrence_rule: t.recurrence_rule, room: t.room, visibility: t.visibility, assigned_to: t.assigned_to,
});

export default function TelaTarefa() {
  const { id, dia, comodo } = useLocalSearchParams<{ id: string; dia?: string; comodo?: string }>();
  if (id === 'nova') return <Formulario atual={null} dia={dia && diaExiste(dia) ? dia : null} comodo={comodo ?? null} />;
  return (
    <Carregar<Tarefa> key={id} tabela="tasks" id={id} sumiu="Esta tarefa foi excluída ou deixou de ser compartilhada.">
      {(t) => <Formulario atual={t} dia={null} comodo={null} />}
    </Carregar>
  );
}

function Formulario({ atual, dia, comodo }: { atual: Tarefa | null; dia: Dia | null; comodo: string | null }) {
  const { hoje } = useAgora();
  const partilha = usePartilhaInicial();
  const rascunho = useRascunho<Tarefa, Rascunho>(atual, {
    title: '', description: '', category: null, due_date: dia, due_time: null, priority: 'medium', recurrence_rule: null, room: comodo, ...partilha,
  }, ler);
  const { r, mudar } = rascunho;
  const regra = lerRegra(r.recurrence_rule);
  return (
    <Editor tabela="tasks" textos={textos} rascunho={rascunho}
      valido={Boolean(r.title.trim()) && !(regra?.ate && r.due_date && regra.ate < r.due_date)}
      gravar={(base, x) => {
        const v = {
          ...x, title: x.title.trim(), description: x.description.trim() || null,
          due_date: regra && x.due_date ? primeiroDia(x.due_date, regra) : x.due_date,
        };
        return base ? alterar<Tarefa>('tasks', base, v) : inserir<Tarefa>('tasks', v);
      }}
      depois={atual ? <Etapas tarefa={atual} /> : null}>
      <Campo rotulo="Título" value={r.title} onChangeText={(title) => mudar({ title })} maxLength={200} />
      {/* Sem prazo não há repetição nem horário: as três coisas andam juntas. */}
      <CampoOpcional rotulo="Prazo" tipo="data" valor={r.due_date} padrao={hoje}
        onChange={(d) => mudar(d ? { due_date: d } : { due_date: null, due_time: null, recurrence_rule: null })} />
      {r.due_date ? <CampoOpcional rotulo="Horário" tipo="hora" valor={r.due_time} padrao="09:00" onChange={(due_time) => mudar({ due_time })} /> : null}
      <Opcoes rotulo="Prioridade" valor={r.priority} opcoes={prioridades} onChange={(priority) => mudar({ priority })} />
      <MaisOpcoes aberto={Boolean(r.description || r.category || r.recurrence_rule || r.room)}>
        {r.due_date
          ? <EscolhaRepeticao valor={r.recurrence_rule} inicio={r.due_date} onChange={(x) => mudar({ recurrence_rule: x })} />
          : <Texto v="nota">Para repetir a tarefa, defina um prazo.</Texto>}
        <EscolhaCategoria rotulo="Cômodo da casa" valor={r.room} lista={COMODOS} onChange={(room) => mudar({ room })} />
        <EscolhaCategoria valor={r.category} lista={r.room ? SERVICOS : undefined} onChange={(category) => mudar({ category })} />
        <Campo rotulo="Descrição" value={r.description} onChangeText={(description) => mudar({ description })} multiline textAlignVertical="top" linhas={3} />
      </MaisOpcoes>
      {atual ? null : <Texto v="nota">Depois de salvar, abra a tarefa para dividi-la em etapas.</Texto>}
    </Editor>
  );
}

function Etapas({ tarefa }: { tarefa: Tarefa }) {
  const { cores } = useTema();
  const buscar = useCallback(() => listarEtapas(tarefa.id), [tarefa.id]);
  const { dados, erro, recarregar } = useConsulta(buscar, TABELA_TAREFAS);
  const envio = useEnvio();
  const [nova, setNova] = useState('');
  const incluir = () => {
    if (!nova.trim() || !dados) return;
    void envio.enviar(async () => {
      await inserir<Tarefa & { position: number }>('tasks', { parent_id: tarefa.id, title: nova.trim(), position: dados.length });
      setNova('');
    });
  };
  return (
    <Cartao>
      <Texto v="secao">Etapas</Texto>
      {erro && !dados ? <Falha texto={erro} tentar={recarregar} /> : null}
      {dados?.map((e) => (
        <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Marcador tarefa={e} />
          <Texto cor={e.completed_at ? cores.suave : cores.tinta} style={{ flex: 1, textDecorationLine: e.completed_at ? 'line-through' : 'none' }}>{e.title}</Texto>
          <Botao titulo="Remover" tipo="discreto" desligado={envio.ocupado} onPress={() => void envio.enviar(() => excluir('tasks', e.id))} />
        </View>
      ))}
      <Campo rotulo="Nova etapa" value={nova} onChangeText={setNova} onSubmitEditing={incluir} returnKeyType="done" submitBehavior="submit" maxLength={200} />
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      {nova.trim() ? <Botao titulo="Incluir etapa" tipo="discreto" onPress={incluir} ocupado={envio.ocupado} /> : null}
    </Cartao>
  );
}
