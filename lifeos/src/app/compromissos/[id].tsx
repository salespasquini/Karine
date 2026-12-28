import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { diaExiste, diasEntre, instante, noFuso, somarDias, tituloDoDia, type Dia } from '@/domain/calendario';
import { descreverRegra, lerRegra, primeiroDia } from '@/domain/recorrencia';
import { separarDia, type Evento } from '@/services/eventos';
import { alterar, buscar, excluir, inserir, type Area } from '@/services/registros';
import { useAgora } from '@/services/usar-agora';
import { EntradaData, EntradaHora } from '@/ui/campo-data';
import { EscolhaCategoria, EscolhaLembretes, EscolhaRepeticao, LinhaCampo, MaisOpcoes } from '@/ui/campos';
import { Botao, Campo, Cartao, Opcoes, Tela, Texto, useVoltar, Voltar } from '@/ui/componentes';
import { confirmar } from '@/ui/confirmar';
import { Carregar, Editor, usePartilhaInicial, useRascunho, type Partilha } from '@/ui/editor';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const textos = { novo: 'Novo compromisso', editar: 'Compromisso', este: 'este compromisso', excluir: 'Excluir compromisso' };

type Rascunho = Partilha & {
  title: string; description: string; location: string; category: string | null; all_day: boolean;
  de: Dia; horaDe: string; ate: Dia; horaAte: string; timezone: string; regra: string | null; lembretes: number[];
};
/** `dia` mostra uma repetição específica em vez do começo da série. */
function lerEm(dia: Dia | null) {
  return (e: Evento): Rascunho => {
    const a = noFuso(e.starts_at, e.timezone);
    const z = noFuso(e.ends_at ?? e.starts_at, e.timezone);
    const salto = dia ? diasEntre(a.dia, dia) : 0;
    return {
      title: e.title, description: e.description ?? '', location: e.location ?? '', category: e.category, all_day: e.all_day,
      de: somarDias(a.dia, salto), horaDe: e.all_day ? '09:00' : a.hora,
      ate: somarDias(z.dia, salto - (e.all_day ? 1 : 0)), horaAte: e.all_day ? '10:00' : z.hora,
      lembretes: e.reminder_minutes, timezone: e.timezone, regra: dia ? null : e.recurrence_rule, visibility: e.visibility, assigned_to: e.assigned_to,
    };
  };
}
/** O fim de “dia inteiro” é guardado como a meia-noite seguinte (fim exclusivo). */
function paraBanco(r: Rascunho): Partial<Evento> {
  const regra = lerRegra(r.regra);
  const salto = regra ? diasEntre(r.de, primeiroDia(r.de, regra)) : 0;
  const em = (d: Dia, h: string) => instante(somarDias(d, salto), h, r.timezone).toISOString();
  return {
    title: r.title.trim(), description: r.description.trim() || null, location: r.location.trim() || null, category: r.category,
    all_day: r.all_day, reminder_minutes: r.lembretes, timezone: r.timezone, recurrence_rule: r.regra, visibility: r.visibility, assigned_to: r.assigned_to,
    starts_at: r.all_day ? em(r.de, '00:00') : em(r.de, r.horaDe),
    ends_at: r.all_day ? em(somarDias(r.ate, 1), '00:00') : em(r.ate, r.horaAte),
  };
}

export default function TelaCompromisso() {
  const p = useLocalSearchParams<{ id: string; dia?: string; hora?: string; area?: string }>();
  const dia = p.dia && diaExiste(p.dia) ? p.dia : null;
  if (p.id === 'novo') return <Novo dia={dia} hora={p.hora && /^\d\d:\d\d$/.test(p.hora) ? p.hora : null}
    area={p.area === 'minha' || p.area === 'nossa' ? p.area : undefined} />;
  return (
    <Carregar<Evento> key={p.id} tabela="events" id={p.id} sumiu="Este compromisso foi excluído ou deixou de ser compartilhado.">
      {(e) => <Existente evento={e} dia={dia} />}
    </Carregar>
  );
}

function Novo({ dia, hora, area }: { dia: Dia | null; hora: string | null; area?: Area }) {
  const { hoje, agora, fuso } = useAgora();
  const partilha = usePartilhaInicial(area);
  const h = hora ? Number(hora.slice(0, 2)) : dia && dia !== hoje ? 9 : Math.min(Number(noFuso(agora, fuso).hora.slice(0, 2)) + 1, 22);
  const de = dia ?? hoje;
  const dois = (n: number) => `${String(n).padStart(2, '0')}:00`;
  return (
    <Formulario atual={null} dia={null} vazio={{
      title: '', description: '', location: '', category: null, all_day: false, lembretes: [30], de, horaDe: dois(h),
      ate: h === 23 ? somarDias(de, 1) : de, horaAte: dois((h + 1) % 24), timezone: fuso, regra: null, ...partilha,
    }} />
  );
}

/** Numa série, primeiro se escolhe o alcance: assim ninguém muda todas as semanas sem querer. */
function Existente({ evento, dia }: { evento: Evento; dia: Dia | null }) {
  const { hoje } = useAgora();
  const { cores } = useTema();
  const envio = useEnvio();
  const voltar = useVoltar();
  const [alcance, setAlcance] = useState<'dia' | 'serie' | null>(null);
  const regra = lerRegra(evento.recurrence_rule);
  if (alcance || !regra || !dia) return <Formulario key={alcance} atual={evento} dia={alcance === 'dia' ? dia : null} />;

  const tirarDia = async () => {
    if (!(await confirmar('Tirar só este dia?', 'As outras repetições continuam.', 'Tirar', true))) return;
    if (await envio.enviar(async () => { await alterar<Evento>('events', evento, { excluded_dates: [...evento.excluded_dates, dia] }); })) voltar();
  };
  const tirarSerie = async () => {
    if (!(await confirmar('Excluir toda a série?', 'Todas as repetições somem, inclusive as passadas.', 'Excluir', true))) return;
    if (await envio.enviar(() => excluir('events', evento.id))) voltar();
  };
  const inicio = noFuso(evento.starts_at, evento.timezone);
  return (
    <Tela>
      <Voltar />
      <View style={{ gap: 6 }}>
        <Texto v="titulo">{evento.title}</Texto>
        <Texto cor={cores.suave}>{tituloDoDia(dia, hoje)}{evento.all_day ? ', dia inteiro' : `, às ${inicio.hora}`}</Texto>
        <Texto cor={cores.suave}>{descreverRegra(regra, inicio.dia)}</Texto>
      </View>
      <Cartao>
        <Botao titulo="Editar só este dia" onPress={() => setAlcance('dia')} />
        <Botao titulo="Editar toda a série" tipo="discreto" onPress={() => setAlcance('serie')} />
      </Cartao>
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      <View>
        <Botao titulo="Tirar só este dia" tipo="perigo" onPress={() => void tirarDia()} desligado={envio.ocupado} />
        <Botao titulo="Excluir toda a série" tipo="perigo" onPress={() => void tirarSerie()} desligado={envio.ocupado} />
      </View>
    </Tela>
  );
}

function Formulario({ atual, dia, vazio }: { atual: Evento | null; dia: Dia | null; vazio?: Rascunho }) {
  const [ler] = useState(() => lerEm(dia));
  const rascunho = useRascunho<Evento, Rascunho>(atual, vazio ?? ler(atual!), ler);
  const { r, mudar } = rascunho;
  const { cores } = useTema();
  // Se separar o dia der certo e gravar falhar, tentar de novo continua do avulso já criado.
  const avulso = useRef<Evento | null>(null);
  const fimAntes = r.all_day ? r.ate < r.de : `${r.ate}${r.horaAte}` <= `${r.de}${r.horaDe}`;
  const regra = lerRegra(r.regra);

  const mudarInicio = (de: Dia, horaDe: string) => {
    // Mexer no começo leva o fim junto, mantendo a duração.
    const min = (d: Dia, h: string) => diasEntre(r.de, d) * 1440 + +h.slice(0, 2) * 60 + +h.slice(3, 5);
    const fim = min(r.ate, r.horaAte) + min(de, horaDe) - min(r.de, r.horaDe);
    const m = ((fim % 1440) + 1440) % 1440;
    mudar({
      de, horaDe, ate: r.all_day ? somarDias(r.ate, diasEntre(r.de, de)) : somarDias(r.de, Math.floor(fim / 1440)),
      horaAte: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`,
    });
  };
  const gravar = async (base: Evento | null, x: Rascunho) => {
    const v = paraBanco(x);
    if (!base) return inserir<Evento>('events', v);
    if (!dia) return alterar<Evento>('events', base, v);
    avulso.current ??= await buscar<Evento>('events', await separarDia(base, dia));
    if (!avulso.current) throw new Error('avulso não encontrado');
    return alterar<Evento>('events', avulso.current, v);
  };
  return (
    <Editor tabela="events" textos={dia ? { ...textos, editar: 'Só este dia' } : textos} rascunho={rascunho} gravar={gravar}
      valido={Boolean(r.title.trim()) && !fimAntes && !(regra?.ate && regra.ate < r.de)}>
      {atual?.external_source === 'google' ? <Texto v="nota">Veio da Google Agenda. O que você mudar aqui também muda lá.</Texto> : null}
      <Campo rotulo="Título" value={r.title} onChangeText={(title) => mudar({ title })} maxLength={200} />
      <Opcoes rotulo="Duração" semRotulo valor={r.all_day ? 'dia' : 'hora'} opcoes={[{ v: 'hora', nome: 'Com horário' }, { v: 'dia', nome: 'Dia inteiro' }]}
        onChange={(v) => mudar({ all_day: v === 'dia' })} />
      <LinhaCampo rotulo="Começa">
        <EntradaData rotulo="Dia em que começa" valor={r.de} onChange={(d) => mudarInicio(d, r.horaDe)} />
        {r.all_day ? null : <EntradaHora rotulo="Hora em que começa" valor={r.horaDe} onChange={(h) => mudarInicio(r.de, h)} />}
      </LinhaCampo>
      <LinhaCampo rotulo="Termina">
        <EntradaData rotulo="Dia em que termina" valor={r.ate} onChange={(ate) => mudar({ ate })} />
        {r.all_day ? null : <EntradaHora rotulo="Hora em que termina" valor={r.horaAte} onChange={(horaAte) => mudar({ horaAte })} />}
      </LinhaCampo>
      {fimAntes ? <Texto v="nota" cor={cores.erro} alerta>O fim precisa ser depois do começo.</Texto> : null}
      <EscolhaLembretes diaInteiro={r.all_day} valor={r.lembretes} onChange={(lembretes) => mudar({ lembretes })} />
      <MaisOpcoes aberto={Boolean(r.location || r.description || r.category || r.regra)}>
        <Campo rotulo="Local" value={r.location} onChangeText={(location) => mudar({ location })} maxLength={300} />
        {dia ? null : <EscolhaRepeticao valor={r.regra} inicio={r.de} onChange={(x) => mudar({ regra: x })} />}
        <EscolhaCategoria valor={r.category} onChange={(category) => mudar({ category })} />
        <Campo rotulo="Descrição" value={r.description} onChangeText={(description) => mudar({ description })} multiline textAlignVertical="top" linhas={3} />
      </MaisOpcoes>
    </Editor>
  );
}
