import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { mensagemDeErro } from '@/domain/erros';
import { alterar, excluir, inserir, type Registro } from '@/services/registros';
import { useLista } from '@/services/usar-lista';
import { Botao, Campo, Cartao, Falha, Icone, Texto } from './componentes';
import { avisarErro } from './confirmar';
import { useTema } from './tema';
import { useEnvio } from './usar-envio';

/** Círculo de marcar, igual em todo o app. */
export function Marca({ rotulo, feita, onPress }: { rotulo: string; feita: boolean; onPress(): Promise<unknown> }) {
  const { cores } = useTema();
  const [ocupado, setOcupado] = useState(false);
  const tocar = () => { setOcupado(true); onPress().catch((e) => avisarErro(mensagemDeErro(e))).finally(() => setOcupado(false)); };
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={rotulo} accessibilityState={{ checked: feita, busy: ocupado }} aria-checked={feita} disabled={ocupado} onPress={tocar}
      style={{ width: 44, height: 44, marginLeft: -8, alignItems: 'center', justifyContent: 'center' }}>
      {ocupado ? <ActivityIndicator color={cores.suave} /> : (
        <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', borderColor: feita ? cores.foco : cores.suave, backgroundColor: feita ? cores.foco : 'transparent' }}>
          {feita ? <Icone nome={{ ios: 'checkmark', android: 'check', web: 'check' }} cor={cores.superficie} tamanho={14} /> : null}
        </View>
      )}
    </Pressable>
  );
}

export const marcar = <T extends Registro>(tabela: string, r: T) => alterar<T>(tabela, r, { completed_at: r.completed_at ? null : new Date().toISOString() } as Partial<T>);

/** Subitens simples de um registro: etapas de meta, itens de mala, reservas. */
export function Itens<T extends Registro & { title: string }>({ titulo, tabela, pai, fixos = {}, rotuloNovo, ordem, detalhe, onAbrir, children }: {
  ordem?: string; children?: ReactNode;
  titulo: string; tabela: string; pai: { campo: string; id: string }; fixos?: Record<string, string>; rotuloNovo: string; detalhe?(t: T): ReactNode; onAbrir?(t: T): void;
}) {
  const { cores } = useTema();
  const { dados, erro, recarregar } = useLista<T>(tabela, { igual: { [pai.campo]: pai.id, ...fixos }, ordem });
  const envio = useEnvio();
  const [novo, setNovo] = useState('');
  const incluir = () => {
    if (novo.trim()) void envio.enviar(async () => { await inserir<T>(tabela, { [pai.campo]: pai.id, ...fixos, title: novo.trim() } as unknown as Partial<T>); setNovo(''); });
  };
  return (
    <Cartao style={{ gap: 6 }}>
      <Texto v="secao">{titulo}</Texto>
      {children}
      {erro && !dados ? <Falha texto={erro} tentar={recarregar} /> : null}
      {dados?.map((t) => (
        <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Marca rotulo={`Concluir ${t.title}`} feita={t.completed_at !== null} onPress={() => marcar(tabela, t)} />
          <Pressable accessibilityRole={onAbrir ? 'button' : undefined} accessibilityLabel={onAbrir ? `Abrir ${t.title}` : undefined} disabled={!onAbrir} onPress={() => onAbrir?.(t)} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
            <Texto cor={t.completed_at ? cores.suave : cores.tinta} style={{ textDecorationLine: t.completed_at ? 'line-through' : 'none' }}>{t.title}</Texto>
            {detalhe?.(t)}
          </Pressable>
          {onAbrir ? null : <Botao titulo="Remover" rotulo={`Remover ${t.title}`} tipo="discreto" estreito desligado={envio.ocupado} onPress={() => void envio.enviar(() => excluir(tabela, t.id))} />}
        </View>
      ))}
      <Campo rotulo={rotuloNovo} value={novo} onChangeText={setNovo} onSubmitEditing={incluir} returnKeyType="done" submitBehavior="submit" maxLength={200} />
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      {novo.trim() ? <Botao titulo="Incluir" tipo="discreto" onPress={incluir} ocupado={envio.ocupado} /> : null}
    </Cartao>
  );
}

/** Moldura de lista: carregando, erro, vazio. */
export function Lista<T>({ c, vazio, children }: { c: { dados: T[] | null; erro: string | null; recarregar(): void }; vazio: string; children(l: T[]): ReactNode }) {
  const { cores } = useTema();
  if (!c.dados) return c.erro ? <Falha texto={c.erro} tentar={c.recarregar} /> : <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />;
  return c.dados.length ? children(c.dados) : <Texto cor={cores.suave}>{vazio}</Texto>;
}
