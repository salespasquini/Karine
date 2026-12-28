import { diasEntre, somarDias, type Dia } from './calendario';
import type { Prioridade } from './tarefas';

/** Minutos desde a meia-noite. */
export type Faixa = { de: number; ate: number };
export type Ocupado = Faixa & { dia: Dia; titulo: string };
export type Pendencia = { id: string; titulo: string; prioridade: Prioridade; prazo: Dia | null; minutos: number; /** Vai na frente das outras. */ antes?: boolean };
export type Bloco = Faixa & { dia: Dia; pendencia: Pendencia };
export type Agora = { dia: Dia; minuto: number };

export const minutoDe = (h: string): number => +h.slice(0, 2) * 60 + +h.slice(3, 5);
export const horaDe = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const PASSO = 15;
/** Respiro entre um compromisso e outro. */
const FOLGA = 15;
const paraCima = (m: number) => Math.ceil(m / PASSO) * PASSO;

/** Horários livres do dia, dentro da janela da pessoa e depois de agora. */
export function livres(dia: Dia, ocupados: readonly Ocupado[], janela: Faixa, agora: Agora, folga = 0): Faixa[] {
  if (dia < agora.dia) return [];
  let cursor = dia === agora.dia ? Math.max(janela.de, paraCima(agora.minuto)) : janela.de;
  const saida: Faixa[] = [];
  for (const o of ocupados.filter((x) => x.dia === dia).sort((a, b) => a.de - b.de)) {
    if (o.de - folga > cursor) saida.push({ de: cursor, ate: Math.min(o.de - folga, janela.ate) });
    cursor = Math.max(cursor, paraCima(o.ate + folga));
  }
  if (cursor < janela.ate) saida.push({ de: cursor, ate: janela.ate });
  return saida.filter((f) => f.ate > f.de);
}

export function conflitos(ocupados: readonly Ocupado[]): [Ocupado, Ocupado][] {
  const l = [...ocupados].sort((a, b) => a.dia.localeCompare(b.dia) || a.de - b.de);
  return l.flatMap((a, i) => l.slice(i + 1).filter((b) => b.dia === a.dia && b.de < a.ate && a.de < b.ate).map((b): [Ocupado, Ocupado] => [a, b]));
}

const peso: Record<Prioridade, number> = { high: 0, medium: 1, low: 2 };
type Entrada = { pendencias: readonly Pendencia[]; dias: readonly Dia[]; ocupados: readonly Ocupado[]; janela: Faixa; agora: Agora; /** Máximo de minutos planejados por dia. */ limite: number };

/**
 * Encaixa cada pendência em um horário livre, sem mexer no que já existe.
 * Com prazo: o quanto antes, até a data, evitando dia cheio. Sem prazo: no dia mais leve. O que não couber volta em `fora`; nada é espremido.
 */
export function distribuir({ pendencias, dias, ocupados, janela, agora, limite }: Entrada): { blocos: Bloco[]; fora: Pendencia[] } {
  const usado = new Map<Dia, number>();
  const blocos: Bloco[] = [];
  const fora: Pendencia[] = [];
  const tomados = [...ocupados];
  // Dia quase tomado (menos de três horas livres) só recebe algo se não houver outro antes do prazo.
  const cheio = (d: Dia) => Number(livres(d, ocupados, janela, agora).reduce((n, f) => n + f.ate - f.de, 0) < 180);
  const ordem = [...pendencias].sort((a, b) => Number(b.antes ?? false) - Number(a.antes ?? false) || (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') || peso[a.prioridade] - peso[b.prioridade] || a.titulo.localeCompare(b.titulo));
  for (const p of ordem) {
    const servem = dias.filter((d) => d >= agora.dia && (!p.prazo || p.prazo < agora.dia || d <= p.prazo));
    const cedo = p.prazo !== null || p.prioridade === 'high' || p.antes;
    const atrasada = p.prazo !== null && p.prazo < agora.dia;
    const tentar = atrasada || p.antes ? servem : cedo ? [...servem].sort((a, b) => cheio(a) - cheio(b) || a.localeCompare(b)) : [...servem].sort((a, b) => cheio(a) - cheio(b) || (usado.get(a) ?? 0) - (usado.get(b) ?? 0) || a.localeCompare(b));
    const achado = tentar.flatMap((d) => {
      if ((usado.get(d) ?? 0) + p.minutos > limite) return [];
      const f = livres(d, tomados, janela, agora, FOLGA).find((x) => x.ate - x.de >= p.minutos);
      return f ? [{ dia: d, de: f.de, ate: f.de + p.minutos }] : [];
    })[0];
    if (!achado) { fora.push(p); continue; }
    blocos.push({ ...achado, pendencia: p });
    tomados.push({ ...achado, titulo: p.titulo });
    usado.set(achado.dia, (usado.get(achado.dia) ?? 0) + p.minutos);
  }
  return { blocos: blocos.sort((a, b) => a.dia.localeCompare(b.dia) || a.de - b.de), fora };
}

export type Sessao = Faixa & { dia: Dia; assunto: string | null; revisao: boolean };
/** Espalha os conteúdos até a véspera da prova e reserva a última sessão para revisar. */
export function planejarEstudos({ conteudos, ate, minutos, ocupados, janela, agora, limite }: Omit<Entrada, 'pendencias' | 'dias'> & { conteudos: readonly string[]; /** Dia da prova. */ ate: Dia; minutos: number }): { sessoes: Sessao[]; fora: string[] } {
  const n = diasEntre(agora.dia, ate);
  if (n < 1) return { sessoes: [], fora: [...conteudos] };
  const dias = Array.from({ length: n }, (_, i) => somarDias(agora.dia, i));
  const temas: { assunto: string | null; revisao: boolean }[] = [
    ...(conteudos.length ? conteudos.map((assunto) => ({ assunto, revisao: false })) : Array.from({ length: Math.min(4, Math.max(1, n - 1)) }, () => ({ assunto: null, revisao: false }))),
    ...(n > 1 ? [{ assunto: null, revisao: true }] : []),
  ];
  const tomados = [...ocupados];
  const usado = new Map<Dia, number>();
  const sessoes: Sessao[] = [];
  const fora: string[] = [];
  const encaixar = (t: typeof temas[number], preferido: number) => {
    // Perto do dia ideal; em caso de empate, antes. A revisão fica o mais perto possível da prova.
    const ordem = dias.map((_, i) => i).sort((a, b) => Math.abs(a - preferido) - Math.abs(b - preferido) || a - b);
    for (const i of ordem) {
      const d = dias[i]!;
      if ((usado.get(d) ?? 0) + minutos > limite) continue;
      const f = livres(d, tomados, janela, agora, FOLGA).find((x) => x.ate - x.de >= minutos);
      if (!f) continue;
      sessoes.push({ dia: d, de: f.de, ate: f.de + minutos, ...t });
      tomados.push({ dia: d, de: f.de, ate: f.de + minutos, titulo: '' });
      usado.set(d, (usado.get(d) ?? 0) + minutos);
      return;
    }
    fora.push(t.assunto ?? (t.revisao ? 'Revisão geral' : 'Sessão de estudo'));
  };
  temas.forEach((t, i) => encaixar(t, temas.length === 1 ? 0 : Math.round((i * (n - 1)) / (temas.length - 1))));
  return { sessoes: sessoes.sort((a, b) => a.dia.localeCompare(b.dia) || a.de - b.de), fora };
}

/** Sugestões por cômodo. Entram desmarcadas: a pessoa escolhe. */
export const ROTINA_DA_CASA: readonly { comodo: string; titulo: string }[] = [
  { comodo: 'Cozinha', titulo: 'Limpar fogão e geladeira' }, { comodo: 'Banheiro', titulo: 'Lavar o banheiro' }, { comodo: 'Quarto', titulo: 'Trocar a roupa de cama' },
  { comodo: 'Lavanderia', titulo: 'Lavar e guardar roupas' }, { comodo: 'Sala', titulo: 'Aspirar e tirar o pó' }, { comodo: 'Casa toda', titulo: 'Passar pano no chão' }, { comodo: 'Casa toda', titulo: 'Tirar o lixo e o reciclável' },
];

/** Lista básica de viagem conforme os dias. Roupas são contadas até uma semana; depois disso, lava-se. */
export function malaBasica(dias: number): { grupo: 'packing' | 'document' | 'booking'; titulo: string }[] {
  const n = Math.max(1, Math.min(dias, 7));
  return [
    { grupo: 'document', titulo: 'Documento com foto' }, { grupo: 'document', titulo: 'Passagens ou rota' }, { grupo: 'document', titulo: 'Cartão do plano de saúde' },
    { grupo: 'booking', titulo: 'Confirmar hospedagem' },
    { grupo: 'packing', titulo: `Roupas para ${n} ${n === 1 ? 'dia' : 'dias'}` }, { grupo: 'packing', titulo: `${n + 1} peças íntimas` }, { grupo: 'packing', titulo: 'Higiene pessoal' }, { grupo: 'packing', titulo: 'Remédios de uso diário' },
    { grupo: 'packing', titulo: 'Carregadores' }, ...(dias >= 3 ? [{ grupo: 'packing' as const, titulo: 'Calçado extra' }] : []),
  ];
}
