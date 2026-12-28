// Compila o app para o navegador e abre “aparelhos” em tamanho de iPhone, contra a pilha local.
// Requer: npm run stack:up e Playwright com Chromium.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const { chromium } = createRequire(import.meta.url)('playwright');
export const raiz = fileURLToPath(new URL('../..', import.meta.url));
export const saida = join(raiz, 'test-output');
mkdirSync(saida, { recursive: true });
export const env = JSON.parse(readFileSync(join(raiz, '.stack/env.json'), 'utf8'));
assert(env.url.startsWith('http://127.0.0.1:'), 'só roda na pilha local');

// LIFEOS_REUSAR=1 pula a compilação quando ela já é a do código atual.
if (!process.env.LIFEOS_REUSAR) execFileSync('npx', ['expo', 'export', '-p', 'web', '--clear', '--output-dir', join(saida, 'web')], {
  cwd: raiz, stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, EXPO_OFFLINE: '1', EXPO_PUBLIC_SUPABASE_URL: env.url, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: env.anon },
});
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  let f = join(saida, 'web', decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!existsSync(f) || statSync(f).isDirectory()) f = join(saida, 'web/index.html');
  r.writeHead(200, { 'content-type': tipos[extname(f)] ?? 'application/octet-stream' });
  createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((ok) => srv.once('listening', ok));
export const base = `http://127.0.0.1:${srv.address().port}`;

export const admin = createClient(env.url, env.service, { auth: { persistSession: false } });
for (const u of (await admin.auth.admin.listUsers()).data.users) await admin.auth.admin.deleteUser(u.id);

const navegador = await chromium.launch();
export const problemas = [];
// Aceita ou recusa a próxima caixa de confirmação e confere o texto dela.
export const responder = (p, texto, aceitar = true) => p.once('dialog', (d) => {
  if (!texto.test(d.message())) problemas.push(`confirmação inesperada: ${d.message()}`);
  void (aceitar ? d.accept() : d.dismiss());
});
export const ver = (p, texto) => p.getByText(texto).filter({ visible: true }).first().waitFor();
export async function aparelho(hora) {
  const c = await navegador.newContext({ viewport: { width: 393, height: 852 }, locale: 'pt-BR', deviceScaleFactor: 2 });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  if (hora) await p.clock.setFixedTime(new Date(hora));
  p.on('pageerror', (e) => problemas.push(e.message));
  await p.goto(base);
  return p;
}
export const foto = (p, nome) => p.screenshot({ path: join(saida, `${nome}.png`), animations: 'disabled' });
export const botao = (p, nome) => p.getByRole('button', { name: nome, exact: true });
// O Stack mantém a tela anterior montada; "visible" escolhe a da frente.
export const campo = (p, nome) => p.getByRole('textbox', { name: nome, exact: typeof nome === 'string' }).filter({ visible: true }).last();
export const passo = async (nome, f) => { await f(); console.log(`✓ ${nome}`); };
export const aba = (p, nome) => p.getByRole('tab', { name: nome }).click();
export const item = (p, re) => p.getByRole('button', { name: re }).filter({ visible: true }).first();
export const radio = (p, nome) => p.getByRole('radio', { name: nome, exact: true }).filter({ visible: true }).last();
export const caixa = (p, nome) => p.getByRole('checkbox', { name: nome, exact: true }).filter({ visible: true }).first();

/** Roda um roteiro; em caso de falha, fotografa os aparelhos abertos. */
export async function roteiro(nome, aparelhos, f) {
  try {
    await f();
    assert.deepEqual(problemas, []);
    console.log(`${nome}: completo, sem erros de execução.`);
  } catch (e) {
    for (const [n, p] of Object.entries(aparelhos())) if (p) await foto(p, `falha-${n}`).catch(() => {});
    console.error(problemas);
    throw e;
  } finally {
    await navegador.close();
    srv.close();
  }
}
