import { diasEntre, instante, noFuso, somarDias, type Dia } from './calendario';
import { lerRegra, ocorrencias } from './recorrencia';

export type EventoBase = {
  id: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  timezone: string;
  recurrence_rule: string | null;
  excluded_dates: Dia[];
};
/** Um acontecimento concreto. `diaDaSerie` identifica qual repetição é, no fuso do compromisso. */
export type Ocorrencia<E> = {
  chave: string; evento: E; diaDaSerie: Dia; inicio: Date; fim: Date;
  /** Primeiro e último dia em que aparece para quem está olhando. */
  de: Dia; ate: Dia;
  horaInicio: string; horaFim: string;
};

function montar<E extends EventoBase>(e: E, diaDaSerie: Dia, inicio: Date, fim: Date, fuso: string): Ocorrencia<E> {
  // “Dia inteiro” é uma data, não um instante: não muda de dia conforme o fuso de quem olha.
  const f = e.all_day ? e.timezone : fuso;
  const a = noFuso(inicio, f);
  // O fim é exclusivo: terminar à meia-noite não ocupa o dia seguinte.
  const z = noFuso(new Date(Math.max(fim.getTime() - 1, inicio.getTime())), f);
  return { chave: `${e.id}:${diaDaSerie}`, evento: e, diaDaSerie, inicio, fim, de: a.dia, ate: z.dia, horaInicio: a.hora, horaFim: noFuso(fim, f).hora };
}

export function expandir<E extends EventoBase>(eventos: readonly E[], de: Dia, ate: Dia, fuso: string): Ocorrencia<E>[] {
  const saida: Ocorrencia<E>[] = [];
  for (const e of eventos) {
    const a = noFuso(e.starts_at, e.timezone);
    const z = noFuso(e.ends_at ?? e.starts_at, e.timezone);
    const regra = lerRegra(e.recurrence_rule);
    if (!regra) {
      saida.push(montar(e, a.dia, new Date(e.starts_at), new Date(e.ends_at ?? e.starts_at), fuso));
      continue;
    }
    const duracao = diasEntre(a.dia, z.dia);
    // Folga de um dia de cada lado: o fuso do compromisso pode ser outro.
    for (const d of ocorrencias(a.dia, regra, somarDias(de, -duracao - 1), somarDias(ate, 1), e.excluded_dates)) {
      saida.push(montar(e, d, instante(d, a.hora, e.timezone), instante(somarDias(d, duracao), z.hora, e.timezone), fuso));
    }
  }
  return saida.filter((o) => o.de <= ate && o.ate >= de).sort((x, y) =>
    x.de.localeCompare(y.de) || Number(y.evento.all_day) - Number(x.evento.all_day) || x.inicio.getTime() - y.inicio.getTime() || x.chave.localeCompare(y.chave));
}

export const doDia = <E>(lista: readonly Ocorrencia<E>[], d: Dia): Ocorrencia<E>[] => lista.filter((o) => o.de <= d && o.ate >= d);

/** Posição na linha do tempo do dia, em minutos, com colunas lado a lado quando há choque de horário. */
export type Bloco<E> = { ocorrencia: Ocorrencia<E>; topo: number; altura: number; coluna: number; colunas: number };
export function blocosDoDia<E extends EventoBase>(lista: readonly Ocorrencia<E>[], d: Dia, minimo = 30): Bloco<E>[] {
  const min = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5);
  const blocos = doDia(lista, d).filter((o) => !o.evento.all_day).map((o) => {
    const inicio = o.de < d ? 0 : min(o.horaInicio);
    const fim = o.ate > d || (o.horaFim === '00:00' && o.fim > o.inicio) ? 1440 : min(o.horaFim);
    const altura = Math.max(fim - inicio, minimo);
    return { ocorrencia: o, topo: Math.min(inicio, 1440 - altura), altura, coluna: 0, colunas: 1 };
  }).sort((a, b) => a.topo - b.topo || b.altura - a.altura);
  let grupo: Bloco<E>[] = [];
  let fimDoGrupo = -1;
  const fechar = () => { const n = Math.max(0, ...grupo.map((b) => b.coluna)) + 1; for (const b of grupo) b.colunas = n; grupo = []; };
  for (const b of blocos) {
    if (b.topo >= fimDoGrupo) { fechar(); fimDoGrupo = -1; }
    const ocupadas = new Set(grupo.filter((g) => g.topo + g.altura > b.topo).map((g) => g.coluna));
    while (ocupadas.has(b.coluna)) b.coluna++;
    grupo.push(b);
    fimDoGrupo = Math.max(fimDoGrupo, b.topo + b.altura);
  }
  fechar();
  return blocos;
}

export function horario(o: Ocorrencia<EventoBase>): string {
  if (o.evento.all_day) return 'Dia inteiro';
  return o.fim > o.inicio ? `${o.horaInicio} às ${o.horaFim}` : o.horaInicio;
}
