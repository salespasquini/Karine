import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { diaCurto, somarDias, somarMeses, type Dia } from '@/domain/calendario';
import { reais, situacaoFatura } from '@/domain/dinheiro';
import { mensagemDeErro } from '@/domain/erros';
import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import { darBaixa, desfazerBaixa, useCarteira, usePendentes, type Cartao, type Conta, type Fatura, type Lancamento, type NoMes, type Visao } from '@/services/financas';
import { useAgora } from '@/services/usar-agora';
import { Botao, Falha, Icone, Texto } from './componentes';
import { avisarErro } from './confirmar';
import { useTema } from './tema';

/** Rótulo à esquerda, valor à direita. */
export function LinhaValor({ nome, valor, forte, cor }: { nome: string; valor: string; forte?: boolean; cor?: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
      <Texto cor={cor}>{nome}</Texto>
      <Texto cor={cor} style={{ fontWeight: forte ? '600' : '400', fontVariant: ['tabular-nums'] }}>{valor}</Texto>
    </View>
  );
}

/** Barra fina; quem dá o valor é sempre o texto ao lado. */
export function Barra({ parte, cor }: { parte: number; cor: string }) {
  const { cores } = useTema();
  return (
    <View accessible={false} style={{ height: 8, borderRadius: 4, backgroundColor: cores.fundo, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, parte)) * 100}%`, height: 8, borderRadius: 4, backgroundColor: cor }} />
    </View>
  );
}

function LinhaDinheiro({ titulo, detalhe, valor, corDetalhe, riscado, onPress }: {
  titulo: string; detalhe: string; valor: string; corDetalhe?: string; riscado?: boolean; onPress?(): void;
}) {
  const { cores } = useTema();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${titulo}, ${valor}. ${detalhe}`} onPress={onPress} disabled={!onPress}
      style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}>
        <Texto cor={riscado ? cores.suave : cores.tinta}>{titulo}</Texto>
        {detalhe ? <Texto v="nota" cor={corDetalhe ?? cores.suave}>{detalhe}</Texto> : null}
      </View>
      <Texto style={{ fontVariant: ['tabular-nums'] }}>{valor}</Texto>
    </Pressable>
  );
}
export { LinhaDinheiro };

export type Carteira = { contas: Conta[]; cartoes: Cartao[] };

export function LinhaLancamento({ item, carteira }: { item: NoMes; carteira: Carteira | null }) {
  const { l, valor, parcela } = item;
  const { nomes } = useEspaco();
  const { hoje } = useAgora();
  const router = useRouter();
  const onde = l.credit_card_id ? (carteira?.cartoes.find((c) => c.id === l.credit_card_id)?.name ?? 'cartão particular')
    : l.account_id ? (carteira?.contas.find((c) => c.id === l.account_id)?.name ?? 'conta particular') : null;
  const quem = l.visibility === 'private' ? null : l.payer_id ? primeiroNome(nomes[l.payer_id] ?? 'quem saiu') : 'conta conjunta';
  const detalhe = [
    diaCurto(l.occurred_on, hoje), l.installments > 1 ? `parcela ${parcela} de ${l.installments}` : null,
    l.kind === 'transfer' ? 'transferência' : l.category, onde, quem,
  ].filter(Boolean).join(' · ');
  return <LinhaDinheiro titulo={l.description} detalhe={detalhe} valor={`${l.kind === 'income' ? '+ ' : ''}${reais(valor)}`}
    onPress={() => router.push({ pathname: '/financas/[id]', params: { id: l.id } })} />;
}

function Baixa({ l }: { l: Lancamento }) {
  const { cores } = useTema();
  const { hoje } = useAgora();
  const [ocupado, setOcupado] = useState(false);
  const feita = l.settled;
  const tocar = () => {
    setOcupado(true);
    (feita ? desfazerBaixa(l) : darBaixa(l, hoje)).catch((e) => avisarErro(mensagemDeErro(e))).finally(() => setOcupado(false));
  };
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={`${l.kind === 'income' ? 'Marcar como recebido' : 'Marcar como pago'}: ${l.description}`}
      accessibilityState={{ checked: feita, busy: ocupado }} aria-checked={feita} disabled={ocupado} onPress={tocar}
      style={{ width: 44, height: 44, marginLeft: -8, alignItems: 'center', justifyContent: 'center' }}>
      {ocupado ? <ActivityIndicator color={cores.suave} /> : (
        <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: feita ? cores.foco : cores.suave, backgroundColor: feita ? cores.foco : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {feita ? <Icone nome={{ ios: 'checkmark', android: 'check', web: 'check' }} cor={cores.superficie} tamanho={14} /> : null}
        </View>
      )}
    </Pressable>
  );
}

export function LinhaPendente({ l }: { l: Lancamento }) {
  const { nomes } = useEspaco();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const atrasada = l.due_on !== null && l.due_on < hoje;
  const detalhe = [
    `${l.kind === 'income' ? 'entra' : 'vence'} ${diaCurto(l.due_on ?? l.occurred_on, hoje).toLowerCase()}`, atrasada ? 'em atraso' : null, l.recurrence_rule ? 'repete' : null,
    l.visibility === 'private' ? null : l.payer_id ? `com ${primeiroNome(nomes[l.payer_id] ?? 'quem saiu')}` : 'conta conjunta',
  ].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Baixa l={l} />
      <LinhaDinheiro titulo={l.description} detalhe={detalhe} corDetalhe={atrasada ? cores.erro : undefined}
        valor={`${l.kind === 'income' ? '+ ' : ''}${reais(l.amount_cents)}`} onPress={() => router.push({ pathname: '/financas/[id]', params: { id: l.id } })} />
    </View>
  );
}

const nomeSituacao = { aberta: 'aberta', fechada: 'fechada, a pagar', atrasada: 'em atraso', paga: 'paga' } as const;
export function LinhaFatura({ f, titulo }: { f: Fatura; titulo: string }) {
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const s = situacaoFatura(f, hoje);
  const parcial = f.paid_cents > 0 && s !== 'paga' ? `, ${reais(f.paid_cents)} já pagos` : '';
  return <LinhaDinheiro titulo={titulo} valor={reais(f.total_cents)} corDetalhe={s === 'atrasada' ? cores.erro : undefined}
    detalhe={`${s === 'aberta' && somarMeses(f.closes_on, -1) > hoje ? 'futura' : nomeSituacao[s]}${parcial} · vence ${diaCurto(f.due_on, hoje).toLowerCase()}`} onPress={() => router.push({ pathname: '/financas/fatura/[id]', params: { id: f.id } })} />;
}

/** Faturas com saldo que vencem até a data. Cada um vê as dos próprios cartões e as do casal. */
export function faturasAPagar(faturas: Fatura[], cartoes: Cartao[], visao: Visao, ate: Dia) {
  return faturas.filter((f) => f.due_on <= ate && f.paid_cents < f.total_cents && visao !== 'par' && (visao === 'nosso') === (f.visibility !== 'private'))
    .map((f) => ({ f, cartao: cartoes.find((c) => c.id === f.credit_card_id)?.name ?? 'cartão' }))
    .sort((a, b) => a.f.due_on.localeCompare(b.f.due_on));
}

/** Cartão da tela inicial: contas e faturas dos próximos 14 dias. */
export function ProximasContas({ visao }: { visao: Visao }): ReactNode {
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const ate = somarDias(hoje, 14);
  const pendentes = usePendentes(visao, ate);
  const carteira = useCarteira();
  const erro = pendentes.erro ?? carteira.erro;
  if (erro) return <Falha texto={erro} tentar={() => { pendentes.recarregar(); carteira.recarregar(); }} />;
  if (!pendentes.dados || !carteira.dados) return <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />;
  const contas = pendentes.dados.filter((l) => l.kind === 'expense');
  const faturas = faturasAPagar(carteira.dados.faturas, carteira.dados.cartoes, visao, ate);
  return (
    <View style={{ gap: 6 }}>
      {contas.length + faturas.length === 0 ? <Texto cor={cores.suave}>Nada a pagar nos próximos 14 dias.</Texto> : null}
      {faturas.map(({ f, cartao }) => <LinhaFatura key={f.id} f={f} titulo={`Fatura ${cartao}`} />)}
      {contas.slice(0, 5).map((l) => <LinhaPendente key={l.id} l={l} />)}
      <Botao titulo={contas.length > 5 ? `Ver financeiro (mais ${contas.length - 5})` : 'Ver financeiro'} tipo="discreto" onPress={() => router.push('/financas')} />
    </View>
  );
}
