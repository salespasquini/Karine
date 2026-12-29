// Pedidos reais do LifeOS, com a mesma instrução que o aplicativo usa. Não usa a internet e não toca nos seus dados.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { join } from 'node:path';

import { CASOS, conferir } from './casos.mjs';
import { ARQUIVO, BASE, lerConfig, MODELO, PROGRAMA, sair } from './comum.mjs';

const { placa } = lerConfig();
if (placa) process.env.GGML_VK_VISIBLE_DEVICES = placa;
const { abrirMotor } = await import('./motor.mjs');
const so = process.argv.includes('--processador') ? 'cpu' : 'gpu';
const quantos = Number(process.argv.find((x) => x.startsWith('--casos='))?.slice(8) ?? CASOS.length);
const casos = CASOS.slice(0, quantos);
const P = JSON.parse(readFileSync(join(PROGRAMA, 'pedido.json'), 'utf8'));
const linhas = [];
const dizer = (t) => { console.log(t); linhas.push(t); };
const memoriaDaPlaca = () => { try { const [usada, total] = execFileSync('nvidia-smi', ['--query-gpu=memory.used,memory.total', '--format=csv,noheader,nounits'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim().split(',').map(Number); return { usada, total }; } catch { return null; } };

dizer(`Teste da IA do LifeOS, ${new Date().toLocaleString('pt-BR')}`);
dizer(`Modelo: ${MODELO.nome}`);
const antes = memoriaDaPlaca();
const motor = await abrirMotor({ modelo: ARQUIVO, so, resfriar: 0 });
await motor.carregar();
const e = await motor.estado();
dizer(`Rodando em: ${e.placas.join(' + ') || `processador (${cpus()[0].model.trim()})`}`);
if (so === 'gpu') {
  dizer(`Na placa de vídeo: ${e.inteiro ? 'o modelo inteiro' : `só ${e.camadas} de ${e.total} partes. Feche jogos e programas de vídeo e teste de novo`}`);
}
dizer(`Tempo para carregar: ${e.segundos.toFixed(1)} s\n`);
let certos = 0; const tempos = [];
for (const [i, caso] of casos.entries()) {
  const t = Date.now();
  let r = null; let falha;
  try { r = JSON.parse(await motor.responder({ sistema: P.sistema, esquema: P.esquema, mensagem: caso[0], limite: 400 })); falha = conferir(caso, r); } catch (x) { falha = x.message; }
  const s = (Date.now() - t) / 1000;
  if (i) tempos.push(s);
  if (!falha) certos++;
  dizer(`${falha ? '✗' : '✓'} ${caso[0]}${falha ? `\n    ${falha}` : ''}  (${s.toFixed(1)} s)`);
}
const t = Date.now();
const fala = await motor.responder({ sistema: P.conversa, mensagem: 'Estou cansada. Alguma dica para descansar melhor no domingo?', limite: 300 });
dizer(`\nConversa livre: “Estou cansada. Alguma dica para descansar melhor no domingo?”\n${fala}\n(${((Date.now() - t) / 1000).toFixed(1)} s)`);
const depois = memoriaDaPlaca();
tempos.sort((a, b) => a - b);
dizer(`\nAcertos: ${certos} de ${casos.length}. Tempo típico por pedido: ${(tempos[Math.floor(tempos.length / 2)] ?? 0).toFixed(1)} s.`);
if (depois && so === 'gpu') dizer(`Memória da placa: ${depois.usada} MB em uso de ${depois.total} MB${antes ? ` (antes do teste eram ${antes.usada} MB)` : ''}. Sobram ${depois.total - depois.usada} MB.`);
dizer(`Memória do computador usada pelo programa: ${Math.round(process.memoryUsage().rss / 2 ** 20)} MB de ${Math.round(totalmem() / 2 ** 20)} MB.`);
await motor.fechar();
// Errar alguns é esperado: o aplicativo confere tudo e só entrega à IA o que as regras não entendem.
const bom = certos >= casos.length * 0.75;
dizer(bom ? 'Resultado: pode usar.' : 'Resultado: abaixo do esperado. Me envie o arquivo do teste antes de conectar.');
const saida = join(process.env.LIFEOS_IA_PASTA || BASE, 'resultado-do-teste.txt');
writeFileSync(saida, `\ufeff${linhas.join('\r\n').replace(/\r?\n/g, '\r\n')}\r\n`);
console.log(`\nGuardei este resultado em ${saida}`);
await sair(bom ? 0 : 2);
