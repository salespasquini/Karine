import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { diaDaSemana, nomeDoDia, somarMeses, type Dia } from '@/domain/calendario';
import { lerCentavos, reais } from '@/domain/dinheiro';
import { descreverRegra, escreverRegra, lerRegra, puloDeMes, type Regra } from '@/domain/recorrencia';
import { EntradaData, EntradaHora } from './campo-data';
import { Botao, Campo, Opcoes, Texto } from './componentes';
import { useTema } from './tema';

export function LinhaCampo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 44 }}>
      <Texto v="rotulo" style={{ flex: 1, minWidth: 90 }}>{rotulo}</Texto>
      {children}
    </View>
  );
}

/** Data ou hora que pode ficar em branco. */
export function CampoOpcional({ rotulo, tipo, valor, padrao, onChange }: {
  rotulo: string; tipo: 'data' | 'hora'; valor: string | null; padrao: string; onChange(v: string | null): void;
}) {
  const Entrada = tipo === 'data' ? EntradaData : EntradaHora;
  return (
    <LinhaCampo rotulo={rotulo}>
      {valor ? (
        <>
          <Entrada rotulo={rotulo} valor={valor} onChange={onChange} />
          <Bolinha rotulo={`Tirar ${rotulo.toLowerCase()}`} texto="×" onPress={() => onChange(null)} />
        </>
      ) : <Botao titulo={`Definir ${rotulo.toLowerCase()}`} tipo="discreto" onPress={() => onChange(padrao)} />}
    </LinhaCampo>
  );
}

function Bolinha({ rotulo, texto, ativo, onPress }: { rotulo: string; texto: string; ativo?: boolean; onPress(): void }) {
  const { cores } = useTema();
  return (
    <Pressable accessibilityRole={ativo === undefined ? 'button' : 'checkbox'} accessibilityLabel={rotulo}
      accessibilityState={ativo === undefined ? undefined : { checked: ativo }} aria-checked={ativo} onPress={onPress}
      style={({ pressed }) => ({
        width: 40, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1,
        backgroundColor: ativo ? cores.acao : cores.fundo,
      })}>
      <Texto v="rotulo" cor={ativo ? cores.sobreAcao : cores.tinta}>{texto}</Texto>
    </Pressable>
  );
}

/** Escolha única que pode ficar vazia: tocar de novo desmarca, salvo quando `fixa`. */
export function Fichas<T extends string>({ rotulo, valor, opcoes, fixa, onChange }: {
  rotulo: string; valor: T | null; opcoes: readonly { v: T; nome: string }[]; fixa?: boolean; onChange(v: T | null): void;
}) {
  const { cores } = useTema();
  return (
    <View style={{ gap: 8 }}>
      <Texto v="rotulo">{rotulo}</Texto>
      <View accessibilityLabel={rotulo} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {opcoes.map((o) => {
          const ativo = o.v === valor;
          return (
            <Pressable key={o.v} accessibilityRole="checkbox" accessibilityState={{ checked: ativo }} aria-checked={ativo} accessibilityLabel={o.nome}
              onPress={() => { if (!ativo) onChange(o.v); else if (!fixa) onChange(null); }}
              style={{ minHeight: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: ativo ? cores.acao : cores.fundo }}>
              <Texto v="nota" cor={ativo ? cores.sobreAcao : cores.tinta}>{o.nome}</Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const categorias = ['Trabalho', 'Estudos', 'Saúde', 'Casa', 'Família', 'Lazer'];
export function EscolhaCategoria({ rotulo = 'Categoria', valor, lista = categorias, onChange }: { rotulo?: string; valor: string | null; lista?: readonly string[]; onChange(v: string | null): void }) {
  const nomes = valor && !lista.includes(valor) ? [...lista, valor] : lista;
  return <Fichas rotulo={rotulo} valor={valor} opcoes={nomes.map((c) => ({ v: c, nome: c }))} onChange={onChange} />;
}

export function Contador({ rotulo, texto, menos, mais }: { rotulo: string; texto: string; menos: (() => void) | null; mais: (() => void) | null }) {
  return (
    <LinhaCampo rotulo={rotulo}>
      {menos ? <Bolinha rotulo={`Diminuir ${rotulo.toLowerCase()}`} texto="−" onPress={menos} /> : null}
      <Texto>{texto}</Texto>
      {mais ? <Bolinha rotulo={`Aumentar ${rotulo.toLowerCase()}`} texto="+" onPress={mais} /> : null}
    </LinhaCampo>
  );
}

export function CampoValor({ rotulo, valor, onChange }: { rotulo: string; valor: number; onChange(centavos: number): void }) {
  return <Campo rotulo={rotulo} value={reais(valor)} onChangeText={(t) => onChange(lerCentavos(t))} keyboardType="number-pad" />;
}

const frequencias = [
  { v: 'NAO', nome: 'Não' }, { v: 'DAILY', nome: 'Dia' }, { v: 'WEEKLY', nome: 'Semana' }, { v: 'MONTHLY', nome: 'Mês' }, { v: 'YEARLY', nome: 'Ano' },
] as const;
const unidades = { DAILY: ['dia', 'dias'], WEEKLY: ['semana', 'semanas'], MONTHLY: ['mês', 'meses'], YEARLY: ['ano', 'anos'] } as const;

export function EscolhaRepeticao({ valor, inicio, onChange }: { valor: string | null; inicio: Dia; onChange(v: string | null): void }) {
  const regra = lerRegra(valor);
  const { cores } = useTema();
  const mudar = (m: Partial<Regra>) => { if (regra) onChange(escreverRegra({ ...regra, ...m })); };
  const dias = regra?.dias?.length ? regra.dias : [diaDaSemana(inicio)];
  return (
    <View style={{ gap: 12 }}>
      <Opcoes rotulo="Repetir a cada" valor={regra?.freq ?? 'NAO'} opcoes={frequencias}
        onChange={(v) => onChange(v === 'NAO' ? null : escreverRegra({ freq: v, intervalo: 1, ...(regra?.ate ? { ate: regra.ate } : {}) }))} />
      {regra ? (
        <>
          <Contador rotulo="Intervalo" texto={`${regra.intervalo} ${unidades[regra.freq][regra.intervalo === 1 ? 0 : 1]}`}
            menos={() => mudar({ intervalo: Math.max(1, regra.intervalo - 1) })} mais={() => mudar({ intervalo: Math.min(99, regra.intervalo + 1) })} />
          {regra.freq === 'WEEKLY' ? (
            <DiasDaSemana valor={dias} onChange={(n) => mudar({ dias: n })} />
          ) : null}
          <CampoOpcional rotulo="Data final" tipo="data" valor={regra.ate ?? null} padrao={somarMeses(inicio, 3)} onChange={(v) => mudar({ ate: v ?? undefined })} />
          <Texto v="nota">
            {descreverRegra(regra, inicio)}.{puloDeMes(regra, inicio) ? ` Quando não houver dia ${+inicio.slice(8, 10)}, essa vez é pulada.` : ''}
          </Texto>
          {regra.ate && regra.ate < inicio ? <Texto v="nota" cor={cores.erro} alerta>A data final é antes do começo.</Texto> : null}
        </>
      ) : null}
    </View>
  );
}

const ANTES = [[0, 'Na hora'], [10, '10 min antes'], [30, '30 min antes'], [60, '1 hora antes'], [1440, '1 dia antes']] as const;
/** Quando avisar. Em dia inteiro só faz sentido no dia ou na véspera. */
export function EscolhaLembretes({ valor, diaInteiro, onChange }: { valor: number[]; diaInteiro: boolean; onChange(v: number[]): void }) {
  const { cores } = useTema();
  const opcoes = diaInteiro ? [[0, 'No dia'], [1440, 'Na véspera']] as const : [...ANTES, ...valor.filter((v) => !ANTES.some(([m]) => m === v)).map((v) => [v, v % 1440 === 0 ? `${v / 1440} dias antes` : v % 60 === 0 ? `${v / 60} horas antes` : `${v} min antes`] as const)];
  const marcado = (m: number) => (diaInteiro ? valor.some((v) => (v >= 1440) === (m >= 1440)) : valor.includes(m));
  const trocar = (m: number) => onChange(marcado(m) ? valor.filter((v) => (diaInteiro ? (v >= 1440) !== (m >= 1440) : v !== m)) : [...valor, m].sort((a, b) => a - b));
  return (
    <View style={{ gap: 8 }}>
      <Texto v="rotulo">Avisar</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {opcoes.map(([m, nome]) => (
          <Pressable key={m} accessibilityRole="checkbox" accessibilityLabel={`Avisar: ${nome}`} accessibilityState={{ checked: marcado(m) }} aria-checked={marcado(m)} onPress={() => trocar(m)}
            style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderColor: marcado(m) ? cores.acao : cores.linha, backgroundColor: marcado(m) ? cores.acao : 'transparent' }}>
            <Texto v="nota" cor={marcado(m) ? cores.sobreAcao : cores.tinta}>{nome}</Texto>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Esconde os campos menos usados até a pessoa precisar deles. */
export function MaisOpcoes({ aberto, children }: { aberto: boolean; children: ReactNode }) {
  const [ver, setVer] = useState(aberto);
  return ver ? children : <Botao titulo="Mais opções" tipo="discreto" onPress={() => setVer(true)} />;
}

export function DiasDaSemana({ rotulo, valor, onChange }: { rotulo?: string; valor: number[]; onChange(v: number[]): void }) {
  return (
    <View style={{ gap: 8 }}>
      {rotulo ? <Texto v="rotulo">{rotulo}</Texto> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <Bolinha key={d} rotulo={nomeDoDia(d)} texto={nomeDoDia(d).charAt(0).toUpperCase()} ativo={valor.includes(d)}
            onPress={() => { const n = valor.includes(d) ? valor.filter((x) => x !== d) : [...valor, d].sort((a, b) => a - b); if (n.length) onChange(n); }} />
        ))}
      </View>
    </View>
  );
}

/** Lista curta guardada dentro do próprio registro: horários, exercícios, tópicos. */
export function ItensDeTexto({ rotulo, horarios, valor, onChange }: { rotulo: string; horarios?: boolean; valor: string[]; onChange(v: string[]): void }) {
  const [novo, setNovo] = useState('');
  const incluir = () => { if (novo.trim()) { onChange([...valor, novo.trim()]); setNovo(''); } };
  return (
    <View style={{ gap: 8 }}>
      <Texto v="rotulo">{rotulo}</Texto>
      {valor.map((x, i) => (
        <LinhaCampo key={horarios ? i : `${i}-${x}`} rotulo={horarios ? `${i + 1}º` : x}>
          {horarios ? <EntradaHora rotulo={`${rotulo}, ${i + 1}º`} valor={x} onChange={(h) => onChange(valor.map((y, j) => (j === i ? h : y)))} /> : null}
          <Bolinha rotulo={`Tirar ${x}`} texto="×" onPress={() => onChange(valor.filter((_, j) => j !== i))} />
        </LinhaCampo>
      ))}
      {horarios ? <Botao titulo="Incluir horário" tipo="discreto" onPress={() => onChange([...valor, '09:00'])} /> : (
        <>
          <Campo rotulo="Novo item" value={novo} onChangeText={setNovo} onSubmitEditing={incluir} returnKeyType="done" submitBehavior="submit" maxLength={200} />
          {novo.trim() ? <Botao titulo="Incluir item" tipo="discreto" onPress={incluir} /> : null}
        </>
      )}
    </View>
  );
}
