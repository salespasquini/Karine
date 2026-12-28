import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { diaCurto, nomeDoMes, type Dia } from '@/domain/calendario';
import { CATEGORIAS, faturaDe, parcelas, parteDe, reais } from '@/domain/dinheiro';
import { primeiroNome } from '@/domain/pessoa';
import { lerRegra, primeiroDia } from '@/domain/recorrencia';
import { useEspaco } from '@/services/espaco';
import { COLUNAS, desfazerBaixa, gravarLancamento, useCarteira, type Lancamento, type Parte } from '@/services/financas';
import type { Area } from '@/services/registros';
import { useAgora } from '@/services/usar-agora';
import { EntradaData } from '@/ui/campo-data';
import { CampoValor, Contador, EscolhaCategoria, EscolhaRepeticao, Fichas, LinhaCampo, MaisOpcoes } from '@/ui/campos';
import { Botao, Campo, Falha, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { Carregar, Editor, usePartilhaInicial, useRascunho, type Partilha } from '@/ui/editor';
import type { Carteira } from '@/ui/financas';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const textos = { novo: 'Novo lançamento', editar: 'Lançamento', este: 'este lançamento', excluir: 'Excluir lançamento' };
const tipos = [{ v: 'expense', nome: 'Despesa' }, { v: 'income', nome: 'Receita' }, { v: 'transfer', nome: 'Transferência' }] as const;
const formas = {
  expense: [{ v: 'pix', nome: 'Pix' }, { v: 'debit', nome: 'Débito' }, { v: 'credit', nome: 'Crédito' }, { v: 'cash', nome: 'Dinheiro' }, { v: 'boleto', nome: 'Boleto' }, { v: 'other', nome: 'Outra' }],
  income: [{ v: 'pix', nome: 'Pix' }, { v: 'transfer', nome: 'Depósito' }, { v: 'cash', nome: 'Dinheiro' }, { v: 'credit', nome: 'Estorno no cartão' }, { v: 'other', nome: 'Outra' }],
} as const;
const CONJUNTA = 'conjunta';

type Modo = 'nenhuma' | 'meio' | 'porcento' | 'valor';
type Rascunho = Partilha & Pick<Lancamento, 'kind' | 'description' | 'category' | 'amount_cents' | 'occurred_on' | 'due_on' | 'payment_method' | 'installments' | 'invoice_shift'
  | 'recurrence_rule' | 'account_id' | 'to_account_id' | 'credit_card_id' | 'payer_id'> & { notes: string; modo: Modo; porcento: string; minha: number };

const leitor = (eu: string) => (l: Lancamento): Rascunho => {
  const p = l.transaction_splits.find((x) => x.user_id === eu);
  return {
    kind: l.kind, description: l.description, category: l.category, amount_cents: l.amount_cents, occurred_on: l.occurred_on, due_on: l.due_on,
    payment_method: l.payment_method, installments: l.installments, invoice_shift: l.invoice_shift, recurrence_rule: l.recurrence_rule,
    account_id: l.account_id, to_account_id: l.to_account_id, credit_card_id: l.credit_card_id, payer_id: l.payer_id, notes: l.notes ?? '',
    visibility: l.visibility, assigned_to: l.assigned_to,
    modo: !p ? 'nenhuma' : p.share_bps === null ? 'valor' : p.share_bps === 5000 ? 'meio' : 'porcento',
    porcento: String((p?.share_bps ?? 5000) / 100), minha: p?.amount_cents ?? 0,
  };
};

export default function TelaLancamento() {
  const p = useLocalSearchParams<{ id: string; area?: string }>();
  const carteira = useCarteira();
  if (!carteira.dados) return <Tela><Voltar />{carteira.erro ? <Falha texto={carteira.erro} tentar={carteira.recarregar} /> : <ActivityIndicator accessibilityLabel="Carregando" />}</Tela>;
  if (p.id === 'novo') return <Formulario atual={null} carteira={carteira.dados} area={p.area === 'minha' || p.area === 'nossa' ? p.area : 'minha'} />;
  return (
    <Carregar<Lancamento> key={p.id} tabela="transactions" id={p.id} colunas={COLUNAS} sumiu="Este lançamento foi excluído ou deixou de ser compartilhado.">
      {(l) => <Formulario atual={l} carteira={carteira.dados!} />}
    </Carregar>
  );
}

function Formulario({ atual, carteira, area }: { atual: Lancamento | null; carteira: Carteira; area?: Area }) {
  const { eu, par, nomes } = useEspaco();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const envio = useEnvio();
  const [ler] = useState(() => leitor(eu.id));
  const partilha = usePartilhaInicial(area);
  const rascunho = useRascunho<Lancamento, Rascunho>(atual, {
    kind: 'expense', description: '', category: null, amount_cents: 0, occurred_on: hoje, due_on: null, payment_method: null, installments: 1, invoice_shift: 0,
    recurrence_rule: null, account_id: null, to_account_id: null, credit_card_id: null, payer_id: eu.id, notes: '', modo: 'nenhuma', porcento: '50', minha: 0, ...partilha,
  }, ler);
  const { r, mudar } = rascunho;
  const privado = r.visibility === 'private';
  const pago = Boolean(atual?.due_on && atual.settled);
  const pendente = r.due_on !== null && !pago;
  const especial = Boolean(atual?.invoice_id || atual?.to_user_id);
  const credito = r.payment_method === 'credit' && r.kind !== 'transfer';
  const cartao = carteira.cartoes.find((c) => c.id === r.credit_card_id);
  const regra = lerRegra(r.recurrence_rule);
  const receita = r.kind === 'income';

  // Conta ou cartão do par que não vejo continua escolhido, sem revelar qual é.
  const lista = (itens: { id: string; name: string; archived_at: string | null; visibility: string }[], escolhido: string | null, oculto: string) => [
    ...itens.filter((c) => c.id === escolhido || (!c.archived_at && (!privado || c.visibility === 'private'))).map((c) => ({ v: c.id, nome: c.name })),
    ...(escolhido && !itens.some((c) => c.id === escolhido) ? [{ v: escolhido, nome: oculto }] : []),
  ];
  const doCasal = (id: string | null) => [...carteira.contas, ...carteira.cartoes].some((c) => c.id === id && c.visibility !== 'private');
  const misturou = privado && [r.account_id, r.to_account_id, r.credit_card_id].some(doCasal);

  const podeDividir = !privado && r.kind === 'expense' && r.payer_id !== null && par !== null;
  const bps = r.modo === 'meio' ? 5000 : r.modo === 'porcento' ? Math.round(Number(r.porcento || '0') * 100) : null;
  const minha = bps === null ? r.minha : parteDe(r.amount_cents, Math.min(bps, 10000));
  const divisaoOk = !podeDividir || r.modo === 'nenhuma' || (minha <= r.amount_cents && (bps === null || bps <= 10000));
  const partes: Parte[] = podeDividir && r.modo !== 'nenhuma' ? [
    { user_id: eu.id, amount_cents: minha, share_bps: bps },
    { user_id: par.id, amount_cents: r.amount_cents - minha, share_bps: bps === null ? null : 10000 - bps },
  ] : [];

  const valido = Boolean(r.description.trim()) && r.amount_cents >= r.installments && !misturou && divisaoOk
    && (!credito || Boolean(r.credit_card_id)) && !(regra?.ate && r.due_on && regra.ate < r.due_on)
    && (r.kind !== 'transfer' || especial || Boolean(r.account_id && r.to_account_id && r.account_id !== r.to_account_id));
  const mudarTipo = (kind: Rascunho['kind']) => mudar({
    kind, category: null, payment_method: null, credit_card_id: null, installments: 1, invoice_shift: 0, to_account_id: null,
    ...(kind === 'transfer' ? { due_on: null, recurrence_rule: null } : {}),
  });
  const mudarData = (d: Dia) => mudar(pendente ? { due_on: d, occurred_on: d } : { occurred_on: d });
  const ps = parcelas(r.amount_cents, r.installments);
  const fatura = cartao ? faturaDe(r.occurred_on, cartao.closing_day, cartao.due_day, r.invoice_shift) : null;
  const contas = (rotulo: string, campo: 'account_id' | 'to_account_id') => {
    const opcoes = lista(carteira.contas, r[campo], 'Conta particular');
    return opcoes.length ? <Fichas rotulo={rotulo} valor={r[campo]} opcoes={opcoes} onChange={(v) => mudar({ [campo]: v })} /> : null;
  };
  return (
    <Editor tabela="transactions" textos={textos} rascunho={rascunho} valido={valido} semResponsavel
      gravar={(base, x) => {
        const due_on = regra && x.due_on && !pago ? primeiroDia(x.due_on, regra) : x.due_on;
        return gravarLancamento(base, {
          kind: x.kind, description: x.description.trim(), category: x.category, amount_cents: x.amount_cents, occurred_on: due_on && !pago ? due_on : x.occurred_on, due_on,
          payment_method: x.payment_method, installments: x.installments, invoice_shift: x.invoice_shift, recurrence_rule: x.recurrence_rule, notes: x.notes.trim() || null,
          account_id: x.account_id, to_account_id: x.to_account_id, credit_card_id: x.credit_card_id, payer_id: x.payer_id, visibility: x.visibility,
          invoice_id: base?.invoice_id ?? null, to_user_id: base?.to_user_id ?? null,
        }, partes);
      }}
      aposPartilha={(
        <>
          {misturou ? <Texto v="nota" cor={cores.erro} alerta>Conta ou cartão do casal só recebe lançamento compartilhado. Escolha “Nós dois” ou uma conta sua.</Texto> : null}
          {!privado && !especial && r.kind !== 'transfer' ? (
            <Opcoes rotulo={pendente ? (receita ? 'Quem recebe' : 'Quem paga') : receita ? 'Quem recebeu' : 'Quem pagou'} valor={r.payer_id ?? CONJUNTA}
              opcoes={[...[eu, ...(par ? [par] : [])].map((p) => ({ v: p.id, nome: primeiroNome(p.display_name) })), { v: CONJUNTA, nome: 'Conta conjunta' }]}
              onChange={(v) => mudar({ payer_id: v === CONJUNTA ? null : v })} />
          ) : null}
          {atual?.to_user_id && atual.payer_id ? <Texto>De {nomes[atual.payer_id] ?? 'quem saiu'} para {nomes[atual.to_user_id] ?? 'quem saiu'}.</Texto> : null}
          {podeDividir ? (
            <>
              <Opcoes rotulo="Divisão" valor={r.modo} opcoes={[{ v: 'nenhuma', nome: 'Sem divisão' }, { v: 'meio', nome: 'Metade' }, { v: 'porcento', nome: '%' }, { v: 'valor', nome: 'Valor' }]}
                onChange={(modo) => mudar({ modo })} />
              {r.modo === 'porcento' ? <Campo rotulo="Sua parte, em %" value={r.porcento} onChangeText={(t) => mudar({ porcento: t.replace(/\D/g, '').slice(0, 3) })} keyboardType="number-pad" /> : null}
              {r.modo === 'valor' ? <CampoValor rotulo="Sua parte, em reais" valor={r.minha} onChange={(v) => mudar({ minha: v })} /> : null}
              {!divisaoOk ? <Texto v="nota" cor={cores.erro} alerta>Sua parte passou do total.</Texto>
                : r.modo === 'nenhuma' ? <Texto v="nota">Sem divisão, esta despesa não entra no acerto entre vocês.</Texto>
                  : <Texto v="nota">{primeiroNome(eu.display_name)} {reais(minha)}, {primeiroNome(par.display_name)} {reais(r.amount_cents - minha)}.</Texto>}
            </>
          ) : null}
        </>
      )}
      depois={pago && atual ? (
        <>
          {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
          <Botao titulo={receita ? 'Desfazer recebimento' : 'Desfazer pagamento'} tipo="discreto" ocupado={envio.ocupado} desligado={rascunho.sujo} onPress={() => void envio.enviar(() => desfazerBaixa(atual))} />
        </>
      ) : null}>
      {especial || pago ? null : <Opcoes rotulo="Tipo" semRotulo valor={r.kind} opcoes={tipos} onChange={mudarTipo} />}
      <CampoValor rotulo="Valor" valor={r.amount_cents} onChange={(amount_cents) => mudar({ amount_cents })} />
      <Campo rotulo="Descrição" value={r.description} onChangeText={(description) => mudar({ description })} maxLength={200} />
      {r.kind === 'transfer' || pago ? null : (
        <Opcoes rotulo="Situação" semRotulo valor={pendente ? 'vai' : 'foi'} opcoes={receita ? [{ v: 'foi', nome: 'Já recebi' }, { v: 'vai', nome: 'A receber' }] : [{ v: 'foi', nome: 'Já paguei' }, { v: 'vai', nome: 'A pagar' }]}
          onChange={(v) => mudar(v === 'vai' ? { due_on: r.occurred_on } : { due_on: null, recurrence_rule: null })} />
      )}
      <LinhaCampo rotulo={pendente ? (receita ? 'Entra em' : 'Vence em') : pago ? (receita ? 'Recebido em' : 'Pago em') : 'Data'}>
        <EntradaData rotulo="Data" valor={pendente ? r.due_on! : r.occurred_on} onChange={mudarData} />
      </LinhaCampo>
      {pago && atual?.due_on ? <Texto v="nota">Vencimento: {diaCurto(atual.due_on, hoje).toLowerCase()}.</Texto> : null}
      {r.kind === 'transfer' ? (
        <>
          {contas('Sai de', 'account_id')}
          {especial ? null : contas('Vai para', 'to_account_id')}
          {!especial && carteira.contas.length < 2 ? <Botao titulo="Cadastre duas contas para transferir" tipo="discreto" onPress={() => router.push('/financas/carteira')} /> : null}
        </>
      ) : (
        <>
          <EscolhaCategoria valor={r.category} lista={CATEGORIAS[r.kind]} onChange={(category) => mudar({ category })} />
          <Fichas rotulo={receita ? 'Forma de recebimento' : 'Forma de pagamento'} valor={r.payment_method} opcoes={formas[r.kind]}
            onChange={(v) => mudar(v === 'credit' ? { payment_method: v, account_id: null } : { payment_method: v, credit_card_id: null, installments: 1, invoice_shift: 0 })} />
          {credito ? (
            <>
              {lista(carteira.cartoes, r.credit_card_id, 'Cartão particular').length
                ? <Fichas rotulo="Cartão" valor={r.credit_card_id} opcoes={lista(carteira.cartoes, r.credit_card_id, 'Cartão particular')} onChange={(credit_card_id) => mudar({ credit_card_id })} />
                : <Botao titulo="Cadastrar um cartão" tipo="discreto" onPress={() => router.push({ pathname: '/financas/cartao-dados/[id]', params: { id: 'novo' } })} />}
              {receita ? null : (
                <Contador rotulo="Parcelas" texto={`${r.installments}x`} menos={() => mudar({ installments: Math.max(1, r.installments - 1) })} mais={() => mudar({ installments: Math.min(48, r.installments + 1) })} />
              )}
              {r.installments > 1 && r.amount_cents >= r.installments ? (
                <Texto v="nota">{ps[0] === ps[ps.length - 1] ? `${r.installments} parcelas de ${reais(ps[0]!)}` : `Primeira de ${reais(ps[0]!)}, última de ${reais(ps[ps.length - 1]!)}`}.</Texto>
              ) : null}
              {fatura ? (
                <>
                  <Contador rotulo="Fatura" texto={nomeDoMes(fatura.mes)} menos={r.invoice_shift > -1 ? () => mudar({ invoice_shift: r.invoice_shift - 1 }) : null}
                    mais={r.invoice_shift < 1 ? () => mudar({ invoice_shift: r.invoice_shift + 1 }) : null} />
                  <Texto v="nota">{r.installments > 1 ? 'A primeira parcela' : 'Este valor'} vence {diaCurto(fatura.venceEm, hoje).toLowerCase()}. Se o banco lançou em outra fatura, ajuste aqui.</Texto>
                </>
              ) : null}
            </>
          ) : contas('Conta', 'account_id')}
          <MaisOpcoes aberto={Boolean(r.recurrence_rule || r.notes)}>
            {pago ? null : pendente && r.due_on
              ? <EscolhaRepeticao valor={r.recurrence_rule} inicio={r.due_on} onChange={(x) => mudar({ recurrence_rule: x })} />
              : <Texto v="nota">Para repetir, marque como “{receita ? 'A receber' : 'A pagar'}”. A próxima é criada quando você der baixa.</Texto>}
            <Campo rotulo="Observações" value={r.notes} onChangeText={(notes) => mudar({ notes })} multiline textAlignVertical="top" linhas={3} />
          </MaisOpcoes>
        </>
      )}
    </Editor>
  );
}
