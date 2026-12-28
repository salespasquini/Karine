import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

const env = JSON.parse(readFileSync(new URL('../../.stack/env.json', import.meta.url), 'utf8')) as {
  url: string; anon: string; service: string;
};
export const SENHA = 'senha-de-teste-123';
const opcoes = { auth: { persistSession: false, autoRefreshToken: false } };
export const novoCliente = () => createClient(env.url, env.anon, opcoes);
export const admin = createClient(env.url, env.service, opcoes);

export type Pessoa = { c: SupabaseClient; id: string; email: string };

/** Apaga todas as contas da pilha local. Ela é descartável e nunca aponta para um projeto real. */
export async function limpar() {
  if (!env.url.startsWith('http://127.0.0.1:')) throw new Error('limpar() só roda na pilha local');
  const { data, error } = await admin.auth.admin.listUsers();
  if (error) throw error;
  for (const u of data.users) {
    const r = await admin.auth.admin.deleteUser(u.id);
    if (r.error) throw r.error;
  }
}

export async function cadastrar(nome: string, codigo?: string): Promise<Pessoa> {
  const c = novoCliente();
  const email = `${nome.toLowerCase()}@exemplo.com`;
  const { data, error } = await c.auth.signUp({
    email, password: SENHA, options: { data: { display_name: nome, invite_code: codigo } },
  });
  if (error) throw error;
  return { c, id: data.user!.id, email };
}

export async function convidar(p: Pessoa, email: string): Promise<string> {
  const { data, error } = await p.c.rpc('create_invitation', { p_email: email }).single<{ code: string }>();
  if (error) throw error;
  return data.code;
}

/** Karine cria o espaço, convida, e Bruno (nome fictício) aceita. */
export async function casal() {
  await limpar();
  const karine = await cadastrar('Karine');
  await ok(karine.c.rpc('create_household'));
  const codigo = await convidar(karine, 'bruno@exemplo.com');
  const bruno = await cadastrar('Bruno', codigo);
  await ok(bruno.c.rpc('accept_invitation', { p_code: codigo }));
  return { karine, bruno };
}

export async function ok<T>(q: PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  const { data, error } = await q;
  if (error) throw error;
  return data as NonNullable<T>;
}
export async function erro(q: PromiseLike<{ error: { message: string } | null }>): Promise<string> {
  const { error } = await q;
  if (!error) throw new Error('era esperado um erro e a operação passou');
  return error.message;
}
