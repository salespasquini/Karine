import { createContext, use, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import type { Destaque } from '@/services/conta';

const claro = {
  fundo: '#F6F2EB', superficie: '#FFFDF9', tinta: '#2E2B2A', suave: '#6B645F', linha: '#E3DACE',
  acao: '#2E2B2A', sobreAcao: '#FAF6EF', foco: '#7B6DA3', erro: '#9A4048',
  // Gráficos: par conferido para daltonismo e contraste contra a superfície.
  entrada: '#6F5FB0', saida: '#B8702A',
};
export type Cores = typeof claro;
const escuro: Cores = {
  fundo: '#1B1918', superficie: '#262322', tinta: '#F1EBE2', suave: '#B0A79F', linha: '#3B3633',
  acao: '#F1EBE2', sobreAcao: '#262322', foco: '#B9ADDB', erro: '#E3A0A4',
  entrada: '#9384CC', saida: '#B8772E',
};

/** `marca` identifica a pessoa em barras e pontos; `fundo` e `texto` formam o avatar e os blocos. */
type CorDePessoa = { fundo: string; texto: string; marca: string };
/** Cor de cada pessoa. O par fundo/texto passa em 4,5:1 nos dois temas. */
const destaques: Record<'claro' | 'escuro', Record<Destaque, CorDePessoa>> = {
  claro: {
    lavanda: { fundo: '#DDD5EC', texto: '#4A3F6B', marca: '#7B6DA3' }, salvia: { fundo: '#D5DFCF', texto: '#3B4F38', marca: '#64835C' },
    rosa: { fundo: '#EDD3D1', texto: '#74383F', marca: '#B5656D' }, grafite: { fundo: '#D9D3CC', texto: '#3F3A37', marca: '#6B645F' },
  },
  escuro: {
    lavanda: { fundo: '#4D4370', texto: '#E9E2F7', marca: '#B3A4E0' }, salvia: { fundo: '#40533D', texto: '#E0EBDB', marca: '#9DBF92' },
    rosa: { fundo: '#6E3E44', texto: '#F8E1DF', marca: '#E08C93' }, grafite: { fundo: '#4A4542', texto: '#EDE7E0', marca: '#B0A79F' },
  },
};

export const espaco = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36 } as const;
export const raio = { campo: 14, cartao: 22, pilula: 999 } as const;

type Tema = { cores: Cores; escuro: boolean; destaque(d: Destaque): CorDePessoa };
const Contexto = createContext<Tema | null>(null);

export function useTema(): Tema {
  const t = use(Contexto);
  if (!t) throw new Error('useTema fora de TemaProvider');
  return t;
}

export function TemaProvider({ preferencia, children }: { preferencia: 'system' | 'light' | 'dark'; children: ReactNode }) {
  const sistema = useColorScheme();
  const e = (preferencia === 'system' ? sistema : preferencia) === 'dark';
  return (
    <Contexto value={{ cores: e ? escuro : claro, escuro: e, destaque: (d) => destaques[e ? 'escuro' : 'claro'][d] }}>
      {children}
    </Contexto>
  );
}
