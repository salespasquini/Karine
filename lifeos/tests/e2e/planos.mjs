// Planejamento, revisão do casal e relatórios, pelas telas, com duas contas.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

import { aba, admin, aparelho, botao, caixa, campo, env, foto, item, passo, radio, roteiro, ver } from './apoio.mjs';

let k, b;
const senha = 'senha-de-teste-123';
const dia = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const as = (n, h) => new Date(`${dia(n)}T${h}:00-03:00`).toISOString();
const conta = async (nome, codigo) => {
  const c = createClient(env.url, env.anon, { auth: { persistSession: false } });
  const r = await c.auth.signUp({ email: `${nome.toLowerCase()}@exemplo.com`, password: senha, options: { data: { display_name: nome, invite_code: codigo } } });
  if (r.error) throw r.error;
  return Object.assign(c, { eu: r.data.user.id });
};
const criar = async (c, t, v) => { const { data, error } = await c.from(t).insert(v).select().single(); if (error) throw error; return data; };
const entrar = async (p, nome) => {
  await campo(p, 'E-mail').fill(`${nome.toLowerCase()}@exemplo.com`);
  await campo(p, /^Senha/).fill(senha);
  await botao(p, 'Entrar').click();
  await ver(p, new RegExp(`, ${nome}$`));
};
const abrir = async (p, nome) => { await aba(p, 'Organização'); await item(p, new RegExp(`^${nome}$`)).click(); };

await roteiro('Planejamento e relatórios', () => ({ k, b }), async () => {
  const ck = await conta('Karine');
  await ck.rpc('create_household');
  const { data: [{ code }] } = await ck.rpc('create_invitation', { p_email: 'bruno@exemplo.com' });
  const cb = await conta('Bruno', code);
  await cb.rpc('accept_invitation', { p_code: code });
  const eu = (c) => ({ visibility: 'shared', owner_id: c.eu });
  await criar(ck, 'tasks', { title: 'Enviar relatório', due_date: dia(2), priority: 'high' });
  await criar(ck, 'tasks', { title: 'Renovar documento', due_date: dia(-2) });
  await criar(ck, 'tasks', { title: 'Escolher presente' });
  await criar(ck, 'tasks', { title: 'Lavar carro', ...eu(ck), due_date: dia(3) });
  for (const [c, n] of [[ck, 3], [cb, 2]]) for (let i = 0; i < n; i++) { const t = await criar(c, 'tasks', { title: `Feita ${i}`, ...eu(c), due_date: dia(0) }); await c.from('tasks').update({ completed_at: new Date().toISOString() }).eq('id', t.id); }
  // Quatro dias atrás cai sempre na semana que a revisão mostra.
  const antiga = await criar(cb, 'tasks', { title: 'Feita antes', ...eu(cb) });
  // O banco não aceita data de conclusão vinda do app; só o teste, com a chave de serviço, consegue criar o passado.
  const { error } = await admin.from('tasks').update({ completed_at: as(-4, '12:00'), completed_by: cb.eu }).eq('id', antiga.id);
  if (error) throw error;
  const seg = await criar(cb, 'tasks', { title: 'SEGREDO', due_date: dia(1) });
  await cb.from('tasks').update({ completed_at: new Date().toISOString() }).eq('id', seg.id);
  await criar(ck, 'events', { title: 'Reunião longa', starts_at: as(1, '08:00'), ends_at: as(1, '21:00'), timezone: 'America/Sao_Paulo' });
  await criar(ck, 'events', { title: 'Jantar em família', starts_at: as(6, '19:00'), ends_at: as(6, '21:00'), timezone: 'America/Sao_Paulo', visibility: 'shared' });
  const s = await criar(ck, 'subjects', { name: 'Marketing' });
  for (const title of ['Funil de vendas', 'Posicionamento', 'Pesquisa']) await criar(ck, 'study_topics', { subject_id: s.id, title });
  await criar(ck, 'exams', { subject_id: s.id, title: 'Prova final', kind: 'exam', scheduled_at: as(8, '19:00') });
  await criar(ck, 'study_sessions', { subject_id: s.id, starts_at: as(0, '00:30'), duration_minutes: 50, completed_at: new Date().toISOString() });
  const h = await criar(ck, 'habits', { name: 'Ler' });
  await criar(ck, 'habit_logs', { habit_id: h.id, logged_on: dia(0) });
  await criar(ck, 'goals', { title: 'Reserva de emergência', period: 'year', visibility: 'shared', target_value: 100, current_value: 40, unit: '%' });
  for (const [kind, amount_cents, category] of [['income', 800000, 'Salário'], ['expense', 215090, 'Moradia'], ['expense', 64030, 'Mercado']]) await criar(ck, 'transactions', { kind, amount_cents, category, description: category, occurred_on: dia(0), payment_method: 'pix', completed_at: new Date().toISOString(), visibility: 'shared' });

  [k, b] = await Promise.all([aparelho(), aparelho()]);
  await Promise.all([entrar(k, 'Karine'), entrar(b, 'Bruno')]);

  await passo('organizar a semana: proposta, tirar um item, aprovar', async () => {
    await abrir(k, 'Planejar');
    await ver(k, 'Estudar para');
    await foto(k, '70-planejar');
    await item(k, /^Organizar minha semana/).click();
    await ver(k, 'Proposta. Nada muda até você aprovar.');
    await foto(k, '71-proposta');
    assert.equal((await ck.from('events').select('id').not('task_id', 'is', null)).data.length, 0);
    await k.getByRole('checkbox', { name: /^Escolher presente/ }).click();
    await botao(k, 'Aprovar 3 itens').click();
    await ver(k, 'Aprovada: 3 itens.');
    const { data } = await ck.from('events').select('title, visibility, starts_at, ends_at').not('task_id', 'is', null);
    assert.deepEqual(data.map((e) => e.title).sort(), ['Enviar relatório', 'Lavar carro', 'Renovar documento']);
    assert(data.every((e) => e.visibility === 'private' && !(e.starts_at < as(1, '21:00') && e.ends_at > as(1, '08:00'))));
    await botao(k, 'Voltar').click();
  });

  await passo('estudar para a prova: sessões até a véspera', async () => {
    await item(k, /^Prova final/).click();
    await ver(k, 'Estudos de Marketing');
    await foto(k, '72-estudos');
    await botao(k, 'Aprovar 4 itens').click();
    await ver(k, 'Aprovada: 4 itens.');
    await botao(k, 'Voltar').click();
  });

  await passo('casa: sugestões começam desmarcadas e descartar não altera nada', async () => {
    await item(k, /^Tarefas da casa/).click();
    await ver(k, 'Escolha ao menos um item');
    await caixa(k, 'Lavar o banheiro. Banheiro · sugestão').click();
    await botao(k, 'Aprovar 1 item').waitFor();
    await foto(k, '73-casa');
    await botao(k, 'Descartar').click();
    await item(k, /^Organizar meu dia/).waitFor();
    assert.equal((await ck.from('tasks').select('id').eq('title', 'Lavar o banheiro')).data.length, 0);
  });

  await passo('revisão do casal: sem nada privado, e os combinados chegam ao par', async () => {
    await item(k, /^Revisão semanal do casal/).click();
    await ver(k, 'Quem concluiu');
    await ver(k, 'Ainda sem responsável');
    assert.equal(await k.getByText(/SEGREDO|Enviar relatório/).filter({ visible: true }).count(), 0);
    await foto(k, '74-revisao');
    await campo(k, 'Combinados').fill('Bruno leva o carro na quarta.');
    await botao(k, 'Salvar combinados').click();
    await ver(k, 'Salvo nas anotações de vocês dois.');
    await aba(b, 'Organização');
    await item(b, /^Financeiro$/).waitFor();
    await radio(b, 'Nosso Espaço').click();
    await abrir(b, 'Anotações');
    await item(b, /^Combinados da semana/).waitFor();
    await botao(k, 'Voltar').click();
    await botao(k, 'Voltar').click();
  });

  await passo('relatórios: semana e mês, meu e do casal', async () => {
    await abrir(k, 'Relatórios');
    await ver(k, 'Ler');
    await foto(k, '75-relatorio-semana');
    await radio(k, 'Mês').click();
    await radio(k, 'Nosso Espaço').click();
    await ver(k, 'R$ 2.791,20');
    await foto(k, '76-relatorio-mes');
    await radio(k, 'Dia').click();
    await ver(k, '5 tarefas concluídas');
    assert.equal(await k.getByText('Ler', { exact: true }).filter({ visible: true }).count(), 0);
    await foto(k, '77-relatorio-dia');
    await radio(k, 'Minha área').click();
    await ver(k, '3 tarefas concluídas');
  });
});
