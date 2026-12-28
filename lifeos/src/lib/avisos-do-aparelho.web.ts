import type { Aviso } from '@/domain/avisos';
import { supabase } from './supabase';

/** Na web quem guarda os lembretes é o banco, que os envia na hora com o app fechado. */
export const LIMITE = 300;
export const disponivel = true;
export type Permissao = 'sim' | 'nao' | 'perguntar' | 'instalar' | 'indisponivel';
const base = process.env.EXPO_BASE_URL ?? '';

export async function permissao(): Promise<Permissao> {
  // No iPhone, só o app aberto pela Tela de Início pode avisar; no Safari comum estas peças nem existem.
  if (!('PushManager' in window) || !('Notification' in window)) return 'instalar';
  if (!('serviceWorker' in navigator) || !(await navigator.serviceWorker.getRegistration())) return 'indisponivel';
  return Notification.permission === 'granted' ? 'sim' : Notification.permission === 'denied' ? 'nao' : 'perguntar';
}
export async function pedirPermissao(): Promise<Permissao> {
  if ('Notification' in window) await Notification.requestPermission();
  return permissao();
}

export async function agendar(avisos: readonly Aviso[]): Promise<void> {
  const { error } = await supabase.rpc('set_reminders', { p_items: avisos.slice(0, LIMITE).map((a) => ({
    key: a.chave, send_at: a.quando.toISOString(), title: a.titulo, body: a.corpo, record_table: a.tabela, record_id: a.id })) });
  if (error) throw error;
}

const inscricao = async () => (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription() ?? null;
/** Vale mesmo sem sessão: o aparelho deixa de receber o que é de quem saiu. */
export async function cancelarTudo(): Promise<void> { await (await inscricao())?.unsubscribe(); }

const bytes = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const b64 = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '');
export async function ligarPush(): Promise<void> {
  const { data, error } = await supabase.functions.invoke('avisar', { body: { acao: 'chave' } });
  const chave = (data as { chave?: string } | null)?.chave;
  if (error || !chave) throw error ?? new Error('Sem chave de avisos.');
  const r = await navigator.serviceWorker.ready;
  let s = await r.pushManager.getSubscription();
  if (s && b64(s.options.applicationServerKey) !== chave) { await s.unsubscribe(); s = null; }
  s ??= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) });
  const salvo = await supabase.rpc('register_web_device', { p_endpoint: s.endpoint, p_p256dh: b64(s.getKey('p256dh')), p_auth: b64(s.getKey('auth')) });
  if (salvo.error) throw salvo.error;
}
export async function desligarPush(): Promise<void> {
  const s = await inscricao();
  if (s) await supabase.from('devices').delete().eq('token', s.endpoint);
}

type Alvo = { tabela: string; id: string };
const ler = (t: string | null): Alvo | null => { const m = /^([a-z_]+):([0-9a-f-]{36})$/.exec(t ?? ''); return m ? { tabela: m[1]!, id: m[2]! } : null; };
export function aoTocar(abrir: (a: Alvo) => void): () => void {
  const primeira = ler(new URLSearchParams(location.search).get('aviso'));
  if (primeira) { history.replaceState(history.state, '', `${base}/`); abrir(primeira); }
  const ouvir = (e: MessageEvent) => { const a = ler((e.data as { aviso?: string } | null)?.aviso ?? null); if (a) abrir(a); };
  navigator.serviceWorker?.addEventListener('message', ouvir);
  return () => navigator.serviceWorker?.removeEventListener('message', ouvir);
}
