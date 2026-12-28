import { diaDaSemana, diaExiste, nomeDoDia, nomeDoMes, somarDias, type Dia } from './calendario';

/** Parte do padrão iCalendar (RRULE) que o app usa; o Google Agenda entende o mesmo texto. */
export type Regra = { freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'; intervalo: number; dias?: number[]; ate?: Dia };
const SIGLAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export function lerRegra(texto: string | null): Regra | null {
  if (!texto) return null;
  const p = Object.fromEntries(texto.split(';').map((x) => x.split('=') as [string, string]));
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(p.FREQ ?? '')) return null;
  const ate = p.UNTIL ? `${p.UNTIL.slice(0, 4)}-${p.UNTIL.slice(4, 6)}-${p.UNTIL.slice(6, 8)}` : undefined;
  return {
    freq: p.FREQ as Regra['freq'],
    intervalo: Number(p.INTERVAL ?? 1),
    ...(p.BYDAY ? { dias: p.BYDAY.split(',').map((s) => SIGLAS.indexOf(s)).filter((n) => n >= 0) } : {}),
    ...(ate ? { ate } : {}),
  };
}
export function escreverRegra(r: Regra): string {
  return [
    `FREQ=${r.freq}`,
    r.intervalo > 1 ? `INTERVAL=${r.intervalo}` : '',
    r.freq === 'WEEKLY' && r.dias?.length ? `BYDAY=${[...r.dias].sort((a, b) => a - b).map((d) => SIGLAS[d]).join(',')}` : '',
    r.ate ? `UNTIL=${r.ate.replace(/-/g, '')}` : '',
  ].filter(Boolean).join(';');
}

/** Gera os dias em ordem, a partir do início. Meses sem o dia (31 de fevereiro) são pulados, como no iCalendar. */
function* dias(inicio: Dia, r: Regra): Generator<Dia> {
  const passo = Math.max(1, r.intervalo);
  if (r.freq === 'DAILY') {
    for (let d = inicio; ; d = somarDias(d, passo)) yield d;
  } else if (r.freq === 'WEEKLY') {
    // Semana começando na segunda, que é o padrão do iCalendar: importa em “a cada 2 semanas”.
    const ordem = (d: number) => (d + 6) % 7;
    const escolhidos = [...new Set(r.dias?.length ? r.dias : [diaDaSemana(inicio)])].map(ordem).sort((a, b) => a - b);
    for (let s = somarDias(inicio, -ordem(diaDaSemana(inicio))); ; s = somarDias(s, 7 * passo)) {
      for (const n of escolhidos) { const d = somarDias(s, n); if (d >= inicio) yield d; }
    }
  } else {
    const meses = r.freq === 'YEARLY' ? 12 * passo : passo;
    const base = +inicio.slice(0, 4) * 12 + (+inicio.slice(5, 7) - 1);
    for (let i = 0; ; i++) {
      const m = base + i * meses;
      const d = `${String(Math.floor(m / 12)).padStart(4, '0')}-${String((m % 12) + 1).padStart(2, '0')}-${inicio.slice(8, 10)}`;
      if (diaExiste(d)) yield d;
      else if (m > base + 12 * 400) return;
    }
  }
}

/** Dias da série entre `de` e `ate`, inclusive. */
export function ocorrencias(inicio: Dia, r: Regra, de: Dia, ate: Dia, exceto: readonly Dia[] = []): Dia[] {
  const fim = r.ate && r.ate < ate ? r.ate : ate;
  const lista: Dia[] = [];
  for (const d of dias(inicio, r)) {
    if (d > fim) break;
    if (d >= de && !exceto.includes(d)) lista.push(d);
  }
  return lista;
}

/** Primeira data da série depois de `depoisDe` e não antes de `minimo`. Null quando a série acabou. */
export function proxima(inicio: Dia, r: Regra, depoisDe: Dia, minimo: Dia): Dia | null {
  for (const d of dias(inicio, r)) {
    if (r.ate && d > r.ate) return null;
    if (d > depoisDe && d >= minimo) return d;
  }
  return null;
}

/** Primeiro dia que a regra realmente alcança: “toda terça” começando numa quarta só vale na terça seguinte. */
export function primeiroDia(inicio: Dia, r: Regra): Dia {
  return proxima(inicio, { ...r, ate: undefined }, somarDias(inicio, -1), inicio) ?? inicio;
}

export function descreverRegra(r: Regra, inicio: Dia): string {
  const n = r.intervalo;
  let base: string;
  if (r.freq === 'DAILY') base = n === 1 ? 'Todo dia' : `A cada ${n} dias`;
  else if (r.freq === 'WEEKLY') {
    const d = (r.dias?.length ? [...r.dias] : [diaDaSemana(inicio)]).sort((a, b) => a - b);
    const nomes = d.length === 7 ? 'todos os dias' : d.join() === '1,2,3,4,5' ? 'segunda a sexta' : d.map((x) => nomeDoDia(x).replace('-feira', '')).join(', ');
    base = `${n === 1 ? 'Toda semana' : `A cada ${n} semanas`}: ${nomes}`;
  } else if (r.freq === 'MONTHLY') base = `${n === 1 ? 'Todo mês' : `A cada ${n} meses`}, no dia ${+inicio.slice(8, 10)}`;
  else base = `${n === 1 ? 'Todo ano' : `A cada ${n} anos`}, em ${+inicio.slice(8, 10)} de ${nomeDoMes(inicio)}`;
  return r.ate ? `${base}, até ${r.ate.slice(8, 10)}/${r.ate.slice(5, 7)}/${r.ate.slice(0, 4)}` : base;
}

/** Dias que nem todo mês tem; a tela avisa. */
export const puloDeMes = (r: Regra, inicio: Dia): boolean =>
  (r.freq === 'MONTHLY' && +inicio.slice(8, 10) > 28) || (r.freq === 'YEARLY' && inicio.slice(5) === '02-29');

