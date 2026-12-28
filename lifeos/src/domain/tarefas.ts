import { somarDias, type Dia } from './calendario';
import { lerRegra, proxima } from './recorrencia';

export type Prioridade = 'low' | 'medium' | 'high';
export type TarefaBase = {
  id: string; title: string; due_date: Dia | null; due_time: string | null; priority: Prioridade;
  completed_at: string | null; recurrence_rule: string | null; created_at: string;
};
const peso: Record<Prioridade, number> = { high: 0, medium: 1, low: 2 };

export function ordenar<T extends TarefaBase>(lista: readonly T[]): T[] {
  const fim = '9999';
  return [...lista].sort((a, b) => (a.due_date ?? fim).localeCompare(b.due_date ?? fim) || peso[a.priority] - peso[b.priority]
    || (a.due_time ?? '99').localeCompare(b.due_time ?? '99') || a.created_at.localeCompare(b.created_at));
}

export function agrupar<T extends TarefaBase>(lista: readonly T[], hoje: Dia): { nome: string; tarefas: T[] }[] {
  const semana = somarDias(hoje, 7);
  const onde = (t: T) => {
    if (t.completed_at) return 'Concluídas';
    if (!t.due_date) return 'Sem prazo';
    if (t.due_date < hoje) return 'Atrasadas';
    if (t.due_date === hoje) return 'Hoje';
    return t.due_date <= semana ? 'Próximos 7 dias' : 'Mais adiante';
  };
  const ordenadas = ordenar(lista);
  return ['Atrasadas', 'Hoje', 'Próximos 7 dias', 'Mais adiante', 'Sem prazo', 'Concluídas']
    .map((nome) => {
      const tarefas = ordenadas.filter((t) => onde(t) === nome);
      if (nome === 'Concluídas') tarefas.sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
      return { nome, tarefas };
    }).filter((g) => g.tarefas.length > 0);
}

/** Data da próxima repetição ao concluir. Atrasos não acumulam: vai direto para a primeira data de hoje em diante. */
export function proximaData(t: Pick<TarefaBase, 'due_date' | 'recurrence_rule'>, hoje: Dia): Dia | null {
  const regra = lerRegra(t.recurrence_rule);
  return regra && t.due_date ? proxima(t.due_date, regra, t.due_date, hoje) : null;
}
