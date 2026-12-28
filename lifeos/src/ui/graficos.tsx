import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Coluna } from '@/domain/vida';
import { Texto } from './componentes';
import { useTema } from './tema';

const ALTURA = 120;
/** Colunas de uma série só. Tocar numa coluna mostra o valor dela; começa na mais recente com dado. */
export function Colunas({ titulo, dados, formatar, cor }: { titulo: string; dados: readonly Coluna[]; formatar(v: number): string; cor?: string }) {
  const { cores } = useTema();
  const [sel, setSel] = useState<string | null>(null);
  const maior = Math.max(...dados.map((d) => d.valor));
  if (!(maior > 0)) return null;
  const atual = dados.find((d) => d.chave === sel) ?? [...dados].reverse().find((d) => d.valor > 0)!;
  const salto = dados.length > 10 ? 2 : 1;
  return (
    <View style={{ gap: 8 }}>
      <Texto v="rotulo">{titulo}</Texto>
      <Texto v="nota">{atual.nome}: <Texto v="nota" cor={cores.tinta} style={{ fontWeight: '600' }}>{formatar(atual.valor)}</Texto></Texto>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderColor: cores.linha }}>
        {dados.map((d) => (
          <Pressable key={d.chave} accessibilityRole="button" accessibilityLabel={`${d.nome}: ${formatar(d.valor)}`} onPress={() => setSel(d.chave)}
            style={{ flex: 1, height: ALTURA, justifyContent: 'flex-end', alignItems: 'center' }}>
            <View style={{ width: '62%', maxWidth: 26, height: d.valor ? Math.max(3, (d.valor / maior) * ALTURA) : 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: cor ?? cores.entrada, opacity: d.chave === atual.chave ? 1 : 0.55 }} />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {dados.map((d, i) => <Texto key={d.chave} v="nota" style={{ flex: 1, textAlign: 'center', fontSize: 12 }}>{(dados.length - 1 - i) % salto ? '' : d.rotulo}</Texto>)}
      </View>
    </View>
  );
}
