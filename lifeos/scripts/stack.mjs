// Sobe um Supabase local de verdade (Postgres, Auth, PostgREST, Realtime e Storage) só com Docker.
// Uso: node scripts/stack.mjs up | down. Os segredos são sorteados a cada subida e ficam em .stack/.
import { execFileSync, spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { empacotar } from './funcoes.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pasta = join(raiz, '.stack');
const rede = 'lifeos-stack';
const nomes = ['db', 'auth', 'rest', 'realtime', 'storage', 'funcoes'].map((n) => `lifeos-${n}`);
export const PORTA = 54421;
const docker = (args, extra = {}) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], ...extra });
const quieto = (args) => { try { return docker(args); } catch { return ''; } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function ate(nome, teste, segundos = 60) {
  for (let i = 0; i < segundos * 4; i++) {
    try { if (await teste()) return; } catch { /* ainda subindo */ }
    await espera(250);
  }
  throw new Error(`${nome} não respondeu em ${segundos}s`);
}
const jwt = (dados, segredo) => {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const corpo = `${b({ alg: 'HS256', typ: 'JWT' })}.${b(dados)}`;
  return `${corpo}.${createHmac('sha256', segredo).update(corpo).digest('base64url')}`;
};

function descer() {
  const pid = join(pasta, 'gateway.pid');
  if (existsSync(pid)) { try { process.kill(Number(readFileSync(pid, 'utf8'))); } catch { /* já parou */ } }
  quieto(['rm', '-f', '-v', ...nomes]);
  quieto(['network', 'rm', rede]);
  rmSync(pasta, { recursive: true, force: true });
}

async function subir() {
  descer();
  mkdirSync(pasta, { recursive: true });
  const segredo = randomBytes(32).toString('hex');
  const senha = randomBytes(16).toString('hex');
  const exp = Math.floor(Date.now() / 1000) + 86400 * 30;
  const chaves = {
    url: `http://127.0.0.1:${PORTA}`,
    anon: jwt({ role: 'anon', iss: 'supabase', exp }, segredo),
    service: jwt({ role: 'service_role', iss: 'supabase', exp }, segredo),
  };
  docker(['network', 'create', rede]);
  const rodar = (nome, imagem, env, extra = [], cmd = []) => docker(['run', '-d', '--name', nome, '--network', rede,
    ...extra, ...Object.entries(env).flatMap(([k, v]) => ['-e', `${k}=${v}`]), imagem, ...cmd]);
  const sql = (texto, usuario = 'postgres') => docker(['exec', '-i', '-e', `PGPASSWORD=${senha}`, 'lifeos-db', 'psql', '-h', '127.0.0.1', '-U', usuario,
    '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'], { input: texto });

  rodar('lifeos-db', 'supabase/postgres:17.6.1.054', { POSTGRES_PASSWORD: senha, JWT_SECRET: segredo, JWT_EXP: 3600 }, ['--add-host', 'host.docker.internal:host-gateway']);
  await ate('Postgres', () => sql('select 1').trim() === '1');
  sql(`alter user authenticator with password '${senha}'; alter user supabase_auth_admin with password '${senha}';
       alter user supabase_storage_admin with password '${senha}';
       create schema if not exists _realtime; alter schema _realtime owner to supabase_admin;`, 'supabase_admin');

  rodar('lifeos-auth', 'supabase/gotrue:v2.180.0', {
    GOTRUE_API_HOST: '0.0.0.0', GOTRUE_API_PORT: 9999, API_EXTERNAL_URL: `${chaves.url}/auth/v1`,
    GOTRUE_DB_DRIVER: 'postgres', GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin:${senha}@lifeos-db:5432/postgres`,
    GOTRUE_SITE_URL: 'lifeos://', GOTRUE_URI_ALLOW_LIST: 'lifeos://**,http://127.0.0.1:*/**',
    GOTRUE_JWT_SECRET: segredo, GOTRUE_JWT_EXP: 3600, GOTRUE_JWT_AUD: 'authenticated', GOTRUE_JWT_ADMIN_ROLES: 'service_role',
    GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated', GOTRUE_EXTERNAL_EMAIL_ENABLED: true, GOTRUE_MAILER_AUTOCONFIRM: true,
    GOTRUE_PASSWORD_MIN_LENGTH: 10, GOTRUE_MAILER_URLPATHS_RECOVERY: '/auth/v1/verify', GOTRUE_RATE_LIMIT_EMAIL_SENT: 1000, GOTRUE_SMTP_MAX_FREQUENCY: '1s',
    GOTRUE_SMTP_HOST: 'host.docker.internal', GOTRUE_SMTP_PORT: PORTA + 1, GOTRUE_SMTP_ADMIN_EMAIL: 'teste@exemplo.com', GOTRUE_SMTP_SENDER_NAME: 'LifeOS',
  }, ['-p', `127.0.0.1:${PORTA + 2}:9999`, '--add-host', 'host.docker.internal:host-gateway']);
  rodar('lifeos-storage', 'supabase/storage-api:v1.29.0', {
    ANON_KEY: chaves.anon, SERVICE_KEY: chaves.service, POSTGREST_URL: 'http://lifeos-rest:3000', PGRST_JWT_SECRET: segredo,
    DATABASE_URL: `postgres://supabase_storage_admin:${senha}@lifeos-db:5432/postgres`, SERVER_HOST: '0.0.0.0', SERVER_PORT: 5000,
    FILE_SIZE_LIMIT: 52428800, STORAGE_BACKEND: 'file', FILE_STORAGE_BACKEND_PATH: '/var/lib/storage', TENANT_ID: 'stub',
    REGION: 'local', GLOBAL_S3_BUCKET: 'stub', ENABLE_IMAGE_TRANSFORMATION: false,
  }, ['-p', `127.0.0.1:${PORTA + 5}:5000`]);
  // Auth e Storage criam as próprias tabelas; as migrations do app dependem delas.
  await ate('Auth', async () => (await fetch(`http://127.0.0.1:${PORTA + 2}/health`)).ok);
  await ate('Storage', async () => (await fetch(`http://127.0.0.1:${PORTA + 5}/status`)).ok);

  // Como no projeto de verdade: tabela nova nasce sem acesso pela API e com RLS ligada. Cada migration precisa liberar o que é dela.
  sql(`alter default privileges in schema public revoke all on tables from anon, authenticated;
    alter default privileges in schema public revoke all on sequences from anon, authenticated;
    create function public.rls_auto_enable() returns event_trigger language plpgsql security definer set search_path = pg_catalog as $$
    declare c record; begin
      for c in select * from pg_event_trigger_ddl_commands() where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO') and object_type in ('table', 'partitioned table') and schema_name = 'public' loop
        execute format('alter table if exists %s enable row level security', c.object_identity);
      end loop; end $$;`);
  sql("create event trigger ensure_rls on ddl_command_end when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO') execute function public.rls_auto_enable()");
  const dir = join(raiz, 'supabase/migrations');
  // LIFEOS_JUNTO=1 instala pelo arquivo único, como quem cola no SQL Editor.
  if (process.env.LIFEOS_JUNTO) { sql(readFileSync(join(raiz, 'dist-banco/lifeos-banco.sql'), 'utf8')); }
  else for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) {
    try { sql(`begin;\n${readFileSync(join(dir, f), 'utf8')}\ncommit;`); } catch (e) { throw new Error(`${f}\n${e.stderr}`); }
  }

  sql(`update app_private.settings set value = 'http://host.docker.internal:${PORTA + 10}/push' where key = 'push_url'`);
  // Nos testes o “serviço de push da Apple” é local.
  sql(`update app_private.settings set value = '^http://host\\.docker\\.internal:${PORTA + 10}/' where key = 'push_hosts'`);

  rodar('lifeos-rest', 'postgrest/postgrest:v13.0.7', {
    PGRST_DB_URI: `postgres://authenticator:${senha}@lifeos-db:5432/postgres`, PGRST_DB_SCHEMAS: 'public',
    PGRST_DB_EXTRA_SEARCH_PATH: 'public,extensions', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: segredo,
  }, ['-p', `127.0.0.1:${PORTA + 3}:3000`]);
  rodar('lifeos-realtime', 'supabase/realtime:v2.65.3', {
    PORT: 4000, DB_HOST: 'lifeos-db', DB_PORT: 5432, DB_USER: 'supabase_admin', DB_PASSWORD: senha, DB_NAME: 'postgres',
    DB_AFTER_CONNECT_QUERY: 'SET search_path TO _realtime', DB_ENC_KEY: 'supabaserealtime', API_JWT_SECRET: segredo,
    SECRET_KEY_BASE: randomBytes(48).toString('hex'), METRICS_JWT_SECRET: segredo, ERL_AFLAGS: '-proto_dist inet_tcp', DNS_NODES: "''",
    RLIMIT_NOFILE: 10000, APP_NAME: 'realtime', SEED_SELF_HOST: true, RUN_JANITOR: false,
  }, ['-p', `127.0.0.1:${PORTA + 4}:4000`, '--entrypoint', 'sh'], ['-c',
    // A imagem exige IPv6; em máquinas sem IPv6 no kernel, escuta em IPv4.
    '[ -e /proc/net/if_inet6 ] || sed -i "s/socket_opts: \\[:inet6\\]/socket_opts: [:inet]/" releases/*/runtime.exs; exec /usr/bin/tini -s -g -- /app/run.sh /app/bin/server']);

  await empacotar();
  const funcoes = join(pasta, 'funcoes');
  cpSync(join(raiz, 'supabase/functions'), funcoes, { recursive: true });
  cpSync(join(raiz, 'scripts/funcoes-local.ts'), join(funcoes, 'main/index.ts'));
  rodar('lifeos-funcoes', 'supabase/edge-runtime:v1.69.5', {
    SUPABASE_URL: `http://host.docker.internal:${PORTA + 8}`, SUPABASE_ANON_KEY: chaves.anon,
    // O mesmo vale para o Google (PORTA + 9) e para o push da Expo (PORTA + 10, logo abaixo).
    GOOGLE_CLIENT_ID: 'cliente-de-teste', GOOGLE_CLIENT_SECRET: 'segredo-de-teste', GOOGLE_AGENDA_CASAL: 'casal@teste', ...Object.fromEntries(['AUTH', 'TOKEN', 'API'].map((x) => [`GOOGLE_${x}_BASE`, `http://host.docker.internal:${PORTA + 9}`])),
  }, ['-p', `127.0.0.1:${PORTA + 6}:9000`, '--add-host', 'host.docker.internal:host-gateway', '-v', `${funcoes}:/home/deno/functions:ro`],
  ['start', '--main-service', '/home/deno/functions/main']);

  const log = openSync(join(pasta, 'gateway.log'), 'w');
  const g = spawn(process.execPath, [join(raiz, 'scripts/gateway.mjs'), String(PORTA)], { detached: true, stdio: ['ignore', log, log] });
  g.unref();
  writeFileSync(join(pasta, 'gateway.pid'), String(g.pid));
  await ate('PostgREST', async () => (await fetch(`${chaves.url}/rest/v1/rpc/signup_mode`, { method: 'POST', headers: { apikey: chaves.anon } })).ok);
  await ate('Funções', async () => (await fetch(`http://127.0.0.1:${PORTA + 6}/`)).status === 404);
  await ate('Realtime', async () => (await fetch(`http://127.0.0.1:${PORTA + 4}/`)).status < 500);
  writeFileSync(join(pasta, 'env.json'), JSON.stringify(chaves));
  console.log(`Pilha no ar em ${chaves.url}`);
}

const acao = process.argv[2];
if (acao === 'up') await subir();
else if (acao === 'down') descer();
else { console.error('use: up | down'); process.exit(1); }
