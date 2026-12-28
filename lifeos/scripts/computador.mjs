// Leva para lifeos/computador as mesmas instruções que o servidor usa e monta o pacote que a pessoa baixa.
// Uso: node scripts/computador.mjs [--conferir]
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'rolldown';

const raiz = join(import.meta.dirname, '..');
const saida = join(tmpdir(), `pedido-${process.pid}.mjs`);
await build({ input: join(raiz, 'servidor/pedido.ts'), output: { file: saida, format: 'esm' }, logLevel: 'warn' });
const p = await import(pathToFileURL(saida).href);
rmSync(saida);
const texto = `${JSON.stringify({ sistema: p.instrucoesDaCasa('Bruno'), esquema: p.ESQUEMA, conversa: p.sistemaDaConversa({ nome: 'Lia', eu: 'Karine', par: 'Bruno', memorias: [] }) }, null, 1)}\n`;
const destino = join(raiz, 'computador/codigo/pedido.json');
if (process.argv.includes('--conferir')) {
  if (readFileSync(destino, 'utf8') !== texto) { console.error('computador/codigo/pedido.json está velho. Rode: npm run computador'); process.exit(1); }
  process.exit(0);
}
writeFileSync(destino, texto);
const pacote = join(raiz, 'dist-computador');
rmSync(pacote, { recursive: true, force: true });
mkdirSync(pacote);
cpSync(join(raiz, 'computador'), join(pacote, 'lifeos-ia'), { recursive: true, filter: (f) => !/node_modules|resultado-do-teste|provar\.mjs/.test(f) });
// O cmd do Windows se perde em linhas sem retorno de carro, e o Bloco de Notas lê acento melhor com a marca no início.
for (const f of readdirSync(join(pacote, 'lifeos-ia')).filter((x) => /\.(cmd|txt)$/.test(x))) {
  const c = join(pacote, 'lifeos-ia', f);
  writeFileSync(c, (f.endsWith('.txt') ? '\ufeff' : '') + readFileSync(c, 'utf8').replace(/\r?\n/g, '\r\n'));
}
execFileSync('python3', ['-c', 'import shutil; shutil.make_archive("lifeos-ia", "zip", ".", "lifeos-ia")'], { cwd: pacote });
console.log(`Pacote em ${join(pacote, 'lifeos-ia.zip')}`);
