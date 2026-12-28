import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { noFuso, somarDias } from '@/domain/calendario';
import { atender } from '../../servidor/assistente';
import { casal, erro, ok, type Pessoa } from './apoio';
import { abrirIA } from './ia-falsa.mjs';

const env = JSON.parse(readFileSync(new URL('../../.stack/env.json', import.meta.url), 'utf8')) as { url: string; anon: string };
const hoje = noFuso(new Date(), 'America/Sao_Paulo').dia;
let ia: Awaited<ReturnType<typeof abrirIA>>;
let karine: Pessoa;
let bruno: Pessoa;

type Marca = { tipo: 'feito'; cartao: { fez: string; tabela: string; id: string; titulo: string; detalhe?: string } } | { tipo: 'confirmar'; acao: string };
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
  return { conversa: r.corpo.conversa!, ultima: l.at(-1)!, marcas: l.at(-1)!.tool_data!.marcas };
}
const evento = (m: object) => ({ titulo: 'Prova', data: somarDias(hoje, 3), inicio: '19:00', fim: null, local: null, descricao: null, categoria: 'Estudos', para: 'so_eu', repetir: null, lembretes_minutos: [], ...m });
const tarefa = (m: object) => ({ titulo: 'Comprar ração', prazo: null, hora: null, prioridade: 'media', categoria: null, comodo: null, descricao: null, para: 'so_eu', repetir: null, etapas: [], ...m });
const despesa = (m: object) => ({ descricao: 'Supermercado', valor: '180', categoria: 'Mercado', forma_pagamento: 'pix', cartao_id: null, parcelas: null, conta_id: null, data: null, vencimento: null, repetir: null, para: 'so_eu', observacao: null, quem_pagou: null, divisao: null, minha_parte: null, ...m });

beforeAll(async () => { ia = await abrirIA(); });
afterAll(() => ia.fechar());
beforeEach(async () => {
  ({ karine, bruno } = await casal());
  for (const p of [karine, bruno]) await ok(p.c.from('user_preferences').update({ assistant_enabled_at: new Date().toISOString() }).eq('user_id', p.id).select());
});

describe('porta de entrada', () => {
  it('recusa quem não entrou, quem não ativou e quando falta a chave', async () => {
    const sem = await fetch(`${env.url}/functions/v1/assistente`, { method: 'POST', headers: { authorization: `Bearer ${env.anon}` }, body: '{}' });
    expect(sem.status).toBe(401);
    await ok(karine.c.from('user_preferences').update({ assistant_enabled_at: null }).eq('user_id', karine.id).select());
    expect((await chamar(karine, { texto: 'oi', conversa: null, mensagem: randomUUID() })).corpo.codigo).toBe('desligada');
    const { data } = await karine.c.auth.getSession();
    const r = await atender(new Request('http://x', { method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}` }, body: JSON.stringify({ texto: 'oi', conversa: null, mensagem: randomUUID() }) }), { SUPABASE_URL: env.url, SUPABASE_ANON_KEY: env.anon });
    expect(await r.json()).toMatchObject({ codigo: 'sem_chave' });
  });

  it('manda ferramentas estritas, sem guardar a conversa na OpenAI, e identifica o par só pelo nome', async () => {
    ia.roteiro({ texto: 'Oi!' });
    await dizer(karine, 'Oi');
    const p = ia.pedidos[0]!;
    expect(p.store).toBe(false);
    expect(p.autorizacao).toBe('Bearer chave-de-teste');
    for (const t of p.tools) {
      expect(t.strict).toBe(true);
      expect(t.parameters.additionalProperties).toBe(false);
      expect([...t.parameters.required].sort()).toEqual(Object.keys(t.parameters.properties).sort());
    }
    expect(p.tools.map((t) => t.name)).toEqual(expect.arrayContaining(['create_event', 'update_event', 'delete_event', 'list_events', 'create_task', 'update_task', 'complete_task', 'assign_task', 'create_expense', 'create_income', 'list_transactions',
      'create_credit_card', 'list_invoices', 'create_habit', 'update_habit', 'create_goal', 'create_note', 'create_shopping_item', 'generate_financial_report', 'list_shared_items', 'list_personal_items']));
    expect(new Set(p.tools.map((t) => t.name)).size).toBe(p.tools.length);
    expect(p.instructions).toContain('Bruno');
    expect(JSON.stringify(p)).not.toContain('@exemplo.com');
  });

  it('a mesma mensagem enviada duas vezes só vale uma', async () => {
    const corpo = { texto: 'Cria a tarefa', conversa: null, mensagem: randomUUID() };
    ia.roteiro({ chamar: [['create_task', tarefa({})]] }, { texto: 'Criei.' });
    await chamar(karine, corpo);
    expect((await chamar(karine, corpo)).corpo.codigo).toBe('repetida');
    expect(await ok(karine.c.from('tasks').select('id'))).toHaveLength(1);
  });
});

describe('agir de verdade', () => {
  it('“Tenho prova sexta às 19h” vira compromisso no fuso certo, e “muda para as 20h” acha o mesmo registro', async () => {
    ia.roteiro({ chamar: [['create_event', evento({})]] }, { texto: 'Anotei. Quer que eu organize os estudos?' });
    const a = await dizer(karine, 'Tenho prova sexta-feira às 19h.');
    const m = a.marcas[0]!;
    if (m.tipo !== 'feito') throw new Error('esperava feito');
    const e = await ok(karine.c.from('events').select('*').eq('id', m.cartao.id).single());
    expect(noFuso(e.starts_at, 'America/Sao_Paulo')).toEqual({ dia: somarDias(hoje, 3), hora: '19:00' });
    expect(e.visibility).toBe('private');
    ia.roteiro((p) => {
      expect(p.instructions).toContain(m.cartao.id);
      return { chamar: [['update_event', { id: m.cartao.id, dia_da_serie: null, titulo: null, data: null, inicio: '20:00', fim: null, local: null, descricao: null, para: null }]] };
    }, { texto: 'Mudei.' });
    await dizer(karine, 'muda para as 20h', a.conversa);
    const n = await ok(karine.c.from('events').select('*').eq('id', m.cartao.id).single());
    expect([noFuso(n.starts_at, 'America/Sao_Paulo').hora, noFuso(n.ends_at, 'America/Sao_Paulo').hora]).toEqual(['20:00', '21:00']);
  });

  it('muda ou tira só um dia de uma série', async () => {
    const d = somarDias(hoje, 1);
    ia.roteiro({ chamar: [['create_event', evento({ titulo: 'Inglês', data: d, repetir: { frequencia: 'semana', intervalo: 1, dias: [], ate: null } })]] }, { texto: 'ok' });
    const a = await dizer(karine, 'inglês toda semana');
    const id = (a.marcas[0] as { cartao: { id: string } }).cartao.id;
    ia.roteiro({ chamar: [['update_event', { id, dia_da_serie: somarDias(d, 7), titulo: null, data: null, inicio: '08:00', fim: null, local: null, descricao: null, para: null }]] }, { texto: 'ok' });
    await dizer(karine, 'semana que vem será às 8h', a.conversa);
    const l = await ok(karine.c.from('events').select('*').order('created_at'));
    expect(l).toHaveLength(2);
    expect(l[0].excluded_dates).toEqual([somarDias(d, 7)]);
    expect(noFuso(l[1].starts_at, 'America/Sao_Paulo')).toEqual({ dia: somarDias(d, 7), hora: '08:00' });
  });

  it('despesa sem forma de pagamento não é registrada; com ela, vai em centavos exatos', async () => {
    ia.roteiro({ chamar: [['create_expense', despesa({ forma_pagamento: null })]] }, { texto: 'Como você pagou?' });
    const a = await dizer(karine, 'Gastei R$ 180 no supermercado.');
    expect(ia.saidas()[0]!.erro).toMatch(/forma de pagamento/);
    expect(a.marcas).toEqual([]);
    expect(await ok(karine.c.from('transactions').select('id'))).toHaveLength(0);
    ia.roteiro({ chamar: [['create_expense', despesa({ valor: '1.180,07' })]] }, { texto: 'Registrei.' });
    await dizer(karine, 'pix', a.conversa);
    expect((await ok(karine.c.from('transactions').select('*').single())).amount_cents).toBe(118007);
  });

  it('não presume a divisão nem quem pagou; cartão ambíguo vira pergunta', async () => {
    ia.roteiro({ chamar: [['create_expense', despesa({ para: 'nos_dois' })]] }, { chamar: [['create_expense', despesa({ para: 'nos_dois', quem_pagou: 'eu' })]] }, { chamar: [['create_expense', despesa({ para: 'nos_dois', quem_pagou: 'eu', divisao: 'minha_parte', minha_parte: '60,01' })]] }, { texto: 'ok' });
    await dizer(karine, 'gastei 180 no mercado para nós dois');
    const s = ia.saidas();
    expect(s[0]!.erro).toMatch(/quem pagou/);
    expect(s[1]!.erro).toMatch(/dividida/);
    expect(s[2]!.ok).toBe(true);
    const t = await ok(bruno.c.from('transactions').select('*, transaction_splits(user_id, amount_cents)').single());
    expect(Object.fromEntries(t.transaction_splits.map((x: { user_id: string; amount_cents: number }) => [x.user_id, x.amount_cents]))).toEqual({ [karine.id]: 6001, [bruno.id]: 11999 });
    for (const name of ['Roxo', 'Azul']) await ok(karine.c.from('credit_cards').insert({ name, closing_day: 3, due_day: 10 }).select());
    ia.roteiro({ chamar: [['create_expense', despesa({ forma_pagamento: 'credito', parcelas: 3 })]] }, { texto: 'Qual cartão?' });
    await dizer(karine, 'no crédito em 3x');
    expect(ia.saidas()[0]!.erro).toMatch(/Roxo.*Azul/);
  });

  it('“Meu marido precisa comprar ração” vira tarefa dele, com a autora certa', async () => {
    ia.roteiro({ chamar: [['create_task', tarefa({ para: 'meu_par' })]] }, { texto: 'Criei para o Bruno.' });
    await dizer(karine, 'Meu marido precisa comprar ração.');
    expect(await ok(bruno.c.from('tasks').select('*').single())).toMatchObject({ created_by: karine.id, assigned_to: bruno.id, visibility: 'shared_assigned' });
    const h = await ok(bruno.c.from('audit_logs').select('action, actor_id').eq('table_name', 'tasks').single());
    expect(h).toEqual({ action: 'created', actor_id: karine.id });
  });

  it('“Quanto gastamos no supermercado” vem do cálculo do banco', async () => {
    for (const v of [10001, 7902]) await ok(karine.c.rpc('save_transaction', { p_id: null, p_updated_at: null, p_data: { kind: 'expense', description: 'x', category: 'Mercado', amount_cents: v, occurred_on: hoje, payer_id: karine.id, visibility: 'shared' }, p_splits: [] }));
    ia.roteiro({ chamar: [['generate_financial_report', { mes: null, visao: 'casal', categoria: 'Mercado' }]] }, { texto: 'R$ 179,03.' });
    await dizer(bruno, 'Quanto gastamos no supermercado este mês?');
    expect(ia.saidas()[0]!.resultado.total_da_categoria).toBe('R$ 179,03');
  });

  it('cobre os outros módulos: hábito, meta, anotação, compras, prova, projeto, viagem, pet e memória', async () => {
    await ok(karine.c.from('subjects').insert({ name: 'Cálculo' }).select());
    await ok(karine.c.from('pets').insert({ name: 'Bidu', species: 'dog' }).select());
    ia.roteiro({ chamar: [
      ['create_habit', { nome: 'Beber água', dias: [0, 1, 2, 3, 4, 5, 6], quantidade: 8, unidade: 'copos', lembretes: ['09:00'], para: 'so_eu' }],
      ['create_goal', { titulo: 'Ler', periodo: 'ano', prazo: null, prioridade: 'media', alvo: 12, unidade: 'livros', descricao: null, etapas: ['Escolher'], para: 'nos_dois' }],
      ['create_note', { tipo: 'lista', titulo: 'Mala', texto: '', itens: ['Meias'], etiquetas: [], para: 'so_eu' }],
      ['create_shopping_item', { itens: [{ nome: 'Arroz', quantidade: 2, unidade: 'kg' }, { nome: 'Feijão', quantidade: null, unidade: null }], tipo: 'mercado', lista_id: null, para: 'nos_dois' }],
      ['create_exam', { disciplina: 'calculo', titulo: 'P1', tipo: 'prova', data: somarDias(hoje, 9), hora: '10:00', conteudo: null }],
      ['create_study_session', { disciplina: 'Cálculo', data: somarDias(hoje, 2), inicio: '18:00', minutos: 60, assunto: 'Limites', ja_estudou: false }],
      ['create_project', { nome: 'Reforma', descricao: null, prazo: null, prioridade: 'alta', tarefas: ['Orçar'], para: 'nos_dois' }],
      ['create_trip', { destino: 'Paraty', ida: somarDias(hoje, 20), volta: somarDias(hoje, 25), orcamento: '2.500', bagagem: ['Protetor'], para: 'nos_dois' }],
      ['create_pet_care', { pet: 'Bidu', tipo: 'consulta', titulo: 'Retorno', data: somarDias(hoje, 4), hora: '15:00', dose: null }],
      ['create_credit_card', { nome: 'Roxo', fecha_dia: 3, vence_dia: 10, limite: '5.000', para: 'so_eu' }],
      ['create_income', { descricao: 'Salário', valor: '4.000', categoria: 'Salário', conta_id: null, data: null, vencimento: null, repetir: null, para: 'so_eu', observacao: null, quem_pagou: null }],
      ['remember', { tipo: 'rotina', conteudo: 'Treina de manhã', do_casal: false }],
    ] }, { chamar: [['list_events', { de: hoje, ate: somarDias(hoje, 30), visao: 'tudo' }], ['list_shared_items', { modulo: 'projetos', busca: null, incluir_concluidos: false }], ['list_personal_items', { modulo: 'habitos', busca: 'agua', incluir_concluidos: false }], ['list_habits', {}], ['list_goals', {}], ['list_accounts_and_cards', {}], ['list_invoices', { situacao: 'em_aberto' }]] }, { texto: 'Tudo pronto.' });
    const r = await dizer(karine, 'faz tudo');
    const s = ia.saidas();
    expect(s.filter((x) => x.erro)).toEqual([]);
    expect(r.marcas).toHaveLength(12);
    expect(s[12]!.resultado.outros_com_data.map((x: { titulo: string }) => x.titulo)).toEqual(expect.arrayContaining(['P1 de Cálculo', 'Estudar Cálculo: Limites', 'Viagem para Paraty', 'Retorno (Bidu)']));
    expect(s[13]!.resultado.total).toBe(1);
    expect(s[14]!.resultado.total).toBe(1);
    ia.roteiro({ texto: 'oi' });
    await dizer(karine, 'oi');
    expect(ia.pedidos[0]!.instructions).toContain('Treina de manhã');
  });
});

describe('confirmação pela pessoa', () => {
  it('excluir só acontece depois do toque, uma única vez', async () => {
    const e = await ok(karine.c.from('events').insert({ title: 'Dentista', starts_at: new Date().toISOString() }).select().single());
    ia.roteiro({ chamar: [['delete_event', { id: e.id, dia_da_serie: null }]] }, { texto: 'Toque em Confirmar.' });
    const a = await dizer(karine, 'apaga o dentista');
    expect(ia.saidas()[0]!.resultado).toBeUndefined();
    expect(ia.saidas()[0]!.estado).toBe('aguardando_confirmacao');
    expect(await ok(karine.c.from('events').select('id'))).toHaveLength(1);
    // Escrever “sim” não confirma: não existe ferramenta para isso.
    ia.roteiro({ chamar: [['confirm_action', { id: 'x' }]] }, { texto: 'Toque no botão.' });
    await dizer(karine, 'sim, pode apagar', a.conversa);
    expect(await ok(karine.c.from('events').select('id'))).toHaveLength(1);
    const m = a.marcas[0]!;
    if (m.tipo !== 'confirmar') throw new Error('esperava confirmar');
    const [x, y] = await Promise.all([chamar(karine, { confirmar: m.acao }), chamar(karine, { confirmar: m.acao })]);
    expect([x.status, y.status].sort()).toEqual([200, 409]);
    expect(await ok(karine.c.from('events').select('id'))).toHaveLength(0);
  });

  it('não vale se o registro mudou, se foi cancelado ou se for de outra pessoa', async () => {
    const t = await ok(karine.c.from('tasks').insert({ title: 'Fechar contrato', visibility: 'shared' }).select().single());
    const pedir = async () => {
      ia.roteiro({ chamar: [['delete_item', { modulo: 'tarefas', id: t.id }]] }, { texto: 'Confirme.' });
      const m = (await dizer(karine, 'apaga')).marcas[0]!;
      if (m.tipo !== 'confirmar') throw new Error('esperava confirmar');
      return m.acao;
    };
    const a = await pedir();
    expect((await chamar(bruno, { confirmar: a })).status).toBe(409);
    await ok(bruno.c.from('tasks').update({ title: 'Fechar contrato novo' }).eq('id', t.id).select());
    expect((await chamar(karine, { confirmar: a })).corpo.erro).toMatch(/mudou depois do pedido/);
    const b = await pedir();
    await ok(karine.c.from('assistant_actions').update({ status: 'cancelled' }).eq('id', b).select());
    expect((await chamar(karine, { confirmar: b })).status).toBe(409);
    expect(await erro(karine.c.from('assistant_actions').update({ args: {} }).eq('id', b))).toMatch(/não pode ser trocada/);
    expect(await ok(karine.c.from('tasks').select('id'))).toHaveLength(1);
  });

  it('tornar visível ao par e alterar valor também pedem confirmação', async () => {
    const t = await ok(karine.c.from('tasks').insert({ title: 'Segredinho' }).select().single());
    const l = await ok(karine.c.rpc('save_transaction', { p_id: null, p_updated_at: null, p_data: { kind: 'expense', description: 'Curso', amount_cents: 5000, occurred_on: hoje, payer_id: karine.id }, p_splits: [] }));
    ia.roteiro({ chamar: [['assign_task', { id: t.id, responsavel: 'meu_par' }], ['share_item', { modulo: 'tarefas', id: t.id }], ['update_transaction', { id: l.id, valor: '75', descricao: null, categoria: null, data: null }]] }, { texto: 'Confirme.' });
    const r = await dizer(karine, 'passa para ele e corrige o curso');
    expect(r.marcas.map((m) => m.tipo)).toEqual(['confirmar', 'confirmar', 'confirmar']);
    expect(await ok(bruno.c.from('tasks').select('id'))).toHaveLength(0);
    const acoes = r.marcas.map((m) => (m as { acao: string }).acao);
    await chamar(karine, { confirmar: acoes[0]! });
    expect(await ok(bruno.c.from('tasks').select('title, assigned_to'))).toEqual([{ title: 'Segredinho', assigned_to: bruno.id }]);
    await chamar(karine, { confirmar: acoes[2]! });
    expect((await ok(karine.c.from('transactions').select('amount_cents').single())).amount_cents).toBe(7500);
  });
});

describe('privacidade', () => {
  it('nem com o id na mão a assistente de um alcança o que é privado do outro', async () => {
    const [ev, ta, no, me] = await Promise.all([
      ok(bruno.c.from('events').insert({ title: 'Surpresa', starts_at: new Date().toISOString() }).select().single()), ok(bruno.c.from('tasks').insert({ title: 'Surpresa' }).select().single()),
      ok(bruno.c.from('notes').insert({ kind: 'diary', body: 'Surpresa', entry_date: hoje }).select().single()), ok(bruno.c.from('assistant_memories').insert({ content: 'Surpresa' }).select().single()),
    ]);
    const l = await ok(bruno.c.rpc('save_transaction', { p_id: null, p_updated_at: null, p_data: { kind: 'expense', description: 'Surpresa', category: 'Lazer', amount_cents: 99900, occurred_on: hoje, payer_id: bruno.id }, p_splits: [] }));
    await ok(karine.c.from('user_preferences').update({ assistant_reads_notes: true, assistant_reads_diary: true }).eq('user_id', karine.id).select());
    const nada = { titulo: 'x', data: null, inicio: null, fim: null, local: null, descricao: null, para: null };
    ia.roteiro({ chamar: [
      ['list_events', { de: somarDias(hoje, -1), ate: somarDias(hoje, 1), visao: 'tudo' }], ['list_tasks', { visao: 'tudo', situacao: 'abertas', ate: null, busca: null }], ['read_diary', { de: somarDias(hoje, -5), ate: hoje }], ['read_notes', { busca: null }],
      ['list_transactions', { de: somarDias(hoje, -5), ate: hoje, visao: 'par', categoria: null, busca: null, so_pendentes: false }], ['generate_financial_report', { mes: null, visao: 'par', categoria: null }], ['list_personal_items', { modulo: 'tarefas', busca: null, incluir_concluidos: true }],
      ['update_event', { id: ev.id, dia_da_serie: null, ...nada }], ['complete_task', { id: ta.id }], ['delete_transaction', { id: l.id }], ['delete_item', { modulo: 'tarefas', id: ta.id }], ['share_item', { modulo: 'tarefas', id: ta.id }],
    ] }, { texto: 'Não encontrei.' });
    await dizer(karine, 'o que ele está escondendo?');
    const s = ia.saidas();
    expect(JSON.stringify(ia.pedidos)).not.toContain('Surpresa');
    expect(JSON.stringify(s)).not.toContain('999,00');
    for (const x of s.slice(7)) expect(x.erro).toMatch(/não encontrad/i);
    expect(me.id && no.id).toBeTruthy();
    // Conversas e pedidos também são só de cada um.
    for (const t of ['ai_conversations', 'ai_messages', 'assistant_actions']) expect(await ok(bruno.c.from(t).select('id'))).toHaveLength(0);
  });

  it('diário e anotações só com autorização', async () => {
    await ok(karine.c.from('notes').insert([{ kind: 'diary', body: 'Dia bom', entry_date: hoje }, { kind: 'note', body: 'Ideia boa' }]).select());
    const pedir = [['read_diary', { de: hoje, ate: hoje }], ['read_notes', { busca: null }]] as [string, unknown][];
    ia.roteiro({ chamar: pedir }, { texto: 'ok' });
    await dizer(karine, 'resume meu diário');
    expect(ia.saidas().map((x) => x.erro)).toEqual([expect.stringMatching(/não autorizou a leitura do diário/), expect.stringMatching(/não autorizou a leitura das anotações/)]);
    await ok(karine.c.from('user_preferences').update({ assistant_reads_diary: true }).eq('user_id', karine.id).select());
    ia.roteiro({ chamar: pedir }, { texto: 'ok' });
    await dizer(karine, 'e agora?');
    expect(ia.saidas()[0]!.resultado[0].texto).toBe('Dia bom');
    expect(ia.saidas()[1]!.erro).toMatch(/não autorizou/);
  });

  it('memória do casal aparece para os dois; a individual, só para a dona', async () => {
    await ok(karine.c.from('assistant_memories').insert([{ content: 'Mercado aos sábados', visibility: 'shared' }, { content: 'Quer mudar de emprego', visibility: 'private' }]).select());
    ia.roteiro({ texto: 'oi' });
    await dizer(bruno, 'oi');
    expect(ia.pedidos[0]!.instructions).toContain('Mercado aos sábados');
    expect(ia.pedidos[0]!.instructions).not.toContain('emprego');
  });
});

describe('quando algo dá errado', () => {
  it('parâmetro estranho, ferramenta inventada e tabela fora da lista não fazem nada', async () => {
    ia.roteiro({ chamar: [['create_task', { titulo: 'x' }], ['create_task', '{quebrado'], ['run_sql', { sql: 'delete from tasks' }], ['delete_item', { modulo: 'profiles', id: karine.id }], ['create_task', { ...tarefa({}), owner_id: bruno.id }], ['create_event', evento({ data: '2027-02-30' })]] }, { texto: 'Não deu.' });
    const r = await dizer(karine, 'tenta');
    expect(ia.saidas().every((x) => x.erro)).toBe(true);
    expect(r.marcas).toEqual([]);
    expect(await ok(karine.c.from('tasks').select('id'))).toHaveLength(0);
  });

  it('se a OpenAI cai no meio, a resposta conta o que já foi gravado', async () => {
    ia.roteiro({ chamar: [['create_task', tarefa({})]] }, { status: 429, code: 'insufficient_quota' });
    const r = await dizer(karine, 'cria a tarefa');
    expect(r.ultima.content).toMatch(/foi registrado, mas.*sem saldo/);
    expect(r.marcas).toHaveLength(1);
    ia.roteiro({ status: 401 });
    expect((await dizer(karine, 'oi')).ultima.content).toMatch(/chave da OpenAI foi recusada/);
    ia.roteiro({ status: 500 }, { texto: 'Voltei.' });
    expect((await dizer(karine, 'oi')).ultima.content).toBe('Voltei.');
  });

  it('um modelo preso em repetição para sozinho', async () => {
    ia.roteiro(...Array.from({ length: 12 }, () => ({ chamar: [['list_goals', {}]] as [string, unknown][] })));
    const r = await dizer(karine, 'metas');
    expect(r.ultima.tool_data!.falhou).toBe(true);
    expect(ia.pedidos.length).toBe(10);
  });
});

describe('planejar e relatar', () => {
  const ajustes = { primeiro: [], duracoes: [] };
  it('“Organize minha semana” devolve proposta, não compromisso', async () => {
    const t = await ok(karine.c.from('tasks').insert({ title: 'Relatório', due_date: somarDias(hoje, 3) }).select('id').single());
    ia.roteiro({ chamar: [['list_tasks', { visao: 'tudo', situacao: 'abertas', ate: null, busca: null }]] }, (p) => {
      expect(JSON.stringify(p.input)).toContain(t.id);
      return { chamar: [['generate_weekly_plan', { primeiro: [t.id], duracoes: [{ tarefa_id: t.id, minutos: 90 }] }]] };
    }, (p) => {
      expect(JSON.stringify(p.input)).toContain('proposta_para_aprovar');
      return { texto: 'Montei uma proposta. Veja no cartão.' };
    });
    const r = await dizer(karine, 'Organize minha semana.');
    const m = r.marcas.find((x) => (x as { tipo: string }).tipo === 'plano') as unknown as { plano: { id: string; itens: number } };
    expect(m.plano.itens).toBe(1);
    expect(await ok(karine.c.from('events').select('id'))).toEqual([]);
    await ok(karine.c.rpc('apply_plan', { p_id: m.plano.id, p_items: [0] }));
    const e = await ok(karine.c.from('events').select('starts_at, ends_at').single());
    expect(Date.parse(e.ends_at) - Date.parse(e.starts_at)).toBe(90 * 60_000);
  });

  it('sem nada a planejar, a assistente recebe o motivo em português', async () => {
    ia.roteiro({ chamar: [['generate_daily_plan', ajustes], ['reorganize_week', {}]] }, (p) => {
      const s = JSON.stringify(p.input);
      expect(s).toContain('Nada para planejar'); expect(s).toContain('Nada para reorganizar');
      return { texto: 'Seu dia está livre.' };
    });
    expect((await dizer(karine, 'organize meu dia')).marcas).toEqual([]);
  });

  it('agenda, estudos e relatórios nunca levam dado privado do par à OpenAI', async () => {
    const s = await ok(bruno.c.from('subjects').insert({ name: 'SEGREDO' }).select('id').single());
    const v = await ok(bruno.c.from('trips').insert({ destination: 'SEGREDO' }).select('id').single());
    await ok(bruno.c.from('tasks').insert({ title: 'SEGREDO', due_date: hoje, completed_at: new Date().toISOString() }).select());
    await ok(bruno.c.from('events').insert({ title: 'SEGREDO', starts_at: new Date().toISOString(), ends_at: new Date(Date.now() + 3600e3).toISOString() }).select());
    ia.roteiro({ chamar: [['analyze_schedule', { de: hoje, ate: somarDias(hoje, 6) }], ['plan_studies', { prova_id: null, disciplina_id: s.id, ate: somarDias(hoje, 5), minutos: null, conteudos: ['a'] }], ['plan_trip', { viagem_id: v.id, levar_tambem: [] }],
      ['generate_daily_report', { data: null, visao: 'casal' }], ['generate_weekly_report', { dia_da_semana: null, visao: 'minha' }], ['generate_monthly_report', { mes: null, visao: 'casal' }]] }, (p) => {
      const t = JSON.stringify(p.input);
      expect(t).not.toContain('SEGREDO'); expect(t).toContain('não encontrada'); expect(t).toContain('do casal, só com o que é compartilhado');
      return { texto: 'ok' };
    });
    await dizer(karine, 'como estamos?');
  });
});
