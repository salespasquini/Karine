import { useCallback, type ReactNode } from 'react';

import { instante, noFuso, type Dia } from '@/domain/calendario';
import { lerRegra } from '@/domain/recorrencia';
import { alterar, buscar, inserir, type Area, type Registro, type Visibilidade } from '@/services/registros';
import { useConsulta } from '@/services/usar-consulta';
import { useAgora } from '@/services/usar-agora';
import { EntradaData, EntradaHora } from './campo-data';
import { CampoOpcional, CampoValor, DiasDaSemana, EscolhaCategoria, EscolhaRepeticao, Fichas, ItensDeTexto, LinhaCampo, MaisOpcoes } from './campos';
import { Campo, Falha, Opcoes, Tela, Texto, Voltar } from './componentes';
import { Carregar, Editor, usePartilhaInicial, useRascunho, type Partilha } from './editor';

type Op = readonly { v: string; nome: string }[];
type Tipo =
  | { tipo: 'texto' | 'longo'; max?: number }
  | { tipo: 'numero'; /** 1000 mostra gramas como quilos. */ escala?: number; casas?: number; min?: number; max?: number }
  | { tipo: 'valor' }
  | { tipo: 'data' | 'hora' | 'momento'; padrao?: string }
  | { tipo: 'opcoes'; opcoes: Op }
  | { tipo: 'fichas'; opcoes: Op; fixa?: boolean }
  | { tipo: 'categoria'; lista: readonly string[] }
  | { tipo: 'dias' } | { tipo: 'horarios' } | { tipo: 'etiquetas' } | { tipo: 'itens' }
  | { tipo: 'repeticao'; base: string }
  | { tipo: 'aviso'; texto: string };
export type Valores = Record<string, unknown>;
export type CampoDef = Tipo & { campo: string; rotulo: string; obrigatorio?: boolean; mais?: boolean; se?(r: Valores): boolean };

type Rascunho = Partilha & { v: Valores };
const numero = (t: unknown): number | null => { const s = String(t ?? '').trim().replace(',', '.'); return s === '' ? null : Number(s); };
const vazio = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

/** Do banco para a tela: números viram texto para a pessoa poder digitar a vírgula. */
function paraTela(c: CampoDef, v: unknown): unknown {
  if (c.tipo === 'numero') return v === null || v === undefined ? '' : String(Number(v) / (c.escala ?? 1)).replace('.', ',');
  if (c.tipo === 'etiquetas') return Array.isArray(v) ? v.join(', ') : '';
  if (c.tipo === 'texto' || c.tipo === 'longo') return v ?? '';
  if (c.tipo === 'hora') return typeof v === 'string' ? v.slice(0, 5) : null;
  return v ?? null;
}
function paraBanco(c: CampoDef, v: unknown): unknown {
  if (c.tipo === 'numero') { const n = numero(v); return n === null || !c.escala ? n : Math.round(n * c.escala); }
  if (c.tipo === 'etiquetas') return [...new Set(String(v ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))];
  if (c.tipo === 'texto' || c.tipo === 'longo') return vazio(v) ? null : c.tipo === 'texto' ? String(v).trim() : v;
  if (c.tipo === 'dias' || c.tipo === 'horarios') return v ?? [];
  return v ?? null;
}
function certo(c: CampoDef, v: unknown): boolean {
  if (c.tipo === 'aviso') return true;
  if (c.obrigatorio && (vazio(v) || (c.tipo === 'valor' && !v))) return false;
  if (c.tipo === 'numero' && !vazio(v)) {
    const n = numero(v);
    if (n === null || !Number.isFinite(n) || n < (c.min ?? 0) || (c.max !== undefined && n > c.max)) return false;
    return Math.abs(n * 10 ** (c.casas ?? 0) - Math.round(n * 10 ** (c.casas ?? 0))) < 1e-6;
  }
  return true;
}

export type FichaProps<T extends Registro> = {
  tabela: string; id: string; textos: { novo: string; editar: string; este: string; excluir: string };
  campos: readonly CampoDef[]; padroes?: Valores;
  /** Item de outro registro: herda a visibilidade dele. */
  pai?: { campo: string; id: string; visibility: Visibilidade }; comResponsavel?: boolean;
  semPartilha?: string; area?: Area;
  /** Quando um campo liga este registro a outro que decide quem vê. */
  herda?(v: Valores): { visibility: Visibilidade; texto: string } | null;
  valido?(v: Valores): boolean; preparar?(v: Valores): Valores; depois?(t: T): ReactNode;
};

/** Tela de criar e editar qualquer registro, descrita por uma lista de campos. */
export function Ficha<T extends Registro>(p: FichaProps<T>) {
  if (p.id === 'novo' || p.id === 'nova') return <Formulario {...p} atual={null} />;
  return (
    <Carregar<T> key={p.id} tabela={p.tabela} id={p.id} sumiu={`${p.textos.este.charAt(0).toUpperCase()}${p.textos.este.slice(1)} não existe mais ou deixou de ser compartilhado com você.`}>
      {(t) => <Formulario {...p} atual={t} />}
    </Carregar>
  );
}

/** Item de um registro maior, aberto pela própria tela ou direto (agenda, aviso). */
export function FichaFilha<T extends Registro>({ pai, ...p }: Omit<FichaProps<T>, 'pai'> & { pai: { campo: string; tabela: string; id?: string } }) {
  const novo = p.id === 'novo' || p.id === 'nova';
  const alvo = novo ? pai.id : p.id;
  const tabela = novo ? pai.tabela : p.tabela;
  const c = useConsulta(useCallback(async () => ({ x: alvo ? await buscar<Registro>(tabela, alvo) : null }), [alvo, tabela]), TABELAS_FILHA);
  const x = c.dados?.x;
  if (!x) return <Tela><Voltar />{c.erro ? <Falha texto={c.erro} tentar={c.recarregar} /> : c.dados ? <Texto>Este registro não existe mais ou deixou de ser compartilhado com você.</Texto> : null}</Tela>;
  return <Ficha<T> {...p} pai={{ campo: pai.campo, id: novo ? x.id : String((x as unknown as Valores)[pai.campo]), visibility: x.visibility }} />;
}
const TABELAS_FILHA: readonly string[] = [];

function Formulario<T extends Registro>({ tabela, textos, campos, padroes = {}, pai, comResponsavel, semPartilha, area, herda, valido, preparar, depois, atual }: FichaProps<T> & { atual: T | null }) {
  const partilha = usePartilhaInicial(area);
  const reais = campos.filter((c) => c.tipo !== 'aviso');
  const ler = (t: T): Rascunho => ({
    v: Object.fromEntries(reais.map((c) => [c.campo, paraTela(c, (t as unknown as Valores)[c.campo])])), visibility: t.visibility, assigned_to: t.assigned_to,
  });
  const inicial: Rascunho = {
    v: Object.fromEntries(reais.map((c) => [c.campo, paraTela(c, padroes[c.campo])])),
    ...(pai ? { visibility: pai.visibility === 'private' ? 'private' as const : 'shared' as const, assigned_to: null } : semPartilha ? { visibility: 'private' as const, assigned_to: null } : partilha),
  };
  const rascunho = useRascunho<T, Rascunho>(atual, inicial, ler);
  const { r, mudar } = rascunho;
  const visiveis = campos.filter((c) => !c.se || c.se(r.v));
  const herdado = herda?.(r.v) ?? null;
  const por = (campo: string, v: unknown) => {
    const novos = { ...r.v, [campo]: v };
    const h = herda?.(novos);
    mudar({ v: novos, ...(h ? { visibility: h.visibility === 'private' ? 'private' : 'shared', assigned_to: null } : {}) });
  };
  const desenhar = (c: CampoDef) => <Entrada key={c.campo} c={c} valor={r.v[c.campo]} todos={r.v} onChange={(v) => por(c.campo, v)} />;
  const extras = visiveis.filter((c) => c.mais);
  return (
    <Editor<T, Rascunho> tabela={tabela} textos={textos} rascunho={rascunho} filho={Boolean(pai)} semResponsavel={pai ? !comResponsavel : comResponsavel === false} semPartilha={semPartilha ?? herdado?.texto}
      valido={visiveis.every((c) => certo(c, r.v[c.campo])) && (valido?.(r.v) ?? true)} depois={atual && depois ? depois(atual) : null}
      gravar={(base, x) => {
        // Campo que a tela esconde não guarda sobra do que foi digitado antes.
        const lido = Object.fromEntries(reais.map((c) => [c.campo, paraBanco(c, !c.se || c.se(x.v) ? x.v[c.campo] : paraTela(c, padroes[c.campo]))]));
        const v = {
          ...(preparar ? preparar(lido) : lido), assigned_to: x.assigned_to, ...(pai ? {} : { visibility: x.visibility }),
        } as unknown as Partial<T>;
        return base ? alterar<T>(tabela, base, v) : inserir<T>(tabela, { ...padroes, ...v, ...(pai ? { [pai.campo]: pai.id } : {}) } as Partial<T>);
      }}>
      {visiveis.filter((c) => !c.mais).map(desenhar)}
      {extras.length ? <MaisOpcoes aberto={extras.some((c) => c.tipo !== 'aviso' && !vazio(r.v[c.campo]) && r.v[c.campo] !== paraTela(c, padroes[c.campo]))}>{extras.map(desenhar)}</MaisOpcoes> : null}
    </Editor>
  );
}

function Entrada({ c, valor, todos, onChange }: { c: CampoDef; valor: unknown; todos: Valores; onChange(v: unknown): void }) {
  const { hoje, fuso } = useAgora();
  const texto = typeof valor === 'string' ? valor : '';
  switch (c.tipo) {
    case 'texto': return <Campo rotulo={c.rotulo} value={texto} onChangeText={onChange} maxLength={c.max ?? 200} />;
    case 'longo': return <Campo rotulo={c.rotulo} value={texto} onChangeText={onChange} maxLength={c.max} multiline textAlignVertical="top" linhas={4} />;
    case 'etiquetas': return <Campo rotulo={c.rotulo} value={texto} onChangeText={onChange} autoCapitalize="none" placeholder="separe por vírgula" />;
    case 'numero': return <Campo rotulo={c.rotulo} value={texto} keyboardType={c.casas ? 'decimal-pad' : 'number-pad'}
      onChangeText={(t) => onChange(t.replace(c.casas ? /[^\d.,]/g : /\D/g, '').slice(0, 12))} erro={certo({ ...c, obrigatorio: false }, valor) ? undefined : 'Confira este número.'} />;
    case 'valor': return <CampoValor rotulo={c.rotulo} valor={Number(valor ?? 0)} onChange={onChange} />;
    case 'data':
      return c.obrigatorio ? <LinhaCampo rotulo={c.rotulo}><EntradaData rotulo={c.rotulo} valor={texto || hoje} onChange={onChange} /></LinhaCampo>
        : <CampoOpcional rotulo={c.rotulo} tipo="data" valor={texto || null} padrao={c.padrao ?? hoje} onChange={onChange} />;
    case 'hora': return <CampoOpcional rotulo={c.rotulo} tipo="hora" valor={texto || null} padrao={c.padrao ?? '09:00'} onChange={onChange} />;
    case 'momento': {
      const m = texto ? noFuso(texto, fuso) : null;
      const por = (d: Dia, h: string) => onChange(instante(d, h, fuso).toISOString());
      if (!m) return <CampoOpcional rotulo={c.rotulo} tipo="data" valor={null} padrao={hoje} onChange={(d) => { if (d) por(d, c.padrao ?? '09:00'); }} />;
      return (
        <LinhaCampo rotulo={c.rotulo}>
          <EntradaData rotulo={`${c.rotulo}: dia`} valor={m.dia} onChange={(d) => por(d, m.hora)} />
          <EntradaHora rotulo={`${c.rotulo}: hora`} valor={m.hora} onChange={(h) => por(m.dia, h)} />
        </LinhaCampo>
      );
    }
    case 'opcoes': return <Opcoes rotulo={c.rotulo} valor={texto} opcoes={c.opcoes} onChange={onChange} />;
    case 'fichas': return <Fichas rotulo={c.rotulo} valor={texto || null} opcoes={c.opcoes} fixa={c.fixa} onChange={onChange} />;
    case 'categoria': return <EscolhaCategoria rotulo={c.rotulo} valor={texto || null} lista={c.lista} onChange={onChange} />;
    case 'dias': return <DiasDaSemana rotulo={c.rotulo} valor={(valor as number[] | null) ?? []} onChange={onChange} />;
    case 'horarios': return <ItensDeTexto rotulo={c.rotulo} horarios valor={((valor as string[] | null) ?? []).map((h) => h.slice(0, 5))} onChange={onChange} />;
    case 'itens': return <ItensDeTexto rotulo={c.rotulo} valor={(valor as string[] | null) ?? []} onChange={onChange} />;
    case 'repeticao': {
      const base = todos[c.base];
      if (typeof base !== 'string' || !base) return <Texto v="nota">Para repetir, defina a data.</Texto>;
      return <EscolhaRepeticao valor={lerRegra(texto) ? texto : null} inicio={base.length > 10 ? noFuso(base, fuso).dia : base} onChange={onChange} />;
    }
    case 'aviso': return <Texto v="nota">{c.texto}</Texto>;
  }
}
