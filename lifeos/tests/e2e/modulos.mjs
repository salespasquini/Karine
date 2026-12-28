// Módulos de casa, vida e estudos, pelas telas. O casal já existe: aqui se testa o uso, não o cadastro.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

import { aba, admin, aparelho, botao, caixa, campo, env, foto, item, passo, radio, responder, roteiro, ver } from './apoio.mjs';

let k, b;
const senha = 'senha-de-teste-123';
const conta = async (nome, codigo) => {
  const c = createClient(env.url, env.anon, { auth: { persistSession: false } });
  const r = await c.auth.signUp({ email: `${nome.toLowerCase()}@exemplo.com`, password: senha, options: { data: { display_name: nome, invite_code: codigo } } });
  if (r.error) throw r.error;
  return c;
};
const organizacao = async (p) => { await aba(p, 'Organização'); await item(p, /^Financeiro$/).waitFor(); };
const rpc = async (c, f, a) => { const { data, error } = await c.rpc(f, a); if (error) throw error; return data; };
const entrar = async (p, nome) => {
  await campo(p, 'E-mail').fill(`${nome.toLowerCase()}@exemplo.com`);
  await campo(p, /^Senha/).fill(senha);
  await botao(p, 'Entrar').click();
  await ver(p, new RegExp(`, ${nome}$`));
};

await roteiro('Módulos', () => ({ k, b }), async () => {
  const ck = await conta('Karine');
  await rpc(ck, 'create_household');
  const [{ code }] = await rpc(ck, 'create_invitation', { p_email: 'bruno@exemplo.com' });
  const cb = await conta('Bruno', code);
  await rpc(cb, 'accept_invitation', { p_code: code });
  await ck.from('user_preferences').update({ theme: 'dark' }).eq('user_id', (await ck.auth.getUser()).data.user.id);
  [k, b] = await Promise.all([aparelho(), aparelho()]);
  await Promise.all([entrar(k, 'Karine'), entrar(b, 'Bruno')]);

  await passo('hábito do casal: cada um marca o seu e vê o do outro', async () => {
    await organizacao(k);
    await radio(k, 'Nosso Espaço').click();
    await item(k, /^Hábitos$/).click();
    await ver(k, 'Nenhum hábito do casal ainda.');
    await botao(k, 'Novo hábito').click();
    await campo(k, 'Hábito').fill('Água');
    await campo(k, 'Quantas vezes por dia').fill('2');
    await campo(k, /^Unidade/).fill('copos');
    await botao(k, 'Salvar').click();
    await caixa(k, 'Marcar Água').click();
    await ver(k, /1 de 2 copos/);
    await caixa(k, 'Marcar Água').click();
    await caixa(k, 'Desmarcar Água').waitFor();
    await aba(b, 'Início');
    await ver(b, /0 de 2 copos.*Karine: feito hoje/);
    await caixa(b, 'Marcar Água').click();
    await ver(b, /1 de 2 copos/);
    await foto(k, '30-habitos');
    await botao(k, 'Voltar').click();
  });
  await passo('meta do casal avança pelas etapas nos dois aparelhos', async () => {
    await item(k, /^Metas$/).click();
    await botao(k, 'Nova meta').click();
    await campo(k, 'Meta').fill('Reformar a sala');
    await caixa(k, 'Ano').click();
    await foto(k, '31-meta');
    await botao(k, 'Salvar').click();
    await item(k, /^Reformar a sala/).click();
    for (const e of ['Orçamento', 'Pintura']) {
      await campo(k, 'Nova etapa').fill(e);
      await botao(k, 'Incluir').click();
      await caixa(k, `Concluir ${e}`).waitFor();
    }
    await caixa(k, 'Concluir Orçamento').click();
    await botao(k, 'Voltar').click();
    await item(k, /^Reformar a sala\. 1 de 2 etapas/).waitFor();
    await ver(k, '50%');
    await foto(k, '32-metas');
    await botao(k, 'Voltar').click();
    await organizacao(b);
    await radio(b, 'Nosso Espaço').click();
    await item(b, /^Metas$/).click();
    await item(b, /^Reformar a sala\. 1 de 2 etapas/).waitFor();
    await botao(b, 'Voltar').click();
  });
  await passo('lista de compras anda junto nos dois iPhones', async () => {
    await item(k, /^Compras$/).click();
    await botao(k, 'Nova lista').click();
    await campo(k, 'Nome da lista').fill('Feira da semana');
    await botao(k, 'Salvar').click();
    await item(k, /^Feira da semana/).click();
    await item(b, /^Compras$/).click();
    await item(b, /^Feira da semana/).click();
    for (const n of ['2 leite', 'pão']) {
      await campo(k, 'Novo item').fill(n);
      await botao(k, 'Incluir na lista').click();
      await botao(k, 'Incluir na lista').waitFor({ state: 'detached' });
    }
    await item(b, /^leite\. 2$/).waitFor();
    await caixa(b, 'Comprado: leite').click();
    await item(k, /^leite\. 2 · comprado por Bruno/).waitFor();
    await foto(k, '33-compras');
    await item(k, /^pão$/).click();
    await caixa(k, 'Padaria').click();
    await radio(k, 'Bruno').click();
    await botao(k, 'Salvar').click();
    await item(b, /^pão\. com Bruno/).waitFor();
    await ver(b, 'Padaria');
    await foto(b, '34-compras-claro');
    for (const p of [k, b]) { await botao(p, 'Voltar').click(); await botao(p, 'Voltar').click(); }
  });
  await passo('casa por cômodo', async () => {
    await item(k, /^Casa$/).click();
    await botao(k, 'Novo serviço da casa').click();
    await campo(k, 'Título').fill('Trocar filtro');
    await caixa(k, 'Cozinha').click();
    await caixa(k, 'Manutenção').click();
    await botao(k, 'Salvar').click();
    await ver(k, 'Trocar filtro');
    await ver(k, 'Cozinha');
    await ver(k, 'Feira da semana');
    await foto(k, '35-casa');
    await botao(k, 'Voltar').click();
  });
  await passo('diário não tem como compartilhar e não aparece para Bruno', async () => {
    await item(k, /^Diário$/).click();
    await botao(k, 'Escrever').click();
    await caixa(k, 'Bom').click();
    await campo(k, 'Texto').fill('Dia tranquilo');
    assert.equal(await k.getByText('Quem vê', { exact: true }).filter({ visible: true }).count(), 0);
    await foto(k, '36-diario');
    await botao(k, 'Salvar').click();
    await item(k, /^Dia tranquilo\. Hoje · bom/).waitFor();
    await botao(k, 'Voltar').click();
    await item(b, /^Diário$/).click();
    await ver(b, 'Seu diário ainda está em branco.');
    await botao(b, 'Voltar').click();
  });
  await passo('anotação vira lista, ganha etiqueta e aparece na pesquisa', async () => {
    await item(k, /^Anotações$/).click();
    await botao(k, 'Nova anotação').click();
    await radio(k, 'Lista').click();
    await campo(k, 'Título').fill('Mudança');
    await campo(k, 'Novo item').fill('Caixas');
    await botao(k, 'Incluir item').click();
    await caixa(k, 'Marcar Caixas').click();
    await campo(k, 'Etiquetas').fill('Casa, #2027');
    await caixa(k, 'Favorita').click();
    await botao(k, 'Salvar').click();
    await item(k, /^Mudança\..*lista · 1 de 1 · favorita · #casa · #2027/).waitFor();
    await campo(k, 'Pesquisar').fill('mudanca');
    await item(k, /^Mudança/).waitFor();
    await foto(k, '37-notas');
    await campo(k, 'Pesquisar').fill('nada disso');
    await ver(k, 'Nada encontrado com esses filtros.');
    await botao(k, 'Voltar').click();
    await aba(k, 'Início');
    await foto(k, '38-inicio');
    await aba(b, 'Início');
  });
});
