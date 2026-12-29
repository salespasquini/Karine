import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

export const PROGRAMA = dirname(fileURLToPath(import.meta.url));
/** Tudo o que ocupa espaço fica aqui: %LOCALAPPDATA%\LifeOS-IA. Fora de Documentos, para o OneDrive não tentar enviar 3 GB. */
export const BASE = dirname(PROGRAMA);
export const MODELO = JSON.parse(readFileSync(join(PROGRAMA, 'modelo.json'), 'utf8'));
export const ARQUIVO = join(BASE, 'modelo', MODELO.arquivo);
const CONFIG = join(BASE, 'config.json');
export const lerConfig = () => (existsSync(CONFIG) ? JSON.parse(readFileSync(CONFIG, 'utf8')) : {});
export const gravarConfig = (x) => writeFileSync(CONFIG, JSON.stringify({ ...lerConfig(), ...x }, null, 2));
export const VINCULO = process.env.APPDATA ? join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs/Startup/LifeOS-IA.cmd') : null;

export async function perguntar(texto) {
  const r = createInterface({ input: process.stdin, output: process.stdout });
  try { return (await r.question(texto)).trim(); } finally { r.close(); }
}
export const sim = async (texto) => /^s(im)?$/i.test(await perguntar(`${texto} (S/N) `));

// Só o próprio computador alcança este canal. Serve para não abrir duas vezes e para parar com calma.
const CANAL = process.platform === 'win32' ? '\\\\.\\pipe\\lifeos-ia' : '/tmp/lifeos-ia.sock';
export const ocuparCanal = (aoParar) => new Promise((ok) => {
  const s = createServer((c) => c.once('data', (d) => { if (String(d) === 'parar') { c.end('ok'); aoParar(); } }));
  s.once('error', () => ok(false));
  s.listen(CANAL, () => ok(s));
});
export const pedirParada = () => new Promise((ok) => {
  const c = connect(CANAL, () => c.write('parar'));
  c.once('error', () => ok(false));
  c.once('close', () => ok(true));
});
/** No Windows a escrita pode ser assíncrona: só encerra depois que as mensagens saíram. */
export const sair = (n) => new Promise(() => { process.stdout.write('', () => process.stderr.write('', () => process.exit(n))); });
