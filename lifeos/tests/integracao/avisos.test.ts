import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { lerFontes } from '@/dados/avisos';
import { montarAvisos } from '@/domain/avisos';
import { instante, noFuso, somarDias } from '@/domain/calendario';
import { casal, erro, ok, type Pessoa } from './apoio';
import { abrirPush } from './google-falso.mjs';

const fuso = 'America/Sao_Paulo';
const hoje = noFuso(new Date(), fuso).dia;
let push: Awaited<ReturnType<typeof abrirPush>>;
let karine: Pessoa;
let bruno: Pessoa;
const novo = async (p: Pessoa, t: string, v: object) => await ok(p.c.from(t).insert(v).select().single());
const avisos = async (p: Pessoa) => await ok(p.c.from('notifications').select('*').order('created_at'));
const token = (n: string) => `ExponentPushToken[${n.padEnd(20, 'x')}]`;
const ate = async (f: () => boolean) => { for (let i = 0; i < 60 && !f(); i++) await new Promise((r) => setTimeout(r, 100)); };

beforeAll(async () => { push = await abrirPush(); });
afterAll(() => push.fechar());
beforeEach(async () => { ({ karine, bruno } = await casal()); push.recebidos.length = 0; });

describe('o que o par fez', () => {
  it('diz quem criou e quem é responsável, chega ao par e nunca a quem fez', async () => {
    await ok(bruno.c.rpc('register_device', { p_token: token('bruno') }));
    await ok(karine.c.rpc('register_device', { p_token: token('karine') }));
    const t = await novo(karine, 'tasks', { title: 'Comprar ração', visibility: 'shared_assigned', assigned_to: bruno.id });
    const [a] = await avisos(bruno);
    expect(a).toMatchObject({ title: 'Karine criou uma tarefa', body: 'Comprar ração\nResponsável: Bruno', record_id: t.id, actor_id: karine.id, assigned_to: bruno.id });
    expect(await avisos(karine)).toEqual([]);
    await ate(() => push.recebidos.length > 0);
    expect(push.recebidos).toEqual([expect.objectContaining({ to: token('bruno'), title: a.title, data: { tabela: 'tasks', id: t.id } })]);
    await ok(bruno.c.from('tasks').update({ completed_at: new Date().toISOString() }).eq('id', t.id).select());
    expect((await avisos(karine)).map((x: { title: string }) => x.title)).toEqual(['Bruno concluiu uma tarefa']);
  });

  it('nada privado vira aviso; compartilhar depois, sim', async () => {
    const t = await novo(karine, 'tasks', { title: 'Presente surpresa' });
    await novo(karine, 'transactions', { kind: 'expense', description: 'Segredo', amount_cents: 100, occurred_on: hoje });
    expect(await avisos(bruno)).toEqual([]);
    await ok(karine.c.from('tasks').update({ visibility: 'shared' }).eq('id', t.id).select());
    expect((await avisos(bruno)).map((x: { title: string }) => x.title)).toEqual(['Karine compartilhou uma tarefa']);
  });

  it('avisa mudança de data e de responsável, não cada retoque', async () => {
    const t = await novo(karine, 'tasks', { title: 'Mercado', visibility: 'shared', due_date: hoje });
    const mudar = (m: object) => ok(karine.c.from('tasks').update(m).eq('id', t.id).select());
    await mudar({ description: 'detalhe' }); await mudar({ due_date: somarDias(hoje, 1) }); await mudar({ visibility: 'shared_assigned', assigned_to: bruno.id }); 
    await ok(karine.c.from('tasks').delete().eq('id', t.id).select());
    expect((await avisos(bruno)).map((x: { title: string }) => x.title)).toEqual(['Karine criou uma tarefa', 'Karine mudou a data de uma tarefa', 'Karine passou uma tarefa para você', 'Karine excluiu uma tarefa']);
  });

  it('respeita quem desligou, não faz rajada, e o aparelho muda de dono', async () => {
    await ok(bruno.c.rpc('register_device', { p_token: token('mesmo') }));
    for (let i = 0; i < 6; i++) await novo(karine, 'tasks', { title: `T${i}`, visibility: 'shared' });
    await ate(() => push.recebidos.length >= 3);
    await new Promise((r) => setTimeout(r, 800));
    expect(push.recebidos).toHaveLength(3);
    expect(await avisos(bruno)).toHaveLength(6);
    await ok(karine.c.from('user_preferences').update({ notification_settings: { casal: false } }).eq('user_id', karine.id).select());
    await ok(karine.c.rpc('register_device', { p_token: token('mesmo') }));
    expect(await ok(bruno.c.from('devices').select('token'))).toEqual([]);
    push.recebidos.length = 0;
    await novo(bruno, 'tasks', { title: 'X', visibility: 'shared' });
    await new Promise((r) => setTimeout(r, 800));
    expect(push.recebidos).toEqual([]);
    expect(await avisos(karine)).toHaveLength(1);
    expect(await erro(karine.c.rpc('register_device', { p_token: 'http://x' }))).toBeTruthy();
    expect(await erro(karine.c.from('notifications').update({ title: 'x' }).eq('user_id', karine.id))).toMatch(/permission denied/);
    await ok(karine.c.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null).select());
  });
});

it('os lembretes saem do banco com a privacidade de cada um', async () => {
  const a = somarDias(hoje, 2);
  await novo(karine, 'events', { title: 'Consulta', starts_at: instante(a, '15:00', fuso).toISOString(), ends_at: instante(a, '16:00', fuso).toISOString(), timezone: fuso, reminder_minutes: [60] });
  await novo(karine, 'transactions', { kind: 'expense', description: 'Luz', amount_cents: 100, occurred_on: hoje, due_on: a, visibility: 'shared', payer_id: bruno.id });
  await novo(karine, 'habits', { name: 'Ler', reminder_times: ['21:00'], weekdays: [0, 1, 2, 3, 4, 5, 6] });
  const pet = await novo(karine, 'pets', { name: 'Mel', species: 'cat', visibility: 'shared' });
  await novo(karine, 'pet_care_records', { pet_id: pet.id, title: 'Vacina', kind: 'vaccine', due_at: instante(a, '10:00', fuso).toISOString() });
  const ver = async (p: Pessoa) => montarAvisos(await lerFontes(p.c, p.id, hoje, 5, fuso), { agora: instante(hoje, '00:00', fuso), hoje, fuso, eu: p.id, nomes: { [karine.id]: 'Karine', [bruno.id]: 'Bruno' }, horaDoAviso: '09:00:00', ajustes: {}, dias: 5 });
  const titulos = (l: { titulo: string }[]) => [...new Set(l.map((x) => x.titulo))].sort();
  const k = await ver(karine);
  expect(titulos(k)).toEqual(['Consulta', 'Ler', 'Vacina (Mel)']);
  expect(noFuso(k.find((x) => x.titulo === 'Consulta')!.quando, fuso)).toEqual({ dia: a, hora: '14:00' });
  const b = await ver(bruno);
  expect(titulos(b)).toEqual(['Luz', 'Vacina (Mel)']);
  expect(b.find((x) => x.titulo === 'Luz')!.corpo).toBe('Conta que vence amanhã\nCriado por Karine · Sem responsável');
});
