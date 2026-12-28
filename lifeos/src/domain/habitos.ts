import { diaDaSemana, diasEntre, somarDias, type Dia } from './calendario';

export type HabitoBase = { weekdays: number[]; target_count: number; desde: Dia };
/** Quantidade registrada por dia. */
export type Registros = Record<Dia, number>;

export const cabeNoDia = (h: Pick<HabitoBase, 'weekdays'>, d: Dia): boolean => h.weekdays.includes(diaDaSemana(d));
export const cumpriu = (h: HabitoBase, r: Registros, d: Dia): boolean => (r[d] ?? 0) >= h.target_count;

/** Dias previstos seguidos cumpridos. O dia de hoje só conta se já foi cumprido; em aberto, não quebra. */
export function sequencia(h: HabitoBase, r: Registros, hoje: Dia): number {
  let n = 0;
  for (let d = hoje, i = 0; i < 3660; d = somarDias(d, -1), i++) {
    if (!cabeNoDia(h, d)) continue;
    if (cumpriu(h, r, d)) n++;
    else if (d !== hoje) break;
  }
  return n;
}

/** Dias cumpridos sobre os previstos no período, a partir da criação do hábito. */
export function taxa(h: HabitoBase, r: Registros, de: Dia, ate: Dia): { feitos: number; previstos: number } {
  const inicio = h.desde > de ? h.desde : de;
  let feitos = 0;
  let previstos = 0;
  for (let i = 0; i <= diasEntre(inicio, ate); i++) {
    const d = somarDias(inicio, i);
    if (!cabeNoDia(h, d)) continue;
    previstos++;
    if (cumpriu(h, r, d)) feitos++;
  }
  return { feitos, previstos };
}
