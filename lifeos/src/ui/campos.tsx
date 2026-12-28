import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { diaDaSemana, nomeDoDia, somarMeses, type Dia } from '@/domain/calendario';
import { descreverRegra, escreverRegra, lerRegra, puloDeMes, type Regra } from '@/domain/recorrencia';
import { EntradaData, EntradaHora } from './campo-data';
import { Botao, Opcoes, Texto } from './componentes';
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

const categorias = ['Trabalho', 'Estudos', 'Saúde', 'Casa', 'Família', 'Lazer'];
export function EscolhaCategoria({ valor, onChange }: { valor: string | null; onChange(v: string | null): void }) {
  const { cores } = useTema();
  const lista = valor && !categorias.includes(valor) ? [...categorias, valor] : categorias;
  return (
    <View style={{ gap: 8 }}>
      <Texto v="rotulo">Categoria</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {lista.map((c) => {
          const ativo = c === valor;
          return (
            <Pressable key={c} accessibilityRole="checkbox" accessibilityState={{ checked: ativo }} aria-checked={ativo} accessibilityLabel={c}
              onPress={() => onChange(ativo ? null : c)}
              style={{ minHeight: 40, borderRadius: 20, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: ativo ? cores.acao : cores.fundo }}>
              <Texto v="nota" cor={ativo ? cores.sobreAcao : cores.tinta}>{c}</Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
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
          <LinhaCampo rotulo="Intervalo">
            <Bolinha rotulo="Diminuir intervalo" texto="−" onPress={() => mudar({ intervalo: Math.max(1, regra.intervalo - 1) })} />
            <Texto>{regra.intervalo} {unidades[regra.freq][regra.intervalo === 1 ? 0 : 1]}</Texto>
            <Bolinha rotulo="Aumentar intervalo" texto="+" onPress={() => mudar({ intervalo: Math.min(99, regra.intervalo + 1) })} />
          </LinhaCampo>
          {regra.freq === 'WEEKLY' ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                <Bolinha key={d} rotulo={nomeDoDia(d)} texto={nomeDoDia(d).charAt(0).toUpperCase()} ativo={dias.includes(d)}
                  onPress={() => { const n = dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d]; if (n.length) mudar({ dias: n }); }} />
              ))}
            </View>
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

/** Esconde os campos menos usados até a pessoa precisar deles. */
export function MaisOpcoes({ aberto, children }: { aberto: boolean; children: ReactNode }) {
  const [ver, setVer] = useState(aberto);
  return ver ? children : <Botao titulo="Mais opções" tipo="discreto" onPress={() => setVer(true)} />;
}
