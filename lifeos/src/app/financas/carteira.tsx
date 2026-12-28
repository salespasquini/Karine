import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { reais, situacaoFatura } from '@/domain/dinheiro';
import { useCarteira } from '@/services/financas';
import { useAgora } from '@/services/usar-agora';
import { Botao, Cartao, Falha, Tela, Texto, Voltar } from '@/ui/componentes';
import { LinhaDinheiro } from '@/ui/financas';
import { useTema } from '@/ui/tema';

export default function TelaCarteira() {
  const { dados, erro, recarregar } = useCarteira();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const [arquivados, setArquivados] = useState(false);
  const ativo = (x: { archived_at: string | null }) => arquivados || !x.archived_at;
  const quem = (x: { visibility: string; archived_at: string | null }) => `${x.visibility === 'private' ? 'só você vê' : 'do casal'}${x.archived_at ? ' · arquivado' : ''}`;
  const temArquivado = dados && [...dados.contas, ...dados.cartoes].some((x) => x.archived_at);
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Contas e cartões</Texto>
      {erro ? <Falha texto={erro} tentar={recarregar} /> : null}
      {!dados && !erro ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /> : null}
      {dados ? (
        <>
          <Cartao style={{ gap: 6 }}>
            <Texto v="secao">Contas</Texto>
            {dados.contas.filter(ativo).map((c) => (
              <LinhaDinheiro key={c.id} titulo={c.name} detalhe={quem(c)} valor={reais(dados.saldos[c.id] ?? 0)} onPress={() => router.push({ pathname: '/financas/conta/[id]', params: { id: c.id } })} />
            ))}
            {dados.contas.length ? null : <Texto cor={cores.suave}>O saldo é calculado pelos seus lançamentos. O app não acessa o banco.</Texto>}
            <Botao titulo="Nova conta" tipo="discreto" onPress={() => router.push({ pathname: '/financas/conta/[id]', params: { id: 'nova' } })} />
          </Cartao>
          <Cartao style={{ gap: 6 }}>
            <Texto v="secao">Cartões de crédito</Texto>
            {dados.cartoes.filter(ativo).map((c) => {
              // As faturas vêm da mais nova para a mais antiga; a aberta mais próxima é a que está valendo.
              const aberta = dados.faturas.filter((f) => f.credit_card_id === c.id && situacaoFatura(f, hoje) === 'aberta').at(-1);
              return <LinhaDinheiro key={c.id} titulo={`${c.name}${c.last4 ? ` ·· ${c.last4}` : ''}`} detalhe={`fatura aberta · ${quem(c)}`} valor={reais(aberta?.total_cents ?? 0)}
                onPress={() => router.push({ pathname: '/financas/cartao/[id]', params: { id: c.id } })} />;
            })}
            {dados.cartoes.length ? null : <Texto cor={cores.suave}>Nenhum cartão cadastrado.</Texto>}
            <Botao titulo="Novo cartão" tipo="discreto" onPress={() => router.push({ pathname: '/financas/cartao-dados/[id]', params: { id: 'novo' } })} />
          </Cartao>
          {temArquivado ? <Botao titulo={arquivados ? 'Esconder arquivados' : 'Mostrar arquivados'} tipo="discreto" onPress={() => setArquivados(!arquivados)} /> : null}
        </>
      ) : null}
    </Tela>
  );
}
