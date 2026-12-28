import { diaDaSemana, inicioDaSemana, noFuso, nomeDoDia, somarDias, type Dia } from './calendario';

/** 90 → “1h30”; 45 → “45 min”; 120 → “2h”. */
export function duracao(minutos: number): string {
  const m = Math.round(minutos);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
}
export const minutosEntre = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 60_000);

export type Coluna = { chave: string; rotulo: string; nome: string; valor: number };
/** Soma por dia nos últimos `n` dias, terminando em `ate`. */
export function porDia(itens: readonly { dia: Dia; valor: number }[], ate: Dia, n: number): Coluna[] {
  const soma = new Map<Dia, number>();
  for (const i of itens) soma.set(i.dia, (soma.get(i.dia) ?? 0) + i.valor);
  return Array.from({ length: n }, (_, i) => {
    const d = somarDias(ate, i - n + 1);
    return { chave: d, rotulo: n <= 7 ? nomeDoDia(diaDaSemana(d)).charAt(0).toUpperCase() : String(+d.slice(8, 10)), nome: `${nomeDoDia(diaDaSemana(d))}, ${+d.slice(8, 10)}/${d.slice(5, 7)}`, valor: soma.get(d) ?? 0 };
  });
}
export function porSemana(itens: readonly { dia: Dia; valor: number }[], ate: Dia, n: number): Coluna[] {
  const soma = new Map<Dia, number>();
  for (const i of itens) { const s = inicioDaSemana(i.dia); soma.set(s, (soma.get(s) ?? 0) + i.valor); }
  return Array.from({ length: n }, (_, i) => {
    const s = somarDias(inicioDaSemana(ate), (i - n + 1) * 7);
    return { chave: s, rotulo: `${+s.slice(8, 10)}/${+s.slice(5, 7)}`, nome: `semana de ${+s.slice(8, 10)}/${s.slice(5, 7)}`, valor: soma.get(s) ?? 0 };
  });
}

type Noite = { slept_at: string; woke_at: string; quality: number | null };
/** Médias simples do que foi registrado. Não avalia se é bom ou ruim. */
export function resumoDoSono(noites: readonly Noite[]): { minutos: number; qualidade: number | null; noites: number } | null {
  if (!noites.length) return null;
  const q = noites.flatMap((n) => (n.quality ? [n.quality] : []));
  return {
    noites: noites.length, minutos: noites.reduce((s, n) => s + minutosEntre(n.slept_at, n.woke_at), 0) / noites.length,
    qualidade: q.length ? q.reduce((a, b) => a + b, 0) / q.length : null,
  };
}
/** A noite pertence ao dia em que a pessoa acordou. */
export const diaDaNoite = (n: Noite, fuso: string): Dia => noFuso(n.woke_at, fuso).dia;

const INTERVALOS = [1, 7, 15, 30, 60];
/** Revisões vão se espaçando: 1, 7, 15, 30 e 60 dias. Depois da última, não há próxima. */
export const proximaRevisao = (feitas: number, hoje: Dia): Dia | null => (feitas < INTERVALOS.length ? somarDias(hoje, INTERVALOS[feitas]!) : null);

export function idade(nascimento: Dia, hoje: Dia): string {
  const meses = (+hoje.slice(0, 4) - +nascimento.slice(0, 4)) * 12 + (+hoje.slice(5, 7) - +nascimento.slice(5, 7)) - (hoje.slice(8) < nascimento.slice(8) ? 1 : 0);
  if (meses < 1) return 'menos de um mês';
  if (meses < 24) return meses === 1 ? '1 mês' : meses < 12 ? `${meses} meses` : meses === 12 ? '1 ano' : `1 ano e ${meses - 12} ${meses === 13 ? 'mês' : 'meses'}`;
  return `${Math.floor(meses / 12)} anos`;
}
