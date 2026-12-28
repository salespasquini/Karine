import { noFuso, somarDias, type Dia } from '@/domain/calendario';
import { cabeNoDia, sequencia, taxa, type Registros } from '@/domain/habitos';
import { periodoDe, PERIODOS, progresso, type Periodo } from '@/domain/metas';
import {
  alterar, avisoDePartilha, buscar, campoData, campoHora, campoId, campoPara, comSemana, criar, dataHumana, deQuem, dia, hora, inteiro, ler, lista, momento, numero, para, preenchidos, quando, Recusa, simNao, talvez, texto, um,
  type Contexto, type Ferramenta, type Linha,
} from '../base';
import { campoPrioridade, prioridade } from './tarefas';

type Habito = Linha & { name: string; weekdays: number[]; target_count: number; unit: string | null; archived_at: string | null; reminder_times: string[] };
type Meta = Linha & { title: string; due_on: Dia | null; target_value: number | null; current_value: number; unit: string | null; period: Periodo; goal_milestones: { completed_at: string | null }[] };
const PERIODO = { semana: 'week', mes: 'month', trimestre: 'quarter', semestre: 'semester', ano: 'year' } as const;
const diasDaSemana = lista('Dias da semana, 0 = domingo a 6 = sábado. Todos os dias: [0,1,2,3,4,5,6]', { type: 'integer' });
const dias = (v: unknown): number[] => {
  const n = [...new Set(v as number[])].sort();
  if (!n.length || n.some((d) => d < 0 || d > 6)) throw new Recusa('Escolha ao menos um dia da semana.');
  return n;
};
const sufixo = (c: Contexto, l: Linha) => (l.visibility === 'private' ? '' : ` · ${deQuem(c, l)}`);
const habitoPorExtenso = (h: Habito) => `${h.weekdays.length === 7 ? 'Todos os dias' : `${h.weekdays.length} dias por semana`}, ${h.target_count}${h.unit ? ` ${h.unit}` : 'x'}`;

/** Disciplina ou pet pelo nome dito. Não cria nada sozinho quando há dúvida. */
async function porNome(c: Contexto, tabela: 'subjects' | 'pets', nome: unknown, coisa: string): Promise<Linha & { name: string }> {
  const l = await ler<(Linha & { name: string })[]>(c.db.from(tabela).select('*').limit(300));
  const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const iguais = l.filter((x) => limpo(x.name) === limpo(String(nome)));
  const perto = iguais.length ? iguais : l.filter((x) => limpo(x.name).includes(limpo(String(nome))));
  if (perto.length === 1) return perto[0]!;
  throw new Recusa(perto.length ? `Há mais de uma opção: ${perto.map((x) => x.name).join(', ')}. Pergunte qual.`
    : `Não achei ${coisa} “${String(nome)}”. ${l.length ? `Cadastradas: ${l.map((x) => x.name).join(', ')}.` : 'Nada cadastrado ainda.'} Pergunte se é uma dessas ou se deve cadastrar.`);
}

export const rotina: Ferramenta[] = [
  {
    nome: 'list_habits', descricao: 'Hábitos com o que foi feito hoje, sequência e constância nos últimos 30 dias.', campos: {},
    async executar(c) {
      const [h, r] = await Promise.all([
        ler<Habito[]>(c.db.from('habits').select('*').is('archived_at', null).order('created_at').limit(200)),
        ler<{ habit_id: string; logged_on: Dia; count: number }[]>(c.db.from('habit_logs').select('habit_id, logged_on, count').eq('created_by', c.eu.id).gte('logged_on', somarDias(c.hoje, -60)).order('logged_on', { ascending: false }).limit(1000)),
      ]);
      return { dados: h.map((x) => {
        const reg: Registros = Object.fromEntries(r.filter((y) => y.habit_id === x.id).map((y) => [y.logged_on, y.count]));
        const base = { weekdays: x.weekdays, target_count: x.target_count, desde: noFuso(x.created_at as string, c.fuso).dia };
        const t = taxa(base, reg, somarDias(c.hoje, -29), c.hoje);
        return { id: x.id, nome: x.name, previsto_hoje: cabeNoDia(x, c.hoje), hoje: `${reg[c.hoje] ?? 0} de ${x.target_count}${x.unit ? ` ${x.unit}` : ''}`, dias_seguidos: sequencia(base, reg, c.hoje), ultimos_30_dias: `${t.feitos} de ${t.previstos}`, de_quem: deQuem(c, x) };
      }) };
    },
  },
  {
    nome: 'create_habit', descricao: 'Cria um hábito. Autocuidado e consumo de água também são hábitos.',
    campos: { nome: texto('Nome'), dias: diasDaSemana, quantidade: inteiro('Quantas vezes ou unidades por dia; normalmente 1'), unidade: talvez(texto('Unidade, por exemplo copos')), lembretes: lista('Horários de lembrete HH:MM, só se a pessoa pediu', { type: 'string' }), para: campoPara },
    async executar(c, a) {
      if (Number(a.quantidade) < 1) throw new Recusa('A quantidade precisa ser maior que zero.');
      const h = await criar(c, 'habits', { name: a.nome, weekdays: dias(a.dias), target_count: a.quantidade, unit: a.unidade, reminder_times: (a.lembretes as string[]).slice(0, 10).map(hora), ...para(c, a.para) }) as Habito;
      return { dados: { id: h.id }, cartao: { fez: 'criou', tabela: 'habits', id: h.id, titulo: h.name, detalhe: habitoPorExtenso(h) + sufixo(c, h) } };
    },
  },
  {
    nome: 'update_habit', descricao: 'Altera ou arquiva um hábito. Preencha só o que muda.',
    campos: { id: campoId, nome: talvez(texto('Novo nome')), dias: talvez(diasDaSemana), quantidade: talvez(inteiro('Nova quantidade')), lembretes: talvez(lista('Novos horários HH:MM', { type: 'string' })), arquivar: talvez(simNao('true para parar de acompanhar, false para retomar')), para: talvez(campoPara) },
    sensivel: (c, a) => avisoDePartilha(c, 'habits', a, (l) => String(l.name)),
    async executar(c, a) {
      const h = await buscar(c, 'habits', a.id) as Habito;
      const n = await alterar(c, 'habits', h, {
        ...preenchidos({ name: a.nome, target_count: a.quantidade }), ...(a.dias ? { weekdays: dias(a.dias) } : {}), ...(a.lembretes ? { reminder_times: (a.lembretes as string[]).map(hora) } : {}),
        ...(a.arquivar === null ? {} : { archived_at: a.arquivar ? c.agora.toISOString() : null }), ...(a.para ? para(c, a.para) : {}),
      }) as Habito;
      return { dados: { id: n.id }, cartao: { fez: 'alterou', tabela: 'habits', id: n.id, titulo: n.name, detalhe: (n.archived_at ? 'Arquivado' : habitoPorExtenso(n)) + sufixo(c, n) } };
    },
  },
  {
    nome: 'log_habit', descricao: 'Registra que a própria pessoa fez um hábito. A quantidade é o total do dia, não um acréscimo.', campos: { id: campoId, data: talvez(campoData('Dia; null para hoje')), quantidade: inteiro('Total do dia') },
    async executar(c, a) {
      const h = await buscar(c, 'habits', a.id) as Habito;
      const d = a.data ? dia(a.data) : c.hoje;
      if (d > c.hoje) throw new Recusa('Não dá para registrar um dia que ainda não chegou.');
      if (Number(a.quantidade) < 1) throw new Recusa('A quantidade precisa ser maior que zero.');
      await ler(c.db.from('habit_logs').upsert({ habit_id: h.id, created_by: c.eu.id, logged_on: d, count: a.quantidade } as never, { onConflict: 'habit_id,created_by,logged_on' }).select('id').single());
      return { dados: { ok: true }, cartao: { fez: 'registrou', tabela: 'habits', id: h.id, titulo: h.name, detalhe: `${String(a.quantidade)} de ${h.target_count}${h.unit ? ` ${h.unit}` : ''}, ${dataHumana(d)}` } };
    },
  },
  {
    nome: 'list_goals', descricao: 'Metas em andamento, com progresso e prazo.', campos: {},
    async executar(c) {
      const l = await ler<Meta[]>(c.db.from('goals').select('*, goal_milestones(completed_at)').is('completed_at', null).order('due_on', { nullsFirst: false }).limit(200));
      return { dados: l.map((m) => { const p = progresso(m, m.goal_milestones); return { id: m.id, titulo: m.title, prazo: m.due_on ? comSemana(m.due_on) : null, progresso: p === null ? 'sem medida' : `${Math.round(p * 100)}%`, ...(m.target_value ? { atual: m.current_value, alvo: m.target_value, unidade: m.unit } : {}), de_quem: deQuem(c, m) }; }) };
    },
  },
  {
    nome: 'create_goal', descricao: 'Cria uma meta, com etapas se a pessoa pediu.',
    campos: { titulo: texto('Meta'), periodo: um('Período', Object.keys(PERIODO)), prazo: talvez(campoData('Prazo; null usa o fim do período')), prioridade: campoPrioridade, alvo: talvez(numero('Número a alcançar, se houver')), unidade: talvez(texto('Unidade do número')), descricao: talvez(texto('Detalhes')), etapas: lista('Etapas', { type: 'string' }), para: campoPara },
    async executar(c, a) {
      const p = PERIODO[a.periodo as keyof typeof PERIODO];
      const base = periodoDe(p, c.hoje);
      const prazo = a.prazo ? dia(a.prazo) : base.ate;
      const m = await criar(c, 'goals', { title: a.titulo, description: a.descricao, period: p, starts_on: prazo < base.de ? prazo : base.de, due_on: prazo, priority: prioridade(a.prioridade), target_value: a.alvo, unit: a.unidade, ...para(c, a.para) }) as Meta;
      const etapas = (a.etapas as string[]).filter((x) => x.trim()).slice(0, 30);
      const salvas = etapas.length ? (await c.db.from('goal_milestones').insert(etapas.map((title, position) => ({ goal_id: m.id, title, position })) as never).select('id')).data?.length ?? 0 : 0;
      return { dados: { id: m.id, ...(etapas.length ? { etapas_criadas: salvas, etapas_pedidas: etapas.length } : {}) }, cartao: { fez: 'criou', tabela: 'goals', id: m.id, titulo: m.title, detalhe: `${PERIODOS.find((x) => x.v === p)!.nome}, até ${dataHumana(prazo)}${sufixo(c, m)}` } };
    },
  },
  {
    nome: 'update_goal', descricao: 'Atualiza o progresso, o prazo ou conclui uma meta.', campos: { id: campoId, valor_atual: talvez(numero('Novo valor atual')), titulo: talvez(texto('Novo título')), prazo: talvez(campoData('Novo prazo')), concluir: talvez(simNao('true para concluir, false para reabrir')) },
    async executar(c, a) {
      const m = await buscar(c, 'goals', a.id) as Meta;
      const n = await alterar(c, 'goals', m, { ...preenchidos({ current_value: a.valor_atual, title: a.titulo }), ...(a.prazo ? { due_on: dia(a.prazo) } : {}), ...(a.concluir === null ? {} : { completed_at: a.concluir ? c.agora.toISOString() : null }) }) as Meta;
      return { dados: { id: n.id, atual: n.current_value, alvo: n.target_value }, cartao: { fez: a.concluir ? 'concluiu' : 'alterou', tabela: 'goals', id: n.id, titulo: n.title, detalhe: n.target_value ? `${n.current_value} de ${n.target_value}${n.unit ? ` ${n.unit}` : ''}` : undefined } };
    },
  },
  {
    nome: 'create_subject', descricao: 'Cadastra uma disciplina de estudo.', campos: { nome: texto('Nome da disciplina'), para: campoPara },
    async executar(c, a) {
      const s = await criar(c, 'subjects', { name: a.nome, ...para(c, a.para) });
      return { dados: { id: s.id }, cartao: { fez: 'criou', tabela: 'subjects', id: s.id, titulo: String(s.name), detalhe: `Disciplina${sufixo(c, s)}` } };
    },
  },
  {
    nome: 'create_exam', descricao: 'Cadastra uma prova ou trabalho dentro de uma disciplina já cadastrada. Aparece na agenda. Se a pessoa só disse “tenho prova” sem disciplina, use create_event.',
    campos: { disciplina: texto('Nome da disciplina'), titulo: texto('Título, por exemplo Prova 1'), tipo: um('Tipo', ['prova', 'trabalho']), data: campoData('Dia'), hora: campoHora('Horário'), conteudo: talvez(texto('O que cai')) },
    async executar(c, a) {
      const s = await porNome(c, 'subjects', a.disciplina, 'a disciplina');
      const e = await criar(c, 'exams', { subject_id: s.id, title: a.titulo, kind: a.tipo === 'prova' ? 'exam' : 'assignment', scheduled_at: momento(c, a.data, a.hora), topics: a.conteudo });
      return { dados: { id: e.id, quando: quando(c, e.scheduled_at) }, cartao: { fez: 'criou', tabela: 'exams', id: e.id, titulo: `${String(e.title)} de ${s.name}`, detalhe: dataHumana(dia(a.data), hora(a.hora)) + sufixo(c, e) } };
    },
  },
  {
    nome: 'create_study_session', descricao: 'Planeja ou registra um horário de estudo.', campos: { disciplina: texto('Nome da disciplina'), data: campoData('Dia'), inicio: campoHora('Início'), minutos: inteiro('Duração em minutos'), assunto: talvez(texto('Assunto')), ja_estudou: simNao('true se já aconteceu') },
    async executar(c, a) {
      if (Number(a.minutos) < 5 || Number(a.minutos) > 720) throw new Recusa('A duração precisa ficar entre 5 minutos e 12 horas.');
      const s = await porNome(c, 'subjects', a.disciplina, 'a disciplina');
      const e = await criar(c, 'study_sessions', { subject_id: s.id, starts_at: momento(c, a.data, a.inicio), duration_minutes: a.minutos, topic: a.assunto, completed_at: a.ja_estudou ? c.agora.toISOString() : null });
      return { dados: { id: e.id }, cartao: { fez: a.ja_estudou ? 'registrou' : 'criou', tabela: 'study_sessions', id: e.id, titulo: `Estudar ${s.name}`, detalhe: `${dataHumana(dia(a.data), hora(a.inicio))}, ${String(a.minutos)} min${sufixo(c, e)}` } };
    },
  },
  {
    nome: 'create_pet_care', descricao: 'Agenda um cuidado para um pet cadastrado: vacina, consulta, remédio, banho.',
    campos: { pet: texto('Nome do pet'), tipo: um('Tipo', ['vacina', 'consulta', 'medicamento', 'banho', 'outro']), titulo: texto('Título'), data: campoData('Dia'), hora: campoHora('Horário'), dose: talvez(texto('Dose, só se a pessoa disse')) },
    async executar(c, a) {
      const p = await porNome(c, 'pets', a.pet, 'o pet');
      const e = await criar(c, 'pet_care_records', { pet_id: p.id, kind: { vacina: 'vaccine', consulta: 'visit', medicamento: 'medication', banho: 'bath', outro: 'other' }[a.tipo as 'vacina'], title: a.titulo, due_at: momento(c, a.data, a.hora), dosage: a.dose });
      return { dados: { id: e.id }, cartao: { fez: 'criou', tabela: 'pet_care_records', id: e.id, titulo: `${String(e.title)} (${p.name})`, detalhe: dataHumana(dia(a.data), hora(a.hora)) + sufixo(c, e) } };
    },
  },
];
