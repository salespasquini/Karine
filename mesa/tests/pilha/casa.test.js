import { beforeAll, expect, it } from 'vitest';
import { admin, casal, erro, novo, ok } from './apoio.js';
let ana, bruno; const I = (nome, chave, quantidade, unidade = 'un', o = {}) => ({ nome, chave, quantidade, unidade, categoria: 'outros', local: 'despensa', ...o });
const itens = (p) => ok(p.c.from('mesa_itens').select('*').order('created_at')), item = async (chave, p = bruno) => (await itens(p)).find((i) => i.chave === chave);
beforeAll(async () => { ({ ana, bruno } = await casal()); });

it('o que um guarda, o outro vê, com autoria', async () => {
  expect(await ok(ana.c.rpc('mesa_adicionar', { p_itens: [I('Leite', 'leite', 2, 'L'), I('Sal', 'sal', null), I('Ovos', 'ovo', 12)] }))).toBe(3);
  const l = await item('leite'); expect([Number(l.quantidade), l.created_by]).toEqual([2, ana.id]); expect((await item('sal')).quantidade).toBeNull();
});
it('soma no item existente e converte kg e g', async () => {
  await ok(ana.c.rpc('mesa_adicionar', { p_itens: [I('Leite', 'leite', 500, 'ml', { item_id: (await item('leite')).id })] })); expect(Number((await item('leite')).quantidade)).toBe(2.5); expect(await itens(ana)).toHaveLength(3);
});
it('os dois tocando em − ao mesmo tempo: contam os dois', async () => {
  const { id } = await item('ovo'); await Promise.all([ana, bruno, ana, bruno, ana].map((p) => ok(p.c.rpc('mesa_mudar', { p_item: id, p_delta: -1 })))); expect(Number((await item('ovo')).quantidade)).toBe(7);
});
it('Acabou!, desfazer e o limite do desfazer', async () => {
  const { id } = await item('ovo'); const m = await ok(ana.c.rpc('mesa_acabou', { p_item: id }));
  let o = await item('ovo'); expect([Number(o.quantidade), !!o.acabou_em, o.updated_by]).toEqual([0, true, ana.id]);
  expect(await ok(bruno.c.rpc('mesa_acabou', { p_item: id }))).toBeNull();
  await ok(bruno.c.rpc('mesa_desfazer', { p_movimento: m })); o = await item('ovo'); expect([Number(o.quantidade), o.acabou_em]).toEqual([7, null]);
  expect(await erro(ana.c.rpc('mesa_desfazer', { p_movimento: m }))).toMatch(/desfazer/);
  const a = await ok(ana.c.rpc('mesa_mudar', { p_item: id, p_delta: -1 })); await ok(bruno.c.rpc('mesa_mudar', { p_item: id, p_delta: -1 }));
  expect(await erro(ana.c.rpc('mesa_desfazer', { p_movimento: a }))).toMatch(/já mudou depois/); expect(Number((await item('ovo')).quantidade)).toBe(5);
});
it('zerar pelo − vira acabou, e comprar de novo reaproveita o item', async () => {
  const { id } = await item('ovo'); await ok(ana.c.rpc('mesa_mudar', { p_item: id, p_delta: -9 })); expect((await item('ovo')).acabou_em).not.toBeNull();
  await ok(ana.c.rpc('mesa_adicionar', { p_itens: [I('Ovos', 'ovo', 2, 'bandeja', { item_id: id })] })); const o = await item('ovo'); expect([o.id, Number(o.quantidade), o.unidade, o.acabou_em]).toEqual([id, 2, 'bandeja', null]);
});
it('lista: não duplica, e guardar duas vezes entra uma só', async () => {
  await Promise.all([ana, bruno].map((p) => ok(p.c.rpc('mesa_listar', { p_itens: [I('Café', 'cafe', 1, 'pacote', { origem: 'acabou' })] }))));
  let l = await ok(bruno.c.from('mesa_compras').select('*')); expect(l).toHaveLength(1); expect(Number(l[0].quantidade)).toBe(1);
  await ok(bruno.c.rpc('mesa_comprei', { p_compra: l[0].id, p_sim: true })); l = await ok(ana.c.from('mesa_compras').select('*')); expect(l[0].comprado_por).toBe(bruno.id);
  const g = () => [I('Café', 'cafe', 1, 'pacote', { compra_id: l[0].id })]; const r = await Promise.all([ana, bruno].map((p) => ok(p.c.rpc('mesa_adicionar', { p_itens: g() })))); expect(r.sort()).toEqual([0, 1]);
  expect((await itens(ana)).filter((i) => i.chave === 'cafe')).toHaveLength(1);
});
it('preparar: baixa e histórico entram juntos ou não entram', async () => {
  const l = await item('leite'); await ok(ana.c.rpc('mesa_preparar', { p_receita: 'x', p_dia: '2027-01-01', p_nota: 3, p_comentario: '', p_baixas: [{ item_id: l.id, quantidade: 0.5 }] })); expect(Number((await item('leite')).quantidade)).toBe(2);
  await erro(ana.c.rpc('mesa_preparar', { p_receita: 'y', p_dia: '2027-01-01', p_nota: null, p_comentario: '', p_baixas: [{ item_id: l.id, quantidade: 1 }, { item_id: crypto.randomUUID(), quantidade: 1 }] }));
  expect(Number((await item('leite')).quantidade)).toBe(2); expect(await ok(bruno.c.from('mesa_preparos').select('receita'))).toEqual([{ receita: 'x' }]);
});
it('marcas, plano e preferências são da casa', async () => {
  const h = (await ok(ana.c.from('household_members').select('household_id').limit(1).single())).household_id;
  for (const favorita of [true, false]) await ok(ana.c.from('mesa_marcas').upsert({ household_id: h, receita: 'x', favorita })); await ok(bruno.c.from('mesa_marcas').upsert({ household_id: h, receita: 'x', favorita: true }));
  expect((await ok(ana.c.from('mesa_marcas').select('*')))[0]).toMatchObject({ favorita: true, updated_by: bruno.id });
  await ok(ana.c.from('mesa_config').upsert({ household_id: h, evitar: ['quiabo'] })); await ok(bruno.c.from('mesa_plano').upsert({ household_id: h, dia: '2027-01-02', refeicao: 'jantar', receita: 'x' })); await ok(ana.c.from('mesa_plano').upsert({ household_id: h, dia: '2027-01-02', refeicao: 'jantar', receita: 'y' }));
  expect((await ok(bruno.c.from('mesa_plano').select('receita')))).toEqual([{ receita: 'y' }]);
});
it('quantidade e histórico não se falsificam; quem está de fora não vê nada', async () => {
  const l = await item('leite'); await erro(ana.c.from('mesa_itens').update({ quantidade: 99 }).eq('id', l.id)); await erro(ana.c.from('mesa_movimentos').insert({ nome: 'x', chave: 'x', motivo: 'compra', unidade: 'un' })); await erro(ana.c.from('mesa_itens').insert({ nome: 'x', chave: 'x' }));
  const fora = novo(); await erro(fora.from('mesa_itens').select('*')); await erro(fora.rpc('mesa_adicionar', { p_itens: [I('x', 'x', 1)] })); await erro(ana.c.schema('app_private').rpc('mesa_casa'));
  // Outra casa, criada por fora do limite de duas contas.
  const o = await ok(admin.from('households').insert({ name: 'Outra' }).select('id').single()); await erro(ana.c.from('mesa_marcas').upsert({ household_id: o.id, receita: 'x', favorita: true }).then((r) => (r.error ? r : ok(admin.from('mesa_marcas').select('*').eq('household_id', o.id)).then((d) => ({ error: d.length ? null : { message: 'carimbado na casa certa' } })))));
});
it('tempo real: o Bruno recebe sem recarregar', async () => {
  const chegou = new Promise((r) => { bruno.c.channel('t').on('postgres_changes', { event: '*', schema: 'public', table: 'mesa_itens' }, (e) => e.new.nome === 'Banana' && r(e.new.nome)).subscribe(async (s) => { if (s === 'SUBSCRIBED') { await new Promise((x) => setTimeout(x, 1500)); await ok(ana.c.rpc('mesa_adicionar', { p_itens: [I('Banana', 'banana', 6)] })); } }); });
  await bruno.c.realtime.setAuth(); expect(await Promise.race([chegou, new Promise((r) => setTimeout(() => r('nada'), 15000))])).toBe('Banana'); await bruno.c.removeAllChannels();
});
it('não gera avisos do LifeOS para o outro', async () => { expect(await ok(bruno.c.from('notifications').select('id'))).toHaveLength(0); });
it('apagar deixa rastro; apagar a conta não trava', async () => {
  await ok(ana.c.from('mesa_itens').delete().eq('id', (await item('banana')).id)); expect((await ok(bruno.c.from('mesa_movimentos').select('motivo,por').eq('chave', 'banana').order('id', { ascending: false }).limit(1)))[0]).toEqual({ motivo: 'removido', por: ana.id });
  await ok(admin.auth.admin.deleteUser(ana.id)); expect((await item('leite')).created_by).toBeNull();
});
