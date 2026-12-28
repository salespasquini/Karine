import * as Linking from 'expo-linking';

import { supabase } from '@/lib/supabase';

export type Destaque = 'lavanda' | 'salvia' | 'rosa' | 'grafite';
export type Perfil = { id: string; display_name: string; accent: Destaque };
export type Preferencias = {
  theme: 'system' | 'light' | 'dark';
  assistant_name: string;
  assistant_tone: 'natural' | 'objetiva' | 'acolhedora';
  timezone: string;
};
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

export async function sair() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export async function carregarConta(id: string): Promise<{ perfil: Perfil; preferencias: Preferencias }> {
  const [p, f] = await Promise.all([
    supabase.from('profiles').select('id, display_name, accent').eq('id', id).single(),
    supabase.from('user_preferences').select('theme, assistant_name, assistant_tone, timezone').eq('user_id', id).single(),
  ]);
  if (p.error) throw p.error;
  if (f.error) throw f.error;
  return { perfil: p.data as Perfil, preferencias: f.data as Preferencias };
}

export async function salvarPerfil(id: string, m: Partial<Omit<Perfil, 'id'>>): Promise<Perfil> {
  const { data, error } = await supabase.from('profiles').update(m).eq('id', id).select('id, display_name, accent').single();
  if (error) throw error;
  return data as Perfil;
}

export async function salvarPreferencias(id: string, m: Partial<Preferencias>): Promise<Preferencias> {
  const { data, error } = await supabase.from('user_preferences').update(m).eq('user_id', id)
    .select('theme, assistant_name, assistant_tone, timezone').single();
  if (error) throw error;
  return data as Preferencias;
}
