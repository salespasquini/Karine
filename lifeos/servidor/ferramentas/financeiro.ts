import { nomeDoMes, somarDias, somarMeses, primeiroDoMes, tituloDoMes, type Dia } from '@/domain/calendario';
import { CATEGORIAS, parteDe, reais, situacaoFatura } from '@/domain/dinheiro';
import { lerRegra, primeiroDia, proxima } from '@/domain/recorrencia';
import {
  buscar, campoData, campoId, campoRepetir, campoValor, centavos, comSemana, criar, dataHumana, deQuem, dia, id, inteiro, ler, quem, Recusa, regra, simNao, talvez, texto, um,
  type Args, type Contexto, type Ferramenta, type Linha,
} from '../base';

type Parte = { user_id: string | null; amount_cents: number; share_bps: number | null };
type Lancamento = Linha & {
  kind: 'income' | 'expense' | 'transfer'; description: string; category: string | null; amount_cents: number; occurred_on: Dia; due_on: Dia | null; settled: boolean; payment_method: string | null;
  installments: number; recurrence_rule: string | null; account_id: string | null; credit_card_id: string | null; payer_id: string | null; invoice_id: string | null; to_user_id: string | null; transaction_splits: Parte[];
};
type Cartao = Linha & { name: string; closing_day: number; due_day: number; limit_cents: number; archived_at: string | null };
type Conta = Linha & { name: string; archived_at: string | null };

const COLUNAS = '*, transaction_splits(user_id, amount_cents, share_bps)';
const FORMAS = { pix: 'pix', debito: 'debit', credito: 'credit', dinheiro: 'cash', boleto: 'boleto', transferencia: 'transfer', outra: 'other' } as const;
const nomeDaForma: Record<string, string> = { pix: 'Pix', debit: 'débito', credit: 'crédito', cash: 'dinheiro', boleto: 'boleto', transfer: 'transferência', other: 'outra forma' };
const DE_QUEM = um('so_eu (privado) ou nos_dois (compartilhado). Na dúvida, so_eu.', ['so_eu', 'nos_dois']);
const VISAO = um('minha (o que a pessoa paga ou recebe), par (o que o par compartilhou) ou casal (tudo que é compartilhado)', ['minha', 'par', 'casal']);
const escopo = { minha: 'mine', par: 'partner', casal: 'ours' } as const;
const campoMes = talvez(texto('Mês no formato AAAA-MM; null para o mês atual'));

function mes(c: Contexto, v: unknown): Dia {
  if (v === null) return primeiroDoMes(c.hoje);
  return dia(`${String(v)}-01`);
}
const detalhe = (c: Contexto, l: Lancamento) => [
  reais(l.amount_cents), l.installments > 1 ? `${l.installments}x` : '', l.payment_method ? nomeDaForma[l.payment_method] : '',
  l.due_on && !l.settled ? `vence ${dataHumana(l.due_on)}` : dataHumana(l.occurred_on), l.category ?? '', l.visibility === 'private' ? '' : 'compartilhado',
].filter(Boolean).join(' · ');
const cartao = (c: Contexto, l: Lancamento, fez: 'criou' | 'alterou' | 'excluiu' | 'registrou') => ({ fez, tabela: 'transactions', id: l.id, titulo: l.description, detalhe: detalhe(c, l) });
const paraModelo = (c: Contexto, l: Lancamento) => ({
  id: l.id, tipo: { income: 'entrada', expense: 'despesa', transfer: 'transferência' }[l.kind], descricao: l.description, valor: reais(l.amount_cents), parcelas: l.installments > 1 ? l.installments : undefined,
  categoria: l.category ?? undefined, data: comSemana(l.occurred_on), situacao: l.settled ? (l.kind === 'income' ? 'recebido' : 'pago') : `pendente, vence ${comSemana(l.due_on!)}`,
  forma: l.payment_method ? nomeDaForma[l.payment_method] : undefined, de_quem: deQuem(c, l), pagou: l.kind === 'expense' && l.visibility !== 'private' ? quem(c, l.payer_id) ?? 'conta conjunta' : undefined,
});
const umLancamento = async (c: Contexto, oId: unknown): Promise<Lancamento> => {
  const l = await ler<Lancamento | null>(c.db.from('transactions').select(COLUNAS).eq('id', id(oId)).maybeSingle());
  if (!l) throw new Recusa('Lançamento não encontrado.');
  return l;
};
const gravar = async (c: Contexto, base: Lancamento | null, dados: Args, partes: Parte[]): Promise<Lancamento> => {
  const l = await ler<Lancamento>(c.db.rpc('save_transaction', { p_id: base?.id ?? null, p_updated_at: base?.updated_at ?? null, p_data: dados, p_splits: partes }));
  return { ...l, transaction_splits: partes };
};

/** Confere a carteira: cartão ou conta certos, sem adivinhar quando há mais de um. */
async function origem(c: Contexto, a: Args, privado: boolean): Promise<Args> {
  if (a.forma_pagamento === 'credito') {
    const todos = (await ler<Cartao[]>(c.db.from('credit_cards').select('*').is('archived_at', null))).filter((x) => !privado || x.visibility === 'private');
    if (!todos.length) throw new Recusa('Não há cartão de crédito cadastrado para este lançamento. Ofereça cadastrar com create_credit_card, perguntando os dias de fechamento e vencimento.');
    const x = a.cartao_id ? todos.find((t) => t.id === a.cartao_id) : todos.length === 1 ? todos[0] : undefined;
    if (!x) throw new Recusa(`Pergunte qual cartão foi usado. Opções: ${todos.map((t) => `${t.name} (id ${t.id})`).join('; ')}.`);
    return { payment_method: 'credit', credit_card_id: x.id, installments: a.parcelas ?? 1 };
  }
  if (a.parcelas !== null && Number(a.parcelas) > 1) throw new Recusa('Parcelamento só existe no cartão de crédito.');
  if (a.conta_id) {
    const conta = await buscar(c, 'accounts', a.conta_id) as Conta;
    if (privado && conta.visibility !== 'private') throw new Recusa('A conta do casal só recebe lançamento compartilhado.');
  }
  return { payment_method: a.forma_pagamento ? FORMAS[a.forma_pagamento as keyof typeof FORMAS] : null, account_id: a.conta_id, installments: 1 };
}

/** A divisão nunca é presumida: quando a despesa é dos dois, a pessoa precisa dizer. */
function divisao(c: Contexto, a: Args, total: number, pagador: string | null): Parte[] {
  if (a.para !== 'nos_dois' || a.divisao === 'sem_divisao') return [];
  if (!a.divisao) throw new Recusa('Pergunte como a despesa do casal é dividida: metade para cada um, outra proporção ou sem divisão. Não presuma.');
  if (!c.par || !pagador) throw new Recusa('Despesa da conta conjunta não tem divisão. Use sem_divisao.');
  const minha = a.divisao === 'metade' ? parteDe(total, 5000) : centavos(a.minha_parte);
  if (minha > total) throw new Recusa('A parte da pessoa passou do total.');
  const bps = a.divisao === 'metade' ? 5000 : null;
  return [{ user_id: c.eu.id, amount_cents: minha, share_bps: bps }, { user_id: c.par.id, amount_cents: total - minha, share_bps: bps }];
}

function pagador(c: Contexto, a: Args): string | null {
  if (a.para === 'so_eu') return c.eu.id;
  if (!c.par) throw new Recusa('Ainda não há outra pessoa no Nosso Espaço. Registre como só da pessoa.');
  if (!a.quem_pagou) throw new Recusa('Pergunte quem pagou ou recebeu: a pessoa, o par ou a conta conjunta.');
  return a.quem_pagou === 'eu' ? c.eu.id : a.quem_pagou === 'meu_par' ? c.par.id : null;
}

function datas(c: Contexto, a: Args): Args {
  if (!a.vencimento) {
    if (a.repetir) throw new Recusa('Para repetir, informe o vencimento da próxima.');
    return { occurred_on: a.data ? dia(a.data) : c.hoje, due_on: null, recurrence_rule: null };
  }
  const r = regra(a.repetir, dia(a.vencimento));
  const v = r ? primeiroDia(dia(a.vencimento), lerRegra(r)!) : dia(a.vencimento);
  return { occurred_on: v, due_on: v, recurrence_rule: r };
}

const comuns = {
  data: talvez(campoData('Dia em que aconteceu; null para hoje')), vencimento: talvez(campoData('Só se ainda NÃO foi pago ou recebido: a data de vencimento')),
  repetir: campoRepetir, para: DE_QUEM, observacao: talvez(texto('Observação dita pela pessoa')),
};

export const financeiro: Ferramenta[] = [
  {
    nome: 'create_expense',
    descricao: 'Registra uma despesa. Se já foi paga e a pessoa não disse a forma de pagamento, mande null: a ferramenta responde o que perguntar.',
    campos: {
      descricao: texto('Descrição curta'), valor: campoValor, categoria: um('Categoria', CATEGORIAS.expense), forma_pagamento: talvez(um('Forma dita pela pessoa; null se ela não disse', Object.keys(FORMAS))),
      cartao_id: talvez(texto('Id do cartão, se for crédito')), parcelas: talvez(inteiro('Número de parcelas no crédito')), conta_id: talvez(texto('Id da conta de onde saiu')), ...comuns,
      quem_pagou: talvez(um('Só para compartilhada', ['eu', 'meu_par', 'conta_conjunta'])), divisao: talvez(um('Só para compartilhada, e só o que a pessoa disse', ['metade', 'minha_parte', 'sem_divisao'])),
      minha_parte: talvez(texto('Com divisao = minha_parte: quanto cabe à pessoa, em reais')),
    },
    async executar(c, a) {
      if (!a.forma_pagamento && !a.vencimento) throw new Recusa('Falta a forma de pagamento. Pergunte à pessoa: Pix, débito, crédito, dinheiro ou outra. Nada foi registrado ainda.');
      const valor = centavos(a.valor);
      const privado = a.para === 'so_eu';
      const pagou = pagador(c, a);
      const partes = divisao(c, a, valor, pagou);
      const l = await gravar(c, null, {
        kind: 'expense', description: a.descricao, category: a.categoria, amount_cents: valor, notes: a.observacao, ...datas(c, a), ...await origem(c, a, privado), payer_id: pagou, visibility: privado ? 'private' : 'shared',
      }, partes);
      return { dados: paraModelo(c, l), cartao: cartao(c, l, 'registrou') };
    },
  },
  {
    nome: 'create_income', descricao: 'Registra uma entrada de dinheiro: salário, renda extra, reembolso.',
    campos: { descricao: texto('Descrição curta'), valor: campoValor, categoria: um('Categoria', CATEGORIAS.income), conta_id: talvez(texto('Id da conta em que entrou')), ...comuns, quem_pagou: talvez(um('Quem recebeu, só para compartilhada', ['eu', 'meu_par', 'conta_conjunta'])) },
    async executar(c, a) {
      const privado = a.para === 'so_eu';
      const l = await gravar(c, null, {
        kind: 'income', description: a.descricao, category: a.categoria, amount_cents: centavos(a.valor), notes: a.observacao, ...datas(c, a), ...await origem(c, { ...a, forma_pagamento: null, parcelas: null }, privado),
        payer_id: pagador(c, a), visibility: privado ? 'private' : 'shared',
      }, []);
      return { dados: paraModelo(c, l), cartao: cartao(c, l, 'registrou') };
    },
  },
  {
    nome: 'list_transactions', descricao: 'Lista lançamentos por data e soma as despesas e entradas encontradas. Para o total do mês ou de uma categoria, prefira generate_financial_report, que conta parcelas no mês certo.',
    campos: { de: campoData('Primeiro dia'), ate: campoData('Último dia'), visao: VISAO, categoria: talvez(um('Categoria', [...CATEGORIAS.expense, ...CATEGORIAS.income])), busca: talvez(texto('Trecho da descrição')), so_pendentes: simNao('Só contas ainda não pagas ou recebidas') },
    async executar(c, a) {
      let q = c.db.from('transactions').select(COLUNAS).gte('occurred_on', dia(a.de)).lte('occurred_on', dia(a.ate)).order('occurred_on', { ascending: false }).limit(1000);
      if (a.visao === 'minha') q = q.eq('payer_id', c.eu.id);
      else { q = q.neq('visibility', 'private'); if (a.visao === 'par') { if (!c.par) throw new Recusa('Ainda não há outra pessoa no Nosso Espaço.'); q = q.eq('payer_id', c.par.id); } }
      if (a.categoria) q = q.eq('category', a.categoria as string);
      if (a.busca) q = q.ilike('description', `%${String(a.busca).replace(/[%_\\]/g, '\\$&')}%`);
      if (a.so_pendentes) q = q.eq('settled', false);
      const l = await ler<Lancamento[]>(q);
      const soma = (k: string, pago: boolean) => reais(l.filter((x) => x.kind === k && x.settled === pago).reduce((n, x) => n + x.amount_cents, 0));
      return { dados: {
        quantidade: l.length, ...(l.length === 1000 ? { aviso: 'Só os mil mais recentes entraram; reduza o período.' } : {}),
        despesas_pagas: soma('expense', true), despesas_pendentes: soma('expense', false), entradas_recebidas: soma('income', true), entradas_pendentes: soma('income', false),
        observacao: 'Compras parceladas aparecem pelo valor total na data da compra.', lancamentos: l.slice(0, 50).map((x) => paraModelo(c, x)),
      } };
    },
  },
  {
    nome: 'update_transaction', descricao: 'Corrige valor, descrição, categoria ou data de um lançamento. A pessoa confirma no aplicativo antes.',
    campos: { id: campoId, valor: talvez(campoValor), descricao: talvez(texto('Nova descrição')), categoria: talvez(um('Nova categoria', [...CATEGORIAS.expense, ...CATEGORIAS.income])), data: talvez(campoData('Nova data, ou novo vencimento se estiver pendente')) },
    async sensivel(c, a) {
      const l = await umLancamento(c, a.id);
      if (l.kind === 'transfer') throw new Recusa('Transferências e acertos são alterados na tela de Finanças.');
      const m = [
        a.valor ? `valor de ${reais(l.amount_cents)} para ${reais(centavos(a.valor))}` : '', a.descricao ? `descrição para “${String(a.descricao)}”` : '',
        a.categoria ? `categoria para ${String(a.categoria)}` : '', a.data ? `data para ${dataHumana(dia(a.data))}` : '',
      ].filter(Boolean);
      if (!m.length) throw new Recusa('Nada para mudar.');
      return { resumo: `Alterar “${l.description}”: ${m.join(', ')}`, visto: { tabela: 'transactions', id: l.id, updated_at: l.updated_at } };
    },
    async executar(c, a) {
      const l = await umLancamento(c, a.id);
      const valor = a.valor ? centavos(a.valor) : l.amount_cents;
      let partes = l.transaction_splits;
      if (valor !== l.amount_cents && partes.length) {
        const eu = partes.find((p) => p.user_id === c.eu.id);
        if (partes.length !== 2 || !eu || partes.some((p) => p.share_bps === null)) throw new Recusa('Esta despesa tem uma divisão em valores. Altere o valor na tela de Finanças para refazer a divisão.');
        const minha = parteDe(valor, eu.share_bps!);
        partes = partes.map((p) => ({ ...p, amount_cents: p === eu ? minha : valor - minha }));
      }
      const { transaction_splits: _, ...base } = l;
      const pendente = l.due_on !== null && !l.settled;
      const n = await gravar(c, l, { ...base, amount_cents: valor, description: a.descricao ?? l.description, category: a.categoria ?? l.category, ...(a.data ? { occurred_on: dia(a.data), ...(pendente ? { due_on: dia(a.data) } : {}) } : {}) }, partes);
      return { dados: paraModelo(c, n), cartao: cartao(c, n, 'alterou') };
    },
  },
  {
    nome: 'mark_transaction_paid', descricao: 'Dá baixa em uma conta pendente: marca como paga ou recebida. Se repete, cria a próxima.', campos: { id: campoId, data: talvez(campoData('Dia do pagamento; null para hoje')) },
    async executar(c, a) {
      const l = await umLancamento(c, a.id);
      if (l.settled) throw new Recusa('Este lançamento já estava pago.');
      const r = lerRegra(l.recurrence_rule);
      const prox = r && l.due_on ? proxima(l.due_on, r, l.due_on, somarDias(l.due_on, 1)) : null;
      await ler(c.db.rpc('pay_transaction', { p_id: l.id, p_date: a.data ? dia(a.data) : c.hoje, p_next: prox }));
      const n = await umLancamento(c, l.id);
      return { dados: { ...paraModelo(c, n), proxima_em: prox ? comSemana(prox) : null }, cartao: cartao(c, n, 'registrou') };
    },
  },
  {
    nome: 'delete_transaction', descricao: 'Exclui um lançamento. A pessoa confirma no aplicativo antes.', campos: { id: campoId },
    async sensivel(c, a) {
      const l = await umLancamento(c, a.id);
      return { resumo: `Excluir “${l.description}”, ${detalhe(c, l)}`, visto: { tabela: 'transactions', id: l.id, updated_at: l.updated_at } };
    },
    async executar(c, a) {
      const l = await umLancamento(c, a.id);
      await ler(c.db.from('transactions').delete().eq('id', l.id).select('id').single());
      return { dados: { ok: true }, cartao: cartao(c, l, 'excluiu') };
    },
  },
  {
    nome: 'list_accounts_and_cards', descricao: 'Contas com saldo e cartões de crédito, com os ids.', campos: {},
    async executar(c) {
      const [contas, cartoes, saldos] = await Promise.all([
        ler<Conta[]>(c.db.from('accounts').select('*').is('archived_at', null).order('created_at')), ler<Cartao[]>(c.db.from('credit_cards').select('*').is('archived_at', null).order('created_at')),
        ler<{ account_id: string; balance_cents: number }[]>(c.db.rpc('account_balances')),
      ]);
      return { dados: {
        contas: contas.map((x) => ({ id: x.id, nome: x.name, saldo: reais(saldos.find((s) => s.account_id === x.id)?.balance_cents ?? 0), de_quem: deQuem(c, x) })),
        cartoes: cartoes.map((x) => ({ id: x.id, nome: x.name, fecha_dia: x.closing_day, vence_dia: x.due_day, limite: x.limit_cents ? reais(x.limit_cents) : undefined, de_quem: deQuem(c, x) })),
      } };
    },
  },
  {
    nome: 'create_credit_card', descricao: 'Cadastra um cartão de crédito. Pergunte fechamento e vencimento se a pessoa não disse. Nunca peça número completo, senha ou código de segurança.',
    campos: { nome: texto('Apelido do cartão'), fecha_dia: inteiro('Dia do fechamento'), vence_dia: inteiro('Dia do vencimento'), limite: talvez(texto('Limite em reais')), para: DE_QUEM },
    async executar(c, a) {
      if ([a.fecha_dia, a.vence_dia].some((n) => Number(n) < 1 || Number(n) > 31)) throw new Recusa('Os dias de fechamento e vencimento vão de 1 a 31.');
      if (a.para === 'nos_dois' && !c.par) throw new Recusa('Ainda não há outra pessoa no Nosso Espaço.');
      const x = await criar(c, 'credit_cards', { name: a.nome, closing_day: a.fecha_dia, due_day: a.vence_dia, limit_cents: a.limite ? centavos(a.limite) : 0, visibility: a.para === 'so_eu' ? 'private' : 'shared' }) as Cartao;
      return { dados: { id: x.id, nome: x.name }, cartao: { fez: 'criou', tabela: 'credit_cards', id: x.id, titulo: x.name, detalhe: `Fecha dia ${x.closing_day}, vence dia ${x.due_day}` } };
    },
  },
  {
    nome: 'list_invoices', descricao: 'Faturas dos cartões: total, quanto falta e vencimento.', campos: { situacao: um('Quais', ['em_aberto', 'todas_recentes']) },
    async executar(c, a) {
      const [cartoes, f] = await Promise.all([
        ler<Cartao[]>(c.db.from('credit_cards').select('*')),
        ler<{ id: string; credit_card_id: string; closes_on: Dia; due_on: Dia; reference_month: Dia; total_cents: number; paid_cents: number }[]>(c.db.from('invoice_totals').select('*').gte('reference_month', somarMeses(primeiroDoMes(c.hoje), -6)).order('reference_month').limit(500)),
      ]);
      const nome = Object.fromEntries(cartoes.map((x) => [x.id, x.name]));
      const uteis = f.filter((x) => x.total_cents !== 0 || x.paid_cents !== 0).map((x) => ({ x, s: situacaoFatura(x, c.hoje) })).filter(({ s }) => a.situacao !== 'em_aberto' || s !== 'paga');
      return { dados: uteis.slice(0, 40).map(({ x, s }) => ({ id: x.id, cartao: nome[x.credit_card_id] ?? 'cartão particular', mes: tituloDoMes(x.reference_month), situacao: s, total: reais(x.total_cents), falta: reais(Math.max(0, x.total_cents - x.paid_cents)), fecha: comSemana(x.closes_on), vence: comSemana(x.due_on) })) };
    },
  },
  {
    nome: 'generate_financial_report', descricao: 'Resumo do mês: entradas, despesas, pendências, gasto por categoria, evolução e, no casal, o acerto entre os dois. É a fonte para “como está nosso financeiro” e “quanto gastamos em…”.',
    campos: { mes: campoMes, visao: VISAO, categoria: talvez(um('Para saber o total de uma categoria', CATEGORIAS.expense)) },
    async executar(c, a) {
      const m = mes(c, a.mes);
      const casal = a.visao === 'casal';
      if (a.visao !== 'minha' && !c.par) throw new Recusa('Ainda não há outra pessoa no Nosso Espaço.');
      const [r, acerto] = await Promise.all([
        ler<{ income: number; expense: number; income_pending: number; expense_pending: number; by_category: { category: string | null; amount_cents: number }[]; by_payer: { payer_id: string | null; amount_cents: number }[]; months: { month: Dia; income: number; expense: number }[] }>(
          c.db.rpc('finance_report', { p_month: m, p_scope: escopo[a.visao as keyof typeof escopo] })),
        casal ? ler<{ net_cents: number; unsplit_count: number; unsplit_cents: number }[]>(c.db.rpc('couple_balance', { p_month: m })) : null,
      ]);
      const z = acerto?.[0];
      return { dados: {
        mes: tituloDoMes(m), entradas: reais(r.income), despesas: reais(r.expense), saldo: reais(r.income - r.expense), a_receber: reais(r.income_pending), a_pagar: reais(r.expense_pending),
        ...(a.categoria ? { categoria: a.categoria, total_da_categoria: reais(r.by_category.find((x) => x.category === a.categoria)?.amount_cents ?? 0) } : {}),
        por_categoria: r.by_category.map((x) => ({ categoria: x.category ?? 'Sem categoria', total: reais(x.amount_cents) })),
        ...(casal ? { quem_pagou: r.by_payer.map((x) => ({ quem: quem(c, x.payer_id) ?? 'conta conjunta', total: reais(x.amount_cents) })) } : {}),
        ultimos_meses: r.months.map((x) => ({ mes: nomeDoMes(x.month), entradas: reais(x.income), despesas: reais(x.expense) })),
        ...(z && c.par ? { acerto: z.net_cents === 0 ? 'Vocês estão quites.' : z.net_cents > 0 ? `${c.par.nome} deve ${reais(z.net_cents)} à pessoa.` : `A pessoa deve ${reais(-z.net_cents)} a ${c.par.nome}.`, sem_divisao: z.unsplit_count ? `${z.unsplit_count} despesa(s) sem divisão definida, somando ${reais(z.unsplit_cents)}` : undefined } : {}),
        observacao: 'Valores já calculados. Não recalcule nem some.',
      } };
    },
  },
];
