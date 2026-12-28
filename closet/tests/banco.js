// Postgres em memória com o mínimo do Supabase (auth e storage) e a migração real aplicada.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
export const SQL = readFileSync(new URL('../supabase/migrations/0001_closet.sql', import.meta.url), 'utf8');
export async function banco() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, unique (bucket_id, name));
    alter table storage.objects enable row level security;
    create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
    grant usage on schema public, auth, storage to anon, authenticated; grant all on storage.objects to anon, authenticated;`);
  await db.exec(SQL); return db;
}
// Executa como um usuário logado (ou anônimo, sem uid), igual ao que a API do Supabase faz
export const como = (db, uid, f) => db.transaction(async (t) => { await t.query("select set_config('request.jwt.sub', $1, true)", [uid || '']); await t.exec(`set local role ${uid ? 'authenticated' : 'anon'}`); return f(t); });
