import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { nomeDoMes, primeiroDoMes, somarMeses, tituloDoMes } from '@/domain/calendario';
import { reais } from '@/domain/dinheiro';
import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import { fimDoMes, useAcerto, useCarteira, useLancamentos, useOrcamentos, usePendentes, useRelatorio, type Relatorio, type Visao } from '@/services/financas';
import { useAgora } from '@/services/usar-agora';
import { Botao, Cartao, Falha, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { Barra, faturasAPagar, LinhaFatura, LinhaLancamento, LinhaPendente, LinhaValor } from '@/ui/financas';
import { useTema } from '@/ui/tema';

const POR_VEZ = 10;

export default function Financas() {
  const { area, dados, par } = useEspaco();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const [visao, setVisao] = useState<Visao>(area === 'nossa' && dados?.espaco ? 'nosso' : 'meu');
  const [mes, setMes] = useState(primeiroDoMes(hoje));
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const relatorio = useRelatorio(mes, visao);
  // No mês atual, o que venceu antes e continua em aberto também aparece.
  const pendentes = usePendentes(visao, fimDoMes(mes));
  const lancamentos = useLancamentos(visao, mes);
  const carteira = useCarteira();
  const atual = mes === primeiroDoMes(hoje);
  const abertos = pendentes.dados?.filter((l) => atual || (l.due_on ?? '') >= mes) ?? [];
  const faturas = carteira.dados ? faturasAPagar(carteira.dados.faturas, carteira.dados.cartoes, visao, fimDoMes(mes)).filter(({ f }) => atual || f.due_on >= mes) : [];
  const erro = relatorio.erro ?? pendentes.erro ?? lancamentos.erro ?? carteira.erro;
  const r = relatorio.dados;
  const visoes: { v: Visao; nome: string }[] = [{ v: 'meu', nome: 'Meu' }, ...(par ? [{ v: 'par' as const, nome: primeiroNome(par.display_name) }] : []),
    ...(dados?.espaco ? [{ v: 'nosso' as const, nome: 'Nosso' }] : [])];
  const lista = lancamentos.dados;
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Financeiro</Texto>
      {visoes.length > 1 ? <Opcoes rotulo="De quem" semRotulo valor={visao} opcoes={visoes} onChange={(v) => { setVisao(v); setMostrar(POR_VEZ); }} /> : null}
      {visao === 'par' && par ? <Texto v="nota">Só o que {primeiroNome(par.display_name)} compartilhou. O que é privado não aparece aqui.</Texto> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: -8 }}>
        <Texto v="secao" style={{ flex: 1 }}>{tituloDoMes(mes)}</Texto>
        <Botao titulo="‹" rotulo="Mês anterior" tipo="discreto" onPress={() => setMes(somarMeses(mes, -1))} />
        <Botao titulo="›" rotulo="Próximo mês" tipo="discreto" onPress={() => setMes(somarMeses(mes, 1))} />
      </View>
      {erro ? <Falha texto={erro} tentar={() => { relatorio.recarregar(); pendentes.recarregar(); lancamentos.recarregar(); carteira.recarregar(); }} /> : null}
      {!r && !erro ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /> : null}
      {r ? (
        <Cartao>
          <View>
            <Texto cor={cores.suave}>{r.income >= r.expense ? 'Sobrou' : 'Faltou'}</Texto>
            <Texto v="titulo">{reais(Math.abs(r.income - r.expense))}</Texto>
          </View>
          <LinhaValor nome="Entrou" valor={reais(r.income)} />
          <LinhaValor nome="Saiu" valor={reais(r.expense)} />
          {r.income_pending ? <LinhaValor nome="Ainda a receber" valor={reais(r.income_pending)} cor={cores.suave} /> : null}
          {r.expense_pending ? <LinhaValor nome="Ainda a pagar" valor={reais(r.expense_pending)} cor={cores.suave} /> : null}
        </Cartao>
      ) : null}
      {visao === 'par' ? null : <Botao titulo="Novo lançamento" onPress={() => router.push({ pathname: '/financas/[id]', params: { id: 'novo', area: visao === 'nosso' ? 'nossa' : 'minha' } })} />}
      {visao === 'nosso' && par ? <CartaoAcerto mes={mes} /> : null}
      {abertos.length + faturas.length ? (
        <Cartao style={{ gap: 6 }}>
          <Texto v="secao">Em aberto</Texto>
          {faturas.map(({ f, cartao }) => <LinhaFatura key={f.id} f={f} titulo={`Fatura ${cartao}`} />)}
          {abertos.map((l) => <LinhaPendente key={l.id} l={l} />)}
        </Cartao>
      ) : null}
      {r ? <Categorias r={r} visao={visao} /> : null}
      {r && visao === 'nosso' && r.expense ? <QuemPagou r={r} /> : null}
      {lista ? (
        <Cartao style={{ gap: 6 }}>
          <Texto v="secao">Lançamentos</Texto>
          {lista.length ? null : <Texto cor={cores.suave}>Nada lançado neste mês.</Texto>}
          {lista.slice(0, mostrar).map((i) => <LinhaLancamento key={`${i.l.id}-${i.parcela}`} item={i} carteira={carteira.dados} />)}
          {lista.length > mostrar ? <Botao titulo={`Mostrar mais (${lista.length - mostrar})`} tipo="discreto" onPress={() => setMostrar(mostrar + 50)} /> : null}
        </Cartao>
      ) : null}
      {r ? <Evolucao r={r} /> : null}
      <View>
        <Botao titulo="Contas e cartões" tipo="discreto" onPress={() => router.push('/financas/carteira')} />
        {visao === 'par' ? null : <Botao titulo="Limites por categoria" tipo="discreto" onPress={() => router.push({ pathname: '/financas/limites', params: { visao } })} />}
      </View>
    </Tela>
  );
}

function CartaoAcerto({ mes }: { mes: string }) {
  const { eu, par } = useEspaco();
  const { cores } = useTema();
  const router = useRouter();
  const { dados: a, erro, recarregar } = useAcerto(mes);
  if (erro) return <Falha texto={erro} tentar={recarregar} />;
  if (!a || !par) return null;
  const [deve, recebe] = a.net_cents > 0 ? [par, eu] : [eu, par];
  return (
    <Cartao>
      <Texto v="secao">Entre vocês</Texto>
      <Texto>{a.net_cents === 0 ? 'Tudo certo, ninguém deve a ninguém.' : `${primeiroNome(deve.display_name)} deve ${reais(Math.abs(a.net_cents))} a ${primeiroNome(recebe.display_name)}.`}</Texto>
      <Texto v="nota">Soma todas as despesas divididas até o fim deste mês, já descontados os acertos.</Texto>
      {a.unsplit_count ? (
        <Texto v="nota" cor={cores.tinta}>
          {a.unsplit_count === 1 ? '1 despesa está sem divisão e ficou' : `${a.unsplit_count} despesas estão sem divisão e ficaram`} fora da conta: {reais(a.unsplit_cents)}.
        </Texto>
      ) : null}
      {a.net_cents ? <Botao titulo="Registrar acerto" tipo="discreto" onPress={() => router.push({ pathname: '/financas/acerto', params: { mes } })} /> : null}
    </Cartao>
  );
}

function Categorias({ r, visao }: { r: Relatorio; visao: Visao }) {
  const { cores } = useTema();
  const { dados: limites } = useOrcamentos(visao === 'nosso');
  const lim = new Map((visao === 'par' ? [] : limites ?? []).map((o) => [o.category, o.limit_cents]));
  const linhas = [...r.by_category, ...[...lim.keys()].filter((c) => !r.by_category.some((x) => x.category === c)).map((category) => ({ category, amount_cents: 0 }))];
  if (!linhas.length) return null;
  const maior = Math.max(1, ...r.by_category.map((c) => c.amount_cents));
  return (
    <Cartao>
      <Texto v="secao">Por categoria</Texto>
      {linhas.map((c) => {
        const limite = c.category ? lim.get(c.category) : undefined;
        const passou = limite !== undefined && c.amount_cents > limite;
        return (
          <View key={c.category ?? ''} style={{ gap: 6 }}>
            <LinhaValor nome={c.category ?? 'Sem categoria'} valor={reais(c.amount_cents)} />
            <Barra parte={limite === undefined ? c.amount_cents / maior : limite ? c.amount_cents / limite : 1} cor={passou ? cores.erro : cores.saida} />
            {limite !== undefined ? (
              <Texto v="nota" cor={passou ? cores.erro : cores.suave}>
                {passou ? `Passou ${reais(c.amount_cents - limite)} do limite de ${reais(limite)}` : `Restam ${reais(limite - c.amount_cents)} de ${reais(limite)}`}
              </Texto>
            ) : null}
          </View>
        );
      })}
      {lim.size && linhas.length > lim.size ? <Texto v="nota">Com limite, a barra mostra quanto dele já foi. Sem limite, compara as categorias.</Texto> : null}
    </Cartao>
  );
}

function QuemPagou({ r }: { r: Relatorio }) {
  const { nomes } = useEspaco();
  return (
    <Cartao>
      <Texto v="secao">Quem pagou</Texto>
      {r.by_payer.map((p) => <LinhaValor key={p.payer_id ?? ''} nome={p.payer_id ? primeiroNome(nomes[p.payer_id] ?? 'Quem saiu') : 'Conta conjunta'} valor={reais(p.amount_cents)} />)}
    </Cartao>
  );
}

function Evolucao({ r }: { r: Relatorio }) {
  const { cores } = useTema();
  const maior = Math.max(...r.months.flatMap((m) => [m.income, m.expense]));
  if (!maior || r.months.filter((m) => m.income || m.expense).length < 2) return null;
  return (
    <Cartao>
      <Texto v="secao">Últimos seis meses</Texto>
      {r.months.map((m) => (
        <View key={m.month} style={{ gap: 4 }}>
          <Texto v="rotulo">{nomeDoMes(m.month)}</Texto>
          {([['Entrou', m.income, cores.entrada], ['Saiu', m.expense, cores.saida]] as const).map(([nome, v, cor]) => (
            <View key={nome} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}><Barra parte={v / maior} cor={cor} /></View>
              <Texto v="nota" style={{ minWidth: 150, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{nome} {reais(v)}</Texto>
            </View>
          ))}
        </View>
      ))}
    </Cartao>
  );
}
