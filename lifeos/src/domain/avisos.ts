import type { Ocorrencia, EventoBase } from './agenda';
import { diaDaSemana, instante, somarDias, type Dia } from './calendario';

export const TIPOS_DE_AVISO = {
  eventos: 'Compromissos', tarefas: 'Tarefas', contas: 'Contas a pagar', faturas: 'Faturas do cartão', habitos: 'Hábitos', estudos: 'Estudos',
  provas: 'Provas e entregas', pets: 'Pets', viagens: 'Viagens', casal: 'O que seu par fez',
} as const;
export type TipoDeAviso = keyof typeof TIPOS_DE_AVISO;
export type AjustesDeAviso = Partial<Record<TipoDeAviso, boolean>>;
/** Sem escolha salva, tudo ligado. */
export const ligado = (a: unknown, t: TipoDeAviso): boolean => !(a && typeof a === 'object' && (a as AjustesDeAviso)[t] === false);

type Dono = { visibility: string; assigned_to: string | null; created_by: string | null };
export type Aviso = { chave: string; tipo: TipoDeAviso; quando: Date; titulo: string; corpo: string; tabela: string; id: string };
export type Fontes = {
  ocorrencias: readonly Ocorrencia<EventoBase & Dono & { title: string; location: string | null; reminder_minutes: number[] }>[];
  tarefas: readonly (Dono & { id: string; title: string; due_date: Dia | null; due_time: string | null })[];
  contas: readonly (Dono & { id: string; kind: string; description: string; due_on: Dia | null; payer_id: string | null })[];
  faturas: readonly { id: string; cartao: string; due_on: Dia }[];
  habitos: readonly (Dono & { id: string; name: string; weekdays: number[]; reminder_times: string[]; feitoHoje: boolean })[];
  prazos: readonly (Dono & { kind: string; record_table: string; record_id: string; title: string; day: Dia; at: string | null })[];
};
export type Regras = { agora: Date; hoje: Dia; fuso: string; eu: string; nomes: Record<string, string>; horaDoAviso: string; ajustes: unknown; /** Até quantos dias à frente. */ dias: number };

/** Os lembretes com hora marcada, do mais próximo ao mais distante. Sem efeito colateral: o aparelho só agenda o que sai daqui. */
export function montarAvisos(f: Fontes, r: Regras): Aviso[] {
  const saida: Aviso[] = [];
  const meu = (x: { visibility: string; assigned_to: string | null }) => x.visibility === 'private' || x.assigned_to === null || x.assigned_to === r.eu;
  const nome = (id: string) => (id === r.eu ? 'você' : r.nomes[id] ?? 'conta removida');
  const quem = (x: Dono) => (x.visibility === 'private' ? '' : [x.created_by ? `Criado por ${nome(x.created_by)}` : '', x.assigned_to ? `Responsável: ${nome(x.assigned_to)}` : 'Sem responsável'].filter(Boolean).join(' · '));
  const por = (tipo: TipoDeAviso, chave: string, quando: Date, titulo: string, corpo: string[], tabela: string, id: string) => {
    if (ligado(r.ajustes, tipo) && quando > r.agora) saida.push({ chave: `${tipo}:${chave}`, tipo, quando, titulo, corpo: corpo.filter(Boolean).map((l) => l.charAt(0).toUpperCase() + l.slice(1)).join('\n'), tabela, id });
  };
  const noDia = (d: Dia) => instante(d, r.horaDoAviso.slice(0, 5), r.fuso);

  for (const o of f.ocorrencias) {
    if (!meu(o.evento)) continue;
    // Dia inteiro não tem hora: avisa na hora escolhida para avisos, no dia ou na véspera.
    for (const m of new Set(o.evento.reminder_minutes.map((x) => (o.evento.all_day ? Math.floor(x / 1440) * 1440 : x)))) {
      const quando = o.evento.all_day ? noDia(somarDias(o.de, 0 - m / 1440)) : new Date(o.inicio.getTime() - m * 60_000);
      const longe = Math.floor(m / 1440);
      const dia = longe === 0 ? (o.evento.all_day ? 'Hoje' : '') : longe === 1 ? 'Amanhã' : `Em ${longe} dias`;
      por('eventos', `${o.chave}:${m}`, quando, o.evento.title, [[dia, o.evento.all_day ? 'dia inteiro' : `às ${o.horaInicio}`, o.evento.location ?? ''].filter(Boolean).join(', '), quem(o.evento)], 'events', o.evento.id);
    }
  }
  for (const t of f.tarefas) {
    if (!t.due_date || !meu(t)) continue;
    const h = t.due_time?.slice(0, 5);
    por('tarefas', t.id, h ? new Date(instante(t.due_date, h, r.fuso).getTime() - 30 * 60_000) : noDia(t.due_date), t.title, [h ? `Tarefa para as ${h}` : 'Tarefa para hoje', quem(t)], 'tasks', t.id);
  }
  for (const c of f.contas) {
    if (!c.due_on || c.kind !== 'expense' || !(c.payer_id === r.eu || (!c.payer_id && meu(c)))) continue;
    por('contas', `${c.id}:1`, noDia(somarDias(c.due_on, -1)), c.description, ['Conta que vence amanhã', quem(c)], 'transactions', c.id);
    por('contas', c.id, noDia(c.due_on), c.description, ['Conta que vence hoje', quem(c)], 'transactions', c.id);
  }
  for (const c of f.faturas) {
    por('faturas', `${c.id}:3`, noDia(somarDias(c.due_on, -3)), `Fatura ${c.cartao}`, ['Vence em 3 dias'], 'invoices', c.id);
    por('faturas', c.id, noDia(c.due_on), `Fatura ${c.cartao}`, ['Vence hoje'], 'invoices', c.id);
  }
  for (const h of f.habitos) {
    if (!meu(h)) continue;
    for (let i = 0; i <= r.dias; i++) {
      const d = somarDias(r.hoje, i);
      if (!h.weekdays.includes(diaDaSemana(d)) || (i === 0 && h.feitoHoje)) continue;
      for (const t of new Set(h.reminder_times)) por('habitos', `${h.id}:${d}:${t}`, instante(d, t.slice(0, 5), r.fuso), h.name, ['Hora do seu hábito'], 'habits', h.id);
    }
  }
  const [HORA, MEIA] = [60, 30];
  for (const p of f.prazos) {
    if (!meu(p)) continue;
    const antes = (min: number) => (p.at ? new Date(Date.parse(p.at) - min * 60_000) : noDia(p.day));
    const k = `${p.record_id}:${p.kind}`;
    const um = (tipo: TipoDeAviso, quando: Date, texto: string, s = '') => por(tipo, k + s, quando, p.title, [texto, quem(p)], p.record_table, p.record_id);
    if (p.kind === 'exam' || p.kind === 'assignment') { um('provas', noDia(somarDias(p.day, -1)), p.kind === 'exam' ? 'Prova amanhã' : 'Entrega amanhã', ':1'); um('provas', antes(2 * HORA), p.at ? 'Em duas horas' : 'Hoje'); }
    else if (p.kind === 'study') um('estudos', antes(10), 'Começa em 10 minutos');
    else if (p.kind === 'review' || p.kind === 'topic') um('estudos', noDia(p.day), p.kind === 'review' ? 'Revisão para hoje' : 'Conteúdo para hoje');
    else if (p.kind === 'pet_care') um('pets', antes(MEIA), p.at ? 'Em meia hora' : 'Para hoje');
    else if (p.kind === 'trip_start') um('viagens', noDia(somarDias(p.day, -1)), 'Amanhã. Confira a mala e os documentos');
    else if (p.kind === 'trip_item' && p.at) um('viagens', antes(2 * HORA), 'Em duas horas');
  }
  return saida.sort((a, b) => a.quando.getTime() - b.quando.getTime() || a.chave.localeCompare(b.chave));
}
