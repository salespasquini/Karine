import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { diaCurto, tituloDoMes } from '@/domain/calendario';
import { reais, situacaoFatura } from '@/domain/dinheiro';
import { useEspaco } from '@/services/espaco';
import { gravarLancamento, useCarteira, useFatura, type Conta, type Fatura } from '@/services/financas';
import { useAgora } from '@/services/usar-agora';
import { EntradaData } from '@/ui/campo-data';
import { CampoValor, Fichas, LinhaCampo } from '@/ui/campos';
import { Botao, Cartao, Falha, Tela, Texto, Voltar } from '@/ui/componentes';
import { LinhaDinheiro, LinhaValor } from '@/ui/financas';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function TelaFatura() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados, erro, recarregar } = useFatura(id);
  const carteira = useCarteira();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const f = dados?.fatura;
  if (!dados || !f || !carteira.dados) {
    const e = erro ?? carteira.erro;
    return <Tela><Voltar />{e ? <Falha texto={e} tentar={() => { recarregar(); carteira.recarregar(); }} /> : dados && !f ? <Texto>Esta fatura não está mais disponível.</Texto> : <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />}</Tela>;
  }
  const falta = f.total_cents - f.paid_cents;
  const abrir = (l: string) => router.push({ pathname: '/financas/[id]', params: { id: l } });
  const s = situacaoFatura(f, hoje);
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">{tituloDoMes(f.reference_month)}</Texto>
      <Texto cor={cores.suave}>{carteira.dados.cartoes.find((c) => c.id === f.credit_card_id)?.name}</Texto>
      <Cartao>
        <LinhaValor nome="Total" valor={reais(f.total_cents)} forte />
        <LinhaValor nome="Pago" valor={reais(f.paid_cents)} />
        {falta > 0 ? <LinhaValor nome="Falta" valor={reais(falta)} cor={s === 'atrasada' ? cores.erro : undefined} /> : null}
        {falta < 0 ? <LinhaValor nome="Pago a mais" valor={reais(-falta)} /> : null}
        <Texto v="nota">{f.closes_on > hoje ? 'Fecha' : 'Fechou'} {diaCurto(f.closes_on, hoje).toLowerCase()}, vence {diaCurto(f.due_on, hoje).toLowerCase()}.</Texto>
      </Cartao>
      {falta > 0 ? <Pagar key={falta} fatura={f} falta={falta} contas={carteira.dados.contas} /> : null}
      <Cartao style={{ gap: 6 }}>
        <Texto v="secao">Compras</Texto>
        {dados.itens.map((i) => {
          const t = i.transactions;
          return t
            ? <LinhaDinheiro key={i.id} titulo={t.description} valor={reais(i.amount_cents)} onPress={() => abrir(t.id)}
                detalhe={`${diaCurto(t.occurred_on, hoje)}${t.installments > 1 ? ` · parcela ${i.installment_number} de ${t.installments}` : ''}`} />
            : <LinhaDinheiro key={i.id} titulo="Lançamento particular" valor={reais(i.amount_cents)} detalhe="Os detalhes são de outra pessoa" />;
        })}
      </Cartao>
      {dados.pagamentos.length ? (
        <Cartao style={{ gap: 6 }}>
          <Texto v="secao">Pagamentos</Texto>
          {dados.pagamentos.map((p) => <LinhaDinheiro key={p.id} titulo={p.description} detalhe={diaCurto(p.occurred_on, hoje)} valor={reais(p.amount_cents)} onPress={() => abrir(p.id)} />)}
        </Cartao>
      ) : null}
    </Tela>
  );
}

function Pagar({ fatura, falta, contas }: { fatura: Fatura; falta: number; contas: Conta[] }) {
  const { eu } = useEspaco();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const envio = useEnvio();
  const [valor, setValor] = useState(falta);
  const [dia, setDia] = useState(hoje);
  const [conta, setConta] = useState<string | null>(null);
  const privada = fatura.visibility === 'private';
  const opcoes = contas.filter((c) => !c.archived_at && (!privada || c.visibility === 'private')).map((c) => ({ v: c.id, nome: c.name }));
  const pagar = () => void envio.enviar(() => gravarLancamento(null, {
    kind: 'transfer', description: 'Pagamento da fatura', amount_cents: valor, occurred_on: dia, account_id: conta, invoice_id: fatura.id, payer_id: eu.id,
    visibility: privada ? 'private' : 'shared',
  }));
  return (
    <Cartao>
      <Texto v="secao">Pagar</Texto>
      <CampoValor rotulo="Valor do pagamento" valor={valor} onChange={setValor} />
      <LinhaCampo rotulo="Data"><EntradaData rotulo="Data do pagamento" valor={dia} onChange={setDia} /></LinhaCampo>
      {opcoes.length ? <Fichas rotulo="Sai de" valor={conta} opcoes={opcoes} onChange={setConta} /> : null}
      <Texto v="nota">Isto registra o pagamento aqui. O app não movimenta dinheiro no banco.</Texto>
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      <Botao titulo="Registrar pagamento" onPress={pagar} ocupado={envio.ocupado} desligado={valor <= 0} />
    </Cartao>
  );
}
