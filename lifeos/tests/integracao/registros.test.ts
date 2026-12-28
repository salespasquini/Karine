import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { admin, casal, erro, novoCliente, ok, type Pessoa } from './apoio';

let karine: Pessoa, bruno: Pessoa;
beforeAll(async () => { ({ karine, bruno } = await casal()); });

const criar = async (p: Pessoa, t: string, v: object) => await ok(p.c.from(t).insert(v).select().single()) as any;
const ver = async (p: Pessoa, t: string, id: string) => (await ok(p.c.from(t).select('*').eq('id', id)) as any[])[0];

/** Um registro mínimo por tabela. Tabela nova sem exemplo aqui faz o teste falhar. */
const PAIS: Record<string, [string, string]> = {
  pet_care_records: ['pet_id', 'pets'], transaction_splits: ['transaction_id', 'transactions'],
  habit_logs: ['habit_id', 'habits'], goal_milestones: ['goal_id', 'goals'],
  shopping_items: ['list_id', 'shopping_lists'], project_tasks: ['project_id', 'projects'],
  study_topics: ['subject_id', 'subjects'], trip_items: ['trip_id', 'trips'],
  exams: ['subject_id', 'subjects'], study_sessions: ['subject_id', 'subjects'],
};
const EXEMPLOS: Record<string, object> = {
  trips: { destination: 'Lisboa' }, pets: { name: 'Mel', species: 'gato' }, pet_care_records: { kind: 'vaccine', title: 'V4' },
  events: { title: 'Consulta', starts_at: '2027-01-10T12:00:00Z' }, tasks: { title: 'Ração' }, accounts: { name: 'Conta' },
  credit_cards: { name: 'Cartão', closing_day: 5, due_day: 12 },
  invoices: {},
  transactions: { kind: 'expense', description: 'Mercado', amount_cents: 18000, occurred_on: '2027-01-02' },
  transaction_splits: { amount_cents: 18000 }, invoice_items: {},
  budgets: { category: 'Mercado', limit_cents: 150000 }, habits: { name: 'Água' }, habit_logs: { logged_on: '2027-01-02' },
  goals: { title: 'Ler', period: 'year' }, goal_milestones: { title: '1º livro' }, notes: { kind: 'note', body: 'oi' },
  shopping_lists: { name: 'Mercado' }, shopping_items: { name: 'Café' }, projects: { name: 'Site' }, project_tasks: { title: 'Texto' },
  courses: { name: 'Direito' }, subjects: { name: 'Civil' }, exams: { title: 'P1' },
  study_sessions: { starts_at: '2027-01-02T12:00:00Z', duration_minutes: 50 },
  study_topics: { title: 'Contratos' }, trip_items: { kind: 'packing', title: 'Passaporte' },
  workouts: { modality: 'Corrida', starts_at: '2027-01-02T12:00:00Z' },
  sleep_logs: { slept_at: '2027-01-01T23:00:00-03:00', woke_at: '2027-01-02T07:00:00-03:00' },
  assistant_memories: { content: 'Prefere manhã' },
};
async function exemplo(p: Pessoa, t: string, visibility: string): Promise<any> {
  if (t === 'invoices' || t === 'invoice_items') {
    // Fatura só nasce de uma compra no cartão.
    const cartao = await exemplo(p, 'credit_cards', visibility);
    const compra = await criar(p, 'transactions', { ...EXEMPLOS.transactions, credit_card_id: cartao.id, visibility });
    const [item] = await ok(p.c.from('invoice_items').select('*').eq('transaction_id', compra.id)) as any[];
    return t === 'invoice_items' ? item : ver(p, 'invoices', item.invoice_id);
  }
  const pai = PAIS[t];
  const ligacao = pai ? { [pai[0]]: (await exemplo(p, pai[1], visibility)).id } : { visibility };
  return criar(p, t, { ...EXEMPLOS[t], ...ligacao });
}

describe('isolamento por RLS, em todas as tabelas', () => {
  it('a lista de exemplos cobre todas as tabelas expostas', async () => {
    const spec = await (await fetch(`${(admin as any).supabaseUrl}/rest/v1/`, {
      headers: { apikey: (admin as any).supabaseKey, authorization: `Bearer ${(admin as any).supabaseKey}` },
    })).json() as { definitions: Record<string, unknown> };
    const semVisibilidade = ['profiles', 'user_preferences', 'households', 'household_members', 'invitations', 'audit_logs', 'ai_conversations', 'ai_messages', 'assistant_actions', 'plans', 'devices', 'reminders', 'google_connections', 'google_links', 'notifications', 'invoice_totals', 'home_computers', 'ai_jobs'];
    expect(Object.keys(spec.definitions).sort()).toEqual([...Object.keys(EXEMPLOS), ...semVisibilidade].sort());
  });

  it.each(Object.keys(EXEMPLOS))('%s: privado é invisível e intocável; compartilhado é dos dois', async (t) => {
    const meu = await exemplo(karine, t, 'private');
    expect(meu).toMatchObject({ visibility: 'private', owner_id: karine.id, household_id: null });
    expect(await ver(bruno, t, meu.id)).toBeUndefined();
    const mexer = [bruno.c.from(t).update({ completed_at: '2027-01-01' }).eq('id', meu.id).select(), bruno.c.from(t).delete().eq('id', meu.id).select()];
    for (const q of mexer) {
      if (t === 'invoices' || t === 'invoice_items') expect(await erro(q)).toMatch(/permission denied/);
      else expect(await ok(q)).toEqual([]);
    }
    expect((await ver(karine, t, meu.id)).completed_at).toBeNull();

    const nosso = await exemplo(karine, t, 'shared');
    expect((await ver(bruno, t, nosso.id)).created_by).toBe(karine.id);
    const { data } = await novoCliente().from(t).select('id');
    expect(data).toBeNull();
  });

  it('conversas e notificações nunca passam para o par', async () => {
    const conv = await criar(karine, 'ai_conversations', { title: 'x' });
    await criar(karine, 'ai_messages', { conversation_id: conv.id, role: 'user', content: 'segredo' });
    expect(await erro(karine.c.from('notifications').insert({ kind: 'task', title: 'x' }))).toMatch(/permission denied/);
    // Cada pessoa tem os seus avisos: criar algo compartilhado avisa a outra, e só ela lê.
    await criar(karine, 'notes', { title: 'nossa', visibility: 'shared' });
    expect((await ok(bruno.c.from('notifications').select('user_id'))).every((n: { user_id: string }) => n.user_id === bruno.id)).toBe(true);
    expect(await ok(karine.c.from('notifications').select('id').eq('actor_id', karine.id))).toEqual([]);
    for (const t of ['ai_conversations', 'ai_messages', 'assistant_actions']) expect(await ok(bruno.c.from(t).select('id'))).toEqual([]);
    await erro(bruno.c.from('ai_messages').insert({ conversation_id: conv.id, role: 'user', content: 'oi' }));
    await erro(bruno.c.from('ai_messages').insert({ conversation_id: conv.id, user_id: karine.id, role: 'user', content: 'oi' }));
  });

  it('funções internas não são chamáveis pela API', async () => {
    expect(await erro(karine.c.rpc('leave', { p_user: bruno.id }))).toMatch(/not find/);
    expect(await erro(novoCliente().rpc('leave_household'))).toMatch(/permission denied/);
    expect(await erro(novoCliente().rpc('delete_my_account'))).toMatch(/permission denied/);
  });
});

describe('autoria', () => {
  it('o banco ignora autoria enviada pelo aplicativo', async () => {
    const t = await criar(karine, 'tasks', { title: 'x', created_by: bruno.id, owner_id: bruno.id, updated_by: bruno.id, created_at: '2000-01-01' });
    expect(t).toMatchObject({ created_by: karine.id, owner_id: karine.id, updated_by: null });
    expect(new Date(t.created_at).getFullYear()).toBeGreaterThan(2020);
  });

  it('“Criado por Karine. Última alteração por Bruno.” e “Concluído por Bruno.”', async () => {
    const ev = await criar(karine, 'events', { title: 'Veterinário', starts_at: '2027-01-10T12:00:00Z', visibility: 'shared' });
    await ok(bruno.c.from('events').update({ starts_at: '2027-01-10T15:00:00Z', created_by: bruno.id }).eq('id', ev.id).select());
    expect(await ver(karine, 'events', ev.id)).toMatchObject({ created_by: karine.id, updated_by: bruno.id });

    const t = await criar(karine, 'tasks', { title: 'Comprar ração', visibility: 'shared', assigned_to: bruno.id });
    expect(t.visibility).toBe('shared_assigned');
    await ok(bruno.c.from('tasks').update({ status: 'done', completed_by: karine.id }).eq('id', t.id).select());
    const feito = await ver(karine, 'tasks', t.id);
    expect(feito).toMatchObject({ created_by: karine.id, completed_by: bruno.id, status: 'done' });
    // Editar depois não troca quem concluiu.
    await ok(karine.c.from('tasks').update({ title: 'Ração 10 kg' }).eq('id', t.id).select());
    expect(await ver(karine, 'tasks', t.id)).toMatchObject({ completed_by: bruno.id, completed_at: feito.completed_at, updated_by: karine.id });
    await ok(karine.c.from('tasks').update({ completed_at: null }).eq('id', t.id).select());
    expect(await ver(karine, 'tasks', t.id)).toMatchObject({ completed_by: null, status: 'todo' });

    const log = await ok(bruno.c.from('audit_logs').select('action, actor_id, label').eq('record_id', t.id).order('id'));
    expect(log).toEqual([
      { action: 'created', actor_id: karine.id, label: 'Comprar ração' }, { action: 'completed', actor_id: bruno.id, label: 'Comprar ração' },
      { action: 'updated', actor_id: karine.id, label: 'Ração 10 kg' }, { action: 'reopened', actor_id: karine.id, label: 'Ração 10 kg' },
    ]);
  });

  it('o histórico guarda antes e depois, e ninguém o altera', async () => {
    const t = await criar(karine, 'transactions', { ...EXEMPLOS.transactions, visibility: 'shared' });
    await ok(bruno.c.from('transactions').update({ amount_cents: 19000 }).eq('id', t.id).select());
    const [l] = await ok(karine.c.from('audit_logs').select('*').eq('record_id', t.id).eq('action', 'updated')) as any[];
    expect(l.changes).toEqual({ amount_cents: { de: 18000, para: 19000 } });
    expect(await erro(karine.c.from('audit_logs').delete().eq('id', l.id))).toMatch(/permission denied/);
    expect(await erro(karine.c.from('audit_logs').insert({ action: 'created' }))).toMatch(/permission denied/);
  });
});

describe('mudança de visibilidade', () => {
  it('compartilhar não revela o passado privado', async () => {
    // Palavras que não cabem num uuid (hexadecimal), senão a busca acerta um id por acaso.
    const n = await criar(karine, 'notes', { title: 'rascunho secreto', body: 'texto oculto' });
    await ok(karine.c.from('notes').update({ title: 'Lista de presentes', body: 'bbb', visibility: 'shared' }).eq('id', n.id).select());
    expect(JSON.stringify(await ok(bruno.c.from('audit_logs').select('*').eq('record_id', n.id)))).not.toMatch(/secreto|oculto/);
  });

  it('tornar privado e editar junto não vaza o texto novo', async () => {
    const n = await criar(karine, 'notes', { title: 'Público', visibility: 'shared' });
    await ok(karine.c.from('notes').update({ title: 'surpresa', visibility: 'private' }).eq('id', n.id).select());
    expect(await ver(bruno, 'notes', n.id)).toBeUndefined();
    expect(JSON.stringify(await ok(bruno.c.from('audit_logs').select('*').eq('record_id', n.id)))).not.toMatch(/surpresa/);
  });

  it('só quem controla pode tornar privado', async () => {
    const n = await criar(karine, 'notes', { title: 'x', visibility: 'shared' });
    expect(await erro(bruno.c.from('notes').update({ visibility: 'private' }).eq('id', n.id))).toMatch(/Só quem controla/);
  });

  it('responsável exige compartilhamento e precisa ser do espaço', async () => {
    expect(await erro(karine.c.from('tasks').insert({ title: 'x', assigned_to: bruno.id }))).toMatch(/Compartilhe/);
    expect(await erro(karine.c.from('tasks').insert({ title: 'x', visibility: 'shared', assigned_to: crypto.randomUUID() }))).toMatch(/responsável/);
  });

  it('itens acompanham o registro principal, inclusive em dois níveis', async () => {
    const card = await criar(karine, 'credit_cards', EXEMPLOS.credit_cards);
    const compra = await criar(karine, 'transactions', { ...EXEMPLOS.transactions, credit_card_id: card.id, visibility: 'shared' });
    const [item] = await ok(karine.c.from('invoice_items').select('*').eq('transaction_id', compra.id)) as any[];
    const fatura = { id: item.invoice_id };
    expect(await ver(bruno, 'invoice_items', item.id)).toBeUndefined();
    await ok(karine.c.from('credit_cards').update({ visibility: 'shared' }).eq('id', card.id).select());
    expect((await ver(bruno, 'invoice_items', item.id)).amount_cents).toBe(18000);
    await ok(karine.c.from('credit_cards').update({ visibility: 'private' }).eq('id', card.id).select());
    expect(await ver(bruno, 'invoice_items', item.id)).toBeUndefined();
    expect(await ver(bruno, 'invoices', fatura.id)).toBeUndefined();
  });

  it('item não pode fugir da visibilidade do principal nem se pendurar em registro alheio', async () => {
    const lista = await criar(karine, 'shopping_lists', { name: 'Presentes' });
    const i = await criar(karine, 'shopping_items', { list_id: lista.id, name: 'Relógio', visibility: 'shared' });
    expect(i.visibility).toBe('private');
    expect(await erro(bruno.c.from('shopping_items').insert({ list_id: lista.id, name: 'x' }))).toMatch(/principal não encontrado/);
    const conta = await criar(karine, 'accounts', { name: 'Minha' });
    expect(await erro(bruno.c.from('transactions').insert({ ...EXEMPLOS.transactions, account_id: conta.id }))).toMatch(/relacionado não encontrado/);
  });
});

describe('integridade', () => {
  it('dinheiro não aceita fração de centavo nem valor negativo', async () => {
    await erro(karine.c.from('transactions').insert({ ...EXEMPLOS.transactions, amount_cents: 10.5 }));
    await erro(karine.c.from('transactions').insert({ ...EXEMPLOS.transactions, amount_cents: -1 }));
  });
  it('o diário não pode ser compartilhado, nem ao criar nem depois', async () => {
    await erro(karine.c.from('notes').insert({ kind: 'diary', body: 'x', visibility: 'shared' }));
    const d = await criar(karine, 'notes', { kind: 'diary', body: 'x' });
    await erro(karine.c.from('notes').update({ visibility: 'shared' }).eq('id', d.id));
    const n = await criar(karine, 'notes', { kind: 'note', body: 'x', visibility: 'shared' });
    await erro(karine.c.from('notes').update({ kind: 'diary' }).eq('id', n.id));
    expect(await ver(bruno, 'notes', d.id)).toBeUndefined();
  });
  it('hábito do casal: cada um registra o seu, e repetir o dia atualiza', async () => {
    const h = await criar(karine, 'habits', { name: 'Água', visibility: 'shared', target_count: 8 });
    const reg = (p: Pessoa, count: number) => ok(p.c.from('habit_logs').upsert({ habit_id: h.id, created_by: p.id, logged_on: '2027-01-02', count }, { onConflict: 'habit_id,created_by,logged_on' }).select());
    await reg(karine, 1); await reg(bruno, 3); await reg(karine, 5);
    const l = await ok(bruno.c.from('habit_logs').select('created_by, count').eq('habit_id', h.id)) as any[];
    expect(new Set(l.map((x) => `${x.created_by} ${x.count}`))).toEqual(new Set([`${karine.id} 5`, `${bruno.id} 3`]));
  });
  it('o mesmo evento do Google não entra duas vezes', async () => {
    const e = { ...EXEMPLOS.events, external_source: 'google', external_id: 'abc' };
    await criar(karine, 'events', e);
    expect(await erro(karine.c.from('events').insert(e))).toMatch(/duplicate/);
  });
});

describe('tempo real', () => {
  const canais: (() => unknown)[] = [];
  afterAll(async () => { for (const f of canais) await f(); });

  it('o par recebe o compartilhado e nunca o privado', async () => {
    const recebidos: any[] = [];
    const { data: { session } } = await bruno.c.auth.getSession();
    await bruno.c.realtime.setAuth(session!.access_token);
    const canal = bruno.c.channel('t').on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_lists' }, (p) => recebidos.push(p.new));
    canais.push(() => bruno.c.removeChannel(canal));
    const pronto = new Promise<void>((res, rej) => {
      canal.on('system', {}, (m: any) => (m.status === 'ok' ? res() : rej(new Error(m.message))));
      canal.subscribe((s, e) => { if (s === 'CHANNEL_ERROR') rej(e ?? new Error(s)); });
    });
    await pronto;
    await criar(karine, 'shopping_lists', { name: 'secreta' });
    await criar(karine, 'shopping_lists', { name: 'comum', visibility: 'shared' });
    await expect.poll(() => recebidos.map((r) => r.name), { timeout: 10000 }).toContain('comum');
    expect(recebidos.map((r) => r.name)).not.toContain('secreta');
  }, 30000);
});
