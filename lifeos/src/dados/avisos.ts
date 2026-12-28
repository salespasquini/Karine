import type { SupabaseClient } from '@supabase/supabase-js';

import { expandir } from '@/domain/agenda';
import type { Fontes } from '@/domain/avisos';
import { somarDias, type Dia } from '@/domain/calendario';
import { lerEventos } from './eventos';
import { ler, lerTudo } from './paginas';

/** Tudo o que pode virar lembrete no período. A RLS decide o que a pessoa enxerga. */
export async function lerFontes(db: SupabaseClient, eu: string, hoje: Dia, dias: number, fuso: string): Promise<Fontes> {
  const ate = somarDias(hoje, dias);
  // Um lembrete de três dias antes precisa do que vence um pouco depois da janela.
  const folga = somarDias(ate, 7);
  const [eventos, tarefas, contas, faturas, cartoes, habitos, registros, prazos] = await Promise.all([
    lerEventos<Fontes['ocorrencias'][number]['evento']>(db, hoje, folga, fuso),
    lerTudo<Fontes['tarefas'][number]>((x, y) => db.from('tasks').select('id, title, due_date, due_time, visibility, assigned_to, created_by').is('completed_at', null).is('parent_id', null).gte('due_date', hoje).lte('due_date', ate).order('id').range(x, y)),
    lerTudo<Fontes['contas'][number]>((x, y) => db.from('transactions').select('id, kind, description, due_on, payer_id, visibility, assigned_to, created_by').eq('settled', false).gte('due_on', hoje).lte('due_on', folga).order('id').range(x, y)),
    ler<{ id: string; credit_card_id: string; due_on: Dia; total_cents: number; paid_cents: number }[]>(db.from('invoice_totals').select('id, credit_card_id, due_on, total_cents, paid_cents').gte('due_on', hoje).lte('due_on', folga).limit(200)),
    ler<{ id: string; name: string }[]>(db.from('credit_cards').select('id, name')),
    ler<Omit<Fontes['habitos'][number], 'feitoHoje'>[]>(db.from('habits').select('id, name, weekdays, reminder_times, visibility, assigned_to, created_by, target_count').is('archived_at', null).neq('reminder_times', '{}').limit(500)),
    ler<{ habit_id: string; count: number }[]>(db.from('habit_logs').select('habit_id, count').eq('created_by', eu).eq('logged_on', hoje)),
    ler<Fontes['prazos'][number][]>(db.rpc('day_items', { p_from: hoje, p_to: folga, p_tz: fuso })),
  ]);
  return {
    ocorrencias: expandir(eventos.filter((e) => e.reminder_minutes.length), hoje, folga, fuso), tarefas, contas, prazos,
    faturas: faturas.filter((f) => f.paid_cents < f.total_cents).map((f) => ({ id: f.id, due_on: f.due_on, cartao: cartoes.find((c) => c.id === f.credit_card_id)?.name ?? 'do cartão' })),
    habitos: habitos.map((h) => ({ ...h, feitoHoje: registros.some((r) => r.habit_id === h.id && r.count >= (h as unknown as { target_count: number }).target_count) })),
  };
}
