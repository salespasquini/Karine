// Porta única da pilha local, no papel do gateway do Supabase, e caixa de e-mail de teste em /__mail.
import http from 'node:http';
import net from 'node:net';

const porta = Number(process.argv[2]);
const rotas = [
  ['/auth/v1', porta + 2, ''],
  ['/rest/v1', porta + 3, ''],
  ['/realtime/v1', porta + 4, '/socket'],
  ['/storage/v1', porta + 5, ''],
  ['/functions/v1', porta + 6, ''],
];
const emails = [];
const destino = (url) => {
  const r = rotas.find(([p]) => url.startsWith(p));
  return r && { port: r[1], path: r[2] + (url.slice(r[0].length) || '/') };
};
const cabecalhos = (req) => {
  const h = { ...req.headers, host: 'realtime-dev.localhost' };
  if (!h.authorization && h.apikey) h.authorization = `Bearer ${h.apikey}`;
  return h;
};
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, prefer, x-upsert, cache-control, accept-profile, content-profile, x-supabase-api-version', 'access-control-allow-methods': '*' };

const srv = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  if (req.url === '/__mail') return res.writeHead(200, cors).end(JSON.stringify(emails));
  const d = destino(req.url);
  if (!d) return res.writeHead(404).end();
  const p = http.request({ host: '127.0.0.1', ...d, method: req.method, headers: cabecalhos(req) }, (r) => {
    res.writeHead(r.statusCode, { ...r.headers, ...cors });
    r.pipe(res);
  });
  p.on('error', () => res.writeHead(502, cors).end());
  req.pipe(p);
});
srv.on('upgrade', (req, sock, head) => {
  const d = destino(req.url);
  if (!d) return sock.destroy();
  const up = net.connect(d.port, '127.0.0.1', () => {
    up.write(`GET ${d.path} HTTP/1.1\r\n${Object.entries(cabecalhos(req)).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`);
    up.write(head); up.pipe(sock); sock.pipe(up);
  });
  up.on('error', () => sock.destroy()); sock.on('error', () => up.destroy());
});
srv.listen(porta, '127.0.0.1');
// As funções rodam em contêiner e chegam aqui pela rede do Docker.
http.createServer((req, res) => srv.emit('request', req, res)).listen(porta + 8, '0.0.0.0');

net.createServer((s) => {
  let dados = false, buf = '';
  s.write('220 teste\r\n');
  s.on('error', () => {});
  s.on('data', (c) => {
    buf += c;
    for (;;) {
      if (dados) {
        const f = buf.indexOf('\r\n.\r\n');
        if (f < 0) return;
        emails.push(buf.slice(0, f)); buf = buf.slice(f + 5); dados = false; s.write('250 ok\r\n');
      }
      const n = buf.indexOf('\r\n');
      if (n < 0) return;
      const l = buf.slice(0, n).toUpperCase(); buf = buf.slice(n + 2);
      if (l === 'DATA') { dados = true; s.write('354 siga\r\n'); }
      else if (l === 'QUIT') { s.end('221 tchau\r\n'); return; }
      else s.write('250 ok\r\n');
    }
  });
}).listen(porta + 1, '0.0.0.0');
