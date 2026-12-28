import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Cartao, Icone, Linha, Tela, Texto } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { useTema } from '@/ui/tema';

const etapas = [
  ['Fase 5', [['Hábitos', 'repeat', 'repeat'], ['Metas', 'flag', 'flag'], ['Diário', 'book', 'book'], ['Casa', 'house', 'home'], ['Compras', 'cart', 'shopping_cart']]],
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
      <Cartao>
        <Linha titulo="Tarefas" icone={{ ios: 'checklist', android: 'checklist', web: 'checklist' }} onPress={() => router.push('/tarefas')} />
        <Linha titulo="Financeiro" icone={{ ios: 'creditcard', android: 'credit_card', web: 'credit_card' }} onPress={() => router.push('/financas')} />
        <Linha titulo="Anotações" icone={{ ios: 'note.text', android: 'note', web: 'note' }} onPress={() => router.push('/notas')} />
      </Cartao>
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
