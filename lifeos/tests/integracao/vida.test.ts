import { beforeAll, describe, expect, it } from 'vitest';
import { casal, erro, ok, type Pessoa } from './apoio';

let karine: Pessoa, bruno: Pessoa;
beforeAll(async () => { ({ karine, bruno } = await casal()); });
const criar = async (p: Pessoa, t: string, v: object) => await ok(p.c.from(t).insert(v).select().single()) as any;

describe('cuidados dos pets', () => {
  it('concluir cria o próximo uma única vez, mesmo com dois toques; desfazer volta atrás', async () => {
    const pet = await criar(karine, 'pets', { name: 'Mel', species: 'Gato', visibility: 'shared' });
    const c = await criar(karine, 'pet_care_records', { pet_id: pet.id, kind: 'vaccine', title: 'V4', due_at: '2027-01-05T13:00:00Z', recurrence_rule: 'FREQ=YEARLY' });
    const p_next = '2028-01-05T13:00:00Z';
    await Promise.all([karine, bruno].map((p) => ok(p.c.rpc('complete_pet_care', { p_id: c.id, p_next }))));
    const todos = await ok(bruno.c.from('pet_care_records').select('*').eq('pet_id', pet.id).order('due_at')) as any[];
    expect(todos).toHaveLength(2);
    expect(todos[1]).toMatchObject({ created_by: karine.id, completed_at: null, title: 'V4', repeated_from: c.id });
    await ok(bruno.c.rpc('reopen_pet_care', { p_id: c.id }));
    expect(await ok(bruno.c.from('pet_care_records').select('id').eq('pet_id', pet.id))).toHaveLength(1);
  });
  it('o par não conclui cuidado de pet particular; repetição exige data', async () => {
    const pet = await criar(karine, 'pets', { name: 'Só meu', species: 'Peixe' });
    const c = await criar(karine, 'pet_care_records', { pet_id: pet.id, kind: 'bath', title: 'x' });
    expect(await erro(bruno.c.rpc('complete_pet_care', { p_id: c.id }))).toMatch(/não encontrado/);
    expect(await erro(bruno.c.rpc('reopen_pet_care', { p_id: c.id }))).toMatch(/não encontrado/);
    await erro(karine.c.from('pet_care_records').insert({ pet_id: pet.id, kind: 'bath', title: 'x', recurrence_rule: 'FREQ=DAILY' }));
  });
});

describe('visão única de prazos', () => {
  const dias = { p_from: '2027-03-10', p_to: '2027-03-10', p_tz: 'America/Sao_Paulo' };
  it('respeita o fuso e só mostra o que cada um pode ver', async () => {
    const curso = await criar(karine, 'courses', { name: 'Direito' });
    const d = await criar(karine, 'subjects', { name: 'Civil', course_id: curso.id });
    // 23h em São Paulo já é dia 11 em UTC.
    await criar(karine, 'exams', { subject_id: d.id, title: 'P1', scheduled_at: '2027-03-11T02:00:00Z' });
    await criar(karine, 'exams', { subject_id: d.id, title: 'Fora', scheduled_at: '2027-03-11T03:00:00Z' });
    await criar(karine, 'trips', { destination: 'Recife', starts_on: '2027-03-10', ends_on: '2027-03-12', visibility: 'shared' });
    const p = await criar(karine, 'projects', { name: 'Encerrado', visibility: 'shared' });
    await criar(karine, 'project_tasks', { project_id: p.id, title: 'x', due_date: '2027-03-10' });
    await ok(karine.c.from('projects').update({ completed_at: '2027-01-01' }).eq('id', p.id).select());
    const nomes = async (q: Pessoa) => (await ok(q.c.rpc('day_items', dias)) as any[]).map((x) => x.title);
    expect(await nomes(karine)).toEqual(['Viagem para Recife', 'P1 de Civil']);
    expect(await nomes(bruno)).toEqual(['Viagem para Recife']);
    // A disciplina segue o curso: compartilhar o curso leva junto a prova.
    await ok(karine.c.from('courses').update({ visibility: 'shared' }).eq('id', curso.id).select());
    expect(await nomes(bruno)).toEqual(['Viagem para Recife', 'P1 de Civil']);
  });
});
