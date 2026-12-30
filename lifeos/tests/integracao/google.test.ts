import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { instante, noFuso, somarDias } from '@/domain/calendario';
import { atenderGoogle, idNoGoogle } from '../../servidor/google-agenda';
import { cadastrar, casal, limpar, ok, type Pessoa } from './apoio';
import { abrirGoogle, type GoogleFalso } from './google-falso.mjs';

const env = JSON.parse(readFileSync(new URL('../../.stack/env.json', import.meta.url), 'utf8')) as { url: string; anon: string };
const fuso = 'America/Sao_Paulo';
const hoje = noFuso(new Date(), fuso).dia;
const em = (n: number, h: string) => instante(somarDias(hoje, n), h, fuso).toISOString();
let g: GoogleFalso;
let karine: Pessoa;
let bruno: Pessoa;

type Resposta = { ok?: boolean; url?: string; erro?: string; codigo?: string; importados?: number; atualizados?: number; enviados?: number; removidos?: number; completo?: boolean; em_andamento?: boolean };
async function chamar(p: Pessoa, corpo: object): Promise<Resposta> {
  const { data } = await p.c.auth.getSession();
  return await (await fetch(`${env.url}/functions/v1/google`, { method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify(corpo) })).json() as Resposta;
}
async function ligar(p: Pessoa) {
  const { url } = await chamar(p, { acao: 'iniciar' });
  return chamar(p, { acao: 'concluir', ...g.aceitar(url!) });
}
const sinc = (p: Pessoa) => chamar(p, { acao: 'sincronizar' });
const evento = (m: object) => ({ title: 'Dentista', starts_at: em(2, '10:00'), ends_at: em(2, '11:00'), timezone: fuso, ...m });
const criar = async (p: Pessoa, m: object) => await ok(p.c.from('events').insert(evento(m)).select().single());
const todos = async (p: Pessoa) => await ok(p.c.from('events').select('*').order('starts_at').order('title'));
const la = (id: string, m: object = {}) => g.por({ id, summary: 'Aula', start: { dateTime: em(1, '19:00'), timeZone: fuso }, end: { dateTime: em(1, '20:00'), timeZone: fuso }, ...m });

beforeAll(async () => { g = await abrirGoogle(); });
afterAll(() => g.fechar());
beforeEach(async () => { g.limpar(); ({ karine, bruno } = await casal()); });

describe('ligar a conta', () => {
  it('o endereço leva PKCE e estado; a volta só repassa ao app; o acesso fica cifrado', async () => {
    const { url } = await chamar(karine, { acao: 'iniciar' });
    const p = new URL(url!).searchParams;
    expect([p.get('code_challenge_method'), p.get('access_type'), p.get('scope')]).toEqual(['S256', 'offline', 'https://www.googleapis.com/auth/calendar.events']);
    expect(url).not.toContain('segredo-de-teste');
    const volta = await fetch(`${env.url}/functions/v1/google?code=abc&state=xyz&outro=1`, { redirect: 'manual' });
    expect([volta.status, volta.headers.get('location')]).toEqual([302, 'lifeos://google?code=abc&state=xyz']);
    const a = g.aceitar(url!);
    // O estado de uma pessoa não serve para ligar a conta na outra.
    expect((await chamar(bruno, { acao: 'concluir', ...a })).erro).toMatch(/venceu/);
    expect(await chamar(karine, { acao: 'concluir', ...a })).toMatchObject({ ok: true, completo: true });
    expect((await chamar(karine, { acao: 'concluir', ...a })).erro).toMatch(/venceu/);
    const c = await ok(karine.c.from('google_connections').select('*').single());
    expect(c.token).not.toContain('renovar');
    expect(await ok(bruno.c.from('google_connections').select('*'))).toEqual([]);
  });

  it('sem credencial, sem sessão e com acesso retirado', async () => {
    const { data } = await karine.c.auth.getSession();
    const r = await atenderGoogle(new Request('http://x', { method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}` }, body: '{"acao":"iniciar"}' }), { SUPABASE_URL: env.url, SUPABASE_ANON_KEY: env.anon });
    expect(await r.json()).toMatchObject({ codigo: 'sem_chave' });
    expect((await fetch(`${env.url}/functions/v1/google`, { method: 'POST', headers: { authorization: `Bearer ${env.anon}` }, body: '{}' })).status).toBe(401);
    await ligar(karine);
    g.valido = false;
    expect(await sinc(karine)).toMatchObject({ codigo: 'desligada' });
    expect((await ok(karine.c.from('google_connections').select('token, last_error').single()))).toMatchObject({ token: null, last_error: expect.stringMatching(/Ligue de novo/) });
  });
});

describe('sincronizar', () => {
  it('importa uma vez, privado, no fuso certo; recusados e cancelados ficam de fora', async () => {
    la('a1', { description: 'Levar <b>caderno</b><br>e caneta', location: 'Sala 3' });
    la('a2', { summary: 'Feriado', start: { date: somarDias(hoje, 3) }, end: { date: somarDias(hoje, 4) } });
    la('a3', { summary: 'Recusado', attendees: [{ self: true, responseStatus: 'declined' }] });
    expect(await ligar(karine)).toMatchObject({ importados: 2 });
    expect(await sinc(karine)).toMatchObject({ importados: 0, atualizados: 0, enviados: 0, removidos: 0 });
    const l = await todos(karine);
    expect(l).toHaveLength(2);
    expect(l[0]).toMatchObject({ title: 'Aula', visibility: 'private', description: 'Levar caderno\ne caneta', location: 'Sala 3', reminder_minutes: [], external_source: 'google' });
    expect(noFuso(l[0].starts_at, fuso)).toEqual({ dia: somarDias(hoje, 1), hora: '19:00' });
    expect(l[1]).toMatchObject({ all_day: true });
    expect(noFuso(l[1].ends_at, fuso)).toEqual({ dia: somarDias(hoje, 4), hora: '00:00' });
    expect(await todos(bruno)).toEqual([]);
    expect(g.escritas()).toEqual([]);
  });

  it('envia os daqui uma vez só, mesmo se a resposta se perder; muda e apaga dos dois lados', async () => {
    const e = await criar(karine, {});
    await criar(karine, { title: 'Só do Bruno', visibility: 'shared_assigned', assigned_to: bruno.id });
    await criar(karine, { title: 'Passado', starts_at: em(-5, '10:00'), ends_at: em(-5, '11:00') });
    const id = idNoGoogle(e.id);
    expect(await ligar(karine)).toMatchObject({ enviados: 1 });
    expect([...g.eventos.keys()]).toEqual([id]);
    expect(g.eventos.get(id)).toMatchObject({ summary: 'Dentista', reminders: { useDefault: false } });
    // O elo se perdeu (queda no meio): o id fixo impede a cópia.
    await ok(karine.c.from('google_links').delete().eq('google_id', id).select());
    await sinc(karine);
    expect(g.eventos.size).toBe(1);
    expect(await todos(karine)).toHaveLength(3);
    await ok(karine.c.from('events').update({ title: 'Dentista novo' }).eq('id', e.id).select());
    await sinc(karine);
    expect(g.eventos.get(id)!.summary).toBe('Dentista novo');
    g.por({ id, start: { dateTime: em(2, '15:00'), timeZone: fuso }, end: { dateTime: em(2, '16:00'), timeZone: fuso } });
    expect(await sinc(karine)).toMatchObject({ atualizados: 1 });
    expect(noFuso((await ok(karine.c.from('events').select('starts_at').eq('id', e.id).single())).starts_at, fuso).hora).toBe('15:00');
    await ok(karine.c.from('events').delete().eq('id', e.id).select());
    await sinc(karine);
    expect(g.eventos.size).toBe(0);
  });

  it('o que veio do Google: mudança vai e volta, exclusão não ressuscita', async () => {
    la('a1'); la('a2', { summary: 'Alheio' }); la('a3', { summary: 'Some' }); la('a4', { summary: 'Apago aqui' });
    await ligar(karine);
    const por = async (t: string) => (await todos(karine)).find((e: { title: string }) => e.title === t);
    await ok(karine.c.from('events').update({ title: 'Aula 2' }).eq('id', (await por('Aula')).id).select());
    g.soLeitura.add('a2');
    await ok(karine.c.from('events').update({ title: 'Tentei mudar' }).eq('id', (await por('Alheio')).id).select());
    await ok(karine.c.from('events').delete().eq('id', (await por('Apago aqui')).id).select());
    g.eventos.delete('a3');
    await sinc(karine); await sinc(karine);
    expect((await todos(karine)).map((e: { title: string }) => e.title).sort()).toEqual(['Alheio', 'Aula 2']);
    expect(g.eventos.get('a1')!.summary).toBe('Aula 2');
    // Excluir no LifeOS nunca apaga o original do Google.
    expect(g.eventos.has('a4')).toBe(true);
    la('a1', { summary: 'Aula 3' });
    await sinc(karine);
    expect(await por('Aula 3')).toBeTruthy();
  });

  it('o mesmo compromisso anotado nos dois lados vira um só', async () => {
    const e = await criar(karine, { title: 'aula', starts_at: em(1, '19:00'), ends_at: em(1, '20:00') });
    la('a1');
    expect(await ligar(karine)).toMatchObject({ importados: 0, enviados: 0 });
    expect(await todos(karine)).toHaveLength(1);
    expect((await todos(karine))[0]).toMatchObject({ id: e.id, external_id: 'a1' });
    expect(g.eventos.size).toBe(1);
  });

  it('série vai com regra, limite em UTC e dias tirados; compartilhado chega às duas agendas', async () => {
    const e = await criar(karine, { title: 'Inglês', visibility: 'shared', recurrence_rule: `FREQ=WEEKLY;UNTIL=${somarDias(hoje, 60).replace(/-/g, '')}`, excluded_dates: [somarDias(hoje, 9)] });
    await ligar(karine);
    const r = g.eventos.get(idNoGoogle(e.id))!.recurrence!;
    expect(r[0]).toBe(`RRULE:FREQ=WEEKLY;UNTIL=${somarDias(hoje, 61).replace(/-/g, '')}T025959Z`);
    expect(r[1]).toBe(`EXDATE;TZID=${fuso}:${somarDias(hoje, 9).replace(/-/g, '')}T100000`);
    g.eventos.clear();
    await ligar(bruno);
    expect([...g.eventos.keys()]).toEqual([idNoGoogle(e.id)]);
    expect(await todos(bruno)).toHaveLength(1);
  });

  it('tropeço do Google é repetido; se persistir, avisa e destrava', async () => {
    la('a1');
    await ligar(karine);
    g.falhar = 2;
    expect(await sinc(karine)).toMatchObject({ ok: true });
    g.falhar = 99;
    expect(await sinc(karine)).toMatchObject({ codigo: 'google' });
    g.falhar = 0;
    expect((await ok(karine.c.from('google_connections').select('syncing_until, last_error').single()))).toMatchObject({ syncing_until: null, last_error: expect.any(String) });
    expect(await todos(karine)).toHaveLength(1);
    const dois = await Promise.all([sinc(karine), sinc(karine)]);
    expect(dois.every((x) => x.ok)).toBe(true);
    expect(await todos(karine)).toHaveLength(1);
  });

  it('desligar retira o acesso; religar não duplica', async () => {
    la('a1');
    await ligar(karine);
    await chamar(karine, { acao: 'desligar', apagar: false });
    expect(g.pedidos.some((p) => p.caminho === '/revoke' && p.corpo.includes('renovar-123'))).toBe(true);
    expect(await ok(karine.c.from('google_connections').select('*'))).toEqual([]);
    g.valido = true;
    await ligar(karine);
    expect(await todos(karine)).toHaveLength(1);
    await chamar(karine, { acao: 'desligar', apagar: true });
    expect(await todos(karine)).toEqual([]);
    expect(g.eventos.has('a1')).toBe(true);
  });

});

describe('agenda do casal e feriados', () => {
  const C = 'casal@teste';
  const nosso = (id: string, m: object = {}) => g.por({ id, summary: 'Jantar', start: { dateTime: em(1, '20:00'), timeZone: fuso }, end: { dateTime: em(1, '22:00'), timeZone: fuso }, ...m }, C);
  const titulos = async (p: Pessoa) => (await todos(p)).map((e: { title: string }) => e.title).sort();

  it('a do casal aparece para os dois, uma vez só, sem ir para a principal; a principal segue privada', async () => {
    la('a1'); nosso('c1'); nosso('c2', { summary: 'Cinema' }); nosso('c3', { summary: 'Praia' });
    expect(await ligar(karine)).toMatchObject({ importados: 4, completo: true });
    expect(await titulos(bruno)).toEqual(['Cinema', 'Jantar', 'Praia']);
    g.eventos.delete('a1');
    await ligar(bruno);
    for (const p of [karine, bruno, karine, bruno]) expect(await sinc(p)).toMatchObject({ importados: 0, enviados: 0 });
    expect(await titulos(bruno)).toEqual(['Cinema', 'Jantar', 'Praia']);
    expect(g.escritas()).toEqual([]);
  });

  it('os dois ligando ao mesmo tempo não duplicam', async () => {
    for (let n = 0; n < 7; n++) nosso(`c${n}`, { summary: `Plano ${n}` });
    await Promise.all([ligar(karine), ligar(bruno)]);
    await Promise.all([sinc(karine), sinc(bruno)]);
    expect(await titulos(karine)).toHaveLength(7);
    expect(await titulos(bruno)).toHaveLength(7);
  });

  it('mudança de qualquer um vai para a agenda do casal, e a de lá chega; excluído lá sai dos dois', async () => {
    nosso('c1'); nosso('c2', { summary: 'Cinema' });
    await ligar(karine); await ligar(bruno);
    const jantar = (await todos(bruno)).find((e: { title: string }) => e.title === 'Jantar');
    await ok(bruno.c.from('events').update({ title: 'Jantar fora' }).eq('id', jantar.id).select());
    expect(await sinc(bruno)).toMatchObject({ enviados: 1 });
    expect(g.eventos.get(`${C}/c1`)!.summary).toBe('Jantar fora');
    expect(await sinc(karine)).toMatchObject({ enviados: 0, atualizados: 0 });
    nosso('c1', { summary: 'Jantar em casa' });
    await sinc(karine); await sinc(bruno);
    expect(await titulos(bruno)).toEqual(['Cinema', 'Jantar em casa']);
    g.eventos.delete(`${C}/c2`);
    await sinc(bruno); await sinc(karine);
    expect(await titulos(karine)).toEqual(['Jantar em casa']);
    const e = (await todos(karine))[0];
    await ok(karine.c.from('events').delete().eq('id', e.id).select());
    await sinc(karine); await sinc(bruno);
    expect([await titulos(bruno), g.eventos.has(`${C}/c1`)]).toEqual([[], true]);
  });

  it('anotação privada igual não se liga à do casal', async () => {
    const e = await criar(karine, { title: 'jantar', description: 'surpresa', starts_at: em(1, '20:00'), ends_at: em(1, '22:00') });
    nosso('c1');
    await ligar(karine); await sinc(karine);
    expect(await ok(karine.c.from('events').select('visibility, external_id').eq('id', e.id).single())).toEqual({ visibility: 'private', external_id: null });
    expect((await todos(bruno)).map((x: { description: string | null }) => x.description)).toEqual([null]);
  });

  it('sem acesso à do casal: avisa, mantém o que já veio e segue com a principal', async () => {
    nosso('c1');
    await ligar(karine);
    g.negadas.add(C); la('a1');
    expect(await sinc(karine)).toMatchObject({ importados: 1, removidos: 0 });
    expect(await titulos(karine)).toEqual(['Aula', 'Jantar']);
    expect((await ok(karine.c.from('google_connections').select('last_error').single())).last_error).toMatch(/agenda do casal/);
    g.negadas.clear(); await sinc(karine);
    expect((await ok(karine.c.from('google_connections').select('last_error').single())).last_error).toBeNull();
    await chamar(karine, { acao: 'desligar', apagar: true });
    expect(await titulos(bruno)).toEqual(['Jantar']);
  });

  it('antes do Nosso Espaço fica privada; depois passa a ser dos dois, sem repetir', async () => {
    await limpar();
    const so = await cadastrar('Ana');
    nosso('c1');
    await ligar(so);
    expect(await todos(so)).toMatchObject([{ title: 'Jantar', visibility: 'private' }]);
    await ok(so.c.rpc('create_household'));
    await sinc(so); await sinc(so);
    expect(await todos(so)).toMatchObject([{ title: 'Jantar', visibility: 'shared' }]);
  });

  it('feriados vêm privados e só para consulta', async () => {
    const F = 'pt.brazilian#holiday@group.v.calendar.google.com';
    g.por({ id: 'f1', summary: 'Carnaval', start: { date: somarDias(hoje, 3) }, end: { date: somarDias(hoje, 4) } }, F);
    g.soLeitura.add(`${F}/f1`);
    await ligar(karine);
    const e = (await todos(karine))[0];
    expect(e).toMatchObject({ title: 'Carnaval', all_day: true, visibility: 'private' });
    await ok(karine.c.from('events').update({ title: 'Outro' }).eq('id', e.id).select());
    await sinc(karine);
    expect(await titulos(karine)).toEqual(['Carnaval']);
    expect(await todos(bruno)).toEqual([]);
  });
});
