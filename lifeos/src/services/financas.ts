import { useCallback } from 'react';

import { somarDias, somarMeses, primeiroDoMes, type Dia } from '@/domain/calendario';
import { parcelas } from '@/domain/dinheiro';
import { lerRegra, proxima } from '@/domain/recorrencia';
import { supabase } from '@/lib/supabase';
import type { Destaque } from './conta';
import { useEspaco } from './espaco';
import type { Registro } from './registros';
import { avisarMudanca } from './tempo-real';
import { useConsulta } from './usar-consulta';

export type Visao = 'meu' | 'par' | 'nosso';
export type Conta = Registro & { name: string; kind: string; institution: string | null; opening_balance_cents: number; archived_at: string | null };
export type Cartao = Registro & {
  name: string; institution: string | null; limit_cents: number; closing_day: number; due_day: number; last4: string | null; color: Destaque | null; archived_at: string | null;
};
export type Parte = { user_id: string | null; amount_cents: number; share_bps: number | null };
export type Lancamento = Registro & {
  kind: 'income' | 'expense' | 'transfer'; description: string; category: string | null; amount_cents: number; occurred_on: Dia; due_on: Dia | null; settled: boolean;
  payment_method: string | null; installments: number; invoice_shift: number; recurrence_rule: string | null; notes: string | null;
  account_id: string | null; to_account_id: string | null; credit_card_id: string | null; invoice_id: string | null; to_user_id: string | null; payer_id: string | null;
  transaction_splits: Parte[];
};
export type Fatura = { id: string; credit_card_id: string; reference_month: Dia; closes_on: Dia; due_on: Dia; visibility: Registro['visibility']; total_cents: number; paid_cents: number };
export type Orcamento = Registro & { category: string; limit_cents: number };
export type Relatorio = {
  income: number; expense: number; income_pending: number; expense_pending: number;
  by_category: { category: string | null; amount_cents: number }[]; by_payer: { payer_id: string | null; amount_cents: number }[];
  months: { month: Dia; income: number; expense: number }[];
};
export type Acerto = { net_cents: number; unsplit_count: number; unsplit_cents: number };

export const COLUNAS = '*, transaction_splits(user_id, amount_cents, share_bps)';
const LANCAMENTOS = ['transactions', 'transaction_splits'] as const;
const CARTEIRA = ['accounts', 'credit_cards', 'transactions', 'invoices'] as const;
const LIMITES = ['budgets'] as const;

type Resposta<T> = PromiseLike<{ data: T | null; error: unknown }>;
async function ler<T>(q: Resposta<unknown>): Promise<T> {
  const { data, error } = await q;
  if (error) throw error;
  return data as T;
}

/** Contas, cartões, saldos e faturas que a pessoa pode ver. */
async function lerCarteira() {
  const [contas, cartoes, saldos, faturas] = await Promise.all([
    ler<Conta[]>(supabase.from('accounts').select('*').order('created_at')),
    ler<Cartao[]>(supabase.from('credit_cards').select('*').order('created_at')),
    ler<{ account_id: string; balance_cents: number }[]>(supabase.rpc('account_balances')),
    ler<Fatura[]>(supabase.from('invoice_totals').select('*').order('reference_month', { ascending: false }).limit(1000)),
  ]);
  return {
    contas, cartoes, saldos: Object.fromEntries(saldos.map((s) => [s.account_id, s.balance_cents])) as Record<string, number>,
    // Faturas que ficaram vazias (compra movida ou apagada) não interessam a ninguém.
    faturas: faturas.filter((f) => f.total_cents !== 0 || f.paid_cents !== 0),
  };
}
export const useCarteira = () => useConsulta(lerCarteira, CARTEIRA);

const escopo = { meu: 'mine', par: 'partner', nosso: 'ours' } as const;
export function useRelatorio(mes: Dia, visao: Visao) {
  return useConsulta(useCallback(() => ler<Relatorio>(supabase.rpc('finance_report', { p_month: mes, p_scope: escopo[visao] })), [mes, visao]), LANCAMENTOS);
}
export function useAcerto(mes: Dia) {
  return useConsulta(useCallback(async () => (await ler<Acerto[]>(supabase.rpc('couple_balance', { p_month: mes })))[0] ?? null, [mes]), LANCAMENTOS);
}

function useFiltro(visao: Visao) {
  const { eu, par } = useEspaco();
  const [meu, dele] = [eu.id, par?.id ?? eu.id];
  return useCallback(() => {
    const q = supabase.from('transactions').select(COLUNAS);
    if (visao === 'meu') return q.eq('payer_id', meu);
    return visao === 'nosso' ? q.neq('visibility', 'private') : q.neq('visibility', 'private').eq('payer_id', dele);
  }, [visao, meu, dele]);
}

/** A pagar e a receber até a data, com as atrasadas primeiro. */
export function usePendentes(visao: Visao, ate: Dia) {
  const base = useFiltro(visao);
  return useConsulta(useCallback(() => ler<Lancamento[]>(base().eq('settled', false).lte('due_on', ate).order('due_on').order('created_at').limit(300)), [base, ate]), LANCAMENTOS);
}

export type NoMes = { l: Lancamento; valor: number; parcela: number };
/** O que pesa no mês: lançamentos dele e parcelas de compras anteriores. Bate com o relatório. */
export function useLancamentos(visao: Visao, mes: Dia) {
  const base = useFiltro(visao);
  return useConsulta(useCallback(async (): Promise<NoMes[]> => {
    const [doMes, antigas] = await Promise.all([
      ler<Lancamento[]>(base().eq('settled', true).gte('occurred_on', mes).lt('occurred_on', somarMeses(mes, 1)).order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).limit(1000)),
      ler<Lancamento[]>(base().eq('settled', true).gt('installments', 1).lt('occurred_on', mes).order('occurred_on', { ascending: false }).limit(1000)),
    ]);
    const meses = (d: Dia) => (+mes.slice(0, 4) - +d.slice(0, 4)) * 12 + +mes.slice(5, 7) - +d.slice(5, 7);
    return [...doMes, ...antigas].flatMap((l) => {
      const n = meses(l.occurred_on);
      const valor = parcelas(l.amount_cents, l.installments)[n];
      return valor === undefined ? [] : [{ l, valor, parcela: n + 1 }];
    });
  }, [base, mes]), LANCAMENTOS);
}

export function useOrcamentos(compartilhados: boolean) {
  return useConsulta(useCallback(() => {
    const q = supabase.from('budgets').select('*').is('month', null).order('category');
    return ler<Orcamento[]>(compartilhados ? q.neq('visibility', 'private') : q.eq('visibility', 'private'));
  }, [compartilhados]), LIMITES);
}

export type ItemFatura = { id: string; amount_cents: number; installment_number: number; transactions: Pick<Lancamento, 'id' | 'description' | 'occurred_on' | 'installments'> | null };
export function useFatura(id: string) {
  return useConsulta(useCallback(async () => {
    const [fatura, itens, pagamentos] = await Promise.all([
      ler<Fatura | null>(supabase.from('invoice_totals').select('*').eq('id', id).maybeSingle()),
      ler<ItemFatura[]>(supabase.from('invoice_items').select('id, amount_cents, installment_number, transactions(id, description, occurred_on, installments)').eq('invoice_id', id).limit(1000)),
      ler<Lancamento[]>(supabase.from('transactions').select(COLUNAS).eq('invoice_id', id).order('occurred_on')),
    ]);
    itens.sort((a, b) => (b.transactions?.occurred_on ?? '').localeCompare(a.transactions?.occurred_on ?? ''));
    return { fatura, itens, pagamentos };
  }, [id]), CARTEIRA);
}

export async function gravarLancamento(base: Lancamento | null, dados: Partial<Lancamento>, partes: Parte[] = []) {
  await ler(supabase.rpc('save_transaction', { p_id: base?.id ?? null, p_updated_at: base?.updated_at ?? null, p_data: dados, p_splits: partes }));
  avisarMudanca('transactions');
}
export async function darBaixa(l: Lancamento, hoje: Dia) {
  const regra = lerRegra(l.recurrence_rule);
  // Conta atrasada não some: a próxima é sempre a do vencimento seguinte, mesmo que também já tenha passado.
  const prox = regra && l.due_on ? proxima(l.due_on, regra, l.due_on, somarDias(l.due_on, 1)) : null;
  await ler(supabase.rpc('pay_transaction', { p_id: l.id, p_date: hoje, p_next: prox }));
  avisarMudanca('transactions');
}
export async function desfazerBaixa(l: Lancamento) {
  await ler(supabase.rpc('unpay_transaction', { p_id: l.id }));
  avisarMudanca('transactions');
}
export const fimDoMes = (d: Dia): Dia => somarDias(somarMeses(primeiroDoMes(d), 1), -1);
