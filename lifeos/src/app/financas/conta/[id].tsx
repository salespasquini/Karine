import { useLocalSearchParams } from 'expo-router';

import type { Conta } from '@/services/financas';
import { alterar, inserir } from '@/services/registros';
import { Arquivar } from '@/ui/arquivar';
import { CampoValor, Fichas } from '@/ui/campos';
import { Campo, Opcoes, Texto } from '@/ui/componentes';
import { Carregar, Editor, usePartilhaInicial, useRascunho, type Partilha } from '@/ui/editor';

const textos = { novo: 'Nova conta', editar: 'Conta', este: 'esta conta', excluir: 'Excluir conta' };
const tipos = [{ v: 'checking', nome: 'Corrente' }, { v: 'savings', nome: 'Poupança' }, { v: 'joint', nome: 'Conjunta' }, { v: 'cash', nome: 'Dinheiro' }, { v: 'investment', nome: 'Investimento' }, { v: 'other', nome: 'Outra' }];
type Rascunho = Partilha & { name: string; kind: string; institution: string; saldo: number; negativo: boolean };
const ler = (c: Conta): Rascunho => ({
  name: c.name, kind: c.kind, institution: c.institution ?? '', saldo: Math.abs(c.opening_balance_cents), negativo: c.opening_balance_cents < 0, visibility: c.visibility, assigned_to: c.assigned_to,
});

export default function TelaConta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (id === 'nova') return <Formulario atual={null} />;
  return <Carregar<Conta> key={id} tabela="accounts" id={id} sumiu="Esta conta foi excluída ou deixou de ser compartilhada.">{(c) => <Formulario atual={c} />}</Carregar>;
}

function Formulario({ atual }: { atual: Conta | null }) {
  const rascunho = useRascunho(atual, { name: '', kind: 'checking', institution: '', saldo: 0, negativo: false, ...usePartilhaInicial('minha') }, ler);
  const { r, mudar } = rascunho;
  return (
    <Editor tabela="accounts" textos={textos} rascunho={rascunho} valido={Boolean(r.name.trim())} semResponsavel depois={atual ? <Arquivar tabela="accounts" registro={atual} /> : null}
      gravar={(base, x) => {
        const v = { name: x.name.trim(), kind: x.kind, institution: x.institution.trim() || null, opening_balance_cents: x.negativo ? -x.saldo : x.saldo, visibility: x.visibility };
        return base ? alterar<Conta>('accounts', base, v) : inserir<Conta>('accounts', v);
      }}>
      <Campo rotulo="Nome da conta" value={r.name} onChangeText={(name) => mudar({ name })} maxLength={80} />
      <Fichas rotulo="Tipo" fixa valor={r.kind} opcoes={tipos} onChange={(kind) => mudar({ kind: kind ?? r.kind })} />
      <Campo rotulo="Instituição (opcional)" value={r.institution} onChangeText={(institution) => mudar({ institution })} maxLength={80} />
      <CampoValor rotulo="Saldo antes dos lançamentos" valor={r.saldo} onChange={(saldo) => mudar({ saldo })} />
      <Opcoes rotulo="Sinal do saldo" semRotulo valor={r.negativo ? 'n' : 'p'} opcoes={[{ v: 'p', nome: 'Positivo' }, { v: 'n', nome: 'Negativo' }]} onChange={(v) => mudar({ negativo: v === 'n' })} />
      <Texto v="nota">O saldo atual parte deste valor e soma o que você lançar.</Texto>
    </Editor>
  );
}
