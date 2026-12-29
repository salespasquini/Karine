// Avisos e Google Agenda pelas telas, com duas contas. O Google é simulado; o navegador do iPhone, que abre o aceite, não passa por aqui.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

import { aba, aparelho, botao, campo, env, foto, item, passo, radio, roteiro, ver } from './apoio.mjs';
import { abrirGoogle } from '../integracao/google-falso.mjs';

let k, b;
const g = await abrirGoogle();
const senha = 'senha-de-teste-123';
const as = (n, h) => new Date(`${new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })}T${h}:00-03:00`).toISOString();
const conta = async (nome, codigo) => {
  const c = createClient(env.url, env.anon, { auth: { persistSession: false } });
  const r = await c.auth.signUp({ email: `${nome.toLowerCase()}@exemplo.com`, password: senha, options: { data: { display_name: nome, invite_code: codigo } } });
  if (r.error) throw r.error;
  return Object.assign(c, { eu: r.data.user.id });
};
const entrar = async (p, nome) => {
  await campo(p, 'E-mail').fill(`${nome.toLowerCase()}@exemplo.com`);
  await campo(p, /^Senha/).fill(senha);
  await botao(p, 'Entrar').click();
  await ver(p, new RegExp(`, ${nome}$`));
};
const google = async (c, corpo) => { const { data, error } = await c.functions.invoke('google', { body: corpo }); if (error) throw error; return data; };

await roteiro('Avisos e Google Agenda', () => ({ k, b }), async () => {
  const ck = await conta('Karine');
  await ck.rpc('create_household');
  const { data: [{ code }] } = await ck.rpc('create_invitation', { p_email: 'bruno@exemplo.com' });
  const cb = await conta('Bruno', code);
  await cb.rpc('accept_invitation', { p_code: code });
  [k, b] = await Promise.all([aparelho(), aparelho()]);
  await Promise.all([entrar(k, 'Karine'), entrar(b, 'Bruno')]);

  await passo('compromisso com lembrete escolhido aparece nos próximos avisos', async () => {
    await aba(k, 'Agenda');
    await botao(k, 'Novo compromisso').click();
    await campo(k, 'Título').fill('Consulta');
    await k.getByRole('checkbox', { name: 'Avisar: 30 min antes', exact: true }).click();
    await k.getByRole('checkbox', { name: 'Avisar: 1 hora antes', exact: true }).click();
    await k.getByLabel('Dia em que começa').fill(as(1, '12:00').slice(0, 10));
    await k.getByLabel('Hora em que começa').fill('15:00');
    await foto(k, '80-lembretes');
    await botao(k, 'Salvar').click();
    await aba(k, 'Início');
    await item(k, /^Avisos$/).click();
    await radio(k, 'Próximos').click();
    await item(k, /^Consulta\. Amanhã, 14:00/).waitFor();
    await foto(k, '81-proximos');
    await botao(k, 'Voltar').click();
  });

  await passo('o par vê quem criou e quem é responsável, e abre o registro', async () => {
    const { error } = await ck.from('tasks').insert({ title: 'Levar o carro', visibility: 'shared_assigned', assigned_to: cb.eu });
    if (error) throw error;
    await item(b, /^Avisos, 1 novo$/).click();
    await ver(b, 'Karine criou uma tarefa');
    await ver(b, /Responsável: Bruno/);
    await foto(b, '82-novidades');
    await item(b, /^Karine criou uma tarefa/).click();
    await campo(b, 'Título').waitFor();
    assert.equal(await campo(b, 'Título').inputValue(), 'Levar o carro');
    await botao(b, 'Voltar').click();
    await botao(b, 'Voltar').click();
    await item(b, /^Avisos$/).waitFor();
  });

  await passo('desligar um tipo tira os lembretes dele', async () => {
    await item(k, /^Avisos$/).click();
    await radio(k, 'Ajustes').click();
    await k.getByRole('radiogroup', { name: 'Compromissos' }).getByRole('radio', { name: 'Não' }).click();
    // Toque em sequência, sem esperar o banco: as duas escolhas valem.
    await k.getByRole('radiogroup', { name: 'Hábitos' }).getByRole('radio', { name: 'Não' }).click();
    for (const n of ['Compromissos', 'Hábitos']) await k.getByRole('radiogroup', { name: n }).locator('[role=radio][aria-checked=true]', { hasText: 'Não' }).waitFor();
    await foto(k, '83-ajustes');
    await radio(k, 'Próximos').click();
    await ver(k, 'Nenhum lembrete nos próximos 14 dias.');
    await botao(k, 'Voltar').click();
  });

  await passo('Google Agenda: ligada, traz e leva compromissos, e o par não vê', async () => {
    await aba(k, 'Perfil');
    await item(k, /^Google Agenda/).click();
    await botao(k, 'Ligar minha Google Agenda').waitFor();
    await foto(k, '84-google');
    g.por({ id: 'aula1', summary: 'Aula de violão', start: { dateTime: as(2, '19:00'), timeZone: 'America/Sao_Paulo' }, end: { dateTime: as(2, '20:00'), timeZone: 'America/Sao_Paulo' } });
    const { url } = await google(ck, { acao: 'iniciar' });
    await google(ck, { acao: 'concluir', ...g.aceitar(url) });
    await botao(k, 'Sincronizar agora').click();
    await ver(k, 'Tudo em dia.');
    await foto(k, '85-google-ligada');
    assert.equal([...g.eventos.values()].filter((e) => e.summary === 'Consulta').length, 1);
    await botao(k, 'Voltar').click();
    await aba(k, 'Agenda');
    await radio(k, 'Lista').click();
    await item(k, /^Aula de violão/).click();
    await ver(k, /Veio da Google Agenda/);
    await botao(k, 'Voltar').click();
    await aba(b, 'Agenda');
    await radio(b, 'Lista').click();
    await ver(b, 'Próximos dias');
    assert.equal(await b.getByText('Aula de violão').count(), 0);
  });

  await passo('desligar: tira daqui, mantém no Google', async () => {
    await aba(k, 'Perfil');
    await item(k, /^Google Agenda/).click();
    k.on('dialog', (d) => d.accept());
    await botao(k, 'Desligar').click();
    await botao(k, 'Ligar minha Google Agenda').waitFor();
    assert.equal((await ck.from('events').select('id').eq('external_source', 'google')).data.length, 0);
    assert(g.eventos.has('aula1'));
  });
});
await g.fechar();
