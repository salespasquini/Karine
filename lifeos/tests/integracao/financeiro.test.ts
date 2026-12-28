import { beforeAll, describe, expect, it } from 'vitest';
import { faturaDe, parcelas } from '@/domain/dinheiro';
import { casal, erro, ok, type Pessoa } from './apoio';

let karine: Pessoa, bruno: Pessoa;
beforeAll(async () => { ({ karine, bruno } = await casal()); });

const base = { kind: 'expense', description: 'Mercado', amount_cents: 10000, occurred_on: '2027-01-10' };
const lancar = async (p: Pessoa, d: object, splits: object[] = []) =>
  await ok(p.c.rpc('save_transaction', { p_id: null, p_updated_at: null, p_data: { ...base, ...d }, p_splits: splits })) as any;
const criar = async (p: Pessoa, t: string, v: object) => await ok(p.c.from(t).insert(v).select().single()) as any;
const itens = async (p: Pessoa, id: string) =>
  await ok(p.c.from('invoice_items').select('amount_cents, installment_number, invoices(reference_month, closes_on, due_on)').eq('transaction_id', id).order('installment_number')) as any[];
const relatorio = async (p: Pessoa, m: string, v: string) => await ok(p.c.rpc('finance_report', { p_month: m, p_scope: v })) as any;
const acerto = async (p: Pessoa, m: string) => (await ok(p.c.rpc('couple_balance', { p_month: m })) as any[])[0];
const saldo = async (p: Pessoa, id: string) => (await ok(p.c.rpc('account_balances')) as any[]).find((x) => x.account_id === id)?.balance_cents;
const cartao = (p: Pessoa, v: object = {}) => criar(p, 'credit_cards', { name: 'Roxo', closing_day: 5, due_day: 12, limit_cents: 500000, ...v });

describe('faturas e parcelas', () => {
  it('banco e tela calculam as mesmas faturas, em meses curtos, viradas de ano e dias trocados', async () => {
    const dias = ['2027-01-04', '2027-01-05', '2027-01-31', '2027-02-27', '2027-02-28', '2028-02-29', '2027-12-30', '2027-12-31', '2027-04-30'];
    await Promise.all([[5, 12], [25, 2], [31, 10], [30, 31], [10, 10], [1, 31], [28, 5]].map(async ([f, v]) => {
      const c = await cartao(karine, { closing_day: f, due_day: v });
      for (const d of dias) {
        const t = await lancar(karine, { credit_card_id: c.id, occurred_on: d });
        const [i] = await itens(karine, t.id);
        const e = faturaDe(d, f!, v!);
        expect({ f, v, d, ...i.invoices }).toEqual({ f, v, d, reference_month: e.mes, closes_on: e.fechaEm, due_on: e.venceEm });
        expect(d < e.fechaEm && e.fechaEm <= e.venceEm).toBe(true);
      }
    }));
  });

  it('parcelas somam o total ao centavo e caem em meses seguidos', async () => {
    const c = await cartao(karine);
    const t = await lancar(karine, { credit_card_id: c.id, amount_cents: 10001, installments: 3 });
    const l = await itens(karine, t.id);
    expect(l.map((x) => x.amount_cents)).toEqual([3334, 3334, 3333]);
    expect(l.map((x) => x.amount_cents)).toEqual(parcelas(10001, 3));
    expect(l.map((x) => x.invoices.reference_month)).toEqual(['2027-02-01', '2027-03-01', '2027-04-01']);
    const f = await ok(karine.c.from('invoice_totals').select('*').eq('credit_card_id', c.id)) as any[];
    expect(f.reduce((s, x) => s + x.total_cents, 0)).toBe(10001);
  });

  it('editar refaz as parcelas; mudar só o texto não mexe; estorno abate; outra fatura pode ser escolhida', async () => {
    const c = await cartao(karine);
    const t = await lancar(karine, { credit_card_id: c.id, installments: 4 });
    await ok(karine.c.from('credit_cards').update({ closing_day: 20, due_day: 28 }).eq('id', c.id).select());
    const texto = await ok(karine.c.from('transactions').update({ description: 'Feira' }).eq('id', t.id).select().single()) as any;
    expect((await itens(karine, t.id))[0].invoices.reference_month).toBe('2027-02-01');
    await ok(karine.c.rpc('save_transaction', { p_id: t.id, p_updated_at: texto.updated_at, p_data: { ...base, credit_card_id: c.id, amount_cents: 500, installments: 2, invoice_shift: 1 } }));
    const l = await itens(karine, t.id);
    expect(l.map((x) => [x.amount_cents, x.invoices.reference_month])).toEqual([[250, '2027-02-01'], [250, '2027-03-01']]);
    const e = await lancar(karine, { kind: 'income', description: 'Estorno', credit_card_id: c.id, amount_cents: 100 });
    expect((await itens(karine, e.id))[0].amount_cents).toBe(-100);
    await ok(karine.c.from('transactions').delete().eq('id', t.id).select());
    expect(await itens(karine, t.id)).toEqual([]);
  });

  it('pagamentos parciais somam na fatura e saem da conta; a compra não sai da conta', async () => {
    const c = await cartao(karine);
    const conta = await criar(karine, 'accounts', { name: 'Banco', opening_balance_cents: 100000 });
    const t = await lancar(karine, { credit_card_id: c.id, account_id: conta.id, amount_cents: 30000 });
    expect(t).toMatchObject({ account_id: null, payment_method: 'credit' });
    const [f] = await ok(karine.c.from('invoice_totals').select('*').eq('credit_card_id', c.id)) as any[];
    for (const v of [10000, 5000]) await lancar(karine, { kind: 'transfer', description: 'Pagamento da fatura', invoice_id: f.id, account_id: conta.id, amount_cents: v });
    const [g] = await ok(karine.c.from('invoice_totals').select('*').eq('credit_card_id', c.id)) as any[];
    expect(g).toMatchObject({ total_cents: 30000, paid_cents: 15000 });
    expect(await saldo(karine, conta.id)).toBe(85000);
  });

  it('ninguém grava fatura direto', async () => {
    const c = await cartao(karine);
    expect(await erro(karine.c.from('invoices').insert({ credit_card_id: c.id }))).toMatch(/permission denied/);
    expect(await erro(karine.c.from('invoice_items').delete().eq('amount_cents', 1))).toMatch(/permission denied/);
  });
});

describe('privacidade', () => {
  it('conta e cartão do casal não recebem lançamento privado, por nenhum caminho', async () => {
    const conta = await criar(karine, 'accounts', { name: 'Conjunta', visibility: 'shared' });
    const c = await cartao(karine, { visibility: 'shared' });
    for (const d of [{ account_id: conta.id }, { credit_card_id: c.id }]) {
      await expect(lancar(karine, d)).rejects.toThrow(/só recebe lançamento compartilhado/);
      const t = await lancar(bruno, { ...d, visibility: 'shared', payer_id: bruno.id });
      expect(await erro(bruno.c.from('transactions').update({ visibility: 'private' }).eq('id', t.id))).toMatch(/só recebe lançamento compartilhado/);
    }
  });
  it('compartilhar conta ou cartão com lançamento privado é recusado', async () => {
    const conta = await criar(karine, 'accounts', { name: 'Minha' });
    const c = await cartao(karine);
    await lancar(karine, { account_id: conta.id });
    await lancar(karine, { credit_card_id: c.id });
    expect(await erro(karine.c.from('accounts').update({ visibility: 'shared' }).eq('id', conta.id))).toMatch(/lançamentos privados/);
    expect(await erro(karine.c.from('credit_cards').update({ visibility: 'shared' }).eq('id', c.id))).toMatch(/lançamentos privados/);
    expect(await erro(karine.c.from('accounts').delete().eq('id', conta.id))).toMatch(/Arquive/);
    expect(await erro(karine.c.from('credit_cards').delete().eq('id', c.id))).toMatch(/Arquive/);
    await ok(karine.c.from('accounts').update({ archived_at: '2027-01-01' }).eq('id', conta.id).select());
  });
  it('compra do casal no cartão particular: o par vê a compra, não o cartão nem a fatura', async () => {
    const c = await cartao(karine, { name: 'Só meu' });
    const t = await lancar(karine, { credit_card_id: c.id, visibility: 'shared', payer_id: karine.id, installments: 2 });
    expect((await ok(bruno.c.from('transactions').select('amount_cents').eq('id', t.id)))).toHaveLength(1);
    expect(await ok(bruno.c.from('credit_cards').select('id').eq('id', c.id))).toEqual([]);
    expect(await itens(bruno, t.id)).toEqual([]);
    expect(await ok(bruno.c.from('invoice_totals').select('id').eq('credit_card_id', c.id))).toEqual([]);
    // Se o par corrige o valor, a fatura particular acompanha sem ser revelada.
    await ok(bruno.c.from('transactions').update({ amount_cents: 501 }).eq('id', t.id).select());
    expect((await itens(karine, t.id)).map((x) => x.amount_cents)).toEqual([251, 250]);
  });
  it('relatórios, saldos e operações do par nunca alcançam o privado', async () => {
    const mes = '2031-05-01';
    const conta = await criar(karine, 'accounts', { name: 'Secreta', opening_balance_cents: 999 });
    const t = await lancar(karine, { occurred_on: '2031-05-03', due_on: '2031-05-03' });
    await lancar(karine, { occurred_on: '2031-05-04', amount_cents: 777 });
    for (const v of ['mine', 'partner', 'ours']) expect(await relatorio(bruno, mes, v)).toMatchObject({ expense: 0, expense_pending: 0, by_category: [] });
    expect(await relatorio(karine, mes, 'mine')).toMatchObject({ expense: 777, expense_pending: 10000 });
    expect(await saldo(bruno, conta.id)).toBeUndefined();
    expect(await erro(bruno.c.rpc('pay_transaction', { p_id: t.id, p_date: '2031-05-03' }))).toMatch(/não encontrado/);
    expect(await erro(bruno.c.rpc('unpay_transaction', { p_id: t.id }))).toMatch(/não encontrado/);
    expect(await erro(bruno.c.rpc('save_transaction', { p_id: t.id, p_updated_at: t.updated_at, p_data: base }))).toMatch(/mudou em outro aparelho/);
  });
});

describe('divisão e acerto', () => {
  const partes = (k: number, b: number) => [{ user_id: karine.id, amount_cents: k }, { user_id: bruno.id, amount_cents: b }];
  it('sem divisão definida, nada é presumido; com divisão, o acerto fecha para os dois', async () => {
    const mes = '2028-01-01';
    const antes = await acerto(karine, mes);
    const d = { visibility: 'shared', occurred_on: '2028-01-10' };
    await lancar(karine, { ...d, payer_id: karine.id, amount_cents: 9999 });
    expect(await acerto(karine, mes)).toEqual({ net_cents: antes.net_cents, unsplit_count: antes.unsplit_count + 1, unsplit_cents: antes.unsplit_cents + 9999 });
    await lancar(karine, { ...d, payer_id: karine.id }, partes(6000, 4000));
    await lancar(bruno, { ...d, payer_id: bruno.id, amount_cents: 1001 }, partes(501, 500));
    const n = antes.net_cents + 4000 - 501;
    expect((await acerto(karine, mes)).net_cents).toBe(n);
    expect((await acerto(bruno, mes)).net_cents).toBe(-n);
    await lancar(bruno, { kind: 'transfer', description: 'Acerto', visibility: 'shared', occurred_on: '2028-01-20', amount_cents: 3499, payer_id: bruno.id, to_user_id: karine.id });
    expect((await acerto(karine, mes)).net_cents).toBe(antes.net_cents);
    // Conta conjunta: ninguém deve nada a ninguém.
    await expect(lancar(karine, { ...d, payer_id: null }, partes(5000, 5000))).rejects.toThrow(/paga por um de vocês/);
    await lancar(karine, { ...d, payer_id: null });
    expect((await acerto(karine, mes)).net_cents).toBe(antes.net_cents);
  });
  it('compra parcelada entra no acerto mês a mês e soma exatamente a parte', async () => {
    const c = await cartao(karine);
    const zero = (await acerto(karine, '2029-12-01')).net_cents;
    await lancar(karine, { visibility: 'shared', payer_id: karine.id, credit_card_id: c.id, occurred_on: '2030-01-31', amount_cents: 1000, installments: 3 }, partes(500, 500));
    const v = await Promise.all(['2030-01-01', '2030-02-01', '2030-03-01', '2030-09-01'].map(async (m) => (await acerto(karine, m)).net_cents - zero));
    expect(v).toEqual([167, 334, 500, 500]);
  });
  it('partes que não somam o valor são recusadas, também ao mudar só o valor', async () => {
    await expect(lancar(karine, { visibility: 'shared', payer_id: karine.id }, partes(6000, 3999))).rejects.toThrow(/precisam somar/);
    const t = await lancar(karine, { visibility: 'shared', payer_id: karine.id }, partes(6000, 4000));
    expect(await erro(karine.c.from('transactions').update({ amount_cents: 5 }).eq('id', t.id))).toMatch(/precisam somar/);
    await ok(karine.c.from('transactions').update({ visibility: 'private' }).eq('id', t.id).select());
    expect(await ok(karine.c.from('transaction_splits').select('id').eq('transaction_id', t.id))).toEqual([]);
  });
});

describe('contas, relatórios e transferências', () => {
  it('conta recorrente só pesa quando paga, cria uma próxima só, e desfazer volta atrás', async () => {
    const conta = await criar(karine, 'accounts', { name: 'Casa', visibility: 'shared', opening_balance_cents: 0 });
    const t = await lancar(karine, { description: 'Aluguel', visibility: 'shared', payer_id: karine.id, account_id: conta.id, due_on: '2032-03-05', recurrence_rule: 'FREQ=MONTHLY' },
      [{ user_id: karine.id, amount_cents: 5000 }, { user_id: bruno.id, amount_cents: 5000 }]);
    expect(await saldo(bruno, conta.id)).toBe(0);
    await Promise.all([karine, bruno].map((p) => ok(p.c.rpc('pay_transaction', { p_id: t.id, p_date: '2032-03-06', p_next: '2032-04-05' }))));
    const prox = await ok(karine.c.from('transactions').select('*, transaction_splits(amount_cents)').eq('repeated_from', t.id)) as any[];
    expect(prox).toHaveLength(1);
    expect(prox[0]).toMatchObject({ due_on: '2032-04-05', occurred_on: '2032-04-05', settled: false, created_by: karine.id });
    expect(prox[0].transaction_splits).toHaveLength(2);
    expect(await saldo(bruno, conta.id)).toBe(-10000);
    expect(await relatorio(bruno, '2032-03-15', 'ours')).toMatchObject({ expense: 10000, by_payer: [{ payer_id: karine.id, amount_cents: 10000 }] });
    expect(await relatorio(bruno, '2032-03-15', 'partner')).toMatchObject({ expense: 10000 });
    expect(await relatorio(bruno, '2032-04-15', 'ours')).toMatchObject({ expense: 0, expense_pending: 10000 });
    await ok(bruno.c.rpc('unpay_transaction', { p_id: t.id }));
    expect(await saldo(karine, conta.id)).toBe(0);
    expect(await ok(karine.c.from('transactions').select('id').eq('repeated_from', t.id))).toEqual([]);
  });
  it('transferência entre contas não vira gasto; parcelas pesam mês a mês; evolução tem seis meses', async () => {
    const [a, b] = await Promise.all(['A', 'B'].map((name) => criar(karine, 'accounts', { name, opening_balance_cents: 5000 })));
    await lancar(karine, { kind: 'transfer', account_id: a.id, to_account_id: b.id, amount_cents: 2000, occurred_on: '2033-01-05' });
    expect([await saldo(karine, a.id), await saldo(karine, b.id)]).toEqual([3000, 7000]);
    const c = await cartao(karine);
    await lancar(karine, { credit_card_id: c.id, amount_cents: 1000, installments: 3, category: 'Lazer', occurred_on: '2033-01-31' });
    await lancar(karine, { kind: 'income', amount_cents: 70000, occurred_on: '2033-02-01' });
    const r = await relatorio(karine, '2033-02-01', 'mine');
    expect(r).toMatchObject({ income: 70000, expense: 333, by_category: [{ category: 'Lazer', amount_cents: 333 }] });
    expect(r.months).toHaveLength(6);
    expect(r.months[4]).toEqual({ month: '2033-01-01', income: 0, expense: 334 });
  });
  it('combinações sem sentido são recusadas', async () => {
    const conta = await criar(karine, 'accounts', { name: 'X' });
    await expect(lancar(karine, { installments: 2 })).rejects.toThrow(/cartão de crédito/);
    await expect(lancar(karine, { payment_method: 'credit' })).rejects.toThrow(/Escolha o cartão/);
    await expect(lancar(karine, { kind: 'transfer', account_id: conta.id })).rejects.toThrow(/para onde/);
    await expect(lancar(karine, { kind: 'transfer', account_id: conta.id, to_account_id: conta.id })).rejects.toThrow(/diferentes/);
    await expect(lancar(karine, { to_account_id: conta.id })).rejects.toThrow(/Só transferência/);
    await expect(lancar(karine, { recurrence_rule: 'FREQ=MONTHLY' })).rejects.toThrow();
  });
  it('um limite por categoria em cada visão', async () => {
    const l = { category: 'Mercado', limit_cents: 1000 };
    await criar(karine, 'budgets', l);
    await criar(karine, 'budgets', { ...l, visibility: 'shared' });
    expect(await erro(karine.c.from('budgets').insert(l))).toMatch(/duplicate/);
    expect(await erro(bruno.c.from('budgets').insert({ ...l, visibility: 'shared' }))).toMatch(/duplicate/);
  });
  it('sair do espaço e excluir a conta não quebram com lançamentos cruzados', async () => {
    const c = await cartao(bruno);
    await lancar(bruno, { visibility: 'shared', payer_id: bruno.id, credit_card_id: c.id, installments: 3 });
    const [f] = await ok(bruno.c.from('invoice_totals').select('*').eq('credit_card_id', c.id).limit(1)) as any[];
    await lancar(bruno, { kind: 'transfer', invoice_id: f.id, visibility: 'shared', payer_id: bruno.id, amount_cents: 5 });
    const r = await bruno.c.rpc('delete_my_account');
    expect(r.error).toBeNull();
    expect((await ok(karine.c.from('transactions').select('id').eq('visibility', 'shared')) as any[]).length).toBeGreaterThan(3);
    // Karine é a última: o orçamento do casal colide com o privado dela, e vale o privado.
    await ok(karine.c.from('budgets').update({ limit_cents: 5 }).eq('visibility', 'shared').select());
    await ok(karine.c.rpc('leave_household'));
    expect(await ok(karine.c.from('budgets').select('limit_cents, visibility'))).toEqual([{ limit_cents: 1000, visibility: 'private' }]);
  });
});
