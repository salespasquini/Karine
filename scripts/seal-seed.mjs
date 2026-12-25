// Criptografa (seal) ou abre (open) a base pessoal. O arquivo em texto aberto NUNCA entra no repositório.
//   node scripts/seal-seed.mjs seal <seed.json> <CODIGO>
//   node scripts/seal-seed.mjs open <saida.json> <CODIGO>
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { webcrypto as c } from 'node:crypto';
import { deriveKey } from '../src/crypto.js';
const [, , mode, file, code] = process.argv;
if (!['seal', 'open'].includes(mode) || !file || !code) throw new Error('uso: seal|open <arquivo> <codigo>');
const OUT = new URL('../public/base.bin', import.meta.url);
if (mode === 'seal') {
  const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(code, salt);
  const data = new Uint8Array(await c.subtle.encrypt({ name: 'AES-GCM', iv }, key, gzipSync(readFileSync(file))));
  writeFileSync(OUT, Buffer.concat([salt, iv, data]));
  console.log('base.bin', data.length, 'bytes');
} else {
  const b = readFileSync(OUT), key = await deriveKey(code, b.subarray(0, 16));
  const z = await c.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(16, 28) }, key, b.subarray(28));
  writeFileSync(file, gunzipSync(Buffer.from(z)));
}
