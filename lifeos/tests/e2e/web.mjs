// A versão da Tela de Início como ela é publicada: na subpasta do GitHub Pages, sem nenhum dado do banco dentro.
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { readFileSync, rmSync, mkdtempSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const raiz = join(import.meta.dirname, '../..');
const env = JSON.parse(readFileSync(join(raiz, '.stack/env.json'), 'utf8'));
assert(env.url.startsWith('http://127.0.0.1:'), 'só roda na pilha local');
const admin = createClient(env.url, env.service, { auth: { persistSession: false } });
for (const u of (await admin.auth.admin.listUsers()).data.users) await admin.auth.admin.deleteUser(u.id);

const pasta = process.env.LIFEOS_WEB ?? mkdtempSync(join(tmpdir(), 'lifeos-web-teste-'));
if (!process.env.LIFEOS_WEB) execFileSync('node', ['scripts/web.mjs', '--em', pasta], { cwd: raiz, stdio: 'inherit' });
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// Como o GitHub Pages: o que não existe como arquivo é 404.
const srv = http.createServer((q, r) => {
  const c = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  let f = join(pasta, c.replace(/^\/Karine\/lifeos/, ''));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!c.startsWith('/Karine/lifeos') || !existsSync(f)) return void r.writeHead(404).end();
  r.writeHead(200, { 'content-type': tipos[extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((ok) => srv.once('listening', ok));
const origem = `http://127.0.0.1:${srv.address().port}`;
const base = `${origem}/Karine/lifeos/`;
const { chromium } = createRequire(import.meta.url)('playwright');
const nav = await chromium.launch();
const erros = [];
const abrir = async () => { const c = await nav.newContext({ viewport: { width: 393, height: 852 }, locale: 'pt-BR', permissions: ['notifications'] }); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => erros.push(e.message)); return p; };
const campo = (p, n) => p.getByRole('textbox', { name: n }).filter({ visible: true }).last();
const botao = (p, n) => p.getByRole('button', { name: n, exact: true }).filter({ visible: true }).last();
const passo = async (n, f) => { await f(); console.log(`✓ ${n}`); };
let k; let b; let convite;
try {
  k = await abrir();
  await passo('primeira abertura pede o banco, recusa a chave secreta e conecta', async () => {
    await k.goto(base);
    await campo(k, 'Endereço do projeto').fill(env.url);
    await campo(k, 'Chave pública').fill(env.service);
    await botao(k, 'Conectar').click();
    await k.getByText(/chave secreta/).waitFor();
    await campo(k, 'Chave pública').fill(env.anon);
    await botao(k, 'Conectar').click();
    await botao(k, 'Criar conta').click();
    await campo(k, /^Nome|Como/).fill('Karine');
    await campo(k, 'E-mail').fill('karine@exemplo.com');
    await campo(k, /^Senha/).fill('primeira-senha-1');
    await botao(k, 'Criar conta').click();
    await k.getByText(/, Karine$/).waitFor();
  });
  await passo('instalável, em português, e abre sem internet', async () => {
    const m = await k.evaluate(async () => { await navigator.serviceWorker.ready; return (await fetch(document.querySelector('link[rel=manifest]').href)).json(); });
    assert.equal(m.start_url, '/Karine/lifeos/'); assert.equal(m.display, 'standalone');
    assert.equal(await k.evaluate(() => document.documentElement.lang), 'pt-BR');
    await k.reload();
    await k.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await k.context().setOffline(true);
    await k.reload();
    await k.getByText(/Sem conexão/).first().waitFor();
    await k.context().setOffline(false);
    await k.reload();
    await k.getByText(/, Karine$/).waitFor();
    assert.deepEqual(await k.evaluate(async () => (await Promise.all((await caches.keys()).map(async (n) => (await (await caches.open(n)).keys()).map((r) => r.url)))).flat().filter((u) => !u.includes('/Karine/lifeos/'))), [], 'dados pessoais no cache');
  });
  await passo('o convite leva o endereço do banco e o par só cola a mensagem', async () => {
    await k.context().grantPermissions(['clipboard-read', 'clipboard-write', 'notifications']);
    await k.goto(`${base}espaco`);
    await botao(k, 'Criar espaço').click();
    await campo(k, 'E-mail da pessoa').fill('bruno@exemplo.com');
    await botao(k, 'Gerar convite').click();
    await k.evaluate(() => { navigator.share = undefined; });
    await botao(k, 'Enviar convite').click();
    await botao(k, 'Convite copiado').waitFor();
    convite = await k.evaluate(() => navigator.clipboard.readText());
    b = await abrir();
    await b.goto(base);
    await campo(b, 'Endereço do projeto').fill(convite);
    assert.equal(await campo(b, 'Endereço do projeto').inputValue(), env.url);
    await botao(b, 'Conectar').click();
    await botao(b, 'Criar conta').waitFor();
  });
  await passo('tocar no aviso abre o registro certo', async () => {
    const id = await k.evaluate(async ([url, anon]) => {
      const s = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((x) => x.endsWith('-auth-token'))));
      const r = await fetch(`${url}/rest/v1/tasks`, { method: 'POST', headers: { apikey: anon, authorization: `Bearer ${s.access_token}`, 'content-type': 'application/json', prefer: 'return=representation' }, body: JSON.stringify({ title: 'Buscar o bolo' }) });
      return (await r.json())[0].id;
    }, [env.url, env.anon]);
    await k.goto(`${base}?aviso=tasks:${id}`);
    await k.waitForURL(new RegExp(`/Karine/lifeos/tarefas/${id}`));
    await k.waitForFunction(() => [...document.querySelectorAll('input,textarea')].some((x) => x.value === 'Buscar o bolo') || document.body.innerText.includes('Buscar o bolo'));
  });
  await passo('o push que chega vira aviso, mesmo se vier ilegível', async () => {
    // O navegador de teste não desenha notificações; aqui se confere o que o app manda desenhar.
    const sw = k.context().serviceWorkers().find((w) => w.url().includes('/lifeos/sw.js'));
    const l = await sw.evaluate(async () => {
      const vistos = []; self.registration.showNotification = async (t, o) => { vistos.push([t, o.body, o.data]); };
      for (const d of [JSON.stringify({ titulo: 'Bruno criou uma tarefa', corpo: 'Comprar ração', tabela: 'tasks', id: 'x' }), '{']) self.dispatchEvent(new PushEvent('push', { data: d }));
      await new Promise((ok) => setTimeout(ok, 50));
      return vistos;
    });
    assert.deepEqual(l, [['Bruno criou uma tarefa', 'Comprar ração', 'tasks:x'], ['LifeOS', '', null]]);
  });
  await passo('a volta do Google cai na tela certa e não aceita código forjado', async () => {
    const r = await fetch(`${env.url}/functions/v1/google?code=x&state=abc.w`, { redirect: 'manual' });
    assert.equal(r.headers.get('location'), 'https://salespasquini.github.io/Karine/lifeos/google?code=x&state=abc.w');
    assert.match((await fetch(`${env.url}/functions/v1/google?code=x&state=abc`, { redirect: 'manual' })).headers.get('location'), /^lifeos:/);
    await k.goto(`${base}google?code=x&state=abc.w`);
    await k.getByText('Este pedido de ligação venceu. Comece de novo.').waitFor();
    assert.equal(new URL(k.url()).search, '');
  });
  await passo('recupera a senha colando o link, sem sair do app', async () => {
    await campo(b, 'E-mail').waitFor();
    await botao(b, 'Esqueci minha senha').click();
    // A tela de entrar também tem um campo E-mail; espera a troca.
    await b.getByText('Recuperar senha', { exact: true }).waitFor();
    await campo(b, 'E-mail').fill('karine@exemplo.com');
    await botao(b, 'Enviar link').click();
    await campo(b, 'Link do e-mail').waitFor();
    const texto = (await (await fetch(`${env.url}/__mail`)).json()).at(-1).replace(/=\r?\n/g, '').replace(/=3D/g, '=').replace(/&amp;/g, '&');
    await campo(b, 'Link do e-mail').fill(texto.match(/http:\/\/127\.0\.0\.1:\d+\/auth\/v1\/verify\?[^"\s)]+/)[0]);
    await botao(b, 'Continuar').click();
    await campo(b, /^Nova senha/).fill('segunda-senha-2');
    await botao(b, 'Salvar senha').click();
    await b.getByText(/, Karine$/).waitFor();
  });
  assert.deepEqual(erros, []);
  console.log('Versão da Tela de Início: completa, sem erros de execução.');
} catch (e) {
  for (const [n, p] of [['k', k], ['b', b]]) if (p) await p.screenshot({ path: join(raiz, `test-output/falha-web-${n}.png`) }).catch(() => {});
  console.error(erros); throw e;
} finally { await nav.close(); srv.close(); if (!process.env.LIFEOS_WEB) rmSync(pasta, { recursive: true, force: true }); }
