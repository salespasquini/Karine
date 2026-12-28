import * as Linking from 'expo-linking';

import { cancelarTudo, desligarPush } from '@/lib/avisos-do-aparelho';
import { supabase } from '@/lib/supabase';

export type Destaque = 'lavanda' | 'salvia' | 'rosa' | 'grafite';
export type Perfil = { id: string; display_name: string; accent: Destaque; avatar_path: string | null };
const COLUNAS_PERFIL = 'id, display_name, accent, avatar_path';
export type Preferencias = {
  theme: 'system' | 'light' | 'dark';
  assistant_name: string;
  assistant_tone: 'natural' | 'objetiva' | 'acolhedora';
  timezone: string;
  home_cards: unknown;
  assistant_enabled_at: string | null;
  assistant_reads_notes: boolean;
  assistant_reads_diary: boolean;
  assistant_home_ai: boolean;
  day_start: string;
  day_end: string;
  focus_minutes: number;
  notification_settings: unknown;
  notify_at: string;
};
const COLUNAS_PREFERENCIAS = 'theme, assistant_name, assistant_tone, timezone, home_cards, assistant_enabled_at, assistant_reads_notes, assistant_reads_diary, assistant_home_ai, day_start, day_end, focus_minutes, notification_settings, notify_at';
export type ModoCadastro = 'first' | 'invite' | 'closed';

export async function modoCadastro(): Promise<ModoCadastro> {
  const { data, error } = await supabase.rpc('signup_mode');
  if (error) throw error;
  return data as ModoCadastro;
}

export async function entrar(email: string, senha: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
  if (error) throw error;
}

/** Devolve true se a conta já entrou; false se falta confirmar o e-mail. */
export async function criarConta(d: { nome: string; email: string; senha: string; codigo?: string }): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({
    email: d.email.trim(),
    password: d.senha,
    options: { data: { display_name: d.nome.trim(), ...(d.codigo ? { invite_code: d.codigo.trim() } : {}) } },
  });
  if (error) throw error;
  return data.session !== null;
}

/** Na Tela de Início do iPhone o link do e-mail abriria no Safari, que não conhece este app. Por isso ele é colado aqui. */
export const codigoDoLink = (texto: string): string | null => {
  try { const p = new URL(texto.trim()).searchParams; return p.get('type') === 'recovery' ? p.get('token') : null; } catch { return null; }
};
export async function abrirRecuperacao(token: string) {
  const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: 'recovery' });
  if (error) throw error;
}

export async function pedirNovaSenha(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: Linking.createURL('/nova-senha') });
  if (error) throw error;
}

export async function trocarCodigoPorSessao(codigo: string) {
  const { error } = await supabase.auth.exchangeCodeForSession(codigo);
  if (error) throw error;
}

export async function definirSenha(nova: string) {
  const { error } = await supabase.auth.updateUser({ password: nova });
  if (error) throw error;
}

export async function trocarSenha(email: string, atual: string, nova: string) {
  await entrar(email, atual);
  await definirSenha(nova);
}

/** Nada desta pessoa pode continuar aparecendo no aparelho depois que ela sai. */
async function desligarAvisos() {
  // Sem rede não dá para tirar o endereço agora; quem entrar depois neste aparelho fica com ele.
  await Promise.race([desligarPush().catch(() => undefined), new Promise((ok) => setTimeout(ok, 3000))]);
  await cancelarTudo();
}
export async function sair() {
  await desligarAvisos().catch(() => undefined);
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export async function carregarConta(id: string): Promise<{ perfil: Perfil; preferencias: Preferencias }> {
  const [p, f] = await Promise.all([
    supabase.from('profiles').select(COLUNAS_PERFIL).eq('id', id).single(),
    supabase.from('user_preferences').select(COLUNAS_PREFERENCIAS).eq('user_id', id).single(),
  ]);
  if (p.error) throw p.error;
  if (f.error) throw f.error;
  return { perfil: p.data as Perfil, preferencias: f.data as Preferencias };
}

export async function salvarPerfil(id: string, m: Partial<Omit<Perfil, 'id'>>): Promise<Perfil> {
  const { data, error } = await supabase.from('profiles').update(m).eq('id', id).select(COLUNAS_PERFIL).single();
  if (error) throw error;
  return data as Perfil;
}

export async function salvarPreferencias(id: string, m: Partial<Preferencias>): Promise<Preferencias> {
  const { data, error } = await supabase.from('user_preferences').update(m).eq('user_id', id)
    .select(COLUNAS_PREFERENCIAS).single();
  if (error) throw error;
  return data as Preferencias;
}

/** Perfis que a RLS deixa ver: o próprio e, se houver espaço, o do par. */
export async function listarPerfis(): Promise<Perfil[]> {
  const { data, error } = await supabase.from('profiles').select(COLUNAS_PERFIL);
  if (error) throw error;
  return data as Perfil[];
}

export async function exportarDados(): Promise<string> {
  const { data, error } = await supabase.rpc('export_my_data');
  if (error) throw error;
  return JSON.stringify(data, null, 2);
}

/** O banco confere, no token, se a senha foi digitada há pouco. */
export async function excluirConta(email: string, senha: string, antes: () => Promise<void>) {
  await entrar(email, senha);
  await antes();
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await sair();
}
