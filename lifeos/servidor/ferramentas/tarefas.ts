import { somarDias, type Dia } from '@/domain/calendario';
import { COMODOS } from '@/domain/casa';
import { descreverRegra, lerRegra, primeiroDia } from '@/domain/recorrencia';
import { ordenar, proximaData, type TarefaBase } from '@/domain/tarefas';
import {
  alterar, avisoDePartilha, buscar, campoData, campoHora, campoId, campoPara, campoRepetir, comSemana, criar, dataHumana, deQuem, dia, hora, ler, para, quem, Recusa, regra, talvez, texto, um, lista,
  type Args, type Contexto, type Ferramenta, type Linha,
} from '../base';
import { naVisao, VISAO } from './agenda';

type Tarefa = Linha & TarefaBase & { visibility: string; description: string | null; category: string | null; room: string | null; status: string; parent_id: string | null };
const nome = (l: Linha) => String(l.title);
export const PRIORIDADE = { alta: 'high', media: 'medium', baixa: 'low' } as const;
export const campoPrioridade = um('Prioridade', Object.keys(PRIORIDADE));
export const prioridade = (v: unknown) => PRIORIDADE[v as keyof typeof PRIORIDADE];
const nomeDaPrioridade = { high: 'alta', medium: 'média', low: 'baixa' };

const detalhe = (c: Contexto, t: Tarefa) => {
  const r = lerRegra(t.recurrence_rule);
  return [t.due_date ? dataHumana(t.due_date, t.due_time) : 'Sem prazo', r && t.due_date ? descreverRegra(r, t.due_date) : '', t.visibility === 'private' ? '' : deQuem(c, t)].filter(Boolean).join(' · ');
};
const cartao = (c: Contexto, t: Tarefa, fez: 'criou' | 'alterou' | 'concluiu' | 'reabriu') => ({ fez, tabela: 'tasks', id: t.id, titulo: t.title, detalhe: detalhe(c, t) });
const paraModelo = (c: Contexto, t: Tarefa) => ({
  id: t.id, titulo: t.title, prazo: t.due_date ? comSemana(t.due_date) : null, hora: t.due_time?.slice(0, 5), prioridade: nomeDaPrioridade[t.priority], situacao: t.completed_at ? 'concluída' : t.status === 'doing' ? 'em andamento' : 'aberta',
  comodo: t.room ?? undefined, atrasada: !t.completed_at && t.due_date !== null && t.due_date < c.hoje ? true : undefined, de_quem: deQuem(c, t), criada_por: quem(c, t.created_by) ?? undefined, concluida_por: quem(c, t.completed_by) ?? undefined,
});

export const tarefas: Ferramenta[] = [
  {
    nome: 'list_tasks', descricao: 'Lista tarefas pessoais, do casal e da casa.',
    campos: { visao: VISAO, situacao: um('Quais', ['abertas', 'atrasadas', 'concluidas_na_semana']), ate: talvez(campoData('Só com prazo até este dia')), busca: talvez(texto('Trecho do título')) },
    async executar(c, a) {
      let q = c.db.from('tasks').select('*').is('parent_id', null).limit(300);
      q = a.situacao === 'concluidas_na_semana' ? q.gte('completed_at', `${somarDias(c.hoje, -7)}T00:00:00Z`) : q.is('completed_at', null);
      if (a.situacao === 'atrasadas') q = q.lt('due_date', c.hoje);
      if (a.ate) q = q.lte('due_date', dia(a.ate));
      if (a.busca) q = q.ilike('title', `%${String(a.busca).replace(/[%_\\]/g, '\\$&')}%`);
      const l = (await ler<Tarefa[]>(q)).filter(naVisao(c, a.visao));
      return { dados: { total: l.length, tarefas: ordenar(l).slice(0, 80).map((t) => paraModelo(c, t)) } };
    },
  },
  {
    nome: 'create_task', descricao: 'Cria uma tarefa. Para “meu marido/minha esposa/meu par precisa…”, use para = meu_par.',
    campos: {
      titulo: texto('O que precisa ser feito, começando por verbo'), prazo: talvez(campoData('Prazo')), hora: talvez(campoHora('Hora do prazo')), prioridade: campoPrioridade,
      categoria: talvez(texto('Categoria')), comodo: talvez(um('Cômodo, só para tarefa da casa', COMODOS)), descricao: talvez(texto('Detalhes')), para: campoPara, repetir: campoRepetir,
      etapas: lista('Etapas dentro da tarefa, se a pessoa pediu', { type: 'string' }),
    },
    async executar(c, a) {
      if (a.repetir && !a.prazo) throw new Recusa('Para repetir, a tarefa precisa de uma primeira data.');
      if (a.hora && !a.prazo) throw new Recusa('Para ter hora, a tarefa precisa de uma data.');
      const r = a.prazo ? regra(a.repetir, dia(a.prazo)) : null;
      const prazo = a.prazo ? (r ? primeiroDia(dia(a.prazo), lerRegra(r)!) : dia(a.prazo)) : null;
      const t = await criar(c, 'tasks', {
        title: a.titulo, description: a.descricao, category: a.categoria, room: a.comodo, due_date: prazo, due_time: a.hora === null ? null : hora(a.hora), priority: prioridade(a.prioridade), recurrence_rule: r, ...para(c, a.para),
      }) as Tarefa;
      const etapas = (a.etapas as string[]).filter((x) => x.trim()).slice(0, 30);
      let etapasSalvas = 0;
      if (etapas.length) {
        const s = await c.db.from('tasks').insert(etapas.map((title, position) => ({ parent_id: t.id, title, position })) as never).select('id');
        etapasSalvas = s.data?.length ?? 0;
      }
      return { dados: { ...paraModelo(c, t), ...(etapas.length ? { etapas_criadas: etapasSalvas, etapas_pedidas: etapas.length } : {}) }, cartao: cartao(c, t, 'criou') };
    },
  },
  {
    nome: 'update_task', descricao: 'Altera uma tarefa. Preencha só o que muda; o resto fica null.',
    campos: {
      id: campoId, titulo: talvez(texto('Novo título')), prazo: talvez(campoData('Novo prazo')), hora: talvez(campoHora('Nova hora')), prioridade: talvez(campoPrioridade), descricao: talvez(texto('Nova descrição')),
      situacao: talvez(um('Situação; para concluir use complete_task', ['aberta', 'em_andamento'])), para: talvez(campoPara), limpar: lista('Campos para esvaziar', um('Campo', ['prazo', 'hora', 'descricao'])),
    },
    sensivel: (c, a) => avisoDePartilha(c, 'tasks', a, nome),
    async executar(c, a) {
      const t = await buscar(c, 'tasks', a.id) as Tarefa;
      const m: Args = {};
      const limpar = a.limpar as string[];
      if (limpar.includes('prazo') && t.recurrence_rule) throw new Recusa('Uma tarefa que se repete precisa de prazo.');
      if (limpar.includes('prazo')) Object.assign(m, { due_date: null, due_time: null });
      if (limpar.includes('hora')) m.due_time = null;
      if (limpar.includes('descricao')) m.description = null;
      if (a.titulo) m.title = a.titulo;
      if (a.prazo) m.due_date = dia(a.prazo);
      if (a.hora) m.due_time = hora(a.hora);
      if (m.due_time && !(m.due_date ?? t.due_date)) throw new Recusa('Para ter hora, a tarefa precisa de uma data.');
      if (a.prioridade) m.priority = prioridade(a.prioridade);
      if (a.descricao) m.description = a.descricao;
      if (a.situacao) m.status = a.situacao === 'aberta' ? 'todo' : 'doing';
      if (a.para) Object.assign(m, para(c, a.para));
      const n = await alterar(c, 'tasks', t, m) as Tarefa;
      return { dados: paraModelo(c, n), cartao: cartao(c, n, t.completed_at && !n.completed_at ? 'reabriu' : 'alterou') };
    },
  },
  {
    nome: 'complete_task', descricao: 'Conclui uma tarefa. Se ela se repete, a próxima é criada.', campos: { id: campoId },
    async executar(c, a) {
      const t = await buscar(c, 'tasks', a.id) as Tarefa;
      if (t.completed_at) throw new Recusa('Esta tarefa já estava concluída.');
      const proxima: Dia | null = proximaData(t, c.hoje);
      await ler(c.db.rpc('complete_task', { p_id: t.id, p_next: proxima }));
      const n = await buscar(c, 'tasks', t.id) as Tarefa;
      return { dados: { ...paraModelo(c, n), proxima_em: proxima ? comSemana(proxima) : null }, cartao: { ...cartao(c, n, 'concluiu'), ...(proxima ? { detalhe: `A próxima é ${dataHumana(proxima)}` } : {}) } };
    },
  },
  {
    nome: 'assign_task', descricao: 'Define quem é responsável por uma tarefa compartilhada.', campos: { id: campoId, responsavel: um('Quem', ['eu', 'meu_par', 'ninguem']) },
    async sensivel(c, a) { return avisoDePartilha(c, 'tasks', { id: a.id, para: 'nos_dois' }, nome); },
    async executar(c, a) {
      const t = await buscar(c, 'tasks', a.id) as Tarefa;
      const n = await alterar(c, 'tasks', t, para(c, a.responsavel === 'meu_par' ? 'meu_par' : a.responsavel === 'eu' ? 'eu_para_nos_dois' : 'nos_dois')) as Tarefa;
      return { dados: paraModelo(c, n), cartao: cartao(c, n, 'alterou') };
    },
  },
];
