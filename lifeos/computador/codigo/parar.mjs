import { rmSync } from 'node:fs';
import { pedirParada, VINCULO } from './comum.mjs';
if (await pedirParada()) { console.log('Desligando a IA…'); await new Promise((ok) => setTimeout(ok, 3000)); }
if (process.argv.includes('--desinstalar') && VINCULO) rmSync(VINCULO, { force: true });
