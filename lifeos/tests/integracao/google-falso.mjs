// Faz o papel do Google e do push da Expo nos testes. Imita o que a função usa; não prova nada sobre o serviço real.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

const abrir = (porta, f) => new Promise((ok, erro) => {
  const srv = createServer(async (req, res) => {
    const partes = [];
    for await (const c of req) partes.push(c);
    const cru = Buffer.concat(partes);
    const [status, d] = f(req, new URL(req.url, 'http://x'), cru.toString(), cru);
    res.writeHead(status, { 'content-type': 'application/json' }).end(d === undefined ? '' : JSON.stringify(d));
  });
  srv.once('error', erro);
  srv.listen(porta, '0.0.0.0', () => ok(() => new Promise((fim) => { srv.closeAllConnections(); srv.close(fim); })));
});

export async function abrirGoogle() {
  const g = {
    eventos: new Map(), pedidos: [], codigos: new Map(), valido: true, soLeitura: new Set(), negadas: new Set(), falhar: 0, n: 0,
    /** Alguém mexeu pelo site do Google. */
    por(e, agenda = 'primary') { const k = agenda === 'primary' ? e.id : `${agenda}/${e.id}`; const x = { status: 'confirmed', ...g.eventos.get(k), ...e, agenda, etag: `"${++g.n}"` }; g.eventos.set(k, x); return x; },
    /** O aceite na tela do Google: devolve o que ele mandaria de volta. */
    aceitar(url) { const p = new URL(url).searchParams; const code = `c${++g.n}`; g.codigos.set(code, { desafio: p.get('code_challenge'), volta: p.get('redirect_uri') }); return { code, state: p.get('state') }; },
    limpar() { g.eventos.clear(); g.pedidos.length = 0; g.codigos.clear(); g.valido = true; g.soLeitura.clear(); g.negadas.clear(); g.falhar = 0; },
    escritas: () => g.pedidos.filter((p) => p.caminho.startsWith('/calendar') && p.metodo !== 'GET'),
  };
  g.fechar = await abrir(54430, (req, url, corpo) => {
    g.pedidos.push({ metodo: req.method, caminho: url.pathname, corpo, busca: url.search });
    if (url.pathname === '/revoke') { g.valido = false; return [200, {}]; }
    if (url.pathname === '/token') {
      const p = new URLSearchParams(corpo);
      if (p.get('client_secret') !== 'segredo-de-teste') return [401, { error: 'invalid_client' }];
      if (p.get('grant_type') === 'refresh_token') return g.valido && p.get('refresh_token') === 'renovar-123' ? [200, { access_token: 'acesso' }] : [400, { error: 'invalid_grant' }];
      const c = g.codigos.get(p.get('code'));
      g.codigos.delete(p.get('code'));
      const ok = c && c.volta === p.get('redirect_uri') && createHash('sha256').update(p.get('code_verifier') ?? '').digest('base64url') === c.desafio;
      return ok ? [200, { access_token: 'acesso', refresh_token: 'renovar-123', scope: 'https://www.googleapis.com/auth/calendar.events' }] : [400, { error: 'invalid_grant' }];
    }
    if (req.headers.authorization !== 'Bearer acesso') return [401, { error: { errors: [{ reason: 'authError' }] } }];
    if (g.falhar > 0) { g.falhar--; return [503, {}]; }
    const agenda = decodeURIComponent(/calendars\/([^/]+)\/events/.exec(url.pathname)?.[1] ?? '');
    if (g.negadas.has(agenda)) return [404, { error: { errors: [{ reason: 'notFound' }] } }];
    const nu = decodeURIComponent(url.pathname.split('/events')[1]?.slice(1) ?? '');
    const id = agenda === 'primary' ? nu : `${agenda}/${nu}`;
    const d = corpo ? JSON.parse(corpo) : null;
    if (req.method === 'GET') {
      // Páginas de dois, para a função precisar juntar.
      const l = [...g.eventos.values()].filter((e) => e.agenda === agenda && e.status !== 'cancelled' && !e.recurrence?.length);
      const i = Number(url.searchParams.get('pageToken') ?? 0);
      return [200, { items: l.slice(i, i + 2), ...(i + 2 < l.length ? { nextPageToken: String(i + 2) } : {}) }];
    }
    if (req.method === 'POST') return g.eventos.has(d.id) ? [409, { error: { errors: [{ reason: 'duplicate' }] } }] : [200, g.por(d, agenda)];
    if (!g.eventos.has(id)) return [404, { error: { errors: [{ reason: 'notFound' }] } }];
    if (g.soLeitura.has(id)) return [403, { error: { errors: [{ reason: 'forbidden' }] } }];
    if (req.method === 'DELETE') { g.eventos.delete(id); return [204]; }
    return [200, g.por({ id: nu, ...d }, agenda)];
  });
  return g;
}

export async function abrirPush() {
  const p = { recebidos: [], web: [], vencidos: new Set() };
  p.fechar = await abrir(54431, (req, url, corpo, cru) => {
    if (url.pathname.startsWith('/web/')) { p.web.push({ caminho: url.pathname, corpo: cru, cabecalhos: req.headers }); return [p.vencidos.has(url.pathname) ? 410 : 201, {}]; }
    p.recebidos.push(...JSON.parse(corpo)); return [200, { data: [] }];
  });
  return p;
}
