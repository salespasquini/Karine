// Supabase de mentira para testar o app inteiro sem internet: node tests/servidor.mjs [porta]
import { createServer } from 'node:http';
import { banco, como } from './banco.js';
export async function servir(porta = 54399, { email = 'teste@exemplo.com', senha = 'senha-de-teste' } = {}) {
  const db = await banco(), { rows: [{ id: uid }] } = await db.query('insert into auth.users (email) values ($1) returning id', [email]), arq = new Map(), usuario = { id: uid, aud: 'authenticated', role: 'authenticated', email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }, b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const sessao = () => { const exp = Math.floor(Date.now() / 1000) + 3600; return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', exp })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: usuario }; }, ctl = { fora: false, db, arq, uid, log: [] };
  const s = createServer(async (q, r) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }, manda = (c, o) => { r.writeHead(c, { ...cors, 'content-type': 'application/json' }); r.end(o === undefined ? '' : JSON.stringify(o)); };
    if (q.method === 'OPTIONS') return manda(200); if (ctl.fora) return q.destroy();
    const u = new URL(q.url, 'http://x'), bs = []; for await (const c of q) bs.push(c); const corpo = Buffer.concat(bs), dono = q.headers.authorization?.split('.').length === 3 ? uid : null, P = u.pathname;
    try {
      if (P === '/auth/v1/settings') return manda(200, {}); if (P === '/auth/v1/token') { const j = JSON.parse(corpo); return j.refresh_token || (j.email === email && j.password === senha) ? manda(200, sessao()) : manda(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }); }
      if (P === '/auth/v1/user') return manda(200, usuario); if (P === '/auth/v1/logout') return manda(204);
      if (P.startsWith('/functions/')) return manda(503, { erro: 'A IA avançada ainda não foi configurada.' });
      if (P.startsWith('/storage/v1/object')) {
        const c = decodeURIComponent(P.slice('/storage/v1/object'.length + 1)).replace(/^closet\/?/, '');
        if (q.method === 'GET') { const f = arq.get(c), v = await como(db, dono, (t) => t.query('select 1 from storage.objects where name=$1', [c])); if (!f || !v.rows.length) return manda(404, { message: 'not found' }); r.writeHead(200, { ...cors, 'content-type': f.t }); return r.end(f.b); }
        if (q.method === 'DELETE') { for (const n of JSON.parse(corpo).prefixes) { await como(db, dono, (t) => t.query('delete from storage.objects where name=$1', [n])); arq.delete(n); } return manda(200, []); }
        const f = [...(await new Response(corpo, { headers: { 'content-type': q.headers['content-type'] } }).formData()).values()].find((x) => typeof x !== 'string'); await como(db, dono, (t) => t.query("insert into storage.objects (bucket_id, name) values ('closet', $1) on conflict (bucket_id, name) do update set name = excluded.name", [c])); arq.set(c, { t: f.type, b: Buffer.from(await f.arrayBuffer()) }); return manda(200, { Key: c });
      }
      const t = P.match(/^\/rest\/v1\/(\w+)$/)?.[1]; if (!t) return manda(404, {}); const eq = [...u.searchParams].filter(([, v]) => v.startsWith('eq.')), W = eq.length ? ' where ' + eq.map(([k], i) => `"${k}"::text=$${i + 1}`).join(' and ') : '', V = eq.map(([, v]) => v.slice(3)), um = q.headers.accept?.includes('pgrst.object');
      const linhas = await como(db, dono, async (x) => {
        if (q.method === 'GET') { const o = (u.searchParams.get('order') || '').split(',').filter(Boolean).map((y) => y.replace('.', ' ')).join(','); return (await x.query(`select to_jsonb(z) j from (select * from public.${t}${W}${o ? ' order by ' + o : ''} limit ${+u.searchParams.get('limit') || 1000} offset ${+u.searchParams.get('offset') || 0}) z`, V)).rows; }
        if (q.method === 'DELETE') return (await x.query(`delete from public.${t}${W} returning to_jsonb(${t}) j`, V)).rows;
        const j = JSON.parse(corpo), L = Array.isArray(j) ? j : [j], C = [...new Set(L.flatMap(Object.keys))].map((c) => `"${c}"`);
        if (q.method === 'PATCH') return (await x.query(`update public.${t} set (${C}) = row(${C.map((c) => 'n.' + c)}) from (select * from jsonb_populate_record(null::public.${t}, $${V.length + 1}::jsonb)) n where ${eq.map(([k], i) => `${t}."${k}"::text=$${i + 1}`).join(' and ')} returning to_jsonb(${t}) j`, [...V, JSON.stringify(j)])).rows;
        const pk = t === 'perfil' ? 'user_id' : 'id', M = q.headers.prefer?.includes('merge-duplicates') ? ` on conflict (${pk}) do update set ${C.map((c) => `${c}=excluded.${c}`)}` : ''; return (await x.query(`insert into public.${t} (${C}) select ${C} from jsonb_populate_recordset(null::public.${t}, $1::jsonb)${M} returning to_jsonb(${t}) j`, [JSON.stringify(L)])).rows;
      }); const L = linhas.map((x) => x.j); return manda(q.method === 'POST' ? 201 : 200, um ? L[0] : L);
    } catch (e) { ctl.log.push(`${q.method} ${P}: ${e.message}`); manda(e.code === '42P01' ? 404 : 400, { code: e.code, message: e.message }); }
  }); await new Promise((ok) => s.listen(porta, ok)); ctl.fechar = () => s.close(); return ctl;
}
if (process.argv[1]?.endsWith('servidor.mjs')) { await servir(+process.argv[2] || 54399); console.log('Supabase de teste no ar. Conta: teste@exemplo.com / senha-de-teste'); }
