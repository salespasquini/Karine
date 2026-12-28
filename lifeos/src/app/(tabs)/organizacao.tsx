import { useRouter, type Href } from 'expo-router';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import { View } from 'react-native';

import { Cartao, Icone, Linha, Tela, Texto } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { useTema } from '@/ui/tema';

type Modulo = { nome: string; href: Href; ios: SFSymbol; web: AndroidSymbol };
const grupos: Modulo[][] = [
  [
    { nome: 'Tarefas', href: '/tarefas', ios: 'checklist', web: 'checklist' },
    { nome: 'Financeiro', href: '/financas', ios: 'creditcard', web: 'credit_card' },
    { nome: 'Anotações', href: '/notas', ios: 'note.text', web: 'note' },
    { nome: 'Diário', href: '/diario', ios: 'book', web: 'book' },
  ],
  [
    { nome: 'Hábitos', href: '/habitos', ios: 'repeat', web: 'repeat' },
    { nome: 'Metas', href: '/metas', ios: 'flag', web: 'flag' },
    { nome: 'Casa', href: '/casa', ios: 'house', web: 'home' },
    { nome: 'Compras', href: '/compras', ios: 'cart', web: 'shopping_cart' },
  ],
];

const etapas = [
  ['Fase 6', [['Trabalho e projetos', 'briefcase', 'work'], ['Estudos', 'graduationcap', 'school'], ['Treinos e sono', 'figure.run', 'directions_run'], ['Viagens', 'airplane', 'flight'], ['Pets', 'pawprint', 'pets']]],
] as const;

export default function Organizacao() {
  const { cores } = useTema();
  const router = useRouter();
  return (
    <Tela>
      <View style={{ gap: 6 }}>
        <Texto v="titulo">Organização</Texto>
      </View>
      <TrocaArea />
      {grupos.map((g, i) => (
        <Cartao key={i}>
          {g.map((m) => <Linha key={m.nome} titulo={m.nome} icone={{ ios: m.ios, android: m.web, web: m.web }} onPress={() => router.push(m.href)} />)}
        </Cartao>
      ))}
      <Texto cor={cores.suave}>Os próximos módulos entram aqui conforme ficam prontos.</Texto>
      {etapas.map(([fase, modulos]) => (
        <Cartao key={fase}>
          <Texto v="secao">{fase}</Texto>
          {modulos.map(([nome, ios, web]) => (
            <View key={nome} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Icone nome={{ ios, android: web, web }} cor={cores.suave} />
              <Texto>{nome}</Texto>
            </View>
          ))}
        </Cartao>
      ))}
    </Tela>
  );
}
