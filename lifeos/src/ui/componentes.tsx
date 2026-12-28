import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { iniciais } from '@/domain/pessoa';
import type { Perfil } from '@/services/conta';
import { useFoto } from '@/services/fotos';
import { espaco, raio, useTema } from './tema';

export const SERIFA = 'Newsreader_400Regular';

type Variante = 'titulo' | 'secao' | 'corpo' | 'rotulo' | 'nota';
const variantes: Record<Variante, TextStyle> = {
  titulo: { fontFamily: SERIFA, fontSize: 36, lineHeight: 42, letterSpacing: -0.5 },
  secao: { fontFamily: SERIFA, fontSize: 23, lineHeight: 29 },
  corpo: { fontSize: 16, lineHeight: 23 },
  rotulo: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  nota: { fontSize: 14, lineHeight: 20 },
};

export function Texto({ v = 'corpo', cor, style, children, alerta, copiavel }: {
  v?: Variante; cor?: string; style?: StyleProp<TextStyle>; children: ReactNode; alerta?: boolean; copiavel?: boolean;
}) {
  const { cores } = useTema();
  return (
    <Text
      selectable={copiavel}
      accessibilityRole={alerta ? 'alert' : v === 'titulo' || v === 'secao' ? 'header' : undefined}
      style={[variantes[v], { color: cor ?? (v === 'nota' ? cores.suave : cores.tinta) }, style]}>
      {children}
    </Text>
  );
}

/** Volta uma tela; se a tela foi aberta direto, vai para o início. */
export function useVoltar() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

export function Voltar({ onPress }: { onPress?(): void }) {
  const { cores } = useTema();
  const voltar = useVoltar();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={onPress ?? voltar} hitSlop={8}
      style={({ pressed }) => ({ width: 44, height: 44, marginLeft: -12, marginBottom: -12, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Icone nome={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} cor={cores.tinta} />
    </Pressable>
  );
}

export function Tela({ children, centro }: { children: ReactNode; centro?: boolean }) {
  const { cores } = useTema();
  const margem = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: cores.fundo }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{
          flexGrow: 1, gap: espaco.xl, paddingHorizontal: 22, paddingTop: margem.top + espaco.xl, paddingBottom: margem.bottom + 96,
          justifyContent: centro ? 'center' : 'flex-start', width: '100%', maxWidth: 560, alignSelf: 'center',
        }}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Cartao({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { cores } = useTema();
  return (
    <View style={[{ backgroundColor: cores.superficie, borderRadius: raio.cartao, borderCurve: 'continuous', padding: 20, gap: espaco.l }, style]}>
      {children}
    </View>
  );
}

export function Botao({ titulo, rotulo, onPress, tipo = 'principal', estreito, ocupado, desligado }: {
  titulo: string; rotulo?: string; estreito?: boolean; onPress(): void; tipo?: 'principal' | 'discreto' | 'perigo'; ocupado?: boolean; desligado?: boolean;
}) {
  const { cores } = useTema();
  const parado = ocupado || desligado;
  const cor = tipo === 'principal' ? cores.sobreAcao : tipo === 'perigo' ? cores.erro : cores.tinta;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo ?? titulo}
      accessibilityState={{ disabled: parado, busy: ocupado }}
      disabled={parado}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: tipo === 'principal' ? 52 : 44, borderRadius: raio.pilula, alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: estreito ? espaco.m : espaco.xl, backgroundColor: tipo === 'principal' ? cores.acao : 'transparent',
        opacity: desligado ? 0.4 : pressed ? 0.7 : 1,
      })}>
      {ocupado ? <ActivityIndicator color={cor} /> : <Texto v="rotulo" cor={cor}>{titulo}</Texto>}
    </Pressable>
  );
}

export function Campo({ rotulo, erro, linhas = 1, ...props }: TextInputProps & { rotulo: string; erro?: string; linhas?: number }) {
  const { cores, escuro } = useTema();
  const [foco, setFoco] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Texto v="rotulo">{rotulo}</Texto>
      <TextInput
        accessibilityLabel={rotulo}
        placeholderTextColor={cores.suave}
        keyboardAppearance={escuro ? 'dark' : 'light'}
        selectionColor={cores.foco}
        {...props}
        onFocus={(e) => { setFoco(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFoco(false); props.onBlur?.(e); }}
        style={{
          minHeight: linhas > 1 ? linhas * 23 + 28 : 50, paddingVertical: linhas > 1 ? 14 : 0, borderRadius: raio.campo, borderCurve: 'continuous', borderWidth: 1.5, paddingHorizontal: 14, fontSize: 16,
          color: cores.tinta, backgroundColor: cores.superficie, borderColor: erro ? cores.erro : foco ? cores.foco : cores.linha,
          ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null),
        }}
      />
      {erro ? <Texto v="nota" cor={cores.erro} alerta>{erro}</Texto> : null}
    </View>
  );
}

export function Opcoes<T extends string>({ rotulo, semRotulo, valor, opcoes, onChange }: {
  rotulo: string; semRotulo?: boolean; valor: T; opcoes: readonly { v: T; nome: string }[]; onChange(v: T): void;
}) {
  const { cores } = useTema();
  return (
    <View style={{ gap: espaco.s }}>
      {semRotulo ? null : <Texto v="rotulo">{rotulo}</Texto>}
      <View accessibilityRole="radiogroup" accessibilityLabel={rotulo}
        style={{ flexDirection: 'row', backgroundColor: semRotulo ? cores.linha : cores.fundo, borderRadius: raio.campo, padding: 4 }}>
        {opcoes.map((o) => {
          const ativo = o.v === valor;
          return (
            <Pressable key={o.v} accessibilityRole="radio" accessibilityState={{ checked: ativo }} aria-checked={ativo}
              onPress={() => { if (!ativo) onChange(o.v); }}
              style={{
                flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
                backgroundColor: ativo ? cores.superficie : 'transparent',
              }}>
              <Texto v="nota" cor={ativo ? cores.tinta : cores.suave} style={{ fontWeight: ativo ? '600' : '400', textAlign: 'center' }}>{o.nome}</Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Avatar({ pessoa, tamanho = 44 }: { pessoa: Perfil; tamanho?: number }) {
  const cor = useTema().destaque(pessoa.accent);
  const foto = useFoto(pessoa.avatar_path);
  const redondo = { width: tamanho, height: tamanho, borderRadius: tamanho / 2 };
  return (
    <View accessible={false} style={{ ...redondo, backgroundColor: cor.fundo, alignItems: 'center', justifyContent: 'center' }}>
      {foto && pessoa.avatar_path ? (
        <Image source={{ uri: foto, cacheKey: pessoa.avatar_path }} style={redondo} contentFit="cover" transition={150}
          testID={`foto-${pessoa.id}`} />
      ) : (
        <Text allowFontScaling={false} style={{ fontFamily: SERIFA, fontSize: tamanho * 0.4, color: cor.texto }}>{iniciais(pessoa.display_name)}</Text>
      )}
    </View>
  );
}

/** Linha tocável de lista. */
export function Linha({ titulo, detalhe, icone, onPress }: {
  titulo: string; detalhe?: string; icone?: SymbolViewProps['name']; onPress?(): void;
}) {
  const { cores } = useTema();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} accessibilityLabel={detalhe ? `${titulo}. ${detalhe}` : titulo} onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
      {icone ? <Icone nome={icone} cor={cores.tinta} /> : null}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[variantes.corpo, { color: cores.tinta }]}>{titulo}</Text>
        {detalhe ? <Texto v="nota">{detalhe}</Texto> : null}
      </View>
      {onPress ? <Icone nome={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} cor={cores.suave} tamanho={16} /> : null}
    </Pressable>
  );
}

export function Falha({ texto, tentar }: { texto: string; tentar(): void }) {
  const { cores } = useTema();
  return (
    <View style={{ gap: espaco.s }}>
      <Texto cor={cores.erro} alerta>{texto}</Texto>
      <Botao titulo="Tentar de novo" tipo="discreto" onPress={tentar} />
    </View>
  );
}

export function Icone({ nome, cor, tamanho = 22 }: { nome: SymbolViewProps['name']; cor: string; tamanho?: number }) {
  return <SymbolView name={nome} tintColor={cor} size={tamanho} />;
}
