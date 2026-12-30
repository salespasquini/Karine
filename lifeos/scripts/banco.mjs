// Junta todas as migrations em um arquivo só, para colar uma vez no SQL Editor de um projeto Supabase novo.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const raiz = join(import.meta.dirname, '..');
const dir = join(raiz, 'supabase/migrations');
const arquivos = readdirSync(dir).filter((n) => n.endsWith('.sql')).sort();
const partes = arquivos.map((f) => `\n-- ===== ${f} =====\n${readFileSync(join(dir, f), 'utf8')}`);
const texto = `-- LifeOS: cria o banco inteiro. Cole tudo no SQL Editor e toque em Run. Ou entra tudo, ou não entra nada.
begin;
do $lifeos$ begin
  if to_regclass('public.profiles') is not null then raise exception 'O LifeOS já está instalado neste projeto. Nada foi mudado.'; end if;
end $lifeos$;
${partes.join('\n')}
-- Anota o que já entrou, para as próximas atualizações continuarem daqui.
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values
${arquivos.map((f) => `  ('${f.split('_')[0]}', '${f.replace(/^\d+_|\.sql$/g, '')}')`).join(',\n')};
commit;
select 'LifeOS instalado: ' || count(*) || ' tabelas' as resultado from pg_tables where schemaname = 'public';
`;
mkdirSync(join(raiz, 'dist-banco'), { recursive: true });
const saida = join(raiz, 'dist-banco/lifeos-banco.sql');
writeFileSync(saida, texto);
console.log(`${saida}: ${arquivos.length} partes, ${Math.round(texto.length / 1024)} KB`);
