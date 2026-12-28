// A conversa pelas telas, com um servidor no lugar da OpenAI: aqui se testa o caminho até o banco, não a inteligência do modelo.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

import { aba, aparelho, botao, campo, env, foto, item, passo, radio, roteiro, ver } from './apoio.mjs';
import { abrirIA } from '../integracao/ia-falsa.mjs';

let k, b;
const senha = 'senha-de-teste-123';
const ia = await abrirIA();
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
const dizer = async (p, texto) => { await campo(p, /^Mensagem para/).fill(texto); await botao(p, 'Enviar').filter({ visible: true }).last().click(); };
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

await roteiro('Assistente', () => ({ k, b }), async () => {
  const ck = await conta('Karine');
  await ck.rpc('create_household');
  const { data: [{ code }] } = await ck.rpc('create_invitation', { p_email: 'bruno@exemplo.com' });
  const cb = await conta('Bruno', code);
  await cb.rpc('accept_invitation', { p_code: code });
  [k, b] = await Promise.all([aparelho(), aparelho()]);
  await Promise.all([entrar(k, 'Karine'), entrar(b, 'Bruno')]);

  await passo('antes de conversar, a pessoa sabe para onde vão os dados', async () => {
    await aba(k, 'Assistente');
    await ver(k, /OpenAI/);
    assert.equal(await campo(k, /^Mensagem para/).count(), 0);
    await foto(k, '60-ativar');
    await botao(k, 'Ativar Lia').click();
    await campo(k, 'Mensagem para Lia').waitFor();
  });

  await passo('pedido vira registro de verdade e o par recebe na hora', async () => {
    await aba(b, 'Organização');
    await item(b, /^Financeiro$/).waitFor();
    await radio(b, 'Nosso Espaço').click();
    await item(b, /^Tarefas$/).click();
    ia.roteiro({ chamar: [['create_task', { titulo: 'Comprar ração', prazo: hoje, hora: null, prioridade: 'media', categoria: null, comodo: null, descricao: null, para: 'meu_par', repetir: null, etapas: [] }]] }, { texto: 'Pronto, deixei com o Bruno para hoje.' });
    await dizer(k, 'Meu marido precisa comprar ração.');
    await ver(k, 'Pronto, deixei com o Bruno para hoje.');
    await ver(k, 'Comprar ração');
    await ver(b, 'Comprar ração');
  });

  await passo('pergunta o que falta e só registra depois', async () => {
    const d = { descricao: 'Supermercado', valor: '180', categoria: 'Mercado', forma_pagamento: null, cartao_id: null, parcelas: null, conta_id: null, data: null, vencimento: null, repetir: null, para: 'so_eu', observacao: null, quem_pagou: null, divisao: null, minha_parte: null };
    ia.roteiro({ chamar: [['create_expense', d]] }, { texto: 'Como você pagou: Pix, débito, crédito ou dinheiro?' });
    await dizer(k, 'Gastei R$ 180 no supermercado.');
    await ver(k, /Como você pagou/);
    ia.roteiro({ chamar: [['create_expense', { ...d, forma_pagamento: 'pix' }]] }, { texto: 'Registrei no seu financeiro.' });
    await dizer(k, 'no pix');
    await ver(k, /^R\$ 180,00 · Pix/);
    await foto(k, '61-conversa');
    await item(k, /^Registrado: Supermercado/).click();
    await campo(k, 'Descrição').waitFor();
    assert.equal(await campo(k, 'Descrição').inputValue(), 'Supermercado');
    await botao(k, 'Voltar').filter({ visible: true }).last().click();
  });

  await passo('excluir espera o toque; cancelar mantém, confirmar apaga', async () => {
    const { data: e } = await ck.from('events').insert({ title: 'Dentista', starts_at: new Date().toISOString() }).select().single();
    const pedir = async () => {
      ia.roteiro({ chamar: [['delete_event', { id: e.id, dia_da_serie: null }]] }, { texto: 'É só tocar em Confirmar.' });
      await dizer(k, 'Desmarca o dentista');
      await botao(k, 'Confirmar').waitFor();
    };
    await pedir();
    await foto(k, '62-confirmar');
    await botao(k, 'Cancelar').click();
    await ver(k, 'Cancelado');
    assert.equal((await ck.from('events').select('id')).data.length, 1);
    await pedir();
    await botao(k, 'Confirmar').click();
    await ver(k, 'Pronto, confirmado.');
    await ver(k, 'Confirmado');
    assert.equal((await ck.from('events').select('id')).data.length, 0);
  });

  await passo('conexão que cai antes de chegar pode ser repetida sem duplicar', async () => {
    await k.route('**/functions/v1/assistente', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
    await dizer(k, 'Oi de novo');
    await ver(k, 'A conexão caiu antes da resposta.');
    await k.unroute('**/functions/v1/assistente');
    ia.roteiro({ texto: 'Voltei!' });
    await botao(k, 'Tentar de novo').click();
    await ver(k, 'Voltei!');
    assert.equal((await ck.from('ai_messages').select('id').eq('content', 'Oi de novo')).data.length, 1);
  });

  await passo('memória e permissões: criar, editar, e o par não vê', async () => {
    await botao(k, 'Voltar').filter({ visible: true }).last().click();
    await item(k, /^Meu marido precisa/).waitFor();
    await foto(k, '63-assistente');
    await item(k, /^Memória e permissões/).click();
    await botao(k, 'Nova memória').click();
    await campo(k, 'O que lembrar').fill('Prefiro treinar de manhã');
    await botao(k, 'Salvar').click();
    await item(k, /^Prefiro treinar de manhã/).waitFor();
    await radio(k, 'Sim').click();
    await foto(k, '64-memoria');
    assert.equal((await ck.from('user_preferences').select('assistant_reads_diary').single()).data.assistant_reads_diary, true);
    await item(k, /^Prefiro treinar/).click();
    await campo(k, 'O que lembrar').fill('Prefiro treinar à noite');
    await botao(k, 'Salvar').click();
    await item(k, /^Prefiro treinar à noite/).waitFor();
    assert.equal((await cb.from('assistant_memories').select('id')).data.length, 0);
    assert.equal((await cb.from('ai_messages').select('id')).data.length, 0);
  });
});
await ia.fechar();
