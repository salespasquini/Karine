import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { mensagemDeErro } from '@/domain/erros';
import { agrupar, ordenar } from '@/domain/tarefas';
import { tituloDoDia, tituloDoMes, somarMeses } from '@/domain/calendario';
import { useEspaco } from '@/services/espaco';
import { alterar, inserir } from '@/services/registros';
import { concluir, reabrir, useTarefas, type Situacao, type Tarefa, type TarefaComEtapas } from '@/services/tarefas';
import { useAgora } from '@/services/usar-agora';
import { Mes, usePessoasDe } from '@/ui/calendario';
import { Botao, Campo, Cartao, Falha, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { avisarErro } from '@/ui/confirmar';
import { usePartilhaInicial } from '@/ui/editor';
import { LinhaTarefa } from '@/ui/linha-tarefa';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const modos = [{ v: 'lista', nome: 'Lista' }, { v: 'quadro', nome: 'Quadro' }, { v: 'calendario', nome: 'Calendário' }] as const;

export default function Tarefas() {
  const { area, eu } = useEspaco();
  const { cores } = useTema();
  const router = useRouter();
  const [modo, setModo] = useState<(typeof modos)[number]['v']>('lista');
  const { dados, erro, recarregar } = useTarefas();
  // “Minha área” junta o que é só meu e o que ficou comigo no espaço do casal.
  const lista = dados?.filter((t) => (area === 'nossa' ? t.visibility !== 'private' : t.visibility === 'private' || t.assigned_to === eu.id));
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Tarefas</Texto>
      <TrocaArea />
      <Rapida />
      <Opcoes rotulo="Visualização" semRotulo valor={modo} opcoes={modos} onChange={(v) => setModo(v)} />
      {erro ? <Falha texto={erro} tentar={recarregar} /> : null}
      {!lista && !erro ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /> : null}
      {lista ? (modo === 'lista' ? <Lista tarefas={lista} /> : modo === 'quadro' ? <Quadro tarefas={lista} /> : <Calendario tarefas={lista} />) : null}
      <Botao titulo="Nova tarefa com detalhes" tipo="discreto" onPress={() => router.push('/tarefas/nova')} />
    </Tela>
  );
}

function Rapida() {
  const partilha = usePartilhaInicial();
  const { cores } = useTema();
  const envio = useEnvio();
  const [titulo, setTitulo] = useState('');
  const incluir = () => {
    if (titulo.trim()) void envio.enviar(async () => { await inserir<Tarefa>('tasks', { title: titulo.trim(), ...partilha }); setTitulo(''); });
  };
  return (
    <View style={{ gap: 8 }}>
      <Campo rotulo="Nova tarefa" value={titulo} onChangeText={setTitulo} onSubmitEditing={incluir} returnKeyType="done" submitBehavior="submit" maxLength={200} />
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      {titulo.trim() ? <Botao titulo="Incluir tarefa" onPress={incluir} ocupado={envio.ocupado} /> : null}
    </View>
  );
}

function Lista({ tarefas }: { tarefas: TarefaComEtapas[] }) {
  const { hoje } = useAgora();
  const { cores } = useTema();
  const [verFeitas, setVerFeitas] = useState(false);
  const grupos = agrupar(tarefas, hoje);
  if (!grupos.length) return <Texto cor={cores.suave}>Nenhuma tarefa por aqui.</Texto>;
  return grupos.map((g) => {
    const fechado = g.nome === 'Concluídas' && !verFeitas;
    if (fechado) return <Botao key={g.nome} titulo={`Ver concluídas (${g.tarefas.length})`} tipo="discreto" onPress={() => setVerFeitas(true)} />;
    return (
      <Cartao key={g.nome} style={{ gap: 6 }}>
        <Texto v="secao">{g.nome}</Texto>
        {g.tarefas.map((t) => <LinhaTarefa key={t.id} tarefa={t} />)}
      </Cartao>
    );
  });
}

const colunas: { v: Situacao; nome: string }[] = [{ v: 'todo', nome: 'A fazer' }, { v: 'doing', nome: 'Fazendo' }, { v: 'done', nome: 'Feito' }];

function Quadro({ tarefas }: { tarefas: TarefaComEtapas[] }) {
  const { hoje } = useAgora();
  const { cores } = useTema();
  const [movendo, setMovendo] = useState<string | null>(null);
  const mover = async (t: Tarefa, para: Situacao) => {
    setMovendo(t.id);
    try {
      if (para === 'done') await concluir(t, hoje);
      else if (t.status === 'done' && para === 'todo') await reabrir(t);
      else await alterar<Tarefa>('tasks', t, { status: para });
    } catch (e) { avisarErro(mensagemDeErro(e)); } finally { setMovendo(null); }
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -22 }} contentContainerStyle={{ paddingHorizontal: 22, gap: 12, alignItems: 'flex-start' }}>
      {colunas.map((c) => {
        const destas = ordenar(tarefas.filter((t) => t.status === c.v));
        return (
          <Cartao key={c.v} style={{ width: 286, gap: 10 }}>
            <Texto v="secao">{c.nome} ({destas.length})</Texto>
            {destas.length ? null : <Texto cor={cores.suave}>Nada aqui.</Texto>}
            {destas.map((t) => (
              <View key={t.id} style={{ borderTopWidth: 1, borderColor: cores.linha, paddingTop: 8 }}>
                <LinhaTarefa tarefa={t} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: 12 }}>
                  {colunas.filter((x) => x.v !== c.v && !(c.v === 'done' && x.v === 'doing')).map((x) => (
                    <Botao key={x.v} titulo={x.nome} rotulo={`Mover ${t.title} para ${x.nome}`} tipo="discreto" desligado={movendo === t.id} onPress={() => void mover(t, x.v)} />
                  ))}
                </View>
              </View>
            ))}
          </Cartao>
        );
      })}
    </ScrollView>
  );
}

function Calendario({ tarefas }: { tarefas: TarefaComEtapas[] }) {
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const pessoasDe = usePessoasDe();
  const [dia, setDia] = useState(hoje);
  const de = (d: string) => ordenar(tarefas.filter((t) => t.due_date === d));
  return (
    <>
      <Cartao style={{ paddingHorizontal: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Texto v="secao" style={{ flex: 1, paddingLeft: 12 }}>{tituloDoMes(dia)}</Texto>
          <Botao titulo="‹" rotulo="Mês anterior" tipo="discreto" onPress={() => setDia(somarMeses(dia, -1))} />
          <Botao titulo="›" rotulo="Próximo mês" tipo="discreto" onPress={() => setDia(somarMeses(dia, 1))} />
        </View>
        <Mes dia={dia} hoje={hoje} onChange={setDia} marcas={(d) => de(d).filter((t) => !t.completed_at).map((t) => ({ chave: t.id, pessoa: pessoasDe(t)[0]! }))} />
      </Cartao>
      <Cartao style={{ gap: 6 }}>
        <Texto v="secao">{tituloDoDia(dia, hoje)}</Texto>
        {de(dia).length ? de(dia).map((t) => <LinhaTarefa key={t.id} tarefa={t} />) : <Texto cor={cores.suave}>Nenhuma tarefa neste dia.</Texto>}
        <Botao titulo="Nova tarefa neste dia" tipo="discreto" onPress={() => router.push({ pathname: '/tarefas/[id]', params: { id: 'nova', dia } })} />
      </Cartao>
    </>
  );
}
