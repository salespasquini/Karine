// Percorre o app de verdade no navegador, em tamanho de iPhone, contra a pilha local.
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
const raiz = fileURLToPath(new URL('../..', import.meta.url));
const saida = join(raiz, 'test-output');
mkdirSync(saida, { recursive: true });
const env = JSON.parse(readFileSync(join(raiz, '.stack/env.json'), 'utf8'));
assert(env.url.startsWith('http://127.0.0.1:'), 'só roda na pilha local');

execFileSync('npx', ['expo', 'export', '-p', 'web', '--clear', '--output-dir', join(saida, 'web')], {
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
const base = `http://127.0.0.1:${srv.address().port}`;

const admin = createClient(env.url, env.service, { auth: { persistSession: false } });
for (const u of (await admin.auth.admin.listUsers()).data.users) await admin.auth.admin.deleteUser(u.id);

const navegador = await chromium.launch();
const problemas = [];
async function aparelho(hora) {
  const c = await navegador.newContext({ viewport: { width: 393, height: 852 }, locale: 'pt-BR', deviceScaleFactor: 2 });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  if (hora) await p.clock.setFixedTime(new Date(hora));
  p.on('pageerror', (e) => problemas.push(e.message));
  await p.goto(base);
  return p;
}
const foto = (p, nome) => p.screenshot({ path: join(saida, `${nome}.png`), animations: 'disabled' });
const botao = (p, nome) => p.getByRole('button', { name: nome, exact: true });
// O Stack mantém a tela anterior montada; "visible" escolhe a da frente.
const campo = (p, nome) => p.getByLabel(nome).filter({ visible: true }).last();
const passo = async (nome, f) => { await f(); console.log(`✓ ${nome}`); };
let k, b, codigo;
const senha = 'senha-da-karine-1';

try {
  await passo('entrada valida os campos', async () => {
    k = await aparelho();
    await botao(k, 'Entrar').click();
    await k.getByText('Digite um e-mail válido.').waitFor();
    await foto(k, '1-entrar');
  });
  await passo('primeira conta é criada sem convite', async () => {
    await botao(k, 'Criar conta').click();
    await campo(k, 'Como quer ser chamado(a)').fill('Karine');
    assert.equal(await k.getByLabel('Código do convite').count(), 0);
    await campo(k, 'E-mail').fill('karine@exemplo.com');
    await campo(k, /^Senha/).fill(senha);
    await foto(k, '2-criar-conta');
    await botao(k, 'Criar conta').last().click();
    await k.getByText(/, Karine$/).waitFor();
    await foto(k, '3-inicio');
  });
  await passo('as cinco abas abrem', async () => {
    for (const [aba, texto] of [['Agenda', 'Em construção'], ['Assistente', 'Lia'], ['Organização', 'Financeiro'], ['Perfil', 'karine@exemplo.com']]) {
      await k.getByRole('tab', { name: aba }).click();
      await k.getByText(texto, { exact: true }).filter({ visible: true }).first().waitFor();
      if (aba === 'Organização') await foto(k, '4-organizacao');
    }
  });
  await passo('perfil salva no banco e sobrevive a recarregar', async () => {
    await campo(k, 'Seu nome').fill('Karine Teste');
    await campo(k, 'Nome da assistente').fill('Aurora');
    await botao(k, 'Salvar nomes').click();
    await botao(k, 'Salvar nomes').waitFor({ state: 'detached' });
    await foto(k, '5-perfil');
    await k.getByRole('radio', { name: 'Rosa queimado' }).click();
    await k.getByRole('radio', { name: 'Escuro' }).click();
    await k.locator('[role=radio][aria-checked=true]', { hasText: 'Escuro' }).waitFor();
    await foto(k, '6-perfil-escuro');
    await k.reload();
    await k.locator('[role=radio][aria-checked=true]', { hasText: 'Escuro' }).waitFor();
    assert.equal(await campo(k, 'Seu nome').inputValue(), 'Karine Teste');
    assert.equal(await campo(k, 'Nome da assistente').inputValue(), 'Aurora');
    const { data } = await admin.from('profiles').select('display_name, accent').single();
    assert.deepEqual(data, { display_name: 'Karine Teste', accent: 'rosa' });
  });
  await passo('trocar senha exige a atual', async () => {
    await botao(k, 'Trocar senha').click();
    await campo(k, 'Senha atual').fill('errada-errada');
    await campo(k, /^Nova senha/).fill('outra-senha-boa-2');
    await botao(k, 'Salvar senha').click();
    await k.getByText('E-mail ou senha incorretos.').waitFor();
    await campo(k, 'Senha atual').fill(senha);
    await botao(k, 'Salvar senha').click();
    await botao(k, 'Salvar senha').waitFor({ state: 'detached' });
  });
  await passo('segunda conta só entra com convite', async () => {
    const api = createClient(env.url, env.anon, { auth: { persistSession: false } });
    await api.auth.signInWithPassword({ email: 'karine@exemplo.com', password: 'outra-senha-boa-2' });
    await api.rpc('create_household');
    codigo = (await api.rpc('create_invitation', { p_email: 'bruno@exemplo.com' }).single()).data.code;
    b = await aparelho();
    await botao(b, 'Criar conta').click();
    await campo(b, 'Código do convite').fill('ERRADO-1234');
    await campo(b, 'Como quer ser chamado(a)').fill('Bruno');
    await campo(b, 'E-mail que recebeu o convite').fill('bruno@exemplo.com');
    await campo(b, /^Senha/).fill('senha-do-bruno-1');
    await botao(b, 'Criar conta').last().click();
    await b.getByText(/Convite inválido/).waitFor();
    await campo(b, 'Código do convite').fill(codigo);
    await botao(b, 'Criar conta').last().click();
    await b.getByText(/, Bruno$/).waitFor();
  });
  await passo('terceira pessoa vê que o app está completo', async () => {
    const c = await aparelho();
    await botao(c, 'Criar conta').click();
    await c.getByText('As duas contas já existem').waitFor();
    await c.context().close();
  });
  await passo('sair e recuperar a senha pelo link do e-mail', async () => {
    await k.getByRole('tab', { name: 'Perfil' }).click();
    await botao(k, 'Sair da conta').click();
    await botao(k, 'Esqueci minha senha').click();
    await k.getByText('Recuperar senha', { exact: true }).waitFor();
    await campo(k, 'E-mail').fill('karine@exemplo.com');
    await botao(k, 'Enviar link').click();
    await k.getByText(/o link chega em alguns minutos/).waitFor();
    const emails = await (await fetch(`${env.url}/__mail`)).json();
    const texto = emails.at(-1).replace(/=\r?\n/g, '').replace(/=3D/g, '=').replace(/&amp;/g, '&');
    const link = texto.match(/http:\/\/127\.0\.0\.1:\d+\/auth\/v1\/verify\?[^"\s)]+/)[0];
    await k.goto(link);
    await campo(k, /^Nova senha/).fill('terceira-senha-3');
    await botao(k, 'Salvar senha').click();
    await k.getByText(/, Karine$/).waitFor();
    await k.goto(link);
    await k.getByText(/venceu|mesmo iPhone/).waitFor();
  });
  await passo('sem conexão o app avisa e deixa tentar de novo', async () => {
    await b.route(`${env.url}/rest/**`, (r) => r.abort());
    await b.reload();
    await b.getByText('Sem conexão. Tente de novo.').waitFor();
    await b.unroute(`${env.url}/rest/**`);
    await botao(b, 'Tentar de novo').click();
    await b.getByText(/, Bruno$/).waitFor();
  });
  assert.deepEqual(problemas, []);
  console.log('Fluxo completo sem erros de execução.');
} catch (e) {
  for (const [n, p] of [['k', k], ['b', b]]) if (p) await foto(p, `falha-${n}`).catch(() => {});
  console.error(problemas);
  throw e;
} finally {
  await navegador.close();
  srv.close();
}
