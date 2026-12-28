import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';

import { usePlano } from '@/services/planos';
import { Icone, Texto } from './componentes';
import { useTema } from './tema';

export const contar = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`;
/** Uma proposta da assistente, dentro da conversa. Nada acontece até a pessoa abrir e aprovar. */
export function CartaoProposta({ id, titulo }: { id: string; titulo: string }) {
  const { cores } = useTema();
  const router = useRouter();
  const p = usePlano(id).dados?.plano;
  const venceu = p?.status === 'pending' && new Date(p.expires_at) < new Date();
  const estado = !p ? 'Proposta' : p.status === 'applied' ? `Aprovada, ${contar(p.applied_count ?? 0)} na agenda` : p.status === 'discarded' ? 'Descartada' : venceu ? 'Venceu' : `${contar(p.items.length)} para você revisar`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${titulo}. ${estado}`} onPress={() => router.push({ pathname: '/planejar/[id]', params: { id } })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: cores.superficie, borderRadius: 18, borderCurve: 'continuous', padding: 14, borderWidth: 1.5, borderColor: p?.status === 'pending' && !venceu ? cores.foco : 'transparent', opacity: pressed ? 0.6 : 1 })}>
      <Texto style={{ flex: 1 }}><Texto style={{ fontWeight: '500' }}>{titulo}</Texto>{'\n'}<Texto v="nota">{estado}</Texto></Texto>
      <Icone nome={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} cor={cores.suave} tamanho={18} />
    </Pressable>
  );
}
