import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import { ARQUIVO, BASE, gravarConfig, lerConfig, MODELO, PROGRAMA, sair } from './comum.mjs';

const falhar = async (t) => { console.error(`\nParei aqui: ${t}\nNada fora de ${BASE} foi mexido. Você pode abrir o 1-instalar de novo: ele continua de onde parou.`); await sair(1); };
const resumo = async (arquivo) => { const h = createHash('sha256'); await pipeline(createReadStream(arquivo), h); return h.digest('hex'); };

// ---------- conferir a máquina ----------
if (process.arch !== 'x64') await falhar('este instalador é para Windows de 64 bits comum (x64).');
const livre = await statfs(BASE).then((s) => s.bavail * s.bsize);
const falta = (existsSync(ARQUIVO) ? 0 : MODELO.bytes) + 1e9;
if (livre < falta) await falhar(`o disco tem ${(livre / 1e9).toFixed(1)} GB livres e preciso de ${(falta / 1e9).toFixed(1)} GB.`);
const nvidia = () => { try { return execFileSync('nvidia-smi', ['--query-gpu=name,memory.total,memory.free', '--format=csv,noheader'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
console.log(`Placa de vídeo: ${nvidia() ?? 'não encontrei uma NVIDIA; o teste vai dizer o que foi usado'}`);

// ---------- motor ----------
if (lerConfig().motor !== '3.22.5' || !existsSync(join(PROGRAMA, 'node_modules/node-llama-cpp'))) {
  console.log('\n[2 de 4] Baixando o motor (cerca de 60 MB)…');
  const npm = process.env.LIFEOS_NPM ?? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
  const cache = join(BASE, 'temporario');
  // Versões e assinaturas travadas no package-lock.json; nenhum pacote executa nada durante a instalação.
  const r = spawnSync(process.execPath, [npm, 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--no-update-notifier', '--loglevel=error', `--cache=${cache}`], { cwd: PROGRAMA, stdio: 'inherit' });
  rmSync(cache, { recursive: true, force: true });
  if (r.status !== 0) await falhar('o motor não baixou inteiro. Confira a internet.');
  gravarConfig({ motor: '3.22.5' });
} else console.log('\n[2 de 4] O motor já está aqui.');

// ---------- modelo ----------
async function baixar() {
  mkdirSync(dirname(ARQUIVO), { recursive: true });
  const parcial = `${ARQUIVO}.parcial`;
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const tem = existsSync(parcial) ? statSync(parcial).size : 0;
    if (tem === MODELO.bytes) break;
    if (tem > MODELO.bytes) { rmSync(parcial); continue; }
    try {
      const r = await fetch(MODELO.url, { headers: tem ? { range: `bytes=${tem}-` } : {} });
      if (!r.ok) throw new Error(`o site respondeu ${r.status}`);
      const continua = r.status === 206;
      let feito = continua ? tem : 0; let visto = 0;
      const mostrar = async function* (fonte) {
        for await (const x of fonte) {
          feito += x.length;
          if (Date.now() - visto > 1000) { visto = Date.now(); process.stdout.write(`\r  ${(feito / 1e9).toFixed(2)} de ${(MODELO.bytes / 1e9).toFixed(2)} GB (${Math.floor(feito / MODELO.bytes * 100)}%)   `); }
          yield x;
        }
      };
      await pipeline(Readable.fromWeb(r.body), mostrar, createWriteStream(parcial, { flags: continua ? 'a' : 'w' }));
      process.stdout.write('\n');
    } catch (e) { console.log(`\n  A conexão caiu (${e.cause?.code ?? e.message}). Tentando de novo…`); await new Promise((ok) => setTimeout(ok, 3000 * (tentativa + 1))); }
  }
  if (!existsSync(parcial) || statSync(parcial).size !== MODELO.bytes) await falhar('o modelo não baixou inteiro. Confira a internet.');
  console.log('  Conferindo se o arquivo chegou íntegro…');
  if (await resumo(parcial) !== MODELO.sha256) { rmSync(parcial); await falhar('o arquivo do modelo chegou diferente do original e foi apagado.'); }
  renameSync(parcial, ARQUIVO);
}
if (existsSync(ARQUIVO)) console.log('\n[3 de 4] O modelo já está aqui.');
else { console.log(`\n[3 de 4] Baixando o modelo ${MODELO.nome}, ${(MODELO.bytes / 1e9).toFixed(1)} GB. É a parte demorada; pode deixar em segundo plano…`); await baixar(); }

// ---------- escolher a NVIDIA, e não a placa integrada ----------
const ver = (i) => {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', "import { getLlama } from 'node-llama-cpp'; const l = await getLlama({ gpu: 'vulkan', build: 'never', progressLogs: false }); process.stdout.write('PLACAS' + JSON.stringify(await l.getGpuDeviceNames()) + '\\n', () => process.exit(0));"],
    { cwd: PROGRAMA, encoding: 'utf8', windowsHide: true, timeout: 90_000, env: { ...process.env, ...(i === null ? {} : { GGML_VK_VISIBLE_DEVICES: String(i) }) } });
  const m = /PLACAS(\[.*\])/.exec(r.stdout ?? '');
  return m ? JSON.parse(m[1]) : null;
};
const soNvidia = (l) => l?.length > 0 && l.every((n) => /nvidia|geforce/i.test(n));
let placas = ver(null); let escolhida = null;
if (!soNvidia(placas) && nvidia()) for (const i of [0, 1, 2]) { const l = ver(i); if (soNvidia(l)) { placas = l; escolhida = String(i); break; } }
gravarConfig({ placa: escolhida });
const usaPlaca = placas?.length > 0;
console.log(usaPlaca ? `\nO modelo vai rodar em: ${placas.join(' + ')}` : '\nNão consegui usar a placa de vídeo. O teste vai rodar no processador, bem mais devagar.');

// ---------- teste ----------
console.log('\n[4 de 4] Testando com pedidos do LifeOS…\n');
const t = spawnSync(process.execPath, [join(PROGRAMA, 'testar.mjs'), ...(usaPlaca ? [] : ['--processador', '--casos=6']), ...process.argv.slice(2)], { stdio: 'inherit' });
console.log(t.status === 0 ? '\nInstalado. O próximo passo é o 3-conectar, quando o LifeOS estiver no ar.' : '\nInstalado, mas o teste não passou. Me envie o arquivo resultado-do-teste.txt.');
await sair(t.status ?? 1);
