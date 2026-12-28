import { createDecipheriv, createECDH, hkdfSync, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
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

/** Um iPhone de mentira: guarda as próprias chaves e abre o que chega, como o navegador faz (RFC 8291). */
function navegador(nome: string) {
  const ec = createECDH('prime256v1'); ec.generateKeys();
  const auth = randomBytes(16);
  const caminho = `/web/${nome}`;
  return {
    caminho, endereco: `http://host.docker.internal:54431${caminho}`, p256dh: ec.getPublicKey('base64url'), auth: auth.toString('base64url'),
    abrir(c: Buffer) {
      const [sal, dele] = [c.subarray(0, 16), c.subarray(21, 86)];
      const base = Buffer.from(hkdfSync('sha256', ec.computeSecret(dele), auth, Buffer.concat([Buffer.from('WebPush: info\0'), ec.getPublicKey(), dele]), 32));
      const d = createDecipheriv('aes-128-gcm', Buffer.from(hkdfSync('sha256', base, sal, 'Content-Encoding: aes128gcm\0', 16)), Buffer.from(hkdfSync('sha256', base, sal, 'Content-Encoding: nonce\0', 12)));
      d.setAuthTag(c.subarray(-16));
      const t = Buffer.concat([d.update(c.subarray(86, -16)), d.final()]);
      return JSON.parse(t.subarray(0, t.lastIndexOf(2)).toString()) as { titulo: string; corpo: string; tabela: string; id: string };
    },
  };
}
const sql = (q: string) => execFileSync('docker', ['exec', '-i', 'lifeos-db', 'sh', '-c', 'PGPASSWORD=$POSTGRES_PASSWORD psql -h 127.0.0.1 -U postgres -d postgres -v ON_ERROR_STOP=1 -At'], { encoding: 'utf8', input: q });
const ligarWeb = async (p: Pessoa, n: ReturnType<typeof navegador>) => ok(p.c.rpc('register_web_device', { p_endpoint: n.endereco, p_p256dh: n.p256dh, p_auth: n.auth }));

describe('avisos na Tela de Início, sem conta da Apple', () => {
  const chave = async (p: Pessoa) => (await p.c.functions.invoke('avisar', { body: { acao: 'chave' } })).data as { chave?: string } | null;
  beforeEach(async () => { push.web.length = 0; push.vencidos.clear(); expect((await chave(karine))?.chave).toMatch(/^[\w-]{87}$/); });

  it('o que o par fez chega cifrado, só para o aparelho dele', async () => {
    const [b, k] = [navegador('bruno'), navegador('karine')];
    await ligarWeb(bruno, b); await ligarWeb(karine, k);
    expect((await chave(bruno))?.chave).toBe((await chave(karine))?.chave);
    const t = await novo(karine, 'tasks', { title: 'Comprar ração', visibility: 'shared' });
    await ate(() => push.web.length > 0);
    expect(push.web).toHaveLength(1);
    const [m] = push.web;
    expect(m!.caminho).toBe(b.caminho);
    expect(m!.cabecalhos).toMatchObject({ 'content-encoding': 'aes128gcm', authorization: expect.stringMatching(/^vapid t=.+, k=/) });
    expect(m!.corpo.toString('latin1')).not.toContain('Comprar');
    expect(b.abrir(m!.corpo)).toMatchObject({ titulo: 'Karine criou uma tarefa', tabela: 'tasks', id: t.id });
    expect(() => k.abrir(m!.corpo)).toThrow();
  });

  it('lembrete sai na hora com o app fechado; o atrasado demais, não', async () => {
    const k = navegador('karine2'); await ligarWeb(karine, k);
    const em = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
    const lembrete = (key: string, send_at: string) => ({ key, send_at, title: key, body: 'às 15:00', record_table: 'events', record_id: karine.id });
    expect(await ok(karine.c.rpc('set_reminders', { p_items: [lembrete('Dentista', em(5)), lembrete('Futuro', em(60)), lembrete('Passado', em(-5))] }))).toBe(2);
    expect(await ok(karine.c.rpc('set_reminders', { p_items: [lembrete('Dentista', em(5)), lembrete('Velho', em(6)), lembrete('Futuro', em(60))] }))).toBe(3);
    expect(await ok(bruno.c.from('reminders').select('id'))).toEqual([]);
    sql(`update public.reminders set send_at = case key when 'Dentista' then now() - interval '20 seconds' else now() - interval '3 hours' end where user_id = '${karine.id}' and key <> 'Futuro'; select app_private.send_reminders()`);
    await ate(() => push.web.length > 0); await new Promise((r) => setTimeout(r, 500));
    expect(push.web.map((x) => k.abrir(x.corpo).titulo)).toEqual(['Dentista']);
    expect((await ok(karine.c.from('reminders').select('key'))).map((x: { key: string }) => x.key)).toEqual(['Futuro']);
    expect(sql("select schedule from cron.job where jobname = 'lifeos-lembretes'").trim()).toBe('* * * * *');
  });

  it('aparelho que não existe mais é esquecido', async () => {
    const b = navegador('velho'); push.vencidos.add(b.caminho); await ligarWeb(bruno, b);
    await novo(karine, 'tasks', { title: 'X', visibility: 'shared' });
    let l: unknown[] = [1];
    for (let i = 0; i < 40 && l.length; i++) { l = await ok(bruno.c.from('devices').select('id')); await new Promise((r) => setTimeout(r, 100)); }
    expect(l).toEqual([]);
  });

  it('ninguém usa o servidor para chamar outros endereços nem lê a chave que assina', async () => {
    const n = navegador('x');
    expect(await erro(karine.c.rpc('register_web_device', { p_endpoint: 'https://exemplo.com/a', p_p256dh: n.p256dh, p_auth: n.auth }))).toMatch(/não é aceito/);
    expect(await erro(karine.c.rpc('push_take', { p_ticket: 'x' }))).toMatch(/permission denied/);
    expect(await erro(karine.c.rpc('push_setup', { p_url: 'https://exemplo.com', p_key: {} }))).toMatch(/inválido/);
    const { novoCliente } = await import('./apoio');
    const fora = novoCliente();
    expect(await erro(fora.rpc('push_take', { p_ticket: 'x' }))).toMatch(/inválido/);
    expect(await erro(fora.rpc('push_setup', { p_url: 'https://abc.supabase.co', p_key: {} }))).toMatch(/permission denied/);
    expect((await fora.functions.invoke('avisar', { body: { acao: 'chave' } })).error).toBeTruthy();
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
