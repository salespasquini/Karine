// Fluxo completo no navegador, com duas pessoas em dois aparelhos. Uso: MESA_CODIGO=... node tests/pilha/fluxo.mjs [pasta das telas]
// Precisa da pilha local do LifeOS com o mesa.sql e de docs/ servida em 127.0.0.1:8123.
import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
import { casal, env, ok, SENHA } from './apoio.js';
const { chromium, devices } = createRequire(import.meta.url)('playwright'); const pasta = process.argv[2];
const { ana, bruno } = await casal(), nav = await chromium.launch(), erros = [];
const U = 'http://127.0.0.1:8123/mesa/', convite = `${U}#banco=${encodeURIComponent(btoa(JSON.stringify({ url: env.url, chave: env.anon })))}`;
const aparelho = async () => { const c = await nav.newContext({ ...devices['iPhone 13'], locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }), p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET|Failed to load/.test(m.text()) && erros.push(m.text())); return { c, p }; };
const foto = async (p, n) => { if (pasta) { await p.waitForTimeout(350); await p.screenshot({ path: `${pasta}/${n}.png` }); } }, passo = (t) => console.log('ok', t);
const B = (p, n, o = {}) => p.getByRole('button', { name: n, ...o }), aba = (p, n) => p.getByRole('navigation').getByRole('button', { name: n }).click(), fecha = (p) => B(p, 'Fechar', { exact: true }).click();
const entrar = async (p, q) => { await p.getByLabel('E-mail').fill(q.email); await p.getByLabel('Senha').fill(SENHA); await B(p, 'Entrar', { exact: true }).click(); };
try {
  const A = await aparelho(), P = await aparelho(), a = A.p, b = P.p;
  await a.goto(U); await foto(a, '01-conectar'); await a.getByLabel(/Cole o convite/).fill('nada'); await B(a, 'Conectar').click(); await a.getByText('Não achei o endereço').waitFor();
  await a.getByLabel(/Cole o convite/).fill(`Oi! Baixe: ${convite}\nCódigo: X`); await B(a, 'Conectar').click();
  await a.getByLabel('E-mail').fill(ana.email); await a.getByLabel('Senha').fill('errada'); await B(a, 'Entrar', { exact: true }).click(); await a.getByText('não conferem').waitFor(); await entrar(a, ana);
  await a.getByLabel('Código do livro').fill('AAAA-BBBB-CCCC-DDDD'); await B(a, 'Abrir o livro').click(); await a.getByText('Este código não abre').waitFor(); await a.getByLabel('Código do livro').fill(process.env.MESA_CODIGO); await foto(a, '02-codigo'); await B(a, 'Abrir o livro').click();
  await a.getByText('O que vamos comer hoje?').waitFor(); await foto(a, '03-inicio-vazio'); passo('convite, login e código');
  await b.goto(convite); await entrar(b, bruno); await b.getByText('O que vamos comer hoje?').waitFor(); passo('segunda pessoa entra sem código');

  await aba(a, 'Estoque'); await foto(a, '04-estoque-vazio'); await B(a, 'Marcar o que já temos').click(); for (const n of ['Arroz', 'Azeite', 'Sal', 'Pimenta-do-reino', 'Orégano', 'Alho', 'Cebola', 'Manteiga']) await B(a, n, { exact: true }).click(); await foto(a, '05-despensa-base'); await B(a, 'Guardar 8 itens').click();
  await b.getByText('O que tem na geladeira?').waitFor(); passo('despensa base chega ao outro aparelho');
  await B(a, 'Adicionar', { exact: true }).click(); await a.getByLabel('O que entrou').fill('Comprei 2 kg de peito de frango, 1 pacote de arroz e 12 ovos.'); await B(a, 'Conferir 3 itens').click();
  assert.equal((await ok(ana.c.from('mesa_itens').select('id'))).length, 8, 'nada é salvo antes de confirmar'); await a.getByLabel('O que entrou').fill('200 g de muçarela, 300 g de camarão e 1 requeijão'); await B(a, 'Conferir 3 itens').click(); await foto(a, '06-conferir'); await B(a, 'Guardar 6 itens').click();
  await aba(b, 'Estoque'); await b.getByRole('button', { name: 'Ovos', exact: true }).waitFor(); await foto(b, '07-estoque-cheio'); passo('frase conferida e sincronizada');
  assert.equal((await ok(ana.c.from('mesa_itens').select('id'))).length, 13, 'arroz somou no item que já existia');

  await B(b, 'Menos Ovos').click(); await a.getByText('11 un').waitFor(); await B(b, 'Desfazer').click(); await a.getByText('12 un').waitFor(); passo('− e desfazer nos dois aparelhos');
  await B(b, 'Camarão acabou').click(); await b.getByText('Camarão: acabou.').waitFor(); await foto(b, '08-acabou'); await B(b, 'Pôr na lista', { exact: true }).last().click(); await aba(a, 'Compras'); await a.getByText('Camarão').waitFor(); passo('Acabou! → lista');
  await aba(b, 'Estoque'); await B(b, 'Peito de frango', { exact: true }).click(); await b.getByLabel('Validade (opcional)').fill(await b.evaluate(() => new Date(Date.now() + 864e5 * 2).toLocaleDateString('sv'))); await foto(b, '09-editar'); await B(b, 'Salvar').click(); await b.getByText('Salvo.').waitFor();

  await B(a, 'Adicionar', { exact: true }).click(); await a.getByLabel('O que entrou').fill('café, 2 caixas de creme de leite'); await B(a, 'Conferir 2 itens').click(); await B(a, 'Pôr na lista', { exact: true }).click(); await b.getByRole('navigation').getByText('3').waitFor();
  await a.getByRole('checkbox', { name: 'Creme de leite comprado' }).click(); await aba(b, 'Compras'); await b.getByText('Comprado por Ana').waitFor(); await foto(b, '10-lista'); await B(b, 'Guardar no estoque').click(); await b.getByText('Confira antes').waitFor(); await B(b, 'Guardar 1 item').click(); await aba(a, 'Estoque'); await B(a, 'Creme de leite', { exact: true }).waitFor(); passo('comprado por um, guardado pelo outro');

  await aba(a, 'Início'); await a.getByText('Usar logo').waitFor(); await foto(a, '11-inicio'); if (pasta) await a.screenshot({ path: `${pasta}/11b-inicio-inteiro.png`, fullPage: true });
  await B(a, 'Jantar', { exact: true }).click(); const dlg = a.getByRole('dialog', { name: 'O que vamos comer hoje?' }); await dlg.locator('.rec').first().waitFor(); await foto(a, '12-decidir'); await B(a, 'Até R$ 20').click(); await a.waitForTimeout(200);
  for (const t of await dlg.locator('.meta').allTextContents()) { const m = /Falta R\$\s?([\d.,]+)/.exec(t); assert.ok(!m || Number(m[1].replace(',', '.')) <= 20, t); } passo('orçamento respeitado na tela');
  await dlg.locator('.rec').first().click(); const rec = a.getByRole('dialog').last(); await rec.getByText('Vocês têm?').waitFor(); await foto(a, '13-receita'); if (pasta) { await a.evaluate(() => [...document.querySelectorAll('.pagina')].at(-1).scrollTo(0, 620)); await foto(a, '14-receita-ingredientes'); }
  await B(rec, 'Favorita').click(); await B(rec, 'Planejar para um dia').click(); await B(a.getByRole('dialog', { name: 'Para quando?' }), /^Hoje/).click(); await a.getByText('Planejado para hoje.').waitFor(); await aba(b, 'Início'); await b.getByText('Planejado para hoje').waitFor(); passo('favorita e plano sincronizados');
  await B(rec, 'Fizemos!').click(); await a.getByText('Tirar do estoque?').waitFor(); await foto(a, '15-fizemos'); const antes = await ok(ana.c.from('mesa_itens').select('nome,quantidade').order('nome')); await B(a, 'Amamos').click(); await B(a, 'Confirmar').click(); await a.getByText(/Guardado no histórico/).waitFor();
  assert.notDeepEqual(await ok(ana.c.from('mesa_itens').select('nome,quantidade').order('nome')), antes, 'baixa confirmada'); await B(rec, 'Voltar').click(); await B(dlg, 'Voltar').click(); passo('fizemos: nota e baixa');
  await aba(b, 'Receitas'); await foto(b, '16-receitas'); await B(b, 'Histórico').click(); await b.getByText('Amamos').waitFor(); await B(b, 'Semana').click(); await foto(b, '17-semana'); await B(b, 'Todas').click(); await foto(b, '18-todas'); await b.getByLabel('Buscar receita ou ingrediente').fill('camarao'); await b.getByText('Camarão no catupiry').waitFor(); await foto(b, '19-busca');
  await aba(a, 'Início'); await B(a, 'Preferências').click(); await foto(a, '20-preferencias'); await a.getByLabel('Novo item que não comemos').fill('ovo'); await B(a, 'Incluir').click(); await B(a, 'Tirar ovo').waitFor(); await a.getByLabel('Buscar produto').fill('camar'); await B(a, /^Camarão/).click(); await a.getByLabel('Preço de Camarão').fill('60'); await B(a, 'Salvar').click(); await a.getByText('Preço corrigido.').waitFor(); await a.goBack(); await a.getByRole('dialog').waitFor({ state: 'detached' }); passo('preferências, e voltar fecha a página');

  // Reposição: só com compras de verdade ao longo de dias. Datas antigas postas por fora, para o teste.
  const { execFileSync } = await import('node:child_process'); execFileSync('docker', ['exec', 'lifeos-db', 'psql', '-U', 'postgres', '-qc', `insert into mesa_movimentos (household_id,item_id,nome,chave,motivo,delta,unidade,por,quando) select household_id,id,nome,chave,'compra',12,'un','${ana.id}',now()-d*interval '1 day' from mesa_itens, unnest(array[30,20,10]) d where chave='ovo'; update mesa_movimentos set desfeito_em=now() where chave='ovo' and quando>now()-interval '1 day'; update mesa_itens set quantidade=2 where chave='ovo'`]);
  await aba(a, 'Compras'); await a.getByText('Hora de repor?').waitFor(); await foto(a, '21-reposicao'); await B(a, 'Pôr Ovos na lista').click(); await a.getByText('Ovos está na lista.').waitFor(); passo('reposição sugere e só entra com o toque');

  await a.evaluate(() => navigator.serviceWorker.ready); await a.waitForTimeout(500); await A.c.setOffline(true); await a.reload(); await a.getByText('Sem conexão').waitFor(); await aba(a, 'Estoque'); await a.getByText('Peito de frango', { exact: true }).waitFor(); assert.ok(await B(a, 'Peito de frango acabou').isDisabled()); await foto(a, '22-offline');
  await A.c.setOffline(false); await a.reload(); await B(a, 'Preferências').waitFor(); await aba(a, 'Estoque'); await a.getByText('Peito de frango', { exact: true }).waitFor(); await B(a, 'Peito de frango acabou').click(); await b.waitForTimeout(800); passo('fecha, abre sem internet, volta: nada se perde');
  for (const p of [a, b]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sem rolagem lateral');
  assert.deepEqual(erros, []); console.log('TUDO CERTO');
} catch (e) { console.error(e); for (const [i, c] of nav.contexts().entries()) await c.pages()[0].screenshot({ path: `${pasta ?? '/tmp'}/falha-${i}.png` }); console.error('erros da página:', erros); process.exitCode = 1; } finally { await nav.close(); }
