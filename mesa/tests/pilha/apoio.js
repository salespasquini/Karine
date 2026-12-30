// Duas contas de verdade no Supabase local do LifeOS (docker). Sobe com: cd ../lifeos && npm run stack:up, depois npm run pilha aqui.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
export const env = JSON.parse(readFileSync(new URL('../../../lifeos/.stack/env.json', import.meta.url), 'utf8'));
if (!env.url.startsWith('http://127.0.0.1:')) throw new Error('estes testes só rodam na pilha local');
const op = { auth: { persistSession: false, autoRefreshToken: false } }; export const SENHA = 'senha-de-teste-123';
export const admin = createClient(env.url, env.service, op);
export const novo = () => createClient(env.url, env.anon, op);
export const ok = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data; };
export const erro = async (q) => { const { error } = await q; if (!error) throw new Error('era esperado um erro e a operação passou'); return error.message; };
export async function casal() {
  for (const u of (await admin.auth.admin.listUsers()).data.users) await ok(admin.auth.admin.deleteUser(u.id));
  const entrar = async (nome, invite_code) => { const c = novo(), email = `${nome.toLowerCase()}@exemplo.com`; const d = await ok(c.auth.signUp({ email, password: SENHA, options: { data: { display_name: nome, invite_code } } })); return { c, email, id: d.user.id }; };
  const ana = await entrar('Ana'); await ok(ana.c.rpc('create_household'));
  const { code } = await ok(ana.c.rpc('create_invitation', { p_email: 'bruno@exemplo.com' }).single());
  const bruno = await entrar('Bruno', code); await ok(bruno.c.rpc('accept_invitation', { p_code: code }));
  return { ana, bruno };
}
