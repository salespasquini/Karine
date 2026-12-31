import { beforeAll, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { admin, casal, env, erro, novo, ok } from './apoio.js';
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
  const chegou = new Promise((r) => { bruno.c.channel('t').on('postgres_changes', { event: '*', schema: 'public', table: 'mesa_itens' }, (e) => e.new.nome === 'Banana' && r(e.new.nome)).on('system', {}, async (m) => { if (m.extension === 'postgres_changes' && m.status === 'ok') await ok(ana.c.rpc('mesa_adicionar', { p_itens: [I('Banana', 'banana', 6)] })); }).subscribe(); });
  await bruno.c.realtime.setAuth(); expect(await Promise.race([chegou, new Promise((r) => setTimeout(() => r('nada'), 25000))])).toBe('Banana'); await bruno.c.removeAllChannels();
});
it('não gera avisos do LifeOS para o outro', async () => { expect(await ok(bruno.c.from('notifications').select('id'))).toHaveLength(0); });
const REC = { titulo: ' Bolo da vó ', refeicoes: ['lanche', 'cafe'], minutos: 40, nivel: 2, rende: '8 fatias', ingredientes: ['3 ovos', ' ', '2 xícaras de fubá'], passos: ['Misture', 'Asse'], dica: '' }, PIX = 'data:image/png;base64,iVBORw0KGgo=';
it('receita nova: criar, editar, foto, apagar e desfazer, para os dois', async () => {
  const id = await ok(ana.c.rpc('mesa_salvar_receita', { p_id: null, p_dados: REC, p_foto: PIX })), ver = async () => await ok(bruno.c.from('mesa_receitas').select('*').eq('id', id).single()); const um = await ver(); expect(um).toMatchObject({ titulo: 'Bolo da vó', ingredientes: ['3 ovos', '2 xícaras de fubá'], created_by: ana.id }); expect(um.foto_em).not.toBeNull(); expect(await ok(bruno.c.from('mesa_fotos').select('dados'))).toEqual([{ dados: PIX }]);
  await ok(bruno.c.rpc('mesa_salvar_receita', { p_id: id, p_dados: { ...REC, titulo: 'Bolo' } })); expect(await ver()).toMatchObject({ titulo: 'Bolo', foto_em: um.foto_em, created_by: ana.id, updated_by: bruno.id });
  await ok(bruno.c.rpc('mesa_apagar_receita', { p_id: id })); expect((await ver()).apagada_em).not.toBeNull(); await erro(ana.c.rpc('mesa_salvar_receita', { p_id: id, p_dados: REC })); await ok(ana.c.rpc('mesa_apagar_receita', { p_id: id, p_sim: false })); expect((await ver()).apagada_em).toBeNull();
  const outra = await ok(ana.c.rpc('mesa_salvar_receita', { p_id: null, p_dados: REC, p_foto: PIX })); await ok(ana.c.rpc('mesa_salvar_receita', { p_id: outra, p_dados: REC, p_foto: 'tirar' })); expect(await ok(ana.c.from('mesa_fotos').select('receita_id'))).toEqual([{ receita_id: id }]);
});
it('receita: o banco recusa o que não serve e quem é de fora', async () => {
  for (const x of [{ titulo: ' ' }, { ingredientes: [' '] }, { refeicoes: [] }, { refeicoes: ['ceia'] }, { minutos: 0 }, { minutos: null }]) await erro(ana.c.rpc('mesa_salvar_receita', { p_id: null, p_dados: { ...REC, ...x } })); for (const f of ['data:text/html;base64,PGI+', 'https://intruso.example.com/x.png', `data:image/png;base64,${'A'.repeat(500000)}`]) await erro(ana.c.rpc('mesa_salvar_receita', { p_id: null, p_dados: REC, p_foto: f }));
  const o = (await ok(admin.from('households').select('id').eq('name', 'Outra')))[0].id, alheia = (await ok(admin.from('mesa_receitas').insert({ household_id: o, titulo: 'Segredo', minutos: 1, refeicoes: ['cafe'], ingredientes: ['x'] }).select('id').single())).id;
  expect(await ok(ana.c.from('mesa_receitas').select('id').eq('id', alheia))).toEqual([]); await erro(ana.c.rpc('mesa_salvar_receita', { p_id: alheia, p_dados: REC, p_foto: PIX })); await erro(ana.c.rpc('mesa_apagar_receita', { p_id: alheia })); await erro(ana.c.from('mesa_receitas').update({ titulo: 'x' }).eq('titulo', 'Bolo')); await erro(ana.c.from('mesa_fotos').delete().not('receita_id', 'is', null)); const fora = novo(); await erro(fora.from('mesa_receitas').select('*')); await erro(fora.from('mesa_fotos').select('*')); await erro(fora.rpc('mesa_salvar_receita', { p_id: null, p_dados: REC }));
  await ok(admin.from('mesa_receitas').delete().eq('id', alheia));
});
const ORIG = [{ id: 'livro-01', t: 'Ovos' }, { id: 'bolo', t: 'Bolo' }], ED = { titulo: 'Ovos nossos', resumo: '', capitulo: 'cafe', minutos: 12, rende: '2', nivel: 1, refeicoes: ['cafe'], ingredientes: ['4 ovos', ' '], passos: ['Mexa.'], dica: '', sub: '', com: '' };
it('livro: entra uma vez, edita, troca a foto e volta ao original', async () => {
  const ver = async (p = bruno) => (await ok(p.c.from('mesa_livro').select('*').eq('receita', 'livro-01')))[0], sv = (p, x = {}, f) => p.c.rpc('mesa_salvar_do_livro', { p_receita: 'livro-01', p_dados: { ...ED, ...x }, p_foto: f });
  expect(await erro(sv(ana))).toMatch(/Não encontrei/); expect(await ok(ana.c.rpc('mesa_guardar_livro', { p_receitas: ORIG, p_versao: 1 }))).toBe(2); expect(await ok(bruno.c.rpc('mesa_guardar_livro', { p_receitas: ORIG, p_versao: 1 }))).toBe(0);
  await ok(sv(ana, {}, PIX)); const um = await ver(); expect(um).toMatchObject({ original: ORIG[0], edicao: { ...ED, ingredientes: ['4 ovos'] }, updated_by: ana.id }); expect(um.foto_em).not.toBeNull(); expect(await ok(bruno.c.from('mesa_livro_fotos').select('receita, dados'))).toEqual([{ receita: 'livro-01', dados: PIX }]);
  await ok(sv(bruno, { titulo: 'Outro' })); expect(await ver()).toMatchObject({ foto_em: um.foto_em, edicao: { titulo: 'Outro' }, updated_by: bruno.id });
  expect(await ok(ana.c.rpc('mesa_guardar_livro', { p_receitas: [{ id: 'livro-01', t: 'Ovos 2' }, ORIG[1]], p_versao: 2 }))).toBe(2); expect(await ver()).toMatchObject({ original: { t: 'Ovos 2' }, edicao: { titulo: 'Outro' } });
  await ok(sv(ana, {}, 'tirar')); expect((await ver()).foto_em).toBeNull(); expect(await ok(ana.c.from('mesa_livro_fotos').select('receita'))).toEqual([]);
  await ok(ana.c.rpc('mesa_original_do_livro', { p_receita: 'livro-01' })); expect(await ver()).toMatchObject({ edicao: null, foto_em: null, original: { t: 'Ovos 2' } }); expect(await ok(ana.c.from('mesa_livro').select('receita'))).toHaveLength(2);
});
it('livro: recusa o que não serve, quem é de fora e escrita direta', async () => {
  const sv = (c, x = {}, f) => c.rpc('mesa_salvar_do_livro', { p_receita: 'livro-01', p_dados: { ...ED, ...x }, p_foto: f });
  for (const x of [{ titulo: ' ' }, { titulo: 'x'.repeat(101) }, { ingredientes: [' '] }, { ingredientes: 'x' }, { refeicoes: [] }, { refeicoes: ['ceia'] }, { minutos: 0 }, { minutos: null }, { minutos: 'x' }, { nivel: 4 }, { capitulo: '' }, { passos: null }]) expect(await erro(sv(ana.c, x)), JSON.stringify(x)).not.toMatch(/constraint|syntax|null value/); for (const f of ['data:text/html;base64,PGI+', 'https://intruso.example.com/x.png']) await erro(sv(ana.c, {}, f)); expect((await ok(ana.c.from('mesa_livro').select('edicao').eq('receita', 'livro-01')))[0].edicao).toBeNull();
  await erro(ana.c.from('mesa_livro').update({ edicao: null }).eq('receita', 'bolo')); await erro(ana.c.from('mesa_livro').delete().eq('receita', 'bolo')); await erro(ana.c.from('mesa_livro').insert({ receita: 'z', original: {} })); await erro(ana.c.from('mesa_livro_fotos').delete().eq('receita', 'bolo'));
  const o = (await ok(admin.from('households').select('id').eq('name', 'Outra')))[0].id; await ok(admin.from('mesa_livro').insert({ household_id: o, receita: 'segredo', original: { id: 'segredo' }, edicao: { titulo: 'Segredo' } }));
  expect(await ok(ana.c.from('mesa_livro').select('receita').eq('receita', 'segredo'))).toEqual([]); expect(await erro(ana.c.rpc('mesa_original_do_livro', { p_receita: 'segredo' }))).toMatch(/Não encontrei/); expect((await ok(admin.from('mesa_livro').select('edicao').eq('receita', 'segredo')))[0].edicao).not.toBeNull(); await ok(admin.from('mesa_livro').delete().eq('receita', 'segredo'));
  const fora = novo(); await erro(fora.from('mesa_livro').select('*')); await erro(fora.from('mesa_livro_fotos').select('*')); await erro(sv(fora)); await erro(fora.rpc('mesa_guardar_livro', { p_receitas: ORIG, p_versao: 9 })); await erro(fora.rpc('mesa_original_do_livro', { p_receita: 'bolo' }));
});
it('livro: a cópia traz a edição que falta e não passa por cima da que existe', async () => {
  await ok(ana.c.rpc('mesa_salvar_do_livro', { p_receita: 'livro-01', p_dados: ED, p_foto: PIX })); const c = { app: 'mesa-para-dois', edicoes: await ok(ana.c.from('mesa_livro').select('receita, original, edicao, foto_em').not('edicao', 'is', null)), edicoes_fotos: await ok(ana.c.from('mesa_livro_fotos').select('receita, dados')) }, volta = (p) => ok(p.c.rpc('mesa_restaurar_edicoes', { p_copia: c }));
  expect(await volta(ana)).toBe(0); await ok(ana.c.rpc('mesa_original_do_livro', { p_receita: 'livro-01' })); expect(await volta(bruno)).toBe(1); expect((await ok(ana.c.from('mesa_livro').select('edicao').eq('receita', 'livro-01')))[0].edicao.titulo).toBe('Ovos nossos'); expect(await ok(ana.c.from('mesa_livro_fotos').select('dados'))).toEqual([{ dados: PIX }]); expect(await ok(ana.c.rpc('mesa_restaurar_edicoes', { p_copia: { app: 'mesa-para-dois' } }))).toBe(0);
  await ok(ana.c.rpc('mesa_original_do_livro', { p_receita: 'livro-01' }));
});
it('cópia: perdeu tudo, volta tudo; repetir não duplica nem sobrescreve', async () => {
  const T = ['itens', 'compras', 'marcas', 'preparos', 'plano', 'movimentos', 'receitas', 'fotos'], tudo = async (p = ana) => { const x = { app: 'mesa-para-dois', quando: new Date().toISOString() }; for (const t of T) x[t] = await ok(p.c.from(`mesa_${t}`).select('*')); x.config = (await ok(p.c.from('mesa_config').select('*')))[0]; return x; }, c = await tudo(); const sem = (l) => l.map(({ id, ...x }) => JSON.stringify(x)).sort();
  for (const t of [...T.filter((x) => x !== 'fotos'), 'config']) await ok(admin.from(`mesa_${t}`).delete().not('household_id', 'is', null)); const outra = { ...c, itens: c.itens.map((i) => ({ ...i, household_id: crypto.randomUUID() })) };
  const r = await ok(bruno.c.rpc('mesa_restaurar', { p_copia: outra })); expect(r.itens).toBe(c.itens.length); const d = await tudo(bruno); for (const t of T.filter((x) => x !== 'compras')) expect(sem(d[t]), t).toEqual(sem(c[t])); expect(d.config.evitar).toEqual(c.config.evitar);
  const l = await item('leite'); await ok(ana.c.rpc('mesa_mudar', { p_item: l.id, p_delta: -1 })); const de = await ok(ana.c.rpc('mesa_restaurar', { p_copia: c })); expect(de).toEqual({ itens: 0, compras: 0, marcas: 0, preparos: 0, movimentos: 0, receitas: 0 }); expect(Number((await item('leite')).quantidade)).toBe(Number(l.quantidade) - 1); expect((await item('leite')).updated_by).toBe(ana.id);
  const { receitas, fotos, ...velha } = c; expect((await ok(ana.c.rpc('mesa_restaurar', { p_copia: velha }))).receitas).toBeUndefined();
  expect(await erro(ana.c.rpc('mesa_restaurar', { p_copia: { app: 'x' } }))).toMatch(/não é uma cópia/); await erro(novo().rpc('mesa_restaurar', { p_copia: c }));
});
it('sinal: sai do banco, entra pela porta da frente e fica anotado', async () => {
  const sql = (q) => execFileSync('docker', ['exec', 'lifeos-db', 'psql', '-U', 'postgres', '-Atc', q]).toString().trim();
  expect(await ok(ana.c.rpc('mesa_ligar_sinal', { p_url: 'https://intruso.example.com', p_chave: env.anon }))).toBeNull(); expect(sql('select count(*) from app_private.mesa_sinal')).toBe('0'); await erro(novo().rpc('mesa_ligar_sinal', { p_url: 'https://a.supabase.co', p_chave: env.anon }));
  // Na nuvem o endereço é https://….supabase.co. Aqui, uma ponte na rede do docker leva o pedido do banco até a porta da pilha.
  const ip = execFileSync('docker', ['network', 'inspect', '-f', '{{(index .IPAM.Config 0).Gateway}}', 'lifeos-stack']).toString().trim(), pedidos = [];
  const ponte = createServer(async (q, r) => { let c = ''; for await (const x of q) c += x; pedidos.push(q.url); const f = await fetch(env.url + q.url, { method: q.method, headers: { apikey: q.headers.apikey, 'Content-Type': 'application/json' }, body: c }); r.writeHead(f.status).end(await f.text()); });
  await new Promise((ok) => ponte.listen(0, ip, ok));
  try {
    sql(`insert into app_private.mesa_sinal (url, chave) values ('http://${ip}:${ponte.address().port}', '${env.anon}')`); sql(sql("select command from cron.job where jobname = 'mesa-sinal' and active"));
    let visto = ''; for (let i = 0; i < 40 && !visto; i++) { await new Promise((ok) => setTimeout(ok, 200)); visto = sql('select visto_em from app_private.mesa_sinal'); } expect(visto).not.toBe(''); expect(pedidos).toEqual(['/rest/v1/rpc/mesa_sinal']);
  } finally { ponte.close(); sql('delete from app_private.mesa_sinal'); }
});
it('apagar deixa rastro; apagar a conta não trava', async () => {
  await ok(ana.c.from('mesa_itens').delete().eq('id', (await item('banana')).id)); expect((await ok(bruno.c.from('mesa_movimentos').select('motivo,por').eq('chave', 'banana').order('id', { ascending: false }).limit(1)))[0]).toEqual({ motivo: 'removido', por: ana.id });
  await ok(admin.auth.admin.deleteUser(ana.id)); expect((await item('leite')).created_by).toBeNull();
});
