import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { iniciais } from '@/domain/pessoa';
import type { Destaque } from '@/services/conta';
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

export function Texto({ v = 'corpo', cor, style, children, alerta }: {
  v?: Variante; cor?: string; style?: StyleProp<TextStyle>; children: ReactNode; alerta?: boolean;
}) {
  const { cores } = useTema();
  return (
    <Text
      accessibilityRole={alerta ? 'alert' : v === 'titulo' || v === 'secao' ? 'header' : undefined}
      style={[variantes[v], { color: cor ?? (v === 'nota' ? cores.suave : cores.tinta) }, style]}>
      {children}
    </Text>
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

export function Botao({ titulo, onPress, tipo = 'principal', ocupado, desligado }: {
  titulo: string; onPress(): void; tipo?: 'principal' | 'discreto'; ocupado?: boolean; desligado?: boolean;
}) {
  const { cores } = useTema();
  const parado = ocupado || desligado;
  const cor = tipo === 'principal' ? cores.sobreAcao : cores.tinta;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: parado, busy: ocupado }}
      disabled={parado}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: tipo === 'principal' ? 52 : 44, borderRadius: raio.pilula, alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: espaco.xl, backgroundColor: tipo === 'principal' ? cores.acao : 'transparent',
        opacity: desligado ? 0.4 : pressed ? 0.7 : 1,
      })}>
      {ocupado ? <ActivityIndicator color={cor} /> : <Texto v="rotulo" cor={cor}>{titulo}</Texto>}
    </Pressable>
  );
}

export function Campo({ rotulo, erro, ...props }: TextInputProps & { rotulo: string; erro?: string }) {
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
          minHeight: 50, borderRadius: raio.campo, borderCurve: 'continuous', borderWidth: 1.5, paddingHorizontal: 14, fontSize: 16,
          color: cores.tinta, backgroundColor: cores.superficie, borderColor: erro ? cores.erro : foco ? cores.foco : cores.linha,
          ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null),
        }}
      />
      {erro ? <Texto v="nota" cor={cores.erro} alerta>{erro}</Texto> : null}
    </View>
  );
}

export function Opcoes<T extends string>({ rotulo, valor, opcoes, onChange }: {
  rotulo: string; valor: T; opcoes: readonly { v: T; nome: string }[]; onChange(v: T): void;
}) {
  const { cores } = useTema();
  return (
    <View style={{ gap: espaco.s }}>
      <Texto v="rotulo">{rotulo}</Texto>
      <View accessibilityRole="radiogroup" accessibilityLabel={rotulo}
        style={{ flexDirection: 'row', backgroundColor: cores.fundo, borderRadius: raio.campo, padding: 4 }}>
        {opcoes.map((o) => {
          const ativo = o.v === valor;
          return (
            <Pressable key={o.v} accessibilityRole="radio" accessibilityState={{ checked: ativo }} aria-checked={ativo}
              onPress={() => { if (!ativo) onChange(o.v); }}
              style={{
                flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
                backgroundColor: ativo ? cores.superficie : 'transparent',
              }}>
              <Texto v="nota" cor={ativo ? cores.tinta : cores.suave} style={{ fontWeight: ativo ? '600' : '400' }}>{o.nome}</Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Avatar({ nome, destaque, tamanho = 44 }: { nome: string; destaque: Destaque; tamanho?: number }) {
  const cor = useTema().destaque(destaque);
  return (
    <View accessible={false} style={{
      width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: cor.fundo, alignItems: 'center', justifyContent: 'center',
    }}>
      <Text allowFontScaling={false} style={{ fontFamily: SERIFA, fontSize: tamanho * 0.4, color: cor.texto }}>{iniciais(nome)}</Text>
    </View>
  );
}

export function Icone({ nome, cor, tamanho = 22 }: { nome: SymbolViewProps['name']; cor: string; tamanho?: number }) {
  return <SymbolView name={nome} tintColor={cor} size={tamanho} />;
}
