import type { SupabaseClient } from '@supabase/supabase-js';

import { doDia, expandir, type EventoBase, type Ocorrencia } from '@/domain/agenda';
import { diasEntre, instante, noFuso, somarDias, type Dia } from '@/domain/calendario';
import { conflitos, distribuir, horaDe, livres, malaBasica, minutoDe, planejarEstudos, ROTINA_DA_CASA, type Agora, type Faixa, type Ocupado, type Pendencia } from '@/domain/planejamento';
import type { Prioridade } from '@/domain/tarefas';
import { lerEventos } from './eventos';
import { ler, lerTudo } from './paginas';

export type TipoDePlano = 'day' | 'week' | 'reorganize' | 'study' | 'home' | 'trip';
type Comum = { titulo: string; dia: Dia | null; /** Texto pronto da linha de baixo. */ detalhe?: string; /** Começa desmarcado. */ opcional?: boolean };
export type ItemDePlano = Comum & (
  | { tipo: 'evento'; inicio: string; fim: string; categoria: string | null; tarefa_id: string }
  | { tipo: 'estudo'; inicio: string; minutos: number; disciplina_id: string; assunto: string | null; revisao: boolean }
  | { tipo: 'tarefa'; comodo?: string; visibility: 'private' | 'shared'; viagem_id?: string }
  | { tipo: 'mala'; viagem_id: string; grupo: 'packing' | 'document' | 'booking' }
  | { tipo: 'mover'; id: string; inicio: string; fim: string; updated_at: string }
  | { tipo: 'prazo'; id: string; updated_at: string });
export type Proposta = { kind: TipoDePlano; title: string; items: ItemDePlano[]; notes: string[] };
export type Quem = { db: SupabaseClient; eu: string; fuso: string; agora: Date };
/** Pedido que não dá para atender, com texto para a pessoa. */
const recusa = (m: string) => Object.assign(new Error(m), { code: 'P0001' });

export type TarefaAberta = { id: string; title: string; priority: Prioridade; due_date: Dia | null; due_time: string | null; room: string | null; visibility: string; assigned_to: string | null; updated_at: string };
type Evento = EventoBase & { title: string; visibility: string; assigned_to: string | null; task_id: string | null; updated_at: string };
type Prefs = { day_start: string; day_end: string; focus_minutes: number };
export type Situacao = {
  hoje: Dia; de: Dia; ate: Dia; agora: Agora; janela: Faixa; limite: number;
  ocorrencias: Ocorrencia<Evento>[]; ocupados: Ocupado[]; tarefas: TarefaAberta[]; /** Tarefas que já têm bloco marcado daqui para a frente. */ comBloco: Set<string>;
};

/** O que é da pessoa: privado, atribuído a ela, ou do casal sem responsável. Tarefa do par não ocupa o dia dela. */
const meu = (eu: string) => (x: { visibility: string; assigned_to: string | null }) => x.visibility === 'private' || x.assigned_to === null || x.assigned_to === eu;

export async function lerSituacao({ db, eu, fuso, agora }: Quem, de: Dia, ate: Dia): Promise<Situacao> {
  const a = noFuso(agora, fuso);
  const inicio = instante(de, '00:00', fuso).toISOString();
  const fim = instante(somarDias(ate, 1), '00:00', fuso).toISOString();
  const [eventos, tarefas, sessoes, provas, blocos, prefs] = await Promise.all([
    lerEventos<Evento>(db, de, ate, fuso),
    lerTudo<TarefaAberta>((x, y) => db.from('tasks').select('id, title, priority, due_date, due_time, room, visibility, assigned_to, updated_at').is('completed_at', null).is('parent_id', null).order('id').range(x, y)),
    ler<{ starts_at: string; duration_minutes: number; topic: string | null; visibility: string; assigned_to: string | null }[]>(db.from('study_sessions').select('starts_at, duration_minutes, topic, visibility, assigned_to').is('completed_at', null).gte('starts_at', inicio).lt('starts_at', fim).limit(500)),
    ler<{ scheduled_at: string; title: string; visibility: string; assigned_to: string | null }[]>(db.from('exams').select('scheduled_at, title, visibility, assigned_to').is('completed_at', null).eq('kind', 'exam').gte('scheduled_at', inicio).lt('scheduled_at', fim).limit(200)),
    ler<{ task_id: string }[]>(db.from('events').select('task_id').not('task_id', 'is', null).gte('starts_at', agora.toISOString()).limit(1000)),
    ler<Prefs>(db.from('user_preferences').select('day_start, day_end, focus_minutes').eq('user_id', eu).single()),
  ]);
  const serve = meu(eu);
  const ocorrencias = expandir(eventos.filter(serve), de, ate, fuso);
  const ocupados: Ocupado[] = [];
  for (let d = de; d <= ate; d = somarDias(d, 1)) {
    // Dia inteiro é um marco (aniversário, feriado), não um horário tomado.
    for (const o of doDia(ocorrencias, d)) {
      if (o.evento.all_day) continue;
      const i = o.de < d ? 0 : minutoDe(o.horaInicio);
      ocupados.push({ dia: d, de: i, ate: o.ate > d || (o.horaFim === '00:00' && o.fim > o.inicio) ? 1440 : Math.max(minutoDe(o.horaFim), i + 15), titulo: o.evento.title });
    }
  }
  const pontual = (iso: string, minutos: number, titulo: string) => { const l = noFuso(iso, fuso); const i = minutoDe(l.hora); ocupados.push({ dia: l.dia, de: i, ate: Math.min(1440, i + minutos), titulo }); };
  for (const s of sessoes.filter(serve)) pontual(s.starts_at, s.duration_minutes, s.topic ? `Estudar ${s.topic}` : 'Estudo');
  // Prova sem hora de término: reserva duas horas para não marcar nada em cima.
  for (const p of provas.filter(serve)) pontual(p.scheduled_at, 120, p.title);
  return {
    hoje: a.dia, de, ate, agora: { dia: a.dia, minuto: minutoDe(a.hora) }, janela: { de: minutoDe(prefs.day_start), ate: minutoDe(prefs.day_end) }, limite: prefs.focus_minutes,
    ocorrencias, ocupados, tarefas: tarefas.filter(serve), comBloco: new Set(blocos.map((b) => b.task_id)),
  };
}

/** Tempo livre e pontos de atenção do período. Só leitura. */
export function analisar(s: Situacao) {
  const dias = Array.from({ length: diasEntre(s.de, s.ate) + 1 }, (_, i) => somarDias(s.de, i));
  return {
    dias: dias.map((d) => { const l = livres(d, s.ocupados, s.janela, s.agora).filter((f) => f.ate - f.de >= 30); return { dia: d, compromissos: s.ocupados.filter((o) => o.dia === d).length, livres: l.map((f) => `${horaDe(f.de)} às ${horaDe(f.ate)}`), minutos_livres: l.reduce((n, f) => n + f.ate - f.de, 0) }; }),
    conflitos: conflitos(s.ocupados).map(([a, b]) => ({ dia: a.dia, a: a.titulo, b: b.titulo, das: horaDe(Math.max(a.de, b.de)), ate: horaDe(Math.min(a.ate, b.ate)) })),
    atrasadas: s.tarefas.filter((t) => t.due_date !== null && t.due_date < s.hoje),
    vencem_no_periodo: s.tarefas.filter((t) => t.due_date !== null && t.due_date >= s.hoje && t.due_date <= s.ate),
  };
}

const TEMPO_PADRAO = 45;
export type Ajustes = { /** Tarefas que a pessoa quer antes das outras. */ primeiro?: string[]; /** Minutos por tarefa. */ minutos?: Record<string, number> };
const pendencia = (a: Ajustes, minimo = TEMPO_PADRAO) => (t: TarefaAberta): Pendencia =>
  ({ id: t.id, titulo: t.title, prioridade: t.priority, prazo: t.due_date, minutos: Math.min(480, Math.max(15, a.minutos?.[t.id] ?? minimo)), ...(a.primeiro?.includes(t.id) ? { antes: true } : {}) });
const horas = (de: number, ate: number) => `${horaDe(de)} às ${horaDe(ate)}`;

function emBlocos(q: Quem, s: Situacao, tarefas: TarefaAberta[], dias: Dia[], a: Ajustes): { items: ItemDePlano[]; notes: string[] } {
  const { blocos, fora } = distribuir({ pendencias: tarefas.map(pendencia(a)), dias, ocupados: s.ocupados, janela: s.janela, agora: s.agora, limite: s.limite });
  return {
    items: blocos.map((b) => ({
      tipo: 'evento', titulo: b.pendencia.titulo, dia: b.dia, inicio: instante(b.dia, horaDe(b.de), q.fuso).toISOString(), fim: instante(b.dia, horaDe(b.ate), q.fuso).toISOString(), categoria: null, tarefa_id: b.pendencia.id,
      detalhe: [horas(b.de, b.ate), b.pendencia.prazo ? (b.pendencia.prazo < s.hoje ? 'atrasada' : `prazo ${b.pendencia.prazo.slice(8, 10)}/${b.pendencia.prazo.slice(5, 7)}`) : ''].filter(Boolean).join(' · '),
    })),
    notes: fora.length ? [`${fora.length === 1 ? 'Não coube' : 'Não couberam'}: ${fora.slice(0, 8).map((p) => p.titulo).join(', ')}${fora.length > 8 ? ` e mais ${fora.length - 8}` : ''}. Aumente o tempo por dia ou deixe para depois.`] : [],
  };
}
const avisosDeConflito = (s: Situacao) => analisar(s).conflitos.slice(0, 5).map((c) => `Choque de horário em ${c.dia.slice(8, 10)}/${c.dia.slice(5, 7)}: ${c.a} e ${c.b}, das ${c.das} às ${c.ate}.`);

export async function planejarDia(q: Quem, a: Ajustes = {}): Promise<Proposta> {
  const hoje = noFuso(q.agora, q.fuso).dia;
  const s = await lerSituacao(q, hoje, hoje);
  const tarefas = s.tarefas.filter((t) => !s.comBloco.has(t.id) && !t.due_time && ((t.due_date !== null && t.due_date <= hoje) || t.priority === 'high' || a.primeiro?.includes(t.id)));
  const { items, notes } = emBlocos(q, s, tarefas, [hoje], a);
  return { kind: 'day', title: 'Meu dia', items, notes: [...avisosDeConflito(s), ...notes] };
}

export async function planejarSemana(q: Quem, a: Ajustes = {}): Promise<Proposta> {
  const hoje = noFuso(q.agora, q.fuso).dia;
  const ate = somarDias(hoje, 6);
  const s = await lerSituacao(q, hoje, ate);
  const tarefas = s.tarefas.filter((t) => !s.comBloco.has(t.id) && !(t.due_time && t.due_date && t.due_date >= hoje) && (t.due_date === null || t.due_date <= somarDias(ate, 7) || a.primeiro?.includes(t.id)));
  const { items, notes } = emBlocos(q, s, tarefas, Array.from({ length: 7 }, (_, i) => somarDias(hoje, i)), a);
  return { kind: 'week', title: 'Minha semana', items, notes: [...avisosDeConflito(s), ...notes] };
}

/** Só mexe no que o próprio planejamento criou e não foi cumprido, e em prazos vencidos. Compromisso com outras pessoas fica como está. */
export async function reorganizar(q: Quem): Promise<Proposta> {
  const hoje = noFuso(q.agora, q.fuso).dia;
  const ate = somarDias(hoje, 6);
  const s = await lerSituacao(q, hoje, ate);
  const passados = await ler<(Evento & { starts_at: string; ends_at: string })[]>(q.db.from('events').select('*').not('task_id', 'is', null).is('recurrence_rule', null).lt('ends_at', q.agora.toISOString()).gte('starts_at', instante(somarDias(hoje, -30), '00:00', q.fuso).toISOString()).order('starts_at', { ascending: false }).limit(200));
  const abertas = new Map(s.tarefas.map((t) => [t.id, t]));
  const mover: typeof passados = [];
  const vistos = new Set<string>();
  for (const e of passados) if (e.task_id && abertas.has(e.task_id) && !s.comBloco.has(e.task_id) && !vistos.has(e.task_id)) { vistos.add(e.task_id); mover.push(e); }
  const porTarefa = new Map(mover.map((e) => [e.task_id!, e]));
  const atrasadas = s.tarefas.filter((t) => t.due_date !== null && t.due_date < hoje);
  const pend = [...mover.map((e) => ({ ...pendencia({})(abertas.get(e.task_id!)!), minutos: Math.max(15, Math.round((Date.parse(e.ends_at) - Date.parse(e.starts_at)) / 60_000)) })), ...atrasadas.filter((t) => !porTarefa.has(t.id) && !s.comBloco.has(t.id)).map(pendencia({}))];
  const { blocos, fora } = distribuir({ pendencias: pend, dias: Array.from({ length: 7 }, (_, i) => somarDias(hoje, i)), ocupados: s.ocupados, janela: s.janela, agora: s.agora, limite: s.limite });
  const items: ItemDePlano[] = [];
  for (const b of blocos) {
    const e = porTarefa.get(b.pendencia.id);
    const t = abertas.get(b.pendencia.id)!;
    const quando = { inicio: instante(b.dia, horaDe(b.de), q.fuso).toISOString(), fim: instante(b.dia, horaDe(b.ate), q.fuso).toISOString() };
    items.push(e ? { tipo: 'mover', titulo: e.title, dia: b.dia, id: e.id, updated_at: e.updated_at, ...quando, detalhe: `${horas(b.de, b.ate)} · estava em ${noFuso(e.starts_at, q.fuso).dia.slice(5).split('-').reverse().join('/')}` }
      : { tipo: 'evento', titulo: t.title, dia: b.dia, ...quando, categoria: null, tarefa_id: t.id, detalhe: `${horas(b.de, b.ate)} · reservar horário` });
    if (t.due_date && t.due_date < hoje) items.push({ tipo: 'prazo', titulo: t.title, dia: b.dia, id: t.id, updated_at: t.updated_at, detalhe: `mudar o prazo, que era ${t.due_date.slice(8, 10)}/${t.due_date.slice(5, 7)}` });
  }
  return { kind: 'reorganize', title: 'Reorganizar a semana', items, notes: [...avisosDeConflito(s), ...(fora.length ? [`Sem espaço nesta semana: ${fora.map((p) => p.titulo).join(', ')}.`] : [])] };
}

export async function planejarProva(q: Quem, o: { prova?: string; disciplina?: string; ate?: Dia; minutos?: number; conteudos?: string[] }): Promise<Proposta> {
  const hoje = noFuso(q.agora, q.fuso).dia;
  const prova = o.prova ? await ler<{ subject_id: string; title: string; scheduled_at: string | null } | null>(q.db.from('exams').select('subject_id, title, scheduled_at').eq('id', o.prova).maybeSingle()) : null;
  const disciplina = prova?.subject_id ?? o.disciplina;
  if (!disciplina) throw recusa('Prova ou disciplina não encontrada.');
  const ate = o.ate ?? (prova?.scheduled_at ? noFuso(prova.scheduled_at, q.fuso).dia : null);
  if (!ate) throw recusa('Defina a data da prova antes de planejar.');
  if (ate <= hoje) throw recusa('Só dá para planejar estudos para uma data a partir de amanhã.');
  if (diasEntre(hoje, ate) > 120) throw recusa('Planeje a partir de quatro meses antes.');
  const [d, topicos, s] = await Promise.all([
    ler<{ name: string } | null>(q.db.from('subjects').select('name').eq('id', disciplina).maybeSingle()),
    ler<{ title: string }[]>(q.db.from('study_topics').select('title').eq('subject_id', disciplina).is('completed_at', null).order('due_on', { nullsFirst: false }).order('created_at').limit(40)),
    lerSituacao(q, hoje, somarDias(ate, -1)),
  ]);
  if (!d) throw recusa('Disciplina não encontrada.');
  const conteudos = o.conteudos?.length ? o.conteudos : topicos.map((t) => t.title);
  const minutos = Math.min(240, Math.max(15, o.minutos ?? 60));
  const { sessoes, fora } = planejarEstudos({ conteudos, ate, minutos, ocupados: s.ocupados, janela: s.janela, agora: s.agora, limite: Math.max(s.limite, minutos) });
  return {
    kind: 'study', title: `Estudos de ${d.name}`,
    items: sessoes.map((x) => ({ tipo: 'estudo', titulo: x.revisao ? `Revisão geral de ${d.name}` : x.assunto ?? `Estudar ${d.name}`, dia: x.dia, inicio: instante(x.dia, horaDe(x.de), q.fuso).toISOString(), minutos, disciplina_id: disciplina, assunto: x.revisao ? 'Revisão geral' : x.assunto, revisao: x.revisao, detalhe: horas(x.de, x.ate) })),
    notes: [...(conteudos.length ? [] : ['Você ainda não cadastrou os conteúdos desta disciplina, então as sessões estão sem assunto.']), ...(fora.length ? [`Não couberam antes da prova: ${fora.join(', ')}.`] : [])],
  };
}

export async function planejarCasa(q: Quem, compartilhada: boolean): Promise<Proposta> {
  const hoje = noFuso(q.agora, q.fuso).dia;
  const todas = await lerTudo<TarefaAberta>((x, y) => q.db.from('tasks').select('id, title, priority, due_date, due_time, room, visibility, assigned_to, updated_at').is('completed_at', null).is('parent_id', null).not('room', 'is', null).order('id').range(x, y));
  const daqui = todas.filter((t) => (t.visibility !== 'private') === compartilhada);
  const carga = Array.from({ length: 7 }, (_, i) => ({ dia: somarDias(hoje, i), n: daqui.filter((t) => t.due_date === somarDias(hoje, i)).length }));
  // Sempre o dia com menos tarefa da casa.
  const proximo = () => { const c = carga.reduce((a, b) => (b.n < a.n ? b : a)); c.n++; return c.dia; };
  const semData = daqui.filter((t) => t.due_date === null || t.due_date < hoje);
  const existe = new Set(daqui.map((t) => t.title.trim().toLowerCase()));
  return {
    kind: 'home', title: 'Tarefas da casa', notes: ['As sugestões novas começam desmarcadas. O responsável fica em aberto: combinem vocês.'],
    items: [
      ...semData.map((t): ItemDePlano => ({ tipo: 'prazo', titulo: t.title, dia: proximo(), id: t.id, updated_at: t.updated_at, detalhe: [t.room, t.due_date ? 'atrasada' : 'sem prazo'].filter(Boolean).join(' · ') })),
      ...ROTINA_DA_CASA.filter((r) => !existe.has(r.titulo.toLowerCase())).map((r): ItemDePlano => ({ tipo: 'tarefa', titulo: r.titulo, dia: proximo(), comodo: r.comodo, visibility: compartilhada ? 'shared' : 'private', opcional: true, detalhe: `${r.comodo} · sugestão` })),
    ],
  };
}

export async function planejarViagem(q: Quem, viagem: string, extras: string[] = []): Promise<Proposta> {
  const hoje = noFuso(q.agora, q.fuso).dia;
  const [v, itens] = await Promise.all([
    ler<{ id: string; destination: string; starts_on: Dia | null; ends_on: Dia | null; visibility: string } | null>(q.db.from('trips').select('id, destination, starts_on, ends_on, visibility').eq('id', viagem).maybeSingle()),
    ler<{ title: string }[]>(q.db.from('trip_items').select('title').eq('trip_id', viagem).limit(500)),
  ]);
  if (!v) throw recusa('Viagem não encontrada.');
  const dias = v.starts_on && v.ends_on ? diasEntre(v.starts_on, v.ends_on) + 1 : 3;
  const existe = new Set(itens.map((i) => i.title.trim().toLowerCase()));
  const visibility = v.visibility === 'private' ? 'private' as const : 'shared' as const;
  const antes = v.starts_on ? [{ titulo: `Fazer a mala para ${v.destination}`, n: 1 }, { titulo: `Conferir reservas de ${v.destination}`, n: 7 }, { titulo: `Deixar a casa pronta para a viagem`, n: 1 }] : [];
  const nome = { document: 'documento', packing: 'bagagem', booking: 'reserva' };
  return {
    kind: 'trip', title: `Viagem para ${v.destination}`, notes: v.starts_on ? [] : ['Sem data de ida, as tarefas de preparação ficam de fora.'],
    items: [
      ...antes.map(({ titulo, n }): ItemDePlano => { const d = somarDias(v.starts_on!, -n); return { tipo: 'tarefa', titulo, dia: d < hoje ? hoje : d, visibility, viagem_id: v.id, detalhe: 'tarefa' }; }).filter(() => v.starts_on! >= hoje),
      ...[...malaBasica(dias), ...extras.filter((x) => x.trim()).slice(0, 40).map((titulo) => ({ grupo: 'packing' as const, titulo: titulo.trim() }))]
        .filter((m) => !existe.has(m.titulo.toLowerCase())).map((m): ItemDePlano => ({ tipo: 'mala', titulo: m.titulo, dia: null, viagem_id: v.id, grupo: m.grupo, detalhe: nome[m.grupo] })),
    ],
  };
}

export async function salvarProposta(db: SupabaseClient, p: Proposta): Promise<string> {
  if (!p.items.length) throw recusa(p.kind === 'reorganize' ? 'Nada para reorganizar: não há bloco perdido nem prazo vencido.' : p.kind === 'study' ? 'Não achei horário livre antes da prova. Aumente a janela do seu dia.' : p.notes.at(-1) ?? 'Nada para planejar: não há tarefa aberta sem horário neste período.');
  return (await ler<{ id: string }>(db.from('plans').insert(p as never).select('id').single())).id;
}
