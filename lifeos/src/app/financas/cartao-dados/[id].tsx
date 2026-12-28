import { useLocalSearchParams } from 'expo-router';

import type { Destaque } from '@/services/conta';
import type { Cartao } from '@/services/financas';
import { alterar, inserir } from '@/services/registros';
import { Arquivar } from '@/ui/arquivar';
import { CampoValor, Contador, Fichas } from '@/ui/campos';
import { Campo, Texto } from '@/ui/componentes';
import { Carregar, Editor, usePartilhaInicial, useRascunho, type Partilha } from '@/ui/editor';

const textos = { novo: 'Novo cartão', editar: 'Dados do cartão', este: 'este cartão', excluir: 'Excluir cartão' };
const coresDoCartao: { v: Destaque; nome: string }[] = [{ v: 'lavanda', nome: 'Lavanda' }, { v: 'salvia', nome: 'Sálvia' }, { v: 'rosa', nome: 'Rosa' }, { v: 'grafite', nome: 'Grafite' }];
type Rascunho = Partilha & { name: string; institution: string; last4: string; limit_cents: number; closing_day: number; due_day: number; color: Destaque };
const ler = (c: Cartao): Rascunho => ({
  name: c.name, institution: c.institution ?? '', last4: c.last4 ?? '', limit_cents: c.limit_cents, closing_day: c.closing_day, due_day: c.due_day, color: c.color ?? 'grafite',
  visibility: c.visibility, assigned_to: c.assigned_to,
});
const girar = (d: number, n: number) => ((d - 1 + n + 31) % 31) + 1;

export default function TelaCartaoDados() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (id === 'novo') return <Formulario atual={null} />;
  return <Carregar<Cartao> key={id} tabela="credit_cards" id={id} sumiu="Este cartão foi excluído ou deixou de ser compartilhado.">{(c) => <Formulario atual={c} />}</Carregar>;
}

function Formulario({ atual }: { atual: Cartao | null }) {
  const rascunho = useRascunho<Cartao, Rascunho>(atual, { name: '', institution: '', last4: '', limit_cents: 0, closing_day: 1, due_day: 10, color: 'grafite', ...usePartilhaInicial('minha') }, ler);
  const { r, mudar } = rascunho;
  return (
    <Editor tabela="credit_cards" textos={textos} rascunho={rascunho} semResponsavel valido={Boolean(r.name.trim()) && (r.last4 === '' || r.last4.length === 4)}
      depois={atual ? <Arquivar tabela="credit_cards" registro={atual} /> : null}
      gravar={(base, x) => {
        const v: Partial<Cartao> = { name: x.name.trim(), institution: x.institution.trim() || null, last4: x.last4 || null, limit_cents: x.limit_cents, closing_day: x.closing_day, due_day: x.due_day, color: x.color, visibility: x.visibility };
        return base ? alterar<Cartao>('credit_cards', base, v) : inserir<Cartao>('credit_cards', v);
      }}>
      <Campo rotulo="Nome do cartão" value={r.name} onChangeText={(name) => mudar({ name })} maxLength={80} />
      <Campo rotulo="Instituição (opcional)" value={r.institution} onChangeText={(institution) => mudar({ institution })} maxLength={80} />
      <Campo rotulo="Quatro últimos números (opcional)" value={r.last4} onChangeText={(t) => mudar({ last4: t.replace(/\D/g, '').slice(0, 4) })} keyboardType="number-pad" />
      <CampoValor rotulo="Limite" valor={r.limit_cents} onChange={(limit_cents) => mudar({ limit_cents })} />
      <Contador rotulo="Dia do fechamento" texto={`dia ${r.closing_day}`} menos={() => mudar({ closing_day: girar(r.closing_day, -1) })} mais={() => mudar({ closing_day: girar(r.closing_day, 1) })} />
      <Contador rotulo="Dia do vencimento" texto={`dia ${r.due_day}`} menos={() => mudar({ due_day: girar(r.due_day, -1) })} mais={() => mudar({ due_day: girar(r.due_day, 1) })} />
      {atual ? <Texto v="nota">Mudar os dias acerta as datas das faturas ainda abertas. As compras já lançadas continuam na fatura em que estão.</Texto>
        : <Texto v="nota">Compra feita no dia do fechamento entra na fatura seguinte. Dá para ajustar em cada compra.</Texto>}
      <Fichas rotulo="Cor" fixa valor={r.color} opcoes={coresDoCartao} onChange={(color) => mudar({ color: color ?? r.color })} />
    </Editor>
  );
}
