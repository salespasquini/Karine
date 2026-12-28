import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { diaCurto } from '@/domain/calendario';
import { progresso } from '@/domain/metas';
import type { Area } from '@/services/registros';
import { useMetas, type Meta } from '@/services/metas';
import { useAgora } from '@/services/usar-agora';
import { Botao, Texto } from './componentes';
import { Barra } from './financas';
import { Lista, Marca, marcar } from './itens';
import { useTema } from './tema';

const n = (x: number) => String(x).replace('.', ',');
export function LinhaMeta({ m }: { m: Meta }) {
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const p = progresso(m, m.goal_milestones);
  const atrasada = !m.completed_at && m.due_on !== null && m.due_on < hoje;
  const medida = m.target_value ? `${n(m.current_value)} de ${n(m.target_value)}${m.unit ? ` ${m.unit}` : ''}`
    : m.goal_milestones.length ? `${m.goal_milestones.filter((e) => e.completed_at).length} de ${m.goal_milestones.length} etapas` : null;
  const texto = [medida, m.completed_at ? 'alcançada' : m.due_on ? `até ${diaCurto(m.due_on, hoje).toLowerCase()}` : null, atrasada ? 'prazo passou' : null, m.priority === 'high' ? 'prioridade alta' : null].filter(Boolean).join(' · ');
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Marca rotulo={`Alcancei ${m.title}`} feita={m.completed_at !== null} onPress={() => marcar('goals', m)} />
        <Pressable accessibilityRole="button" accessibilityLabel={`${m.title}. ${texto}`} onPress={() => router.push({ pathname: '/metas/[id]', params: { id: m.id } })} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
          <Texto>{m.title}</Texto>
          {texto ? <Texto v="nota" cor={atrasada ? cores.erro : cores.suave}>{texto}</Texto> : null}
        </Pressable>
        {p === null ? null : <Texto v="rotulo">{Math.floor(p * 100)}%</Texto>}
      </View>
      {p === null ? null : <Barra parte={p} cor={cores.entrada} />}
    </View>
  );
}

export function ProgressoDasMetas({ area }: { area?: Area }) {
  const router = useRouter();
  const c = useMetas(area);
  return (
    <View style={{ gap: 10 }}>
      <Lista c={{ ...c, dados: c.dados?.filter((m) => !m.completed_at) ?? null }} vazio="Nenhuma meta em andamento.">{(l) => l.slice(0, 4).map((m) => <LinhaMeta key={m.id} m={m} />)}</Lista>
      <Botao titulo="Ver metas" tipo="discreto" onPress={() => router.push('/metas')} />
    </View>
  );
}
