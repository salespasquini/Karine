// Cifra o livro de receitas. Uso: MESA_CODIGO=... node scripts/livro.mjs <pasta com livro.json e fotos/*.webp>
// A pasta de origem fica fora do repositório. Só public/livro.bin é publicado.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fechar } from '../src/nucleo/cofre.js';
const pasta = process.argv[2], codigo = process.env.MESA_CODIGO; if (!pasta || !codigo || codigo.replace(/\W/g, '').length < 16) throw new Error('Informe a pasta e MESA_CODIGO com 16 letras ou mais.');
const livro = JSON.parse(readFileSync(join(pasta, 'livro.json'), 'utf8')), fotos = {};
for (const r of livro.receitas) { const f = join(pasta, 'fotos', `${r.id}.webp`); if (existsSync(f)) fotos[r.id] = readFileSync(f).toString('base64'); else if (r.img) throw new Error(`sem ilustração: ${r.id}`); }
const saida = await fechar(gzipSync(Buffer.from(JSON.stringify({ ...livro, fotos }))), codigo); writeFileSync('public/livro.bin', saida);
console.log(`${livro.receitas.length} receitas, ${Object.keys(fotos).length} ilustrações, ${Math.round(saida.length / 1024)} KB`);
