import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { tituloDoMes } from '@/domain/calendario';
import { reais, situacaoFatura } from '@/domain/dinheiro';
import { useCarteira } from '@/services/financas';
import { useAgora } from '@/services/usar-agora';
import { Botao, Cartao, Falha, Tela, Texto, Voltar } from '@/ui/componentes';
import { Barra, LinhaFatura, LinhaValor } from '@/ui/financas';
import { useTema } from '@/ui/tema';

export default function TelaCartao() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados, erro, recarregar } = useCarteira();
  const { hoje } = useAgora();
  const { cores, destaque } = useTema();
  const router = useRouter();
  const [todas, setTodas] = useState(false);
  const c = dados?.cartoes.find((x) => x.id === id);
  if (!dados || !c) {
    return <Tela><Voltar />{erro ? <Falha texto={erro} tentar={recarregar} /> : dados ? <Texto>Este cartão foi excluído ou deixou de ser compartilhado.</Texto> : <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />}</Tela>;
  }
  const faturas = dados.faturas.filter((f) => f.credit_card_id === id);
  // Parcelas futuras também ocupam o limite, como no banco.
  const usado = faturas.reduce((s, f) => s + f.total_cents - f.paid_cents, 0);
  const livre = c.limit_cents - usado;
  const vivas = faturas.filter((f) => situacaoFatura(f, hoje) !== 'paga').reverse();
  const pagas = faturas.filter((f) => situacaoFatura(f, hoje) === 'paga');
  const cor = destaque(c.color ?? 'grafite');
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">{c.name}</Texto>
      <View style={{ backgroundColor: cor.fundo, borderRadius: 22, borderCurve: 'continuous', padding: 20, gap: 4 }}>
        <Texto cor={cor.texto}>{[c.institution, c.last4 ? `final ${c.last4}` : null].filter(Boolean).join(' · ') || 'Cartão de crédito'}</Texto>
        <Texto v="nota" cor={cor.texto}>Fecha dia {c.closing_day}, vence dia {c.due_day}</Texto>
      </View>
      {c.limit_cents ? (
        <Cartao>
          <LinhaValor nome={livre >= 0 ? 'Limite disponível' : 'Acima do limite'} valor={reais(Math.abs(livre))} forte cor={livre < 0 ? cores.erro : undefined} />
          <Barra parte={usado / c.limit_cents} cor={livre < 0 ? cores.erro : cores.saida} />
          <Texto v="nota">Em uso: {reais(usado)} de {reais(c.limit_cents)}, contando as parcelas futuras.</Texto>
        </Cartao>
      ) : null}
      <Cartao style={{ gap: 6 }}>
        <Texto v="secao">Faturas</Texto>
        {faturas.length ? null : <Texto cor={cores.suave}>As faturas aparecem quando você lançar a primeira compra.</Texto>}
        {vivas.map((f) => <LinhaFatura key={f.id} f={f} titulo={tituloDoMes(f.reference_month)} />)}
        {todas ? pagas.map((f) => <LinhaFatura key={f.id} f={f} titulo={tituloDoMes(f.reference_month)} />)
          : pagas.length ? <Botao titulo={`Ver pagas (${pagas.length})`} tipo="discreto" onPress={() => setTodas(true)} /> : null}
      </Cartao>
      <Botao titulo="Editar cartão" tipo="discreto" onPress={() => router.push({ pathname: '/financas/cartao-dados/[id]', params: { id } })} />
    </Tela>
  );
}
