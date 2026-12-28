import { createClient } from '@supabase/supabase-js';

import { assinar, cifrar, novaChave, type ChaveVapid } from './push';

export type AmbienteAvisar = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version', 'access-control-allow-methods': 'POST, OPTIONS' };
const dizer = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...cors, 'content-type': 'application/json' } });
type Entrega = { mensagem: object; chave: ChaveVapid | null; aparelhos: { endereco: string; p256dh: string; auth: string }[] };

/** Dois usos: o app pede a chave pública para ligar os avisos; o banco manda um bilhete para entregar uma mensagem. */
export async function atenderAviso(req: Request, amb: AmbienteAvisar): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return dizer({ erro: 'Método inválido.' }, 405);
  const corpo = await req.json().catch(() => null) as { bilhete?: unknown; acao?: unknown } | null;
  const opcoes = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
  if (corpo?.acao === 'chave') {
    const acesso = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
    if (!acesso) return dizer({ erro: 'Entre na sua conta.' }, 401);
    const db = createClient(amb.SUPABASE_URL, amb.SUPABASE_ANON_KEY, { ...opcoes, global: { headers: { Authorization: `Bearer ${acesso}` } } });
    if (!(await db.auth.getUser(acesso)).data.user) return dizer({ erro: 'Entre na sua conta.' }, 401);
    const ja = await db.rpc('push_public_key');
    if (ja.data) return dizer({ chave: ja.data });
    const { data, error } = await db.rpc('push_setup', { p_url: amb.SUPABASE_URL, p_key: await novaChave() });
    return error ? dizer({ erro: 'Não foi possível ligar os avisos.' }, 500) : dizer({ chave: data });
  }
  if (typeof corpo?.bilhete !== 'string') return dizer({ erro: 'Pedido inválido.' }, 400);
  const db = createClient(amb.SUPABASE_URL, amb.SUPABASE_ANON_KEY, opcoes);
  const { data, error } = await db.rpc('push_take', { p_ticket: corpo.bilhete });
  if (error) return dizer({ erro: 'Pedido inválido.' }, 403);
  const x = data as Entrega;
  if (!x.chave) return dizer({ ok: true });
  // Mensagem de push tem limite de 4 KB; os textos já saem do banco cortados.
  const texto = JSON.stringify(x.mensagem);
  await Promise.all(x.aparelhos.map(async (a) => {
    try {
      const r = await fetch(a.endereco, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000), body: await cifrar(texto, a.p256dh, a.auth),
        headers: { authorization: await assinar(a.endereco, x.chave!, amb.SUPABASE_URL.startsWith('https:') ? amb.SUPABASE_URL : 'https://exemplo.invalid'), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '3600', urgency: 'high' } });
      if (r.status === 404 || r.status === 410) await db.rpc('push_gone', { p_ticket: corpo.bilhete, p_endpoint: a.endereco });
      else if (!r.ok) console.error('push', r.status);
    } catch (e) { console.error('push', (e as Error).name); }
  }));
  return dizer({ ok: true });
}
