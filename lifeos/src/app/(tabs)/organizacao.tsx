import { View } from 'react-native';

import { Cartao, Icone, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';

const etapas = [
  ['Fase 3', [['Tarefas', 'checklist', 'checklist']]],
  ['Fase 4', [['Financeiro', 'creditcard', 'credit_card']]],
  ['Fase 5', [['Hábitos', 'repeat', 'repeat'], ['Metas', 'flag', 'flag'], ['Diário e anotações', 'book', 'book'], ['Casa', 'house', 'home'], ['Compras', 'cart', 'shopping_cart']]],
  ['Fase 6', [['Trabalho e projetos', 'briefcase', 'work'], ['Estudos', 'graduationcap', 'school'], ['Treinos e sono', 'figure.run', 'directions_run'], ['Viagens', 'airplane', 'flight'], ['Pets', 'pawprint', 'pets']]],
] as const;

export default function Organizacao() {
  const { cores } = useTema();
  return (
    <Tela>
      <View style={{ gap: 6 }}>
        <Texto v="titulo">Organização</Texto>
        <Texto cor={cores.suave}>Os módulos entram aqui conforme ficam prontos.</Texto>
      </View>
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
