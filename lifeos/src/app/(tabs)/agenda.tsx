import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import type { SymbolViewProps } from 'expo-symbols';

import { doDia } from '@/domain/agenda';
import { gradeDoMes, inicioDaSemana, somarDias, somarMeses, tituloDoDia, tituloDoMes, type Dia } from '@/domain/calendario';
import { ordenar } from '@/domain/tarefas';
import { useEventos } from '@/services/eventos';
import { usePrazos } from '@/services/prazos';
import { useTarefas } from '@/services/tarefas';
import { useAgora } from '@/services/usar-agora';
import { LinhaDoTempo, LinhaEvento, Mes, usePessoasDe } from '@/ui/calendario';
import { Botao, Cartao, Falha, Icone, Opcoes, Tela, Texto } from '@/ui/componentes';
import { LinhaTarefa } from '@/ui/linha-tarefa';
import { LinhaPrazo } from '@/ui/prazos';
import { useTema } from '@/ui/tema';

const modos = [{ v: 'dia', nome: 'Dia' }, { v: 'semana', nome: 'Semana' }, { v: 'mes', nome: 'Mês' }, { v: 'lista', nome: 'Lista' }] as const;
const filtros = [{ v: 'tudo', nome: 'Tudo' }, { v: 'meus', nome: 'Só meus' }, { v: 'nossos', nome: 'Nossos' }] as const;
type Modo = (typeof modos)[number]['v'];
const DIAS_DA_LISTA = 60;

function periodo(modo: Modo, dia: Dia, hoje: Dia): [Dia, Dia] {
  if (modo === 'dia') return [dia, dia];
  if (modo === 'semana') return [inicioDaSemana(dia), somarDias(inicioDaSemana(dia), 6)];
  if (modo === 'lista') return [hoje, somarDias(hoje, DIAS_DA_LISTA)];
  const g = gradeDoMes(dia);
  return [g[0]![0]!, g[g.length - 1]![6]!];
}

export default function Agenda() {
  const { hoje, fuso } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const pessoasDe = usePessoasDe();
  const [modo, setModo] = useState<Modo>('mes');
  const [filtro, setFiltro] = useState<(typeof filtros)[number]['v']>('tudo');
  const [dia, setDia] = useState(hoje);
  const [de, ate] = periodo(modo, dia, hoje);
  const eventos = useEventos(de, ate, fuso);
  const tarefas = useTarefas();
  const prazos = usePrazos(de, ate, fuso);
  const cabe = (v: string) => filtro === 'tudo' || (filtro === 'meus') === (v === 'private');
  const oc = (eventos.ocorrencias ?? []).filter((o) => cabe(o.evento.visibility));
  const comPrazo = useMemo(() => ordenar((tarefas.dados ?? []).filter((t) => t.due_date)), [tarefas.dados]);
  const tarefasDe = (d: Dia) => comPrazo.filter((t) => t.due_date === d && cabe(t.visibility));

  const prazosDe = (d: Dia) => (prazos.dados ?? []).filter((p) => p.day === d && cabe(p.visibility));

  const andar = (n: 1 | -1) => setDia(modo === 'dia' ? somarDias(dia, n) : modo === 'semana' ? somarDias(dia, 7 * n) : somarMeses(dia, n));
  const titulo = modo === 'dia' ? tituloDoDia(dia, hoje) : modo === 'lista' ? 'Próximos dias'
    : modo === 'semana' ? `${+de.slice(8, 10)}/${de.slice(5, 7)} a ${+ate.slice(8, 10)}/${ate.slice(5, 7)}` : tituloDoMes(dia);
  // Aqui não há seletor de área: só nasce compartilhado se o filtro “Nossos” estiver à vista.
  const area = filtro === 'nossos' ? 'nossa' : 'minha';
  const novo = () => router.push({ pathname: '/compromissos/[id]', params: { id: 'novo', dia: modo === 'lista' ? hoje : dia, area } });

  const secao = (d: Dia, vazio?: string) => {
    const lista = doDia(oc, d);
    const ts = tarefasDe(d);
    const ps = prazosDe(d);
    const nada = !lista.length && !ts.length && !ps.length;
    if (nada && !vazio) return null;
    return (
      <Cartao key={d}>
        <Texto v="secao">{tituloDoDia(d, hoje)}</Texto>
        {lista.map((o) => <LinhaEvento key={o.chave} o={o} />)}
        {ts.map((t) => <LinhaTarefa key={t.id} tarefa={t} />)}
        {ps.map((p) => <LinhaPrazo key={`${p.kind}${p.record_id}`} p={p} />)}
        {nada ? <Texto cor={cores.suave}>{vazio}</Texto> : null}
      </Cartao>
    );
  };
  const intervalo = (n: number) => Array.from({ length: n }, (_, i) => somarDias(de, i));
  const diaTodo = doDia(oc, dia).filter((o) => o.evento.all_day);
  const lista = modo === 'lista' ? intervalo(DIAS_DA_LISTA + 1).map((d) => secao(d)).filter(Boolean) : [];
  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Texto v="titulo" style={{ flex: 1 }}>Agenda</Texto>
        <BotaoIcone rotulo="Novo compromisso" nome={{ ios: 'plus', android: 'add', web: 'add' }} onPress={novo} cheio />
      </View>
      <Opcoes rotulo="Visualização" semRotulo valor={modo} opcoes={modos} onChange={(v) => setModo(v)} />
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: -8 }}>
        <Texto v="secao" style={{ flex: 1 }}>{titulo}</Texto>
        {modo === 'lista' ? null : (
          <>
            {dia !== hoje ? <Botao titulo="Hoje" tipo="discreto" onPress={() => setDia(hoje)} /> : null}
            <BotaoIcone rotulo="Anterior" nome={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} onPress={() => andar(-1)} />
            <BotaoIcone rotulo="Próximo" nome={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} onPress={() => andar(1)} />
          </>
        )}
      </View>
      {eventos.erro || tarefas.erro || prazos.erro ? <Falha texto={(eventos.erro ?? tarefas.erro ?? prazos.erro)!} tentar={() => { eventos.recarregar(); tarefas.recarregar(); prazos.recarregar(); }} /> : null}
      {modo === 'mes' ? (
        <Cartao style={{ paddingHorizontal: 8 }}>
          <Mes dia={dia} hoje={hoje} onChange={setDia} marcas={(d) => [
            ...doDia(oc, d).map((o) => ({ chave: o.chave, pessoa: pessoasDe(o.evento)[0]! })),
            ...tarefasDe(d).filter((t) => !t.completed_at).map((t) => ({ chave: t.id, pessoa: pessoasDe(t)[0]! })),
            ...prazosDe(d).map((p) => ({ chave: `${p.kind}${p.record_id}`, pessoa: pessoasDe(p)[0]! })),
          ]} />
        </Cartao>
      ) : null}
      {!eventos.ocorrencias && !eventos.erro ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /> : null}
      {eventos.ocorrencias ? (
        <>
          {modo === 'mes' ? secao(dia, 'Nada marcado neste dia.') : null}
          {modo === 'semana' ? intervalo(7).map((d) => secao(d, 'Livre')) : null}
          {modo === 'dia' ? (
            <>
              {diaTodo.length || tarefasDe(dia).length || prazosDe(dia).length ? (
                <Cartao>
                  {diaTodo.map((o) => <LinhaEvento key={o.chave} o={o} />)}
                  {tarefasDe(dia).map((t) => <LinhaTarefa key={t.id} tarefa={t} />)}
                  {prazosDe(dia).map((p) => <LinhaPrazo key={`${p.kind}${p.record_id}`} p={p} />)}
                </Cartao>
              ) : null}
              <Cartao><LinhaDoTempo dia={dia} ocorrencias={oc} area={area} /></Cartao>
            </>
          ) : null}
          {modo === 'lista' ? (lista.length ? lista : <Texto cor={cores.suave}>Nada marcado nos próximos {DIAS_DA_LISTA} dias.</Texto>) : null}
        </>
      ) : null}
      <Opcoes rotulo="Mostrar" semRotulo valor={filtro} opcoes={filtros} onChange={(v) => setFiltro(v)} />
    </Tela>
  );
}

function BotaoIcone({ rotulo, nome, onPress, cheio }: { rotulo: string; nome: SymbolViewProps['name']; onPress(): void; cheio?: boolean }) {
  const { cores } = useTema();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={onPress}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1, backgroundColor: cheio ? cores.acao : 'transparent' })}>
      <Icone nome={nome} cor={cheio ? cores.sobreAcao : cores.tinta} tamanho={20} />
    </Pressable>
  );
}
