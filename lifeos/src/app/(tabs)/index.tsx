import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { doDia } from '@/domain/agenda';
import { somarDias } from '@/domain/calendario';
import { diaPorExtenso, saudacao } from '@/domain/datas';
import { cartoesDe, nomeDoCartao } from '@/domain/painel';
import { primeiroNome } from '@/domain/pessoa';
import { ordenar } from '@/domain/tarefas';
import { useEspaco } from '@/services/espaco';
import { useNovidades } from '@/services/avisos';
import { useEventos } from '@/services/eventos';
import { usePrazos } from '@/services/prazos';
import { useConta } from '@/services/sessao';
import { useTarefas, type TarefaComEtapas } from '@/services/tarefas';
import { useAgora } from '@/services/usar-agora';
import { LinhaEvento } from '@/ui/calendario';
import { Avatar, Botao, Cartao, Falha, Icone, Linha, Tela, Texto } from '@/ui/componentes';
import { Historico, TrocaArea } from '@/ui/compartilhado';
import { LinhaTarefa } from '@/ui/linha-tarefa';
import { ListasDeCompras } from '@/ui/compras';
import { HabitosDeHoje } from '@/ui/habitos';
import { ProgressoDasMetas } from '@/ui/metas';
import { LinhaPrazo, ProximosPrazos } from '@/ui/prazos';
import { ProximasViagens } from '@/ui/viagens';
import { ProximasContas } from '@/ui/financas';
import { ListaNotas } from '@/ui/lista-notas';
import { useTema } from '@/ui/tema';

const JANELA = 14;
const VAZIO_ATIVIDADE = 'Quando algo for compartilhado, as mudanças aparecem aqui.';

export default function Inicio() {
  const { perfil, preferencias } = useConta();
  const { area, dados, eu, par } = useEspaco();
  const { cores } = useTema();
  const { agora, fuso } = useAgora();
  const router = useRouter();
  const semEspaco = area === 'nossa' && dados !== null && !dados.espaco;
  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Texto cor={cores.suave}>{diaPorExtenso(agora, fuso)}</Texto>
          <Texto v="titulo">{saudacao(agora, fuso)}, {primeiroNome(perfil.display_name)}</Texto>
        </View>
        <Sino />
        <Avatar pessoa={perfil} />
      </View>
      <TrocaArea />
      {semEspaco ? (
        <Cartao>
          <Texto v="secao">Um lugar para vocês dois</Texto>
          <Texto cor={cores.suave}>Crie o espaço e convide, ou use o código que você recebeu.</Texto>
          <Botao titulo="Começar" onPress={() => router.push('/espaco')} />
        </Cartao>
      ) : (
        <>
          {area === 'minha' ? <ConvitePendente /> : dados?.espaco ? (
            <Cartao>
              <Linha titulo={dados.espaco.name} detalhe={par ? `${primeiroNome(eu.display_name)} e ${primeiroNome(par.display_name)}` : 'Convide a outra pessoa'}
                icone={{ ios: 'person.2', android: 'group', web: 'group' }} onPress={() => router.push('/espaco')} />
            </Cartao>
          ) : null}
          <Cartoes key={area} ids={cartoesDe(area, preferencias.home_cards)} />
          <Botao titulo="Personalizar tela inicial" tipo="discreto" onPress={() => router.push('/personalizar')} />
        </>
      )}
    </Tela>
  );
}

function Sino() {
  const { cores } = useTema();
  const router = useRouter();
  const novos = useNovidades().dados?.filter((n) => !n.read_at).length ?? 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={novos ? `Avisos, ${novos} ${novos === 1 ? 'novo' : 'novos'}` : 'Avisos'} onPress={() => router.push('/avisos')}
      style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Icone nome={{ ios: 'bell', android: 'notifications', web: 'notifications' }} cor={cores.tinta} tamanho={24} />
      {novos ? <View style={{ position: 'absolute', top: 8, right: 9, width: 10, height: 10, borderRadius: 5, backgroundColor: cores.foco, borderWidth: 2, borderColor: cores.fundo }} /> : null}
    </Pressable>
  );
}

function ConvitePendente() {
  const { codigoConvite } = useConta();
  const { dados } = useEspaco();
  const router = useRouter();
  if (!codigoConvite || !dados || dados.espaco) return null;
  return (
    <Cartao>
      <Linha titulo="Você tem um convite" detalhe="Veja quem convidou e decida" icone={{ ios: 'envelope', android: 'mail', web: 'mail' }}
        onPress={() => router.push('/espaco')} />
    </Cartao>
  );
}

const atalhos: { nome: string; href: Href; icone: Parameters<typeof Icone>[0]['nome'] }[] = [
  { nome: 'Compromisso', href: '/compromissos/novo', icone: { ios: 'calendar.badge.plus', android: 'event', web: 'event' } },
  { nome: 'Tarefa', href: '/tarefas/nova', icone: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' } },
  { nome: 'Anotação', href: '/notas/nova', icone: { ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' } },
];

function Cartoes({ ids }: { ids: string[] }) {
  const { area, dados, eu, par } = useEspaco();
  const { cores } = useTema();
  const { agora, hoje, fuso } = useAgora();
  const router = useRouter();
  const eventos = useEventos(hoje, somarDias(hoje, JANELA), fuso);
  const tarefas = useTarefas();
  const prazos = usePrazos(hoje, hoje, fuso);

  const nossa = area === 'nossa';
  const oc = eventos.ocorrencias?.filter((o) => !nossa || o.evento.visibility !== 'private');
  const futuras = oc?.filter((o) => o.fim > agora || (o.evento.all_day && o.ate >= hoje));
  // Um compromisso de dia inteiro não deve esconder o próximo com hora marcada.
  const proximo = futuras?.find((o) => !o.evento.all_day && (o.inicio > agora || o.fim > agora)) ?? futuras?.[0];
  const abertas = tarefas.dados ? ordenar(tarefas.dados.filter((t) => !t.completed_at)) : undefined;
  const minhas = abertas?.filter((t) => t.visibility === 'private' || t.assigned_to === eu.id);
  const comuns = abertas?.filter((t) => t.visibility !== 'private');

  const espera = (c: { erro: string | null; recarregar(): void }, pronto: ReactNode, tem: boolean): ReactNode =>
    tem ? pronto : c.erro ? <Falha texto={c.erro} tentar={c.recarregar} /> : <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />;
  const vazio = (t: string) => <Texto cor={cores.suave}>{t}</Texto>;
  const listaTarefas = (l: TarefaComEtapas[] | undefined, nada: string) => espera(tarefas, l && (
    <View style={{ gap: 6 }}>
      {l.length ? l.slice(0, 5).map((t) => <LinhaTarefa key={t.id} tarefa={t} />) : vazio(nada)}
      {l.length > 5 ? <Botao titulo={`Ver todas (${l.length})`} tipo="discreto" onPress={() => router.push('/tarefas')} /> : null}
    </View>
  ), Boolean(l));

  const conteudo: Record<string, () => ReactNode> = nossa ? {
    compromissos: () => espera(eventos, futuras?.length ? futuras.slice(0, 4).map((o) => <LinhaEvento key={o.chave} o={o} comDia={hoje} />) : vazio(`Nada marcado para os próximos ${JANELA} dias.`), Boolean(futuras)),
    tarefas: () => listaTarefas(comuns, 'Nenhuma tarefa em aberto.'),
    pessoas: () => espera(tarefas, [eu, ...(par ? [par] : [])].map((p) => {
      const dele = comuns?.filter((t) => t.assigned_to === p.id) ?? [];
      const atrasadas = dele.filter((t) => t.due_date && t.due_date < hoje).length;
      return (
        <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar pessoa={p} tamanho={36} />
          <View style={{ flex: 1 }}>
            <Texto>{primeiroNome(p.display_name)}</Texto>
            <Texto v="nota" cor={atrasadas ? cores.erro : cores.suave}>
              {dele.length === 0 ? 'Nada pendente' : `${dele.length} ${dele.length === 1 ? 'pendente' : 'pendentes'}${atrasadas ? `, ${atrasadas} em atraso` : ''}`}
            </Texto>
          </View>
        </View>
      );
    }), Boolean(comuns)),
    contas: () => <ProximasContas visao="nosso" />,
    compras: () => <ListasDeCompras area="nossa" soPendentes />,
    viagens: () => <ProximasViagens area="nossa" resumo />,
    pets: () => <ProximosPrazos tipos={['pet_care']} area="nossa" dias={30} vazio="Nada marcado para os próximos 30 dias." />,
    metas: () => <ProgressoDasMetas area="nossa" />,
    anotacoes: () => <Notas />,
    atividade: () => <Historico limite={5} vazio={VAZIO_ATIVIDADE} />,
  } : {
    proximo: () => espera(eventos, proximo ? <LinhaEvento o={proximo} comDia={hoje} /> : vazio(`Nada marcado para os próximos ${JANELA} dias.`), Boolean(oc)),
    dia: () => espera(eventos, oc && (doDia(oc, hoje).length || prazos.dados?.length) ? [
      ...doDia(oc, hoje).map((o) => <LinhaEvento key={o.chave} o={o} />), ...(prazos.dados ?? []).map((p) => <LinhaPrazo key={`${p.kind}${p.record_id}`} p={p} />),
    ] : vazio('Dia livre.'), Boolean(oc && (prazos.dados || prazos.erro))),
    tarefas: () => listaTarefas(minhas, 'Tudo em dia.'),
    casal: () => (dados?.espaco ? <Historico limite={3} vazio={VAZIO_ATIVIDADE} /> : null),
    contas: () => <ProximasContas visao="meu" />,
    habitos: () => <HabitosDeHoje />,
    metas: () => <ProgressoDasMetas area="minha" />,
    estudos: () => <ProximosPrazos tipos={['exam', 'assignment']} dias={30} vazio="Nenhuma prova ou entrega nos próximos 30 dias." />,
    anotacoes: () => <Notas />,
  };

  return ids.map((id) => {
    if (id === 'atalhos') {
      return (
        <View key={id} style={{ flexDirection: 'row', gap: 10 }}>
          {atalhos.map((a) => (
            <Pressable key={a.nome} accessibilityRole="button" accessibilityLabel={`Criar ${a.nome.toLowerCase()}`} onPress={() => router.push(a.href)}
              style={({ pressed }) => ({ flex: 1, minHeight: 76, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: cores.superficie, opacity: pressed ? 0.6 : 1 })}>
              <Icone nome={a.icone} cor={cores.foco} />
              <Texto v="nota" cor={cores.tinta} style={{ fontSize: 13 }}>{a.nome}</Texto>
            </Pressable>
          ))}
        </View>
      );
    }
    const corpo = conteudo[id]?.();
    return corpo ? <Cartao key={id}><Texto v="secao">{nomeDoCartao(area, id)}</Texto>{corpo}</Cartao> : null;
  });
}

function Notas() {
  const router = useRouter();
  return (
    <>
      <ListaNotas limite={3} />
      <Botao titulo="Nova anotação" tipo="discreto" onPress={() => router.push('/notas/nova')} />
    </>
  );
}
