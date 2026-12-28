import { inicioDaSemana, somarDias, somarMeses, type Dia } from './calendario';

export type Periodo = 'year' | 'semester' | 'quarter' | 'month' | 'week';
export const PERIODOS: readonly { v: Periodo; nome: string }[] = [
  { v: 'week', nome: 'Semana' }, { v: 'month', nome: 'Mês' }, { v: 'quarter', nome: 'Trimestre' }, { v: 'semester', nome: 'Semestre' }, { v: 'year', nome: 'Ano' },
];

export const PRIORIDADES = [{ v: 'low', nome: 'Baixa' }, { v: 'medium', nome: 'Média' }, { v: 'high', nome: 'Alta' }] as const;

/** Período do calendário que contém o dia: a meta “do trimestre” vai até o fim do trimestre. */
export function periodoDe(p: Periodo, dia: Dia): { de: Dia; ate: Dia } {
  if (p === 'week') { const de = inicioDaSemana(dia); return { de, ate: somarDias(de, 6) }; }
  const n = { month: 1, quarter: 3, semester: 6, year: 12 }[p];
  const m = Math.floor((+dia.slice(5, 7) - 1) / n) * n + 1;
  const de = `${dia.slice(0, 5)}${String(m).padStart(2, '0')}-01`;
  return { de, ate: somarDias(somarMeses(de, n), -1) };
}

type MetaBase = { completed_at: string | null; target_value: number | null; current_value: number };
/** De 0 a 1. Usa o número da meta; sem número, as etapas; sem nenhum dos dois, não há como medir (null). */
export function progresso(m: MetaBase, etapas: readonly { completed_at: string | null }[]): number | null {
  if (m.completed_at) return 1;
  if (m.target_value) return Math.max(0, Math.min(1, m.current_value / m.target_value));
  return etapas.length ? etapas.filter((e) => e.completed_at).length / etapas.length : null;
}
