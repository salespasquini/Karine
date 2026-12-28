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
// Aceita ou recusa a próxima caixa de confirmação e confere o texto dela.
const responder = (p, texto, aceitar = true) => p.once('dialog', (d) => {
  if (!texto.test(d.message())) problemas.push(`confirmação inesperada: ${d.message()}`);
  void (aceitar ? d.accept() : d.dismiss());
});
const ver = (p, texto) => p.getByText(texto).filter({ visible: true }).first().waitFor();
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
    await k.getByRole('button', { name: /^Nosso Espaço\. Criar/ }).click();
    await botao(k, 'Criar espaço').click();
    await campo(k, 'E-mail da pessoa').fill('bruno@exemplo.com');
    await botao(k, 'Gerar convite').click();
    codigo = (await k.getByText(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/).innerText()).trim();
    await foto(k, '7-convite');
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
  await passo('Bruno aceita o convite e Karine vê na hora', async () => {
    await b.getByRole('button', { name: /^Você tem um convite/ }).click();
    await ver(b, 'Karine Teste convidou você para Nosso Espaço');
    await foto(b, '8-aceitar');
    await botao(b, 'Aceitar convite').click();
    await ver(b, 'Karine Teste');
    await ver(k, 'Bruno');
    await k.getByText('Convite aberto').waitFor({ state: 'detached' });
    await botao(b, 'Voltar').click();
    await botao(k, 'Voltar').click();
    await k.getByRole('tab', { name: 'Início' }).click();
  });
  await passo('anotação privada não chega ao outro; compartilhada chega sem recarregar', async () => {
    await k.getByRole('radio', { name: 'Minha área' }).filter({ visible: true }).click();
    await botao(k, 'Nova anotação').click();
    await campo(k, 'Título').fill('Presente do Bruno');
    await botao(k, 'Salvar').click();
    await ver(k, 'Presente do Bruno');
    await ver(b, 'Nada compartilhado ainda.');
    await k.getByRole('radio', { name: 'Nosso Espaço' }).filter({ visible: true }).click();
    await botao(k, 'Nova anotação').click();
    await campo(k, 'Título').fill('Lista da viagem');
    await campo(k, 'Texto').fill('Passaportes');
    await k.getByRole('radio', { name: 'Bruno' }).click();
    await botao(k, 'Salvar').click();
    await b.getByRole('button', { name: /^Lista da viagem/ }).waitFor();
    await ver(b, 'Karine Teste criou “Lista da viagem”');
    assert.equal(await b.getByText('Presente do Bruno').count(), 0);
  });
  await passo('autoria, histórico e aviso de edição simultânea', async () => {
    await b.getByRole('button', { name: /^Lista da viagem/ }).click();
    await ver(b, 'Criado por Karine Teste. Responsável: Bruno.');
    await k.getByRole('button', { name: /^Lista da viagem/ }).click();
    await campo(k, 'Texto').fill('Passaportes e adaptador');
    await campo(b, 'Texto').fill('Passaportes e remédios');
    await botao(b, 'Salvar').click();
    await ver(k, 'Bruno alterou esta anotação enquanto você escrevia.');
    await botao(k, 'Salvar').click();
    await ver(k, /mudou em outro aparelho/);
    await foto(k, '9-conflito');
    responder(k, /Trocar pela versão atual/);
    await botao(k, 'Ver a versão atual').click();
    await k.waitForFunction(() => [...document.querySelectorAll('textarea')].some((t) => t.value === 'Passaportes e remédios'));
    await ver(k, 'Criado por Karine Teste. Última alteração por Bruno. Responsável: Bruno.');
    await ver(k, 'Bruno alterou o texto de “Lista da viagem”');
    await botao(k, 'Voltar').click();
  });
  await passo('compartilhar pede confirmação; tornar privado some para o outro', async () => {
    await k.getByRole('radio', { name: 'Minha área' }).filter({ visible: true }).click();
    await k.getByRole('button', { name: /^Presente do Bruno/ }).click();
    await k.getByRole('radio', { name: 'Nós dois' }).click();
    responder(k, /Bruno vai poder ver/, false);
    await botao(k, 'Salvar').click();
    await k.waitForTimeout(500);
    const { data } = await admin.from('notes').select('visibility').eq('title', 'Presente do Bruno').single();
    assert.equal(data.visibility, 'private');
    responder(k, /Descartar/);
    await botao(k, 'Voltar').click();
    await k.getByRole('radio', { name: 'Nosso Espaço' }).filter({ visible: true }).click();
    await foto(k, '10-nossa');
    await k.getByRole('button', { name: /^Lista da viagem/ }).click();
    await b.getByRole('button', { name: /^Lista da viagem/ }).click();
    await ver(b, /Só Karine Teste pode tornar privado/);
    await k.getByRole('radio', { name: 'Só eu' }).click();
    await botao(k, 'Salvar').click();
    await ver(b, 'Não está mais aqui');
    await botao(b, 'Voltar').click();
    await ver(b, 'Nada compartilhado ainda.');
  });
  await passo('foto de perfil sobe e o outro vê', async () => {
    await k.getByRole('tab', { name: 'Perfil' }).click();
    const escolha = k.waitForEvent('filechooser');
    await botao(k, 'Escolher foto').click();
    await (await escolha).setFiles(join(raiz, 'assets/images/icon.png'));
    await botao(k, 'Trocar foto').waitFor();
    await k.locator('[data-testid^=foto-] img').filter({ visible: true }).first().waitFor();
    await b.getByRole('button', { name: /^Nosso Espaço\. Bruno e/ }).click();
    await b.locator('[data-testid^=foto-] img').filter({ visible: true }).first().waitFor();
    await foto(b, '11-espaco');
    await botao(b, 'Voltar').click();
  });
  await passo('exportação traz o que a pessoa vê', async () => {
    const baixa = k.waitForEvent('download');
    await botao(k, 'Exportar meus dados').click();
    const dados = JSON.parse(readFileSync(await (await baixa).path(), 'utf8'));
    assert.deepEqual(dados.registros.notes.map((n) => n.title).sort(), ['Lista da viagem', 'Presente do Bruno']);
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
  await passo('Bruno sai do espaço e depois exclui a conta', async () => {
    await b.getByRole('tab', { name: 'Perfil' }).click();
    await b.getByRole('button', { name: /^Nosso Espaço\. Com/ }).click();
    responder(b, /fica com Karine/);
    await botao(b, 'Sair do espaço').click();
    await botao(b, 'Criar espaço').waitFor();
    await botao(b, 'Voltar').click();
    await botao(b, 'Excluir conta').click();
    await campo(b, 'Sua senha').fill('senha-errada-9');
    responder(b, /definitivo/);
    await botao(b, 'Excluir minha conta').click();
    await ver(b, 'E-mail ou senha incorretos.');
    await campo(b, 'Sua senha').fill('senha-do-bruno-1');
    responder(b, /definitivo/);
    await botao(b, 'Excluir minha conta').click();
    await botao(b, 'Entrar').waitFor();
    assert.equal((await admin.auth.admin.listUsers()).data.users.length, 1);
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
