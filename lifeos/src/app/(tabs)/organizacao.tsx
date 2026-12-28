import { useRouter, type Href } from 'expo-router';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

import { Cartao, Linha, Tela, Texto } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';

type Modulo = { nome: string; href: Href; ios: SFSymbol; web: AndroidSymbol };
const grupos: Modulo[][] = [
  [
    { nome: 'Planejar', href: '/planejar', ios: 'wand.and.stars', web: 'event_available' },
    { nome: 'Relatórios', href: '/relatorios', ios: 'chart.bar', web: 'bar_chart' },
  ],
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
    { nome: 'Viagens', href: '/viagens', ios: 'airplane', web: 'flight' },
    { nome: 'Pets', href: '/pets', ios: 'pawprint', web: 'pets' },
  ],
  [
    { nome: 'Trabalho e projetos', href: '/projetos', ios: 'briefcase', web: 'work' },
    { nome: 'Estudos', href: '/estudos', ios: 'graduationcap', web: 'school' },
    { nome: 'Treinos', href: '/treinos', ios: 'figure.run', web: 'directions_run' },
    { nome: 'Sono', href: '/sono', ios: 'moon', web: 'bedtime' },
  ],
];

export default function Organizacao() {
  const router = useRouter();
  return (
    <Tela>
      <Texto v="titulo">Organização</Texto>
      <TrocaArea />
      {grupos.map((g, i) => (
        <Cartao key={i}>
          {g.map((m) => <Linha key={m.nome} titulo={m.nome} icone={{ ios: m.ios, android: m.web, web: m.web }} onPress={() => router.push(m.href)} />)}
        </Cartao>
      ))}
    </Tela>
  );
}
