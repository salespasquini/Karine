// Junta cada função de servidor/ em um arquivo só, pronto para o Supabase: supabase/functions/<nome>/index.ts.
// Uso: node scripts/funcoes.mjs. O resultado é gerado; edite sempre servidor/.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'rolldown';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const origem = join(raiz, 'servidor');
export const funcoes = () => readdirSync(origem).filter((n) => existsSync(join(origem, n, 'index.ts')));

export async function empacotar() {
  const saida = join(raiz, 'supabase/functions');
  rmSync(saida, { recursive: true, force: true });
  await Promise.all(funcoes().map((nome) => build({
    input: join(origem, nome, 'index.ts'), platform: 'browser', logLevel: 'warn', resolve: { alias: { '@': join(raiz, 'src') } },
    output: { file: join(saida, nome, 'index.ts'), format: 'esm', codeSplitting: false, minify: true, banner: '// Gerado por scripts/funcoes.mjs a partir de servidor/. Não edite.' },
  })));
  return funcoes();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(`Funções prontas: ${(await empacotar()).join(', ')}`);
