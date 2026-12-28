import { beforeEach, describe, expect, it } from 'vitest';

import { planejarCasa, planejarDia, planejarProva, planejarSemana, planejarViagem, reorganizar, salvarProposta, type Quem } from '@/dados/planos';
import { lerRelatorio } from '@/dados/relatorio';
import { instante, noFuso, primeiroDoMes, somarDias, somarMeses } from '@/domain/calendario';
import { casal, erro, ok, type Pessoa } from './apoio';

const fuso = 'America/Sao_Paulo';
let karine: Pessoa;
let bruno: Pessoa;
// Meio da manhã de amanhã: o teste não depende da hora em que roda.
const hoje = somarDias(noFuso(new Date(), fuso).dia, 1);
const agora = instante(hoje, '09:00', fuso);
const quem = (p: Pessoa, em = agora): Quem => ({ db: p.c, eu: p.id, fuso, agora: em });
const novo = async (p: Pessoa, t: string, v: object) => await ok(p.c.from(t).insert(v).select().single());
const evento = (title: string, dia: string, de: string, ate: string, m = {}) => ({ title, starts_at: instante(dia, de, fuso).toISOString(), ends_at: instante(dia, ate, fuso).toISOString(), timezone: fuso, ...m });
const aplicar = (p: Pessoa, id: string, itens: number[]) => p.c.rpc('apply_plan', { p_id: id, p_items: itens });

beforeEach(async () => { ({ karine, bruno } = await casal()); });

describe('propor e aprovar', () => {
  it('nada muda até aprovar; entram só os itens escolhidos, uma vez só', async () => {
    await novo(karine, 'tasks', { title: 'Relatório', due_date: hoje });
    await novo(karine, 'tasks', { title: 'Dentista', due_date: somarDias(hoje, 2) });
    const e = await novo(karine, 'events', evento('Reunião', hoje, '09:00', '12:00'));
    const p = await planejarSemana(quem(karine));
    const id = await salvarProposta(karine.c, p);
    expect(p.items).toHaveLength(2);
    expect(await ok(karine.c.from('events').select('id'))).toHaveLength(1);
    expect(noFuso((p.items[0] as { inicio: string }).inicio, fuso)).toEqual({ dia: hoje, hora: '12:15' });
    expect(await ok(aplicar(karine, id, [0]))).toBe(1);
    const l = await ok(karine.c.from('events').select('*').not('task_id', 'is', null));
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ title: 'Relatório', visibility: 'private', created_by: karine.id });
    expect(await erro(aplicar(karine, id, [1]))).toMatch(/já foi respondida/);
    expect((await ok(karine.c.from('events').select('updated_at').eq('id', e.id).single())).updated_at).toBe(e.updated_at);
    // A que já tem horário não é proposta outra vez.
    expect((await planejarSemana(quem(karine))).items.map((i) => i.titulo)).toEqual(['Dentista']);
  });

  it('a proposta é só de quem pediu, e não pode ser trocada', async () => {
    await novo(karine, 'tasks', { title: 'Segredo', due_date: hoje });
    const id = await salvarProposta(karine.c, await planejarDia(quem(karine)));
    expect(await ok(bruno.c.from('plans').select('id'))).toEqual([]);
    expect(await erro(aplicar(bruno, id, [0]))).toMatch(/não encontrada/);
    expect(await erro(karine.c.from('plans').update({ items: [] }).eq('id', id).select())).toMatch(/não pode ser trocada/);
    expect(await erro(aplicar(karine, id, [0, 7]))).toMatch(/desconhecido/);
    expect(await ok(karine.c.from('events').select('id'))).toEqual([]);
  });

  it('proposta forjada não alcança registro privado do par', async () => {
    const alvo = await novo(bruno, 'tasks', { title: 'Presente', due_date: hoje });
    const ev = await novo(bruno, 'events', evento('Surpresa', hoje, '10:00', '11:00'));
    const disciplina = await novo(bruno, 'subjects', { name: 'Direito' });
    for (const i of [{ tipo: 'prazo', titulo: 'x', dia: hoje, id: alvo.id, updated_at: alvo.updated_at }, { tipo: 'mover', titulo: 'x', id: ev.id, updated_at: ev.updated_at, inicio: ev.starts_at, fim: ev.ends_at },
      { tipo: 'evento', titulo: 'x', inicio: ev.starts_at, fim: ev.ends_at, tarefa_id: alvo.id }, { tipo: 'estudo', titulo: 'x', inicio: ev.starts_at, minutos: 30, disciplina_id: disciplina.id }]) {
      const id = (await novo(karine, 'plans', { kind: 'week', title: 'x', items: [i] })).id;
      expect(await erro(aplicar(karine, id, [0]))).toBeTruthy();
    }
    expect(await ok(bruno.c.from('events').select('id, title'))).toEqual([{ id: ev.id, title: 'Surpresa' }]);
  });

  it('tudo ou nada: se um registro mudou depois, nenhum item entra', async () => {
    const t = await novo(karine, 'tasks', { title: 'Lavar roupa', room: 'Lavanderia', due_date: somarDias(hoje, -3), visibility: 'shared' });
    const p = await planejarCasa(quem(karine), true);
    const id = await salvarProposta(karine.c, p);
    const k = p.items.findIndex((i) => i.tipo === 'prazo');
    await ok(bruno.c.from('tasks').update({ title: 'Lavar roupa branca' }).eq('id', t.id).select());
    expect(await erro(aplicar(karine, id, [p.items.findIndex((i) => i.tipo === 'tarefa'), k]))).toMatch(/mudou depois da proposta/);
    expect(await ok(karine.c.from('tasks').select('id'))).toHaveLength(1);
  });
});

describe('o que entra em cada plano', () => {
  it('não planeja a tarefa do par nem trata o compromisso dele como meu', async () => {
    await novo(karine, 'tasks', { title: 'Do Bruno', due_date: hoje, visibility: 'shared_assigned', assigned_to: bruno.id });
    await novo(karine, 'tasks', { title: 'Minha', due_date: hoje });
    await novo(karine, 'events', evento('Dele', hoje, '09:00', '12:00', { visibility: 'shared_assigned', assigned_to: bruno.id }));
    const p = await planejarDia(quem(karine));
    expect(p.items.map((i) => i.titulo)).toEqual(['Minha']);
    expect(noFuso((p.items[0] as { inicio: string }).inicio, fuso).hora).toBe('09:00');
  });

  it('avisa choque de horário e o que não coube', async () => {
    await novo(karine, 'events', evento('A', hoje, '08:00', '21:30'));
    await novo(karine, 'events', evento('B', hoje, '10:00', '11:00'));
    await novo(karine, 'tasks', { title: 'Longa', due_date: hoje });
    const p = await planejarDia(quem(karine));
    expect(p.items).toEqual([]);
    expect(p.notes.join(' ')).toMatch(/Choque de horário.*A e B.*Não coube: Longa/);
    await expect(salvarProposta(karine.c, p)).rejects.toThrow(/Não coube/);
  });

  it('reorganiza só o bloco perdido e o prazo vencido, sem tocar no compromisso marcado à mão', async () => {
    const ontem = somarDias(hoje, -1);
    const t = await novo(karine, 'tasks', { title: 'Relatório', due_date: ontem });
    const bloco = await novo(karine, 'events', evento('Relatório', ontem, '10:00', '11:30', { task_id: t.id }));
    const manual = await novo(karine, 'events', evento('Almoço', ontem, '12:00', '13:00'));
    const p = await reorganizar(quem(karine));
    expect(p.items.map((i) => i.tipo)).toEqual(['mover', 'prazo']);
    await ok(aplicar(karine, await salvarProposta(karine.c, p), [0, 1]));
    const e = await ok(karine.c.from('events').select('*').eq('id', bloco.id).single());
    expect(noFuso(e.starts_at, fuso).dia).toBe(hoje);
    expect(Date.parse(e.ends_at) - Date.parse(e.starts_at)).toBe(90 * 60_000);
    expect((await ok(karine.c.from('tasks').select('due_date').eq('id', t.id).single())).due_date).toBe(hoje);
    expect((await ok(karine.c.from('events').select('updated_at').eq('id', manual.id).single())).updated_at).toBe(manual.updated_at);
  });

  it('estudos até a véspera, com os conteúdos cadastrados', async () => {
    const s = await novo(karine, 'subjects', { name: 'Marketing' });
    const prova = await novo(karine, 'exams', { subject_id: s.id, title: 'P1', kind: 'exam', scheduled_at: instante(somarDias(hoje, 5), '19:00', fuso).toISOString() });
    await ok(karine.c.from('study_topics').insert([{ subject_id: s.id, title: 'Funil' }, { subject_id: s.id, title: 'Marca' }]).select());
    const p = await planejarProva(quem(karine), { prova: prova.id });
    await ok(aplicar(karine, await salvarProposta(karine.c, p), p.items.map((_, i) => i)));
    const l = await ok(karine.c.from('study_sessions').select('*').order('starts_at'));
    expect(l.map((x: { topic: string }) => x.topic)).toEqual(['Funil', 'Marca', 'Revisão geral']);
    expect(noFuso(l[2].starts_at, fuso).dia).toBe(somarDias(hoje, 4));
    await expect(planejarProva(quem(bruno), { prova: prova.id })).rejects.toThrow(/não encontrad/);
  });

  it('viagem compartilhada gera mala e tarefas dos dois, sem repetir o que já existe', async () => {
    const v = await novo(karine, 'trips', { destination: 'Natal', starts_on: somarDias(hoje, 20), ends_on: somarDias(hoje, 23), visibility: 'shared' });
    await novo(karine, 'trip_items', { trip_id: v.id, kind: 'packing', title: 'Carregadores' });
    const p = await planejarViagem(quem(karine), v.id, ['Protetor solar']);
    expect(p.items.map((i) => i.titulo)).not.toContain('Carregadores');
    await ok(aplicar(karine, await salvarProposta(karine.c, p), p.items.map((_, i) => i)));
    expect((await ok(bruno.c.from('trip_items').select('title'))).map((x: { title: string }) => x.title)).toContain('Protetor solar');
    expect(await ok(bruno.c.from('tasks').select('id').eq('trip_id', v.id))).toHaveLength(3);
  });
});

describe('relatórios', () => {
  const [de, ate] = [somarDias(hoje, -3), somarDias(hoje, 3)];
  const ler = (p: Pessoa, escopo: 'meu' | 'nosso', mes = false) => lerRelatorio(p.c, { de: mes ? primeiroDoMes(hoje) : de, ate: mes ? somarDias(somarMeses(primeiroDoMes(hoje), 1), -1) : ate, escopo, eu: p.id, par: p === karine ? bruno.id : karine.id, fuso, hoje, mes });

  it('no do casal, nada privado aparece: nem do par, nem de quem pede', async () => {
    const feito = new Date().toISOString();
    for (const [p, v] of [[karine, 'private'], [bruno, 'private'], [karine, 'shared'], [bruno, 'shared']] as const) {
      const t = await novo(p, 'tasks', { title: `${v} de ${p.id}`, visibility: v, due_date: hoje });
      await ok(p.c.from('tasks').update({ completed_at: feito }).eq('id', t.id).select());
      await novo(p, 'goals', { title: `meta ${v}`, period: 'month', visibility: v });
      const h = await novo(p, 'habits', { name: `hábito ${v}`, visibility: v });
      await novo(p, 'habit_logs', { habit_id: h.id, logged_on: noFuso(new Date(), fuso).dia });
      await novo(p, 'events', evento(`evento ${v}`, hoje, '10:00', '11:00', { visibility: v }));
      await novo(p, 'sleep_logs', { slept_at: instante(somarDias(hoje, -2), '23:00', fuso).toISOString(), woke_at: instante(somarDias(hoje, -1), '07:00', fuso).toISOString() });
    }
    const n = await ler(karine, 'nosso');
    expect(n.tarefas).toMatchObject({ atual: 2, no_prazo: 2, por_pessoa: { [karine.id]: 1, [bruno.id]: 1 } });
    expect(n.compromissos).toBe(2);
    expect(n.sono).toBeNull();
    expect(JSON.stringify(n)).not.toContain('private');
    const m = await ler(karine, 'meu');
    expect(m.tarefas.atual).toBe(2);
    expect(m.sono).toEqual({ noites: 2, minutos: 480 });
    expect(m.compromissos).toBe(3);
  });

  it('mês: dinheiro vem do banco, em centavos, e respeita quem vê', async () => {
    const base = { kind: 'expense', payment_method: 'pix', completed_at: new Date().toISOString(), occurred_on: hoje, category: 'Mercado' };
    for (const [p, v, c] of [[karine, 'private', 1001], [karine, 'shared', 2003], [bruno, 'private', 9999]] as const) await novo(p, 'transactions', { ...base, description: 'x', amount_cents: c, visibility: v, payer_id: p.id });
    expect((await ler(karine, 'nosso', true)).dinheiro).toMatchObject({ despesas: 2003 });
    const m = (await ler(karine, 'meu', true)).dinheiro!;
    expect(m.despesas).toBe(3004);
    expect((await ler(karine, 'nosso')).dinheiro).toBeNull();
  });
});
