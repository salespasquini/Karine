import { beforeAll, describe, expect, it } from 'vitest';
import { casal, erro, ok, type Pessoa } from './apoio';

let karine: Pessoa, bruno: Pessoa;
beforeAll(async () => { ({ karine, bruno } = await casal()); });
const criar = async (p: Pessoa, t: string, v: object) => await ok(p.c.from(t).insert(v).select().single()) as any;

describe('tarefas que se repetem', () => {
  it('concluir cria a próxima uma única vez, com autoria, responsável e etapas', async () => {
    const t = await criar(karine, 'tasks', { title: 'Lixo', due_date: '2027-01-04', recurrence_rule: 'FREQ=WEEKLY', visibility: 'shared', assigned_to: bruno.id });
    const etapa = await criar(karine, 'tasks', { title: 'Reciclável', parent_id: t.id });
    await ok(bruno.c.rpc('complete_task', { p_id: etapa.id }));
    const r = await Promise.all([1, 2, 3].map(() => bruno.c.rpc('complete_task', { p_id: t.id, p_next: '2027-01-11' })));
    expect(r.filter((x) => x.data)).toHaveLength(1);
    const lista = await ok(karine.c.from('tasks').select('*').is('parent_id', null).order('due_date')) as any[];
    expect(lista).toHaveLength(2);
    expect(lista[0]).toMatchObject({ completed_by: bruno.id, status: 'done' });
    expect(lista[1]).toMatchObject({ due_date: '2027-01-11', created_by: karine.id, owner_id: karine.id, assigned_to: bruno.id, status: 'todo', completed_at: null });
    expect(await ok(karine.c.from('tasks').select('title, completed_at').eq('parent_id', lista[1].id))).toEqual([{ title: 'Reciclável', completed_at: null }]);

    // Desfazer remove a próxima intocada; se já foi editada, ela fica.
    await ok(bruno.c.rpc('reopen_task', { p_id: t.id }));
    expect(await ok(karine.c.from('tasks').select('id').is('parent_id', null))).toHaveLength(1);
    const nova = await ok(bruno.c.rpc('complete_task', { p_id: t.id, p_next: '2027-01-11' }));
    await ok(karine.c.from('tasks').update({ title: 'Lixo e vidro' }).eq('id', nova).select());
    await ok(bruno.c.rpc('reopen_task', { p_id: t.id }));
    expect(await ok(karine.c.from('tasks').select('id').eq('id', nova))).toHaveLength(1);
  });
  it('ninguém conclui nem separa o que é privado do outro', async () => {
    const t = await criar(karine, 'tasks', { title: 'x', due_date: '2027-01-04', recurrence_rule: 'FREQ=DAILY' });
    const e = await criar(karine, 'events', { title: 'x', starts_at: '2027-01-04T12:00:00Z', recurrence_rule: 'FREQ=DAILY' });
    expect(await erro(bruno.c.rpc('complete_task', { p_id: t.id }))).toMatch(/não encontrada/);
    expect(await erro(bruno.c.rpc('reopen_task', { p_id: t.id }))).toMatch(/não encontrada/);
    expect(await erro(bruno.c.rpc('detach_event', { p_id: e.id, p_day: '2027-01-05', p_updated_at: e.updated_at }))).toMatch(/não encontrado/);
  });
  it('recusa regra desconhecida e repetição sem data', async () => {
    expect(await erro(karine.c.from('tasks').insert({ title: 'x', due_date: '2027-01-01', recurrence_rule: 'FREQ=HOURLY' }))).toMatch(/regra_valida/);
    expect(await erro(karine.c.from('tasks').insert({ title: 'x', recurrence_rule: 'FREQ=DAILY' }))).toMatch(/regra_valida/);
  });
});

it('separar um dia da série preserva autor, horário e duração', async () => {
  const e = await criar(karine, 'events', { title: 'Terapia', starts_at: '2027-01-04T22:00:00Z', ends_at: '2027-01-04T23:30:00Z', recurrence_rule: 'FREQ=WEEKLY', visibility: 'shared' });
  const id = await ok(bruno.c.rpc('detach_event', { p_id: e.id, p_day: '2027-01-11', p_updated_at: e.updated_at }));
  const avulso = await ok(karine.c.from('events').select('*').eq('id', id).single()) as any;
  expect(avulso).toMatchObject({ created_by: karine.id, updated_by: bruno.id, recurrence_rule: null, visibility: 'shared' });
  expect([avulso.starts_at, avulso.ends_at].map((x) => new Date(x).toISOString())).toEqual(['2027-01-11T22:00:00.000Z', '2027-01-11T23:30:00.000Z']);
  expect((await ok(karine.c.from('events').select('excluded_dates').eq('id', e.id).single()) as any).excluded_dates).toEqual(['2027-01-11']);
  expect(await erro(karine.c.rpc('detach_event', { p_id: e.id, p_day: '2027-01-18', p_updated_at: e.updated_at }))).toMatch(/mudou em outro aparelho/);
});
