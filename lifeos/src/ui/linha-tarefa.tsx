import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { diasEntre, diaCurto, type Dia } from '@/domain/calendario';
import { mensagemDeErro } from '@/domain/erros';
import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import { concluir, reabrir, type Tarefa, type TarefaComEtapas } from '@/services/tarefas';
import { useAgora } from '@/services/usar-agora';
import { Icone, Texto } from './componentes';
import { avisarErro } from './confirmar';
import { useTema } from './tema';

export function Marcador({ tarefa }: { tarefa: Tarefa }) {
  const { cores } = useTema();
  const { hoje } = useAgora();
  const [ocupado, setOcupado] = useState(false);
  const feita = tarefa.completed_at !== null;
  const tocar = () => {
    setOcupado(true);
    (feita ? reabrir(tarefa) : concluir(tarefa, hoje)).catch((e) => avisarErro(mensagemDeErro(e))).finally(() => setOcupado(false));
  };
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={`Concluir ${tarefa.title}`} accessibilityState={{ checked: feita, busy: ocupado }} aria-checked={feita}
      disabled={ocupado} onPress={tocar} style={{ width: 44, height: 44, marginLeft: -8, alignItems: 'center', justifyContent: 'center' }}>
      {ocupado ? <ActivityIndicator color={cores.suave} /> : (
        <View style={{
          width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
          borderColor: feita ? cores.foco : cores.suave, backgroundColor: feita ? cores.foco : 'transparent',
        }}>
          {feita ? <Icone nome={{ ios: 'checkmark', android: 'check', web: 'check' }} cor={cores.superficie} tamanho={14} /> : null}
        </View>
      )}
    </Pressable>
  );
}

export function detalhes(t: TarefaComEtapas, hoje: Dia, nomes: Record<string, string>): string {
  const partes: string[] = [];
  if (t.due_date) partes.push(`${diaCurto(t.due_date, hoje)}${t.due_time ? `, ${t.due_time.slice(0, 5)}` : ''}`);
  if (t.priority === 'high') partes.push('prioridade alta');
  if (t.etapas.length) partes.push(`${t.etapas.filter((e) => e.completed_at).length} de ${t.etapas.length} etapas`);
  if (t.recurrence_rule) partes.push('repete');
  if (t.completed_at && t.visibility !== 'private') partes.push(`feita por ${primeiroNome((t.completed_by && nomes[t.completed_by]) || 'conta removida')}`);
  else if (t.assigned_to) partes.push(`com ${primeiroNome(nomes[t.assigned_to] ?? 'conta removida')}`);
  return partes.join(' · ');
}

export function LinhaTarefa({ tarefa }: { tarefa: TarefaComEtapas }) {
  const { nomes } = useEspaco();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const texto = detalhes(tarefa, hoje, nomes);
  const atrasada = !tarefa.completed_at && tarefa.due_date !== null && diasEntre(tarefa.due_date, hoje) > 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Marcador tarefa={tarefa} />
      <Pressable accessibilityRole="button" accessibilityLabel={texto ? `${tarefa.title}. ${texto}` : tarefa.title}
        onPress={() => router.push({ pathname: '/tarefas/[id]', params: { id: tarefa.id } })}
        style={({ pressed }) => ({ flex: 1, minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
        <Texto cor={tarefa.completed_at ? cores.suave : cores.tinta} style={{ textDecorationLine: tarefa.completed_at ? 'line-through' : 'none' }}>{tarefa.title}</Texto>
        {texto ? <Texto v="nota" cor={atrasada ? cores.erro : cores.suave}>{texto}</Texto> : null}
      </Pressable>
    </View>
  );
}
