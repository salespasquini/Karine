// Prova o programa instalado: conecta a um LifeOS de mentira, responde um pedido de verdade, não abre duas vezes e para quando pedem.
// Uso: node provar.mjs <pasta do programa instalado>. Não faz parte do que a pessoa usa.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

const pasta = process.argv[2];
const P = JSON.parse(readFileSync(join(pasta, 'pedido.json'), 'utf8'));
const codigo = `lifeos_${'ab'.repeat(32)}`;
let fila = null; let valido = true; const feitos = [];
const srv = createServer(async (req, res) => {
  let t = ''; for await (const x of req) t += x;
  const c = JSON.parse(t);
  const dar = (s, v) => res.writeHead(s, { 'content-type': 'application/json' }).end(JSON.stringify(v));
  if (req.headers.apikey !== 'publica' || c.p_token !== codigo || !valido) return dar(400, { code: 'P0001', message: 'Código não reconhecido.' });
  if (req.url.endsWith('home_finish')) { feitos.push(c); return dar(200, true); }
  const j = fila; fila = null; dar(200, j);
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${srv.address().port}`;
const colar = (c) => `${c}.${btoa(JSON.stringify([url, 'publica']))}`;
const rodar = (arq, ...a) => new Promise((ok) => { const p = spawn(process.execPath, [join(pasta, arq), ...a]); let s = ''; p.stdout.on('data', (d) => { s += d; }); p.stderr.on('data', (d) => { s += d; }); p.on('close', (n) => ok({ n, s })); });
const ate = async (f, ms) => { for (const z = Date.now() + ms; Date.now() < z;) { if (f()) return; await new Promise((ok) => setTimeout(ok, 200)); } throw new Error('demorou demais'); };

assert.equal((await rodar('conectar.mjs', 'qualquer coisa')).n, 1);
assert.equal((await rodar('conectar.mjs', colar(`lifeos_${'00'.repeat(32)}`))).n, 1, 'código errado foi aceito');
const x = await rodar('conectar.mjs', colar(codigo));
assert.equal(x.n, 0, x.s);
const ia = rodar('ligar.mjs', ...process.argv.slice(3));
fila = { id: 'a1', pedido: { sistema: P.sistema, esquema: P.esquema, mensagem: 'acabou o leite', limite: 200 } };
await ate(() => feitos.length, 180_000);
assert.equal(feitos[0].p_id, 'a1');
assert.equal(JSON.parse(feitos[0].p_result).pedidos[0].acao, 'compras', feitos[0].p_result);
assert.match((await rodar('ligar.mjs')).s, /Já está ligado/);
await rodar('parar.mjs');
const fim = await ia;
assert.match(fim.s, /Desligada/, `saiu com ${fim.n}: ${fim.s}`); assert.ok(!fim.s.includes('leite'), 'mostrou o texto do pedido');
valido = false;
assert.match((await rodar('ligar.mjs', ...process.argv.slice(3))).s, /não reconhece mais/);
srv.close();
console.log('Conectar, responder, não duplicar, parar e recusar código antigo: certo.');
