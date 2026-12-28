import type { SupabaseClient } from '@supabase/supabase-js';

import { expandir, type EventoBase } from '@/domain/agenda';
import { diasEntre, inicioDaSemana, instante, noFuso, somarDias, type Dia } from '@/domain/calendario';
import { taxa, type Registros } from '@/domain/habitos';
import { progresso } from '@/domain/metas';
import { minutosEntre, porDia, porSemana, type Coluna } from '@/domain/vida';
import { lerEventos } from './eventos';
import { ler, lerTudo } from './paginas';

export type Escopo = 'meu' | 'nosso';
export type Contagem = { atual: number; antes: number };
export type Relatorio = {
  de: Dia; ate: Dia; escopo: Escopo; ate_agora: Dia;
  compromissos: number;
  tarefas: Contagem & { no_prazo: number; com_prazo: number; atrasadas: number; abertas: number; por_pessoa: Record<string, number>; serie: Coluna[] };
  habitos: { nome: string; pessoa: string; feitos: number; previstos: number }[];
  estudos: Contagem & { serie: Coluna[] };
  treinos: Contagem & { minutos: number };
  sono: { noites: number; minutos: number } | null;
  metas: { concluidas: string[]; andamento: { titulo: string; progresso: number | null; prazo: Dia | null }[] };
  projetos: { concluidos: string[]; tarefas: number };
  casa: { compras: number; pets: number; viagens: string[] };
  dinheiro: { entradas: number; despesas: number; entradas_antes: number; despesas_antes: number; categorias: { category: string | null; amount_cents: number }[]; meses: { month: Dia; income: number; expense: number }[] } | null;
};
type Base = { visibility: string; assigned_to: string | null; completed_at: string | null; completed_by: string | null };

/**
 * Números de um período, sempre calculados aqui, nunca pela IA. Em “nosso” só entra o que é compartilhado:
 * o filtro vai na consulta, então nem o próprio dado privado de quem pede aparece num relatório do casal.
 */
export async function lerRelatorio(db: SupabaseClient, p: { de: Dia; ate: Dia; escopo: Escopo; eu: string; par: string | null; fuso: string; hoje: Dia; mes: boolean }): Promise<Relatorio> {
  const { de, ate, escopo, eu, par, fuso, hoje } = p;
  const dias = diasEntre(de, ate) + 1;
  const antesDe = p.mes ? somarDias(de, -1).slice(0, 8) + '01' : somarDias(de, -dias);
  const i0 = instante(antesDe, '00:00', fuso).toISOString();
  const i1 = instante(de, '00:00', fuso).toISOString();
  const i2 = instante(somarDias(ate, 1), '00:00', fuso).toISOString();
  const nosso = escopo === 'nosso';
  const pagina = <T>(tabela: string, colunas: string, coluna: string, extra?: 'feitas') => lerTudo<T>((x, y) => {
    let q = db.from(tabela).select(colunas).gte(coluna, i0).lt(coluna, i2);
    if (nosso) q = q.neq('visibility', 'private');
    if (extra === 'feitas') q = q.not('completed_at', 'is', null);
    return q.order(coluna).order('id').range(x, y);
  });
  const soCompartilhado = <T>(q: T): T => (nosso ? (q as { neq(c: string, v: string): T }).neq('visibility', 'private') : q);
  // Meu: o que eu fiz, inclusive no que é dos dois. Nosso: o que qualquer um fez no que é dos dois.
  const minhas = (x: { completed_by?: string | null; created_by?: string | null }, campo: 'completed_by' | 'created_by' = 'completed_by') => nosso || x[campo] === eu;
  const [eventos, tarefas, abertas, habitos, registros, estudos, treinos, sono, metas, tarefasDeProjeto, projetos, compras, pets, viagens, dinheiro, dinheiroAntes] = await Promise.all([
    lerEventos<EventoBase & Base>(db, de, ate, fuso),
    pagina<Base & { id: string; due_date: Dia | null; parent_id: string | null }>('tasks', 'id, due_date, parent_id, visibility, assigned_to, completed_at, completed_by', 'completed_at'),
    lerTudo<Base & { due_date: Dia | null }>((x, y) => soCompartilhado(db.from('tasks').select('id, due_date, visibility, assigned_to').is('completed_at', null).is('parent_id', null)).order('id').range(x, y)),
    lerTudo<{ id: string; name: string; weekdays: number[]; target_count: number; created_at: string; archived_at: string | null; visibility: string }>((x, y) => soCompartilhado(db.from('habits').select('id, name, weekdays, target_count, created_at, archived_at, visibility')).order('created_at').order('id').range(x, y)),
    lerTudo<{ habit_id: string; created_by: string | null; logged_on: Dia; count: number }>((x, y) => soCompartilhado(db.from('habit_logs').select('habit_id, created_by, logged_on, count').gte('logged_on', de).lte('logged_on', ate)).order('id').range(x, y)),
    pagina<{ starts_at: string; duration_minutes: number; created_by: string | null; completed_by: string | null }>('study_sessions', 'starts_at, duration_minutes, created_by, completed_by', 'starts_at', 'feitas'),
    pagina<{ starts_at: string; duration_minutes: number | null; created_by: string | null }>('workouts', 'starts_at, duration_minutes, created_by', 'starts_at'),
    pagina<{ slept_at: string; woke_at: string; created_by: string | null }>('sleep_logs', 'slept_at, woke_at, created_by', 'woke_at'),
    lerTudo<Base & { title: string; due_on: Dia | null; target_value: number | null; current_value: number; goal_milestones: { completed_at: string | null }[] }>((x, y) => soCompartilhado(db.from('goals').select('id, title, due_on, target_value, current_value, visibility, assigned_to, completed_at, completed_by, goal_milestones(completed_at)').or(`completed_at.is.null,completed_at.gte.${i1}`)).order('due_on', { nullsFirst: false }).order('id').range(x, y)),
    pagina<Base>('project_tasks', 'id, visibility, assigned_to, completed_at, completed_by', 'completed_at'),
    pagina<Base & { name: string }>('projects', 'id, name, visibility, assigned_to, completed_at, completed_by', 'completed_at'),
    pagina<Base>('shopping_items', 'id, visibility, assigned_to, completed_at, completed_by', 'completed_at'),
    pagina<Base>('pet_care_records', 'id, visibility, assigned_to, completed_at, completed_by', 'completed_at'),
    lerTudo<{ destination: string }>((x, y) => soCompartilhado(db.from('trips').select('id, destination').lte('starts_on', ate).gte('ends_on', de)).order('id').range(x, y)),
    p.mes ? ler<{ income: number; expense: number; by_category: { category: string | null; amount_cents: number }[]; months: { month: Dia; income: number; expense: number }[] }>(db.rpc('finance_report', { p_month: de, p_scope: nosso ? 'ours' : 'mine' })) : null,
    p.mes ? ler<{ income: number; expense: number }>(db.rpc('finance_report', { p_month: antesDe, p_scope: nosso ? 'ours' : 'mine' })) : null,
  ]);
  const [inicio, fim] = [Date.parse(i1), Date.parse(i2)];
  const neste = (iso: string | null): boolean => { const t = iso ? Date.parse(iso) : NaN; return t >= inicio && t < fim; };
  const dia = (iso: string) => noFuso(iso, fuso).dia;
  const conta = <T>(l: readonly T[], quando: (x: T) => string, valor: (x: T) => number = () => 1): Contagem => ({
    atual: l.filter((x) => neste(quando(x))).reduce((n, x) => n + valor(x), 0), antes: l.filter((x) => !neste(quando(x))).reduce((n, x) => n + valor(x), 0),
  });
  const feitas = tarefas.filter((t) => t.parent_id === null && minhas(t));
  const nestePeriodo = feitas.filter((t) => neste(t.completed_at));
  const comPrazo = nestePeriodo.filter((t) => t.due_date !== null);
  // O dia de hoje ainda não acabou, mas já conta; dias futuros não diminuem a taxa de ninguém.
  const limite = ate < hoje ? ate : hoje;
  const pessoas = nosso && par ? [eu, par] : [eu];
  const serie = (l: { dia: Dia; valor: number }[]) => (dias <= 7 ? porDia(l, ate, dias) : porSemana(l, ate, diasEntre(inicioDaSemana(de), inicioDaSemana(ate)) / 7 + 1));
  const meusEstudos = estudos.filter((s) => minhas(s));
  const meusTreinos = treinos.filter((t) => minhas(t, 'created_by'));
  const noites = sono.filter((n) => minhas(n, 'created_by') && neste(n.woke_at));
  const servem = expandir(eventos.filter((e) => (nosso ? e.visibility !== 'private' : e.visibility === 'private' || !e.assigned_to || e.assigned_to === eu)), de, ate, fuso);
  return {
    de, ate, escopo, ate_agora: limite,
    compromissos: servem.length,
    tarefas: {
      ...conta(feitas, (t) => t.completed_at!), com_prazo: comPrazo.length, no_prazo: comPrazo.filter((t) => dia(t.completed_at!) <= t.due_date!).length,
      ...(() => { const l = abertas.filter((t) => nosso || t.visibility === 'private' || !t.assigned_to || t.assigned_to === eu); return { abertas: l.length, atrasadas: l.filter((t) => t.due_date && t.due_date < hoje).length }; })(),
      por_pessoa: nestePeriodo.reduce<Record<string, number>>((m, t) => { const k = t.completed_by ?? ''; m[k] = (m[k] ?? 0) + 1; return m; }, {}),
      serie: serie(nestePeriodo.map((t) => ({ dia: dia(t.completed_at!), valor: 1 }))),
    },
    habitos: limite < de ? [] : habitos.filter((h) => !h.archived_at).flatMap((h) => pessoas.map((pessoa) => {
      const r: Registros = Object.fromEntries(registros.filter((x) => x.habit_id === h.id && x.created_by === pessoa).map((x) => [x.logged_on, x.count]));
      return { nome: h.name, pessoa, ...taxa({ weekdays: h.weekdays, target_count: h.target_count, desde: dia(h.created_at) }, r, de, limite) };
    })).filter((h) => h.previstos > 0),
    estudos: { ...conta(meusEstudos, (s) => s.starts_at, (s) => s.duration_minutes), serie: serie(meusEstudos.filter((s) => neste(s.starts_at)).map((s) => ({ dia: dia(s.starts_at), valor: s.duration_minutes }))) },
    treinos: { ...conta(meusTreinos, (t) => t.starts_at), minutos: meusTreinos.filter((t) => neste(t.starts_at)).reduce((n, t) => n + (t.duration_minutes ?? 0), 0) },
    sono: noites.length ? { noites: noites.length, minutos: Math.round(noites.reduce((n, x) => n + minutosEntre(x.slept_at, x.woke_at), 0) / noites.length) } : null,
    metas: {
      concluidas: metas.filter((m) => neste(m.completed_at) && minhas(m)).map((m) => m.title),
      andamento: metas.filter((m) => !m.completed_at).map((m) => ({ titulo: m.title, progresso: progresso(m, m.goal_milestones), prazo: m.due_on })),
    },
    projetos: { concluidos: projetos.filter((x) => neste(x.completed_at) && minhas(x)).map((x) => x.name), tarefas: tarefasDeProjeto.filter((x) => neste(x.completed_at) && minhas(x)).length },
    casa: { compras: compras.filter((x) => neste(x.completed_at) && minhas(x)).length, pets: pets.filter((x) => neste(x.completed_at) && minhas(x)).length, viagens: viagens.map((v) => v.destination) },
    dinheiro: dinheiro ? { entradas: dinheiro.income, despesas: dinheiro.expense, entradas_antes: dinheiroAntes?.income ?? 0, despesas_antes: dinheiroAntes?.expense ?? 0, categorias: dinheiro.by_category, meses: dinheiro.months } : null,
  };
}
