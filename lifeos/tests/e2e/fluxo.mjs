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
    for (const [aba, texto] of [['Agenda', 'Nada marcado neste dia.'], ['Assistente', 'Lia'], ['Organização', 'Financeiro'], ['Perfil', 'karine@exemplo.com']]) {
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
  const aba = (p, nome) => p.getByRole('tab', { name: nome }).click();
  const item = (p, re) => p.getByRole('button', { name: re }).filter({ visible: true }).first();
  const radio = (p, nome) => p.getByRole('radio', { name: nome, exact: true }).filter({ visible: true }).last();
  const caixa = (p, nome) => p.getByRole('checkbox', { name: nome, exact: true }).filter({ visible: true }).first();
  const hojeSP = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const maisDias = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

  await passo('compromisso semanal do casal aparece para os dois', async () => {
    await aba(k, 'Agenda');
    await botao(k, 'Novo compromisso').click();
    await campo(k, 'Título').fill('Jantar');
    await k.getByLabel('Hora em que começa').fill('20:00');
    assert.equal(await k.getByLabel('Hora em que termina').inputValue(), '21:00');
    await botao(k, 'Mais opções').click();
    await campo(k, 'Local').fill('Casa da Ana');
    await radio(k, 'Semana').click();
    await radio(k, 'Nós dois').click();
    await foto(k, '12-compromisso');
    await botao(k, 'Salvar').click();
    await item(k, /^Jantar\. 20:00 às 21:00/).waitFor();
    await aba(b, 'Início');
    await b.getByRole('radio', { name: 'Nosso Espaço' }).filter({ visible: true }).click();
    await item(b, /^Jantar\. (Hoje|\w{3}, \d+ \w{3}), 20:00 às 21:00 · Casa da Ana · Bruno e Karine/).waitFor();
  });
  await passo('mudar só um dia não mexe na série', async () => {
    await aba(b, 'Agenda');
    await radio(b, 'Lista').click();
    const semana = b.getByRole('button', { name: /^Jantar\. 20:00/ }).filter({ visible: true });
    await semana.nth(1).waitFor();
    const antes = await semana.count();
    await semana.nth(1).click();
    await ver(b, /^Toda semana/);
    await foto(b, '13-serie');
    await botao(b, 'Editar só este dia').click();
    await b.getByLabel('Hora em que começa').fill('18:30');
    await botao(b, 'Salvar').click();
    await item(b, /^Jantar\. 18:30 às 19:30/).waitFor();
    assert.equal(await semana.count(), antes - 1);
    const { data } = await admin.from('events').select('recurrence_rule, excluded_dates, created_by, starts_at').eq('title', 'Jantar').order('starts_at');
    assert.equal(data.length, 2);
    assert.deepEqual(data[0].excluded_dates, [maisDias(hojeSP, 7)]);
    assert.equal(data[0].created_by, data[1].created_by);
    await item(b, /^Jantar\. 18:30/).click();
    responder(b, /Some para vocês dois/);
    await botao(b, 'Excluir compromisso').click();
    await b.getByRole('button', { name: /^Jantar\. 18:30/ }).waitFor({ state: 'detached' });
  });
  await passo('compromisso privado não deixa rastro para o outro', async () => {
    await radio(k, 'Dia').click();
    await botao(k, 'Novo compromisso').click();
    // A área escolhida no Início é “Nosso Espaço”; mesmo assim, o que nasce na Agenda é privado.
    assert.equal(await radio(k, 'Só eu').getAttribute('aria-checked'), 'true');
    await campo(k, 'Título').fill('Consulta sigilosa');
    await k.getByLabel('Hora em que começa').fill('20:30');
    await botao(k, 'Salvar').click();
    await item(k, /^Consulta sigilosa/).waitFor();
    await item(k, /^Consulta sigilosa/).scrollIntoViewIfNeeded();
    await foto(k, '14-dia');
    await b.reload();
    await item(b, /^Jantar/).waitFor();
    for (const m of ['Dia', 'Semana', 'Mês', 'Lista']) {
      await radio(b, m).click();
      await item(b, /^Jantar/).waitFor();
      assert.equal(await b.getByText('Consulta sigilosa').count(), 0);
    }
    await radio(k, 'Mês').click();
    await foto(k, '15-mes');
  });
  await passo('tarefa recorrente atribuída ao Bruno: ele conclui, a próxima nasce, desfazer volta atrás', async () => {
    await aba(k, 'Organização');
    await k.getByRole('radio', { name: 'Nosso Espaço' }).filter({ visible: true }).click();
    await item(k, /^Tarefas$/).click();
    await botao(k, 'Nova tarefa com detalhes').click();
    await campo(k, 'Título').fill('Comprar ração');
    await botao(k, 'Definir prazo').click();
    await radio(k, 'Alta').click();
    await botao(k, 'Mais opções').click();
    await radio(k, 'Mês').click();
    await radio(k, 'Bruno').click();
    await botao(k, 'Salvar').click();
    await item(k, /^Comprar ração\. Hoje · prioridade alta · repete · com Bruno/).click();
    await campo(k, 'Nova etapa').fill('Ver o preço');
    await campo(k, 'Nova etapa').press('Enter');
    await caixa(k, 'Concluir Ver o preço').waitFor();
    await botao(k, 'Voltar').click();
    await aba(b, 'Início');
    await b.getByRole('radio', { name: 'Minha área' }).filter({ visible: true }).click();
    await item(b, /^Comprar ração\. .*0 de 1 etapas/).waitFor();
    await foto(b, '16-inicio');
    await caixa(b, 'Concluir Comprar ração').click();
    await k.getByRole('button', { name: /^Ver concluídas \(1\)/ }).click();
    await item(k, /^Comprar ração\. .*feita por Bruno/).waitFor();
    const { data } = await admin.from('tasks').select('due_date, created_by, completed_by').is('parent_id', null).order('due_date');
    assert.equal(data.length, 2);
    assert.equal(data[1].created_by, data[0].created_by);
    await foto(k, '17-tarefas');
    await k.getByRole('checkbox', { name: 'Concluir Comprar ração' }).last().click();
    await k.waitForFunction(() => document.querySelectorAll('[role=checkbox][aria-label="Concluir Comprar ração"]').length > 0);
    for (let i = 0; i < 20 && (await admin.from('tasks').select('id').is('parent_id', null)).data.length !== 1; i++) await k.waitForTimeout(100);
    assert.equal((await admin.from('tasks').select('id').is('parent_id', null)).data.length, 1);
  });
  await passo('tarefa rápida, quadro e calendário', async () => {
    await k.getByRole('textbox', { name: 'Nova tarefa' }).fill('Trocar lâmpada');
    await k.getByRole('textbox', { name: 'Nova tarefa' }).press('Enter');
    await item(k, /^Trocar lâmpada/).waitFor();
    await radio(k, 'Quadro').click();
    await botao(k, 'Mover Trocar lâmpada para Fazendo').click();
    await ver(k, 'Fazendo (1)');
    await foto(k, '18-quadro');
    await botao(k, 'Mover Trocar lâmpada para Feito').click();
    await ver(k, 'Feito (1)');
    await radio(k, 'Calendário').click();
    await item(k, /^Comprar ração/).waitFor();
    await botao(k, 'Voltar').click();
  });
  await passo('tela inicial personalizada fica salva', async () => {
    await aba(k, 'Início');
    await ver(k, /1 pendente/);
    await foto(k, '19-casal');
    await botao(k, 'Personalizar tela inicial').click();
    await botao(k, 'Ocultar Compromissos do casal').click();
    await botao(k, 'Mostrar Compromissos do casal').waitFor();
    await botao(k, 'Descer Tarefas compartilhadas').click();
    await k.waitForFunction(() => document.querySelector('[aria-label="Subir Contas da casa"]')?.getAttribute('aria-disabled') === 'true');
    await foto(k, '20-personalizar');
    await k.reload();
    await botao(k, 'Mostrar Compromissos do casal').waitFor().catch(async () => { await k.getByRole('radio', { name: 'Nosso Espaço' }).click(); });
    const { data } = await admin.from('user_preferences').select('home_cards').eq('assistant_name', 'Aurora').single();
    assert.deepEqual(data.home_cards.nossa, ['contas', 'tarefas', 'pessoas', 'anotacoes', 'atividade']);
    await k.goto(base);
    await k.getByRole('radio', { name: 'Nosso Espaço' }).filter({ visible: true }).click();
    await ver(k, 'Pendências de cada um');
    assert.equal(await k.getByText('Compromissos do casal').count(), 0);
  });
  await passo('conta e cartão particulares, compra parcelada e fatura paga', async () => {
    await aba(k, 'Organização');
    await item(k, /^Financeiro$/).click();
    await radio(k, 'Meu').click();
    await botao(k, 'Contas e cartões').click();
    await botao(k, 'Nova conta').click();
    await campo(k, 'Nome da conta').fill('Banco da Karine');
    await campo(k, 'Saldo antes dos lançamentos').fill('1.000,00');
    await botao(k, 'Salvar').click();
    await item(k, /^Banco da Karine, R\$ 1\.000,00\. só você vê/).waitFor();
    await botao(k, 'Novo cartão').click();
    await campo(k, 'Nome do cartão').fill('Roxo');
    await campo(k, 'Limite').fill('500000');
    await foto(k, '21-cartao-dados');
    await botao(k, 'Salvar').click();
    await item(k, /^Roxo, R\$ 0,00/).waitFor();
    await botao(k, 'Voltar').click();
    await botao(k, 'Novo lançamento').click();
    await campo(k, 'Valor').fill('100,01');
    await campo(k, 'Descrição').fill('Fone');
    await caixa(k, 'Lazer').click();
    await caixa(k, 'Crédito').click();
    await caixa(k, 'Roxo').click();
    for (let i = 0; i < 2; i++) await botao(k, 'Aumentar parcelas').filter({ visible: true }).click();
    await ver(k, /Primeira de R\$ 33,34, última de R\$ 33,33/);
    await foto(k, '22-lancamento');
    await botao(k, 'Salvar').click();
    await item(k, /^Fone, R\$ 33,34\. Hoje · parcela 1 de 3 · Lazer · Roxo/).waitFor();
    await botao(k, 'Contas e cartões').click();
    await item(k, /^Roxo, R\$ 33,34/).click();
    await ver(k, 'R$ 4.899,99');
    await foto(k, '23-cartao');
    await k.getByRole('button', { name: /, R\$ 33,34\. aberta/ }).filter({ visible: true }).first().click();
    await caixa(k, 'Banco da Karine').click();
    await campo(k, 'Valor do pagamento').fill('30,00');
    await botao(k, 'Registrar pagamento').click();
    await item(k, /^Pagamento da fatura, R\$ 30,00/).waitFor();
    await ver(k, 'R$ 3,34');
    await foto(k, '24-fatura');
    await botao(k, 'Voltar').click();
    await ver(k, 'R$ 4.929,99');
    await botao(k, 'Voltar').click();
    await item(k, /^Banco da Karine, R\$ 970,00/).waitFor();
    await botao(k, 'Voltar').click();
    // No mês seguinte a segunda parcela pesa, e a evolução já tem dois meses.
    await botao(k, 'Próximo mês').filter({ visible: true }).click();
    await item(k, /^Fone, R\$ 33,34\..*parcela 2 de 3/).waitFor();
    await ver(k, 'Últimos seis meses');
    await botao(k, 'Limites por categoria').filter({ visible: true }).scrollIntoViewIfNeeded();
    await foto(k, '29-evolucao');
    await botao(k, 'Mês anterior').filter({ visible: true }).click();
  });
  await passo('conta da casa que se repete, com divisão, some do aberto quando Bruno paga', async () => {
    await radio(k, 'Nosso').click();
    await botao(k, 'Novo lançamento').click();
    await campo(k, 'Valor').fill('1500,00');
    await campo(k, 'Descrição').fill('Aluguel');
    await radio(k, 'A pagar').click();
    await botao(k, 'Mais opções').click();
    await radio(k, 'Mês').click();
    await radio(k, 'Bruno').click();
    await radio(k, '%').click();
    await campo(k, 'Sua parte, em %').fill('60');
    await ver(k, 'Karine R$ 900,00, Bruno R$ 600,00.');
    await foto(k, '25-divisao');
    await botao(k, 'Salvar').click();
    await item(k, /^Aluguel, R\$ 1\.500,00\. vence hoje · repete · com Bruno/).waitFor();
    await ver(k, 'Tudo certo, ninguém deve a ninguém.');
    await aba(b, 'Início');
    await item(b, /^Aluguel, R\$ 1\.500,00/).waitFor();
    await caixa(b, 'Marcar como pago: Aluguel').click();
    await ver(k, 'Karine deve R$ 900,00 a Bruno.');
    const { data } = await admin.from('transactions').select('due_on, settled, created_by, transaction_splits(amount_cents)').eq('description', 'Aluguel').order('due_on');
    assert.equal(data.length, 2);
    assert.equal(data[1].created_by, data[0].created_by);
    assert.deepEqual(data.map((x) => [x.settled, x.transaction_splits.length]), [[true, 2], [false, 2]]);
  });
  await passo('despesa sem divisão fica fora do acerto; acerto zera', async () => {
    await botao(k, 'Novo lançamento').click();
    await campo(k, 'Valor').fill('180,00');
    await campo(k, 'Descrição').fill('Supermercado');
    await caixa(k, 'Mercado').click();
    await ver(k, 'Sem divisão, esta despesa não entra no acerto entre vocês.');
    await botao(k, 'Salvar').click();
    await ver(k, /1 despesa está sem divisão e ficou fora da conta: R\$ 180,00/);
    await botao(k, 'Registrar acerto').click();
    await campo(k, 'Valor pago').waitFor();
    await botao(k, 'Registrar acerto').filter({ visible: true }).last().click();
    await ver(k, 'Tudo certo, ninguém deve a ninguém.');
    await botao(k, 'Limites por categoria').click();
    await caixa(k, 'Mercado').click();
    await campo(k, 'Limite por mês').fill('150,00');
    await botao(k, 'Salvar limite').click();
    await item(k, /^Mercado, R\$ 150,00/).waitFor();
    await botao(k, 'Voltar').click();
    await ver(k, 'Passou R$ 30,00 do limite de R$ 150,00');
    await foto(k, '26-nosso');
  });
  await passo('Bruno vê o que é do casal e nada do financeiro particular', async () => {
    await aba(b, 'Organização');
    await item(b, /^Financeiro$/).click();
    for (const v of ['Meu', 'Karine', 'Nosso']) {
      await radio(b, v).click();
      if (v !== 'Meu') await item(b, /^Supermercado, R\$ 180,00/).waitFor();
      else await item(b, /^Aluguel, R\$ 1\.500,00/).waitFor();
      for (const t of ['Fone', 'Roxo', 'Banco da Karine', '33,34']) assert.equal(await b.getByText(t).count(), 0, `${t} em ${v}`);
    }
    await botao(b, 'Contas e cartões').click();
    await ver(b, 'Nenhum cartão cadastrado.');
    assert.equal(await b.getByText('Banco da Karine').count(), 0);
    await foto(b, '28-bruno');
    await botao(b, 'Voltar').click();
    await b.getByText('Entre vocês', { exact: true }).scrollIntoViewIfNeeded();
    await foto(b, '27-nosso-claro');
    await botao(b, 'Voltar').click();
    await aba(b, 'Início');
  });
  await passo('conta do casal recusa lançamento privado, com aviso antes de salvar', async () => {
    await botao(k, 'Contas e cartões').click();
    await item(k, /^Banco da Karine/).click();
    await radio(k, 'Nós dois').click();
    responder(k, /Bruno vai poder ver/);
    await botao(k, 'Salvar').click();
    await ver(k, /Há lançamentos privados aqui/);
    responder(k, /ainda não foi salvo/);
    await botao(k, 'Voltar').click();
    await botao(k, 'Nova conta').click();
    await campo(k, 'Nome da conta').fill('Conta da casa');
    await radio(k, 'Nós dois').click();
    await botao(k, 'Salvar').click();
    await item(k, /^Conta da casa.*do casal/).waitFor();
    await botao(k, 'Voltar').click();
    await botao(k, 'Novo lançamento').click();
    await campo(k, 'Valor').fill('1');
    await campo(k, 'Descrição').fill('x');
    await caixa(k, 'Conta da casa').click();
    await radio(k, 'Só eu').click();
    await ver(k, /só recebe lançamento compartilhado/);
    assert.equal(await botao(k, 'Salvar').filter({ visible: true }).isDisabled(), true);
    responder(k, /ainda não foi salvo/);
    await botao(k, 'Voltar').click();
    await botao(k, 'Voltar').click();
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
