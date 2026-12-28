import { analisar, lerSituacao, planejarCasa, planejarDia, planejarProva, planejarSemana, planejarViagem, reorganizar, salvarProposta, type Ajustes, type Proposta, type Quem } from '@/dados/planos';
import { lerRelatorio, type Escopo, type Relatorio } from '@/dados/relatorio';
import { diasEntre, inicioDaSemana, primeiroDoMes, somarDias, somarMeses, tituloDoMes, type Dia } from '@/domain/calendario';
import { reais } from '@/domain/dinheiro';
import { duracao } from '@/domain/vida';
import { campoData, campoId, comSemana, dia, id, inteiro, lista, objeto, Recusa, simNao, talvez, texto, um, type Args, type Contexto, type Ferramenta, type Saida } from '../base';

const quem = (c: Contexto): Quem => ({ db: c.db, eu: c.eu.id, fuso: c.fuso, agora: c.agora });
async function propor(c: Contexto, p: Proposta): Promise<Saida> {
  const plano = await salvarProposta(c.db, p);
  return {
    dados: { estado: 'proposta_para_aprovar', observacao: 'Nada mudou na agenda. A pessoa revisa e aprova no cartão que o aplicativo mostra.', titulo: p.title, avisos: p.notes, itens: p.items.map((i) => ({ dia: i.dia && comSemana(i.dia), titulo: i.titulo, detalhe: i.detalhe, ...(i.opcional ? { sugestao: true } : {}) })) },
    plano: { id: plano, titulo: p.title, itens: p.items.length },
  };
}
const ajustes = {
  primeiro: lista('Ids das tarefas que a pessoa quer antes das outras', { type: 'string' }),
  duracoes: lista('Tempo que cada tarefa leva, só quando a pessoa disser ou for evidente pelo título. O padrão é 45 minutos.', objeto({ tarefa_id: campoId, minutos: inteiro('Minutos') })),
};
const lerAjustes = (a: Args): Ajustes => ({ primeiro: a.primeiro as string[], minutos: Object.fromEntries((a.duracoes as { tarefa_id: string; minutos: number }[]).map((d) => [d.tarefa_id, d.minutos])) });

const variacao = (x: { atual: number; antes: number }, f: (n: number) => string = String) => `${f(x.atual)} (período anterior: ${f(x.antes)})`;
/** Só números prontos: a assistente explica, não calcula. */
export function relatorioParaModelo(c: Contexto, r: Relatorio) {
  const nome = (i: string) => (i === c.eu.id ? c.eu.nome : c.par?.id === i ? c.par.nome : 'quem saiu');
  return {
    periodo: `${comSemana(r.de)} a ${comSemana(r.ate)}`, de_quem: r.escopo === 'meu' ? 'da pessoa' : 'do casal, só com o que é compartilhado', compromissos: r.compromissos,
    tarefas_concluidas: variacao(r.tarefas), ...(r.tarefas.com_prazo ? { no_prazo: `${r.tarefas.no_prazo} de ${r.tarefas.com_prazo}` } : {}), tarefas_abertas_agora: r.tarefas.abertas, atrasadas_agora: r.tarefas.atrasadas,
    ...(r.escopo === 'nosso' ? { concluidas_por: Object.entries(r.tarefas.por_pessoa).map(([i, n]) => ({ quem: nome(i), quantas: n })) } : {}),
    habitos: r.habitos.map((h) => ({ nome: h.nome, ...(r.escopo === 'nosso' ? { quem: nome(h.pessoa) } : {}), feito: `${h.feitos} de ${h.previstos} dias` })),
    estudo: variacao(r.estudos, duracao), treinos: variacao(r.treinos), ...(r.sono ? { sono_medio: `${duracao(r.sono.minutos)} em ${r.sono.noites} noites registradas` } : {}),
    metas_concluidas: r.metas.concluidas, metas_em_andamento: r.metas.andamento.slice(0, 20).map((m) => ({ titulo: m.titulo, progresso: m.progresso === null ? 'sem medida' : `${Math.round(m.progresso * 100)}%`, prazo: m.prazo && comSemana(m.prazo) })),
    projetos_concluidos: r.projetos.concluidos, tarefas_de_projeto_concluidas: r.projetos.tarefas, itens_comprados: r.casa.compras, cuidados_com_pets: r.casa.pets, viagens: r.casa.viagens,
    ...(r.dinheiro ? { entradas: reais(r.dinheiro.entradas), despesas: reais(r.dinheiro.despesas), entradas_mes_anterior: reais(r.dinheiro.entradas_antes), despesas_mes_anterior: reais(r.dinheiro.despesas_antes), por_categoria: r.dinheiro.categorias.map((x) => ({ categoria: x.category ?? 'Sem categoria', total: reais(x.amount_cents) })) } : {}),
    observacao: 'Números prontos; não recalcule. Não faça avaliação médica de sono, treino ou hábitos.',
  };
}
async function relatorio(c: Contexto, de: Dia, ate: Dia, visao: unknown, mes = false): Promise<Saida> {
  if (visao === 'casal' && !c.par) throw new Recusa('Ainda não há outra pessoa no Nosso Espaço.');
  const escopo: Escopo = visao === 'casal' ? 'nosso' : 'meu';
  return { dados: relatorioParaModelo(c, await lerRelatorio(c.db, { de, ate, escopo, eu: c.eu.id, par: c.par?.id ?? null, fuso: c.fuso, hoje: c.hoje, mes })) };
}
const VISAO = um('minha (o que a pessoa fez) ou casal (só o compartilhado)', ['minha', 'casal']);

export const planos: Ferramenta[] = [
  {
    nome: 'analyze_schedule', descricao: 'Mostra horários livres, choques de horário, tarefas atrasadas e o que vence no período. Só leitura.', campos: { de: campoData('Primeiro dia'), ate: campoData('Último dia') },
    async executar(c, a) {
      const [de, ate] = [dia(a.de), dia(a.ate)];
      if (ate < de || diasEntre(de, ate) > 31) throw new Recusa('Escolha um período de até um mês.');
      const r = analisar(await lerSituacao(quem(c), de, ate));
      const t = (x: { id: string; title: string; due_date: Dia | null }) => ({ id: x.id, titulo: x.title, prazo: x.due_date && comSemana(x.due_date) });
      return { dados: { dias: r.dias.map((d) => ({ dia: comSemana(d.dia), compromissos: d.compromissos, livre: d.livres, tempo_livre: duracao(d.minutos_livres) })), choques: r.conflitos.map((x) => ({ ...x, dia: comSemana(x.dia) })), atrasadas: r.atrasadas.slice(0, 40).map(t), vencem_no_periodo: r.vencem_no_periodo.slice(0, 40).map(t) } };
    },
  },
  { nome: 'generate_daily_plan', descricao: 'Monta uma proposta para hoje: encaixa tarefas nos horários livres. A pessoa aprova no aplicativo.', campos: ajustes, executar: async (c, a) => propor(c, await planejarDia(quem(c), lerAjustes(a))) },
  { nome: 'generate_weekly_plan', descricao: 'Monta uma proposta para os próximos 7 dias com tarefas, prazos e horários livres. É a resposta para “organize minha semana”. A pessoa aprova no aplicativo.', campos: ajustes, executar: async (c, a) => propor(c, await planejarSemana(quem(c), lerAjustes(a))) },
  { nome: 'reorganize_week', descricao: 'Propõe novo horário para o que foi planejado e não foi feito, e novo prazo para o que venceu. Não mexe em outros compromissos.', campos: {}, executar: async (c) => propor(c, await reorganizar(quem(c))) },
  {
    nome: 'plan_studies', descricao: 'Espalha sessões de estudo até a véspera da prova. Precisa da prova ou da disciplina cadastrada, com data. Se a pessoa disser o que cai, mande em conteudos.',
    campos: { prova_id: talvez(texto('Id da prova')), disciplina_id: talvez(texto('Id da disciplina, se não houver prova cadastrada')), ate: talvez(campoData('Dia da prova, se não estiver cadastrada')), minutos: talvez(inteiro('Duração de cada sessão; null para 60')), conteudos: lista('Assuntos a estudar; vazio usa os cadastrados', { type: 'string' }) },
    executar: async (c, a) => propor(c, await planejarProva(quem(c), {
      ...(a.prova_id ? { prova: id(a.prova_id) } : {}), ...(a.disciplina_id ? { disciplina: id(a.disciplina_id) } : {}), ...(a.ate ? { ate: dia(a.ate) } : {}), ...(a.minutos ? { minutos: Number(a.minutos) } : {}),
      conteudos: (a.conteudos as string[]).filter((x) => x.trim()).slice(0, 40).map((x) => x.slice(0, 200)),
    })),
  },
  {
    nome: 'plan_household', descricao: 'Propõe dias para as tarefas da casa sem prazo e sugere uma rotina básica.', campos: { do_casal: simNao('true para a casa de vocês, false só para a pessoa') },
    async executar(c, a) { if (a.do_casal && !c.par) throw new Recusa('Ainda não há outra pessoa no Nosso Espaço.'); return propor(c, await planejarCasa(quem(c), Boolean(a.do_casal))); },
  },
  {
    nome: 'plan_trip', descricao: 'Propõe bagagem, documentos e tarefas de preparação para uma viagem já cadastrada.', campos: { viagem_id: campoId, levar_tambem: lista('Itens extras que façam sentido para o destino e o que a pessoa contou', { type: 'string' }) },
    executar: async (c, a) => propor(c, await planejarViagem(quem(c), id(a.viagem_id), (a.levar_tambem as string[]).map((x) => x.slice(0, 200)))),
  },
  { nome: 'generate_daily_report', descricao: 'Números de um dia: compromissos, tarefas e hábitos.', campos: { data: talvez(campoData('Dia; null para hoje')), visao: VISAO }, async executar(c, a) { const d = a.data ? dia(a.data) : c.hoje; return relatorio(c, d, d, a.visao); } },
  {
    nome: 'generate_weekly_report', descricao: 'Números de uma semana, de domingo a sábado: produtividade, pendências, estudos, hábitos, metas.', campos: { dia_da_semana: talvez(campoData('Qualquer dia da semana desejada; null para a atual')), visao: VISAO },
    async executar(c, a) { const de = inicioDaSemana(a.dia_da_semana ? dia(a.dia_da_semana) : c.hoje); return relatorio(c, de, somarDias(de, 6), a.visao); },
  },
  {
    nome: 'generate_monthly_report', descricao: 'Números de um mês: finanças, hábitos, metas, projetos e atividades concluídas.', campos: { mes: talvez(texto('AAAA-MM; null para o mês atual')), visao: VISAO },
    async executar(c, a) { const de = a.mes ? dia(`${String(a.mes)}-01`) : primeiroDoMes(c.hoje); const r = await relatorio(c, de, somarDias(somarMeses(de, 1), -1), a.visao, true); return { dados: { mes: tituloDoMes(de), ...(r.dados as object) } }; },
  },
];
