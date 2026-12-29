import { beforeAll, expect, test } from 'vitest';
import { banco, como, SQL } from './banco.js';
let db, a; const B = '00000000-0000-4000-8000-0000000000bb';
beforeAll(async () => { db = await banco(); a = (await db.query("insert into auth.users (email) values ('a@x') returning id")).rows[0].id; });
test('a segunda conta é recusada', async () => { await expect(db.query("insert into auth.users (email) values ('b@x')")).rejects.toThrow(/já tem uma conta/); });
test('banco antigo ganha o campo das fotos melhoradas sem perder peças', async () => { const antes = (await db.query('select * from pecas')).rows.length; await db.exec('alter table pecas drop column melhoria'); await db.exec(SQL); const { rows } = await db.query('select * from pecas'); expect(rows).toHaveLength(antes); expect((await db.query("select 1 from information_schema.columns where table_name = 'pecas' and column_name = 'melhoria'")).rows).toHaveLength(1); });
test('rodar o SQL de novo não apaga nada', async () => { await como(db, a, (t) => t.query("insert into pecas (nome, categoria) values ('Camisa branca', 'camisa')")); await db.exec(SQL); expect((await db.query('select * from pecas')).rows).toHaveLength(1); });
test('outra pessoa não lê, não altera e não grava em nome de outra conta', async () => {
  expect((await como(db, B, (t) => t.query('select * from pecas'))).rows).toHaveLength(0);
  expect((await como(db, B, (t) => t.query("update pecas set nome='x'"))).affectedRows).toBe(0); expect((await como(db, B, (t) => t.query('delete from pecas'))).affectedRows).toBe(0);
  await expect(como(db, B, (t) => t.query("insert into pecas (user_id, categoria) values ($1, 'saia')", [a]))).rejects.toThrow(/row-level security/);
});
test('sem login não há acesso a tabela nenhuma', async () => { for (const t of ['pecas', 'looks', 'usos', 'reacoes', 'planos', 'viagens', 'perfil']) await expect(como(db, null, (x) => x.query(`select * from ${t}`))).rejects.toThrow(/permission denied/); });
test('fotos: bucket privado e só a própria pasta', async () => {
  expect((await db.query("select public from storage.buckets where id='closet'")).rows[0].public).toBe(false); const por = (u, n) => como(db, u, (t) => t.query("insert into storage.objects (bucket_id, name) values ('closet', $1)", [n]));
  await por(a, `${a}/p/original.jpg`); await expect(por(a, `${B}/p/original.jpg`)).rejects.toThrow(/row-level security/); await expect(por(null, `${a}/p/x.jpg`)).rejects.toThrow(/row-level security/); expect((await como(db, B, (t) => t.query('select * from storage.objects'))).rows).toHaveLength(0);
});
test('só um look do dia por data; excluir um look mantém o histórico de uso', async () => {
  const dia = (t) => t.query("insert into planos (data, tipo) values ('2026-05-01', 'dia')"); await como(db, a, dia); await expect(como(db, a, dia)).rejects.toThrow(/um_look_do_dia/);
  await como(db, a, async (t) => { const id = (await t.query("insert into looks (pecas) values ('{}') returning id")).rows[0].id; await t.query("insert into usos (data, pecas, look_id) values ('2026-05-01', '{}', $1)", [id]); await t.query('delete from looks where id=$1', [id]); const u = (await t.query('select * from usos')).rows; expect(u).toHaveLength(1); expect(u[0].look_id).toBeNull(); });
});
