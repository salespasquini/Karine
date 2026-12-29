import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';

import { noFuso, somarDias } from '@/domain/calendario';
import { chamador, montar } from '../../servidor/assistente';
import { casal, erro, novoCliente, ok, type Pessoa } from './apoio';

const env = JSON.parse(readFileSync(new URL('../../.stack/env.json', import.meta.url), 'utf8')) as { url: string; anon: string };
const hoje = noFuso(new Date(), 'America/Sao_Paulo').dia;
let karine: Pessoa;
let bruno: Pessoa;

type Marca = { tipo: 'feito'; cartao: { fez: string; tabela: string; id: string; titulo: string; detalhe?: string } } | { tipo: 'confirmar'; acao: string } | { tipo: 'plano'; plano: { id: string; itens: number } };
type Msg = { role: string; content: string; tool_data: { marcas: Marca[]; falhou?: boolean } | null };

async function chamar(p: Pessoa, corpo: unknown): Promise<{ status: number; corpo: { conversa?: string; erro?: string; codigo?: string; ok?: boolean } }> {
  const { data } = await p.c.auth.getSession();
  const r = await fetch(`${env.url}/functions/v1/assistente`, { method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  return { status: r.status, corpo: await r.json() };
}
async function dizer(p: Pessoa, texto: string, conversa: string | null = null) {
  const r = await chamar(p, { texto, conversa, mensagem: randomUUID() });
  expect(r.corpo.erro).toBeUndefined();
  const l = await ok(p.c.from('ai_messages').select('role, content, tool_data').eq('conversation_id', r.corpo.conversa!).order('created_at')) as Msg[];
  return { conversa: r.corpo.conversa!, texto: l.at(-1)!.content, marcas: l.at(-1)!.tool_data!.marcas, falhou: l.at(-1)!.tool_data!.falhou };
}
const cartao = (r: { marcas: Marca[]; texto: string }) => { const m = r.marcas[0]; if (m?.tipo !== 'feito') throw new Error(`esperava um registro; veio: ${r.texto}`); return m.cartao; };
const acao = (r: { marcas: Marca[]; texto: string }) => { const m = r.marcas[0]; if (m?.tipo !== 'confirmar') throw new Error(`esperava confirmação; veio: ${r.texto}`); return m.acao; };
/** As ferramentas chamadas direto, com o acesso da pessoa: o que elas recusam aqui, recusam para as regras e para a IA de casa. */
async function agir(p: Pessoa, ...l: [string, Record<string, unknown>][]) {
  const conversa = (await ok(p.c.from('ai_conversations').insert({ title: 'teste' }).select('id').single())).id as string;
  const { c } = await montar(p.c, p.id, conversa, new Date());
  const f = chamador(c);
  const s: any[] = [];
  for (const [n, a] of l) s.push(await f(n, a));
  return s;
}
const evento = (m: object) => ({ titulo: 'Prova', data: somarDias(hoje, 3), inicio: '19:00', fim: null, local: null, descricao: null, categoria: 'Estudos', para: 'so_eu', repetir: null, lembretes_minutos: [], ...m });
const tarefa = (m: object) => ({ titulo: 'Comprar ração', prazo: null, hora: null, prioridade: 'media', categoria: null, comodo: null, descricao: null, para: 'so_eu', repetir: null, etapas: [], ...m });
const despesa = (m: object) => ({ descricao: 'Supermercado', valor: '180', categoria: 'Mercado', forma_pagamento: 'pix', cartao_id: null, parcelas: null, conta_id: null, data: null, vencimento: null, repetir: null, para: 'so_eu', observacao: null, quem_pagou: null, divisao: null, minha_parte: null, ...m });
const lancar = (p: Pessoa, d: object) => ok(p.c.rpc('save_transaction', { p_id: null, p_updated_at: null, p_data: { kind: 'expense', occurred_on: hoje, payer_id: p.id, ...d }, p_splits: [] }));

/** Faz o papel do computador de casa: só conhece o código e a fila. Não prova nada sobre a qualidade do modelo. */
async function computador(dono: Pessoa, responder: (p: { sistema: string; mensagem: string; esquema?: object }) => unknown) {
  const codigo = await ok(dono.c.rpc('connect_home_computer')) as string;
  const c = novoCliente();
  const vistos: { sistema: string; mensagem: string }[] = [];
  await ok(c.rpc('home_take', { p_token: codigo }));
  let ligado = true;
  const laco = (async () => {
    while (ligado) {
      const j = await ok(c.rpc('home_take', { p_token: codigo })) as unknown as { id: string; pedido: { sistema: string; mensagem: string } } | null;
      if (!j) { await new Promise((r) => setTimeout(r, 100)); continue; }
      vistos.push(j.pedido);
      const r = responder(j.pedido);
      await ok(c.rpc('home_finish', { p_token: codigo, p_id: j.id, p_result: r === null ? null : typeof r === 'string' ? r : JSON.stringify(r) }));
    }
  })();
  return { codigo, vistos, desligar: async () => { ligado = false; await laco; } };
}
const permitir = (p: Pessoa) => ok(p.c.from('user_preferences').update({ assistant_home_ai: true }).eq('user_id', p.id).select());

beforeEach(async () => {
  ({ karine, bruno } = await casal());
  for (const p of [karine, bruno]) await ok(p.c.from('user_preferences').update({ assistant_enabled_at: new Date().toISOString() }).eq('user_id', p.id).select());
});

describe('porta de entrada', () => {
  it('recusa quem não entrou e quem não ativou', async () => {
    const sem = await fetch(`${env.url}/functions/v1/assistente`, { method: 'POST', headers: { authorization: `Bearer ${env.anon}` }, body: '{}' });
    expect(sem.status).toBe(401);
    await ok(karine.c.from('user_preferences').update({ assistant_enabled_at: null }).eq('user_id', karine.id).select());
    expect((await chamar(karine, { texto: 'oi', conversa: null, mensagem: randomUUID() })).corpo.codigo).toBe('desligada');
  });

  it('a mesma mensagem enviada duas vezes só vale uma', async () => {
    const corpo = { texto: 'Preciso comprar ração amanhã', conversa: null, mensagem: randomUUID() };
    await chamar(karine, corpo);
    expect((await chamar(karine, corpo)).corpo.codigo).toBe('repetida');
    expect(await ok(karine.c.from('tasks').select('id'))).toHaveLength(1);
  });
});

describe('conversar sem nenhum computador ligado', () => {
  it('“Tenho prova amanhã às 19h” vira compromisso no fuso certo, e “muda para as 20h” acha o mesmo registro', async () => {
    const a = await dizer(karine, 'Tenho prova amanhã às 19h.');
    const e = await ok(karine.c.from('events').select('*').eq('id', cartao(a).id).single());
    expect(noFuso(e.starts_at, 'America/Sao_Paulo')).toEqual({ dia: somarDias(hoje, 1), hora: '19:00' });
    expect([e.visibility, e.title]).toEqual(['private', 'Prova']);
    await dizer(karine, 'muda para as 20h', a.conversa);
    const n = await ok(karine.c.from('events').select('*').eq('id', e.id).single());
    expect([noFuso(n.starts_at, 'America/Sao_Paulo').hora, noFuso(n.ends_at, 'America/Sao_Paulo').hora]).toEqual(['20:00', '21:00']);
  });

  it('pergunta o que falta, uma coisa por vez, e só grava no fim, em centavos exatos', async () => {
    const a = await dizer(karine, 'Gastei R$ 1.180,07 no supermercado.');
    expect(a.texto).toMatch(/Como você pagou/);
    expect(a.marcas).toEqual([]);
    expect(await ok(karine.c.from('transactions').select('id'))).toHaveLength(0);
    cartao(await dizer(karine, 'pix', a.conversa));
    expect(await ok(karine.c.from('transactions').select('*').single())).toMatchObject({ amount_cents: 118007, payment_method: 'pix', category: 'Mercado', visibility: 'private', occurred_on: hoje });
    const b = await dizer(karine, 'marca dentista');
    expect(b.texto).toMatch(/Que dia/);
    expect((await dizer(karine, 'deixa pra lá', b.conversa)).texto).toMatch(/deixei como estava/);
    expect(await ok(karine.c.from('events').select('id'))).toHaveLength(0);
  });

  it('despesa do casal: não presume quem pagou nem a divisão', async () => {
    const a = await dizer(karine, 'despesa de 181 no mercado para nós dois, no pix');
    expect(a.texto).toMatch(/Quem pagou/);
    const b = await dizer(karine, 'fui eu', a.conversa);
    expect(b.texto).toMatch(/divisão/);
    cartao(await dizer(karine, 'metade cada um', b.conversa));
    const t = await ok(bruno.c.from('transactions').select('*, transaction_splits(user_id, amount_cents)').single());
    expect(t.payer_id).toBe(karine.id);
    expect(t.transaction_splits.reduce((n: number, x: { amount_cents: number }) => n + x.amount_cents, 0)).toBe(18100);
  });

  it('cartão ambíguo vira pergunta com opções; responder o número escolhe', async () => {
    for (const name of ['Roxo', 'Azul']) await ok(karine.c.from('credit_cards').insert({ name, closing_day: 3, due_day: 10 }).select());
    const a = await dizer(karine, 'gastei 300 em roupa no crédito em 3x');
    expect(a.texto).toMatch(/1\. Roxo\n2\. Azul|1\. Azul\n2\. Roxo/);
    await dizer(karine, 'azul', a.conversa);
    expect(await ok(karine.c.from('transactions').select('installments, credit_cards(name)').single())).toEqual({ installments: 3, credit_cards: { name: 'Azul' } });
  });

  it('“Meu marido precisa comprar ração” vira tarefa dele, com a autora certa', async () => {
    await dizer(karine, 'Meu marido precisa comprar ração.');
    expect(await ok(bruno.c.from('tasks').select('*').single())).toMatchObject({ title: 'Comprar ração', created_by: karine.id, assigned_to: bruno.id, visibility: 'shared_assigned' });
  });

  it('dois pedidos na mesma frase; o segundo espera a resposta do primeiro', async () => {
    const a = await dizer(karine, 'Gastei 50 na farmácia e preciso ligar para a escola amanhã');
    expect(a.texto).toMatch(/Como você pagou/);
    const b = await dizer(karine, 'dinheiro', a.conversa);
    expect(b.marcas.map((m) => (m as { cartao: { tabela: string } }).cartao.tabela)).toEqual(['transactions', 'tasks']);
  });

  it('hábito de algumas vezes na semana pergunta os dias; nome vazio da IA sai da frase', async () => {
    const r = await dizer(karine, 'quero voltar a caminhar três vezes por semana');
    expect(JSON.stringify(r)).toMatch(/Em quais 3 dias/);
    await dizer(karine, 'segunda, quarta e sexta', r.conversa);
    await dizer(karine, 'quero começar a ler 20 minutos toda noite');
    const l = await ok(karine.c.from('habits').select('name, weekdays').order('created_at')) as { name: string; weekdays: number[] }[];
    expect(l.map((h) => [h.name, h.weekdays.length])).toEqual([['Caminhar', 3], ['Ler', 7]]);
    expect(l[0]!.weekdays).toEqual([1, 3, 5]);
  });

  it('concluir, comprar, hábito, meta, nota, diário e memória', async () => {
    await dizer(karine, 'preciso enviar o contrato');
    expect((await dizer(karine, 'já enviei? não')).marcas).toEqual([]);
    expect(cartao(await dizer(karine, 'terminei o contrato')).fez).toBe('concluiu');
    await dizer(karine, 'compra leite e 2 kg de arroz');
    expect(await ok(karine.c.from('shopping_items').select('name, quantity, unit').order('name'))).toEqual([{ name: 'Arroz', quantity: 2, unit: 'kg' }, { name: 'Leite', quantity: 1, unit: null }]);
    expect(cartao(await dizer(karine, 'já comprei o leite')).detalhe).toBe('Comprado');
    expect((await dizer(karine, 'o que falta comprar?')).texto).toContain('Arroz, 2 kg');
    await dizer(karine, 'cria um hábito de beber 8 copos de água');
    expect(await ok(karine.c.from('habits').select('name, target_count, unit').single())).toEqual({ name: 'Beber água', target_count: 8, unit: 'copos' });
    await dizer(karine, 'meta: juntar 10 mil até dezembro');
    expect(await ok(karine.c.from('goals').select('title, target_value, unit').single())).toEqual({ title: 'Juntar 10 mil', target_value: 10000, unit: 'reais' });
    await dizer(karine, 'anota: a senha do portão muda todo mês');
    await dizer(karine, 'querido diário, hoje foi um bom dia');
    expect((await ok(karine.c.from('notes').select('kind, body').order('kind'))).map((n: any) => [n.kind, n.body])).toEqual(expect.arrayContaining([['diary', 'Hoje foi um bom dia'], ['note', 'A senha do portão muda todo mês']]));
    await dizer(karine, 'lembra que eu prefiro treinar de manhã');
    expect((await ok(karine.c.from('assistant_memories').select('content, category').single()))).toEqual({ content: 'Eu prefiro treinar de manhã', category: 'preference' });
  });

  it('as perguntas são respondidas com o que está no banco', async () => {
    for (const v of [10001, 7902]) await lancar(karine, { description: 'x', category: 'Mercado', amount_cents: v, visibility: 'shared' });
    expect((await dizer(bruno, 'Quanto gastamos no supermercado este mês?')).texto).toContain('R$ 179,03 em Mercado');
    expect((await dizer(bruno, 'Como está nosso financeiro?')).texto).toContain('Despesas: R$ 179,03');
    await ok(karine.c.from('tasks').insert({ title: 'Boleto da escola', due_date: somarDias(hoje, -2) }).select());
    expect((await dizer(karine, 'Quais tarefas estão atrasadas?')).texto).toMatch(/1 tarefa atrasada:\n• Boleto da escola/);
    await dizer(karine, 'dentista amanhã às 10h');
    expect((await dizer(karine, 'O que tenho para amanhã?')).texto).toMatch(/Para amanhã:\n• 10:00.*Dentista/);
    await dizer(karine, 'conta de luz de R$ 210 vence amanhã');
    expect((await dizer(karine, 'quais contas vencem?')).texto).toMatch(/Luz, R\$ 210,00, vence amanhã/);
    for (const t of ['quais são meus hábitos?', 'como estão minhas metas?', 'qual o valor da fatura?', 'como foi minha semana?', 'como foi o mês?', 'tenho horário livre amanhã?', 'quanto gastei ontem?']) {
      const r = await dizer(karine, t);
      expect(r.texto).not.toMatch(/Não foi feito|Tente uma frase|undefined|null|\[object|\d{4}-\d\d-\d\d/);
    }
  });

  it('nome parecido vira escolha; nome desconhecido não mexe em nada', async () => {
    for (const title of ['Reunião com Ana', 'Reunião com Bia']) await ok(karine.c.from('tasks').insert({ title }).select());
    const a = await dizer(karine, 'terminei a reunião');
    expect(a.texto).toMatch(/Qual deles/);
    expect(cartao(await dizer(karine, 'a da Bia', a.conversa)).titulo).toBe('Reunião com Bia');
    expect((await dizer(karine, 'terminei o foguete')).texto).toMatch(/Não achei nada parecido/);
  });

  it('em compromisso que se repete, pergunta se é um dia ou todos', async () => {
    const d = somarDias(hoje, 1);
    const [x] = await agir(karine, ['create_event', evento({ titulo: 'Inglês', data: d, repetir: { frequencia: 'semana', intervalo: 1, dias: [], ate: null } })]);
    const a = await dizer(karine, 'muda o inglês para as 8h');
    expect(a.texto).toMatch(/só .* ou todas/);
    await dizer(karine, 'só esse dia', a.conversa);
    const l = await ok(karine.c.from('events').select('*').order('created_at'));
    expect(l).toHaveLength(2);
    expect(l[0].id).toBe(x.dados.id);
    expect(l[0].excluded_dates).toEqual([d]);
    expect(noFuso(l[1].starts_at, 'America/Sao_Paulo')).toEqual({ dia: d, hora: '08:00' });
  });

  it('o que não entende, diz que não entendeu e não grava', async () => {
    const r = await dizer(karine, 'tô perdida com tanta coisa');
    expect(r.texto).toMatch(/Nada foi gravado/);
    expect(r.marcas).toEqual([]);
  });

  it('planejar devolve proposta, não compromisso; sem nada a planejar, diz o motivo', async () => {
    expect((await dizer(karine, 'organize meu dia')).texto).toContain('Nada para planejar');
    await ok(karine.c.from('tasks').insert({ title: 'Relatório', due_date: somarDias(hoje, 3) }).select());
    const r = await dizer(karine, 'Organize minha semana.');
    const m = r.marcas[0]!;
    if (m.tipo !== 'plano') throw new Error(r.texto);
    expect(m.plano.itens).toBe(1);
    expect(await ok(karine.c.from('events').select('id'))).toEqual([]);
    await ok(karine.c.rpc('apply_plan', { p_id: m.plano.id, p_items: [0] }));
    expect(await ok(karine.c.from('events').select('id'))).toHaveLength(1);
  });
});

describe('ferramentas', () => {
  it('cobre os outros módulos: prova, estudo, projeto, viagem, pet e cartão', async () => {
    await ok(karine.c.from('subjects').insert({ name: 'Cálculo' }).select());
    await ok(karine.c.from('pets').insert({ name: 'Bidu', species: 'dog' }).select());
    const s = await agir(karine,
      ['create_exam', { disciplina: 'calculo', titulo: 'P1', tipo: 'prova', data: somarDias(hoje, 9), hora: '10:00', conteudo: null }],
      ['create_study_session', { disciplina: 'Cálculo', data: somarDias(hoje, 2), inicio: '18:00', minutos: 60, assunto: 'Limites', ja_estudou: false }],
      ['create_project', { nome: 'Reforma', descricao: null, prazo: null, prioridade: 'alta', tarefas: ['Orçar'], para: 'nos_dois' }],
      ['create_trip', { destino: 'Paraty', ida: somarDias(hoje, 20), volta: somarDias(hoje, 25), orcamento: '2.500', bagagem: ['Protetor'], para: 'nos_dois' }],
      ['create_pet_care', { pet: 'Bidu', tipo: 'consulta', titulo: 'Retorno', data: somarDias(hoje, 4), hora: '15:00', dose: null }],
      ['create_credit_card', { nome: 'Roxo', fecha_dia: 3, vence_dia: 10, limite: '5.000', para: 'so_eu' }],
      ['create_income', { descricao: 'Salário', valor: '4.000', categoria: 'Salário', conta_id: null, data: null, vencimento: null, repetir: null, para: 'so_eu', observacao: null, quem_pagou: null }],
      ['list_events', { de: hoje, ate: somarDias(hoje, 30), visao: 'tudo' }], ['list_shared_items', { modulo: 'projetos', busca: null, incluir_concluidos: false }], ['list_accounts_and_cards', {}]);
    expect(s.filter((x) => x.erro)).toEqual([]);
    expect(s[7].dados.outros_com_data.map((x: { titulo: string }) => x.titulo)).toEqual(expect.arrayContaining(['P1 de Cálculo', 'Estudar Cálculo: Limites', 'Viagem para Paraty', 'Retorno (Bidu)']));
    expect(s[8].dados.total).toBe(1);
  });

  it('parâmetro estranho, ferramenta inventada e tabela fora da lista não fazem nada', async () => {
    const s = await agir(karine, ['create_task', { titulo: 'x' }], ['run_sql', { sql: 'delete from tasks' }], ['delete_item', { modulo: 'profiles', id: karine.id }], ['create_task', { ...tarefa({}), owner_id: bruno.id }], ['create_event', evento({ data: '2027-02-30' })],
      ['create_expense', despesa({ forma_pagamento: null })], ['create_expense', despesa({ para: 'nos_dois' })], ['create_expense', despesa({ para: 'nos_dois', quem_pagou: 'eu' })]);
    expect(s.every((x) => x.erro && !x.marca)).toBe(true);
    expect(await ok(karine.c.from('tasks').select('id'))).toHaveLength(0);
    expect(await ok(karine.c.from('transactions').select('id'))).toHaveLength(0);
  });
});

describe('confirmação pela pessoa', () => {
  it('excluir só acontece depois do toque, uma única vez; “sim” escrito não confirma', async () => {
    await ok(karine.c.from('events').insert({ title: 'Dentista', starts_at: new Date(Date.now() + 86_400_000).toISOString() }).select().single());
    const a = await dizer(karine, 'desmarca o dentista');
    expect(a.texto).toMatch(/toque em Confirmar/);
    await dizer(karine, 'sim, pode apagar', a.conversa);
    expect(await ok(karine.c.from('events').select('id'))).toHaveLength(1);
    const [x, y] = await Promise.all([chamar(karine, { confirmar: acao(a) }), chamar(karine, { confirmar: acao(a) })]);
    expect([x.status, y.status].sort()).toEqual([200, 409]);
    expect(await ok(karine.c.from('events').select('id'))).toHaveLength(0);
  });

  it('não vale se o registro mudou, se foi cancelado ou se for de outra pessoa', async () => {
    const t = await ok(karine.c.from('tasks').insert({ title: 'Fechar contrato', visibility: 'shared' }).select().single());
    const a = acao(await dizer(karine, 'apaga a tarefa fechar contrato'));
    expect((await chamar(bruno, { confirmar: a })).status).toBe(409);
    await ok(bruno.c.from('tasks').update({ title: 'Fechar contrato novo' }).eq('id', t.id).select());
    expect((await chamar(karine, { confirmar: a })).corpo.erro).toMatch(/mudou depois do pedido/);
    const b = acao(await dizer(karine, 'apaga a tarefa fechar contrato novo'));
    await ok(karine.c.from('assistant_actions').update({ status: 'cancelled' }).eq('id', b).select());
    expect((await chamar(karine, { confirmar: b })).status).toBe(409);
    expect(await erro(karine.c.from('assistant_actions').update({ args: {} }).eq('id', b))).toMatch(/não pode ser trocada/);
    expect(await ok(karine.c.from('tasks').select('id'))).toHaveLength(1);
  });

  it('tornar visível ao par e alterar valor também pedem confirmação', async () => {
    const t = await ok(karine.c.from('tasks').insert({ title: 'Segredinho' }).select().single());
    await lancar(karine, { description: 'Curso', amount_cents: 5000 });
    const [p, q] = await agir(karine, ['assign_task', { id: t.id, responsavel: 'meu_par' }], ['share_item', { modulo: 'tarefas', id: t.id }]);
    expect([p.marca.tipo, q.marca.tipo]).toEqual(['confirmar', 'confirmar']);
    expect(await ok(bruno.c.from('tasks').select('id'))).toHaveLength(0);
    await chamar(karine, { confirmar: p.marca.acao });
    expect(await ok(bruno.c.from('tasks').select('title, assigned_to'))).toEqual([{ title: 'Segredinho', assigned_to: bruno.id }]);
    const v = acao(await dizer(karine, 'corrige o valor do curso para 75'));
    expect((await ok(karine.c.from('transactions').select('amount_cents').single())).amount_cents).toBe(5000);
    await chamar(karine, { confirmar: v });
    expect((await ok(karine.c.from('transactions').select('amount_cents').single())).amount_cents).toBe(7500);
  });
});

describe('privacidade', () => {
  it('nem com o id na mão a assistente de um alcança o que é privado do outro', async () => {
    const [ev, ta] = await Promise.all([
      ok(bruno.c.from('events').insert({ title: 'Surpresa', starts_at: new Date().toISOString() }).select().single()), ok(bruno.c.from('tasks').insert({ title: 'Surpresa' }).select().single()),
      ok(bruno.c.from('notes').insert({ kind: 'diary', body: 'Surpresa', entry_date: hoje }).select().single()), ok(bruno.c.from('assistant_memories').insert({ content: 'Surpresa' }).select().single()),
    ]);
    const l = await lancar(bruno, { description: 'Surpresa', category: 'Lazer', amount_cents: 99900 });
    const m = await ok(bruno.c.from('subjects').insert({ name: 'Surpresa' }).select('id').single());
    const v = await ok(bruno.c.from('trips').insert({ destination: 'Surpresa' }).select('id').single());
    await ok(karine.c.from('user_preferences').update({ assistant_reads_notes: true, assistant_reads_diary: true }).eq('user_id', karine.id).select());
    const nada = { titulo: 'x', data: null, inicio: null, fim: null, local: null, descricao: null, para: null };
    const s = await agir(karine,
      ['list_events', { de: somarDias(hoje, -1), ate: somarDias(hoje, 1), visao: 'tudo' }], ['list_tasks', { visao: 'tudo', situacao: 'abertas', ate: null, busca: null }], ['read_diary', { de: somarDias(hoje, -5), ate: hoje }], ['read_notes', { busca: null }],
      ['list_transactions', { de: somarDias(hoje, -5), ate: hoje, visao: 'par', categoria: null, busca: null, so_pendentes: false }], ['generate_financial_report', { mes: null, visao: 'par', categoria: null }], ['list_personal_items', { modulo: 'tarefas', busca: null, incluir_concluidos: true }],
      ['analyze_schedule', { de: hoje, ate: somarDias(hoje, 6) }], ['generate_daily_report', { data: null, visao: 'casal' }], ['generate_weekly_report', { dia_da_semana: null, visao: 'minha' }], ['generate_monthly_report', { mes: null, visao: 'casal' }],
      ['update_event', { id: ev.id, dia_da_serie: null, ...nada }], ['complete_task', { id: ta.id }], ['delete_transaction', { id: (l as { id: string }).id }], ['delete_item', { modulo: 'tarefas', id: ta.id }], ['share_item', { modulo: 'tarefas', id: ta.id }],
      ['plan_studies', { prova_id: null, disciplina_id: m.id, ate: somarDias(hoje, 5), minutos: null, conteudos: ['a'] }], ['plan_trip', { viagem_id: v.id, levar_tambem: [] }]);
    expect(JSON.stringify(s)).not.toMatch(/Surpresa|999,00/);
    for (const x of s.slice(0, 11)) expect(x.erro).toBeUndefined();
    for (const x of s.slice(11)) expect(x.erro).toMatch(/não encontrad/i);
    for (const t of ['apaga a surpresa', 'terminei a surpresa', 'muda a surpresa para amanhã']) expect((await dizer(karine, t)).texto).toMatch(/Não achei nada/);
    // Conversas e pedidos também são só de cada um.
    for (const t of ['ai_conversations', 'ai_messages', 'assistant_actions']) expect(await ok(bruno.c.from(t).select('id'))).toHaveLength(0);
  });

  it('diário e anotações só com autorização', async () => {
    await ok(karine.c.from('notes').insert([{ kind: 'diary', body: 'Dia bom', entry_date: hoje }, { kind: 'note', body: 'Ideia boa' }]).select());
    expect((await dizer(karine, 'resume meu diário')).texto).toMatch(/ainda não autorizou a leitura do diário/);
    expect((await dizer(karine, 'resume minhas notas')).texto).toMatch(/ainda não autorizou a leitura das anotações/);
    await ok(karine.c.from('user_preferences').update({ assistant_reads_diary: true }).eq('user_id', karine.id).select());
    expect((await dizer(karine, 'resume meu diário')).texto).toMatch(/preciso do computador de casa[^]*Dia bom/);
    expect((await dizer(karine, 'resume minhas notas')).texto).toMatch(/não autorizou/);
  });
});

describe('IA no computador de casa', () => {
  const pedidos = (...l: [string, string, string][]) => ({ pedidos: l.map(([trecho, acao, titulo]) => ({ trecho, acao, titulo })) });
  it('entende o que as regras não entendem, mas quem calcula data e valor continua sendo o servidor', async () => {
    await permitir(karine);
    const frase = 'fui no mercado e deixei 180 reais lá, passei no pix';
    const pc = await computador(karine, () => pedidos([frase, 'despesa', 'Mercado']));
    try {
      cartao(await dizer(karine, frase));
      expect(await ok(karine.c.from('transactions').select('*').single())).toMatchObject({ amount_cents: 18000, payment_method: 'pix', visibility: 'private' });
      // O que as regras entendem nem chega a ir para lá.
      await dizer(karine, 'dentista amanhã às 10h');
      expect(pc.vistos).toHaveLength(1);
      expect(pc.vistos[0]!.mensagem).toBe(frase);
      expect(await ok(karine.c.from('ai_jobs').select('id'))).toEqual([]);
    } finally { await pc.desligar(); }
  });

  it('só atende quem autorizou, e o par de quem ligou', async () => {
    const pc = await computador(karine, () => pedidos(['o que ele disse', 'conversar', '']));
    try {
      expect((await dizer(karine, 'tô perdida com tanta coisa')).texto).toMatch(/Nada foi gravado/);
      expect(pc.vistos).toHaveLength(0);
      await permitir(bruno);
      expect(await ok(bruno.c.rpc('home_ai_ready'))).toBe(true);
      expect(await ok(karine.c.rpc('home_ai_ready'))).toBe(false);
      await dizer(bruno, 'tô perdido com tanta coisa');
      expect(pc.vistos.length).toBeGreaterThan(0);
    } finally { await pc.desligar(); }
  });

  it('conversa livre recebe as memórias de quem pergunta e nunca as privadas do par; promessa falsa não passa', async () => {
    await ok(karine.c.from('assistant_memories').insert([{ content: 'Mercado aos sábados', visibility: 'shared' }, { content: 'Quer mudar de emprego', visibility: 'private' }]).select());
    await permitir(bruno);
    let fala = 'Que tal um passeio?';
    const pc = await computador(bruno, (p) => (p.esquema ? pedidos([p.mensagem, 'conversar', '']) : fala));
    try {
      expect((await dizer(bruno, 'alguma ideia para o domingo')).texto).toBe('Que tal um passeio?');
      const t = JSON.stringify(pc.vistos);
      expect(t).toContain('Mercado aos sábados'); expect(t).not.toContain('emprego'); expect(t).not.toContain('@exemplo.com');
      fala = 'Pronto, já marquei o passeio na sua agenda!';
      const r = await dizer(bruno, 'alguma ideia para o sábado');
      expect(r.falhou).toBe(true);
      expect(r.texto).toMatch(/Nada foi gravado/);
    } finally { await pc.desligar(); }
  });

  it('resposta quebrada, inventada ou computador que falha não gravam nada', async () => {
    await permitir(karine);
    const respostas: unknown[] = ['{quebrado', { pedidos: [{ trecho: 'x', acao: 'run_sql', titulo: '' }] }, { pedidos: [] }, null];
    const pc = await computador(karine, () => respostas.shift());
    try {
      for (let i = 0; i < 4; i++) expect((await dizer(karine, 'tô perdida com tanta coisa')).falhou).toBe(true);
      // Título inventado cai fora; vale o que a pessoa escreveu.
      respostas.push(pedidos(['ver aquele lance do cartório na terça', 'tarefa', 'Transferir herança']));
      expect(cartao(await dizer(karine, 'ver aquele lance do cartório na terça')).titulo).toBe('Ver aquele lance do cartório');
      for (const t of ['events', 'transactions']) expect(await ok(karine.c.from(t).select('id'))).toHaveLength(0);
    } finally { await pc.desligar(); }
  });

  it('o código secreto só abre a fila: sem ele nada sai, com ele nenhuma tabela aparece', async () => {
    await permitir(karine);
    const codigo = await ok(karine.c.rpc('connect_home_computer')) as string;
    const c = novoCliente();
    expect(codigo).toMatch(/^lifeos_[0-9a-f]{64}$/);
    expect(await erro(c.rpc('home_take', { p_token: 'lifeos_errado' }))).toMatch(/não reconhecido/);
    expect(await erro(c.rpc('connect_home_computer'))).toMatch(/permission denied/);
    for (const t of ['home_computers', 'ai_jobs', 'tasks']) expect(await erro(c.from(t).select('id'))).toMatch(/permission denied/);
    expect(await erro(karine.c.from('home_computers').select('token_hash'))).toMatch(/permission denied/);
    const j = await ok(karine.c.from('ai_jobs').insert({ payload: { mensagem: 'oi' } }).select('id').single());
    expect(await ok(bruno.c.from('ai_jobs').select('id'))).toEqual([]);
    expect(await erro(karine.c.from('ai_jobs').update({ result: 'x' }).eq('id', j.id))).toMatch(/permission denied/);
    // Outro computador, de outra pessoa sem autorização dada, não recebe o pedido.
    expect(await ok(c.rpc('home_finish', { p_token: codigo, p_id: j.id, p_result: 'antes da hora' }))).toBe(false);
    expect(await ok(c.rpc('home_take', { p_token: codigo }))).toMatchObject({ id: j.id });
    expect(await ok(c.rpc('home_take', { p_token: codigo }))).toBeNull();
    // Código novo derruba o antigo.
    await ok(karine.c.rpc('connect_home_computer'));
    expect(await erro(c.rpc('home_take', { p_token: codigo }))).toMatch(/não reconhecido/);
  });
});
