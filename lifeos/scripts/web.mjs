// Gera a versão web do LifeOS, a que vai para a Tela de Início do iPhone. Nada do banco entra no que é publicado.
//   node scripts/web.mjs            → ../docs/lifeos (é o que o GitHub Pages publica)
//   node scripts/web.mjs --em PASTA → outra pasta, para testes
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

const raiz = join(import.meta.dirname, '..');
const i = process.argv.indexOf('--em');
const destino = i > 0 ? resolve(process.argv[i + 1]) : join(raiz, '../docs/lifeos');
export const BASE = '/Karine/lifeos';
const obra = join(tmpdir(), `lifeos-web-${process.pid}`);
execFileSync('npx', ['expo', 'export', '-p', 'web', '--clear', '--output-dir', obra], {
  cwd: raiz, stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32',
  env: { ...process.env, EXPO_OFFLINE: '1', EXPO_NO_DOTENV: '1', LIFEOS_BASE: BASE, EXPO_PUBLIC_SUPABASE_URL: '', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' },
});
for (const t of [180, 192, 512]) copyFileSync(join(raiz, `assets/images/web-${t}.png`), join(obra, `icone-${t}.png`));
writeFileSync(join(obra, 'manifest.webmanifest'), JSON.stringify({
  id: `${BASE}/`, name: 'LifeOS', short_name: 'LifeOS', lang: 'pt-BR', start_url: `${BASE}/`, scope: `${BASE}/`, display: 'standalone', orientation: 'portrait',
  background_color: '#F6F2EB', theme_color: '#F6F2EB', icons: [192, 512].map((t) => ({ src: `icone-${t}.png`, sizes: `${t}x${t}`, type: 'image/png' })),
}));
const cabeca = `<link rel="manifest" href="${BASE}/manifest.webmanifest"><link rel="apple-touch-icon" href="${BASE}/icone-180.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="LifeOS">
<meta name="theme-color" content="#F6F2EB" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#1B1918" media="(prefers-color-scheme: dark)"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">
<script>if('serviceWorker'in navigator)navigator.serviceWorker.register('${BASE}/sw.js',{scope:'${BASE}/'})</script></head>`;
const pagina = readFileSync(join(obra, 'index.html'), 'utf8').replace(/<html lang="[^"]*"/, '<html lang="pt-BR"').replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">').replace('</head>', cabeca);
if (!pagina.includes('viewport-fit=cover') || !pagina.includes('sw.js')) throw new Error('O modelo de página do Expo mudou; ajuste scripts/web.mjs.');
// Endereços abertos de fora do app precisam existir como arquivo: o GitHub Pages não conhece as telas.
for (const t of ['.', 'google', 'nova-senha']) { mkdirSync(join(obra, t), { recursive: true }); writeFileSync(join(obra, t, 'index.html'), pagina); }

const andar = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? andar(p) : [p]; });
// O .gitignore descarta pastas node_modules, e o Expo põe fontes e ícones em uma. Com outro nome elas chegam ao site.
renameSync(join(obra, 'assets/node_modules'), join(obra, 'assets/pacotes'));
for (const f of andar(obra).filter((x) => /\.(js|json|html)$/.test(x))) {
  const t = readFileSync(f, 'utf8');
  if (t.includes('assets/node_modules')) writeFileSync(f, t.replaceAll('assets/node_modules', 'assets/pacotes'));
}
const modelo = readFileSync(join(import.meta.dirname, 'web-sw.js'), 'utf8');
const h = createHash('sha256').update(modelo);
const arquivos = andar(obra).sort();
for (const f of arquivos) h.update(relative(obra, f)).update(readFileSync(f));
const lista = arquivos.map((f) => relative(obra, f).replace(/\\/g, '/')).filter((f) => !f.endsWith('index.html') && !f.endsWith('metadata.json'));
writeFileSync(join(obra, 'sw.js'), modelo.replace("'VERSAO'", `'${h.digest('hex').slice(0, 12)}'`).replace("['ARQUIVOS']", JSON.stringify(['./', ...lista.map((f) => `./${f}`)])));
if (andar(obra).some((f) => /\.(js|html|json)$/.test(f) && /sb_secret_[\w-]{10}|sb_publishable_[\w-]{20}|eyJ[\w-]{20,}\.eyJ/.test(readFileSync(f, 'utf8')))) throw new Error('Há uma chave no que seria publicado.');
rmSync(destino, { recursive: true, force: true });
cpSync(obra, destino, { recursive: true });
rmSync(obra, { recursive: true, force: true });
console.log(`${destino}: ${arquivos.length + 1} arquivos`);
