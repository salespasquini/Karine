import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { ler } from '@/dados/paginas';
import { lerFontes } from '@/dados/avisos';
import { montarAvisos, type Aviso } from '@/domain/avisos';
import { noFuso } from '@/domain/calendario';
import { primeiroNome } from '@/domain/pessoa';
import { agendar, aoTocar, disponivel, enderecoDePush, permissao, type Permissao } from '@/lib/avisos-do-aparelho';
import { supabase } from '@/lib/supabase';
import { telaDe } from '@/ui/prazos';
import { useEspaco } from './espaco';
import { useConta } from './sessao';
import { avisarMudanca } from './tempo-real';
import { useAgora } from './usar-agora';
import { useConsulta } from './usar-consulta';

const DIAS = 14;
const TABELAS = ['events', 'tasks', 'transactions', 'invoices', 'credit_cards', 'habits', 'habit_logs', 'exams', 'study_sessions', 'study_topics', 'subjects', 'pet_care_records', 'pets', 'trips', 'trip_items', 'goals', 'projects', 'project_tasks'] as const;

/** Próximos lembretes desta pessoa, calculados aqui mesmo. */
export function useProximosAvisos() {
  const { eu, nomes } = useEspaco();
  const { preferencias } = useConta();
  const { fuso, hoje } = useAgora();
  const quem = JSON.stringify(nomes);
  const { notify_at, notification_settings } = preferencias;
  return useConsulta<Aviso[]>(useCallback(async () => montarAvisos(await lerFontes(supabase, eu.id, hoje, DIAS, fuso), {
    agora: new Date(), hoje: noFuso(new Date(), fuso).dia, fuso, eu: eu.id, horaDoAviso: notify_at, ajustes: notification_settings, dias: DIAS,
    nomes: Object.fromEntries(Object.entries(JSON.parse(quem) as Record<string, string>).map(([i, n]) => [i, primeiroNome(n)])),
  }), [eu.id, hoje, fuso, quem, notify_at, notification_settings]), TABELAS);
}

/** Mantém o iPhone com os lembretes em dia e o endereço de push registrado. Fica montado enquanto há alguém na conta. */
export function useAvisosDoAparelho() {
  const { dados } = useProximosAvisos();
  const router = useRouter();
  const fila = useRef(Promise.resolve());
  const pode = usePermissao().valor;
  useEffect(() => {
    if (!disponivel || pode !== 'sim' || !dados) return;
    // Um por vez: duas atualizações juntas poderiam agendar o mesmo lembrete duas vezes.
    fila.current = fila.current.then(() => agendar(dados)).catch(() => undefined);
  }, [dados, pode]);
  useEffect(() => {
    if (pode !== 'sim') return;
    void enderecoDePush().then(async (token) => { if (token) await supabase.rpc('register_device', { p_token: token }); }).catch(() => undefined);
  }, [pode]);
  useEffect(() => aoTocar(({ tabela, id }) => { const t = telaDe(tabela, id); if (t) router.push(t); }), [router]);
}
const ouvintes = new Set<() => void>();
export function usePermissao() {
  const [valor, setValor] = useState<Permissao | null>(null);
  useEffect(() => {
    const ver = () => { void permissao().then(setValor, () => setValor('nao')); };
    ver();
    ouvintes.add(ver);
    // A pessoa pode ter mudado nos Ajustes do iPhone.
    const s = AppState.addEventListener('change', (e) => { if (e === 'active') ver(); });
    return () => { ouvintes.delete(ver); s.remove(); };
  }, []);
  return { valor, reler: () => ouvintes.forEach((f) => f()) };
}

export type Novidade = { id: string; title: string; body: string | null; record_table: string | null; record_id: string | null; kind: string; actor_id: string | null; read_at: string | null; created_at: string };
const NOVIDADES = ['notifications'] as const;
export const useNovidades = () => useConsulta(useCallback(() => ler<Novidade[]>(supabase.from('notifications').select('id, title, body, record_table, record_id, kind, actor_id, read_at, created_at').order('created_at', { ascending: false }).limit(50)), []), NOVIDADES);
export async function marcarLidas() {
  await ler(supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null));
  avisarMudanca('notifications');
}
