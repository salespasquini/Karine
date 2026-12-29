import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const raiz = join(import.meta.dirname, '../../..');
it('tudo o que o app instalado precisa baixar está mesmo no repositório publicado', () => {
  const lista = JSON.parse(/F = (\[.*?\]);/.exec(readFileSync(join(raiz, 'docs/lifeos/sw.js'), 'utf8'))![1]!) as string[];
  // Só o que o git guarda chega ao site; olhar o disco esconderia um arquivo ignorado.
  const guardados = new Set(execFileSync('git', ['ls-files', '-z', '--', 'docs/lifeos'], { cwd: raiz, encoding: 'utf8' }).split('\0'));
  expect(lista.length).toBeGreaterThan(50);
  expect(lista.filter((f) => f !== './').map((f) => `docs/lifeos/${f.slice(2)}`).filter((f) => !guardados.has(f))).toEqual([]);
});
