import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ARQUIVO, gravarConfig, perguntar, PROGRAMA, sim, VINCULO } from './comum.mjs';
import { existsSync } from 'node:fs';

if (!existsSync(ARQUIVO)) { console.error('Abra primeiro o 1-instalar.'); process.exit(1); }
console.log('No LifeOS: Assistente, Memória e permissões, Computador de casa, Gerar código.\n');
const colado = (process.argv[2] ?? await perguntar('Cole o código aqui e aperte Enter: ')).replace(/\s/g, '');
const m = /^(lifeos_[0-9a-f]{64})\.([A-Za-z0-9+/=]+)$/.exec(colado);
let url; let chave;
try { [url, chave] = JSON.parse(atob(m[2])); } catch { console.error('\nEste código não está completo. Gere outro no LifeOS e copie inteiro.'); process.exit(1); }
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) { console.error('\nO endereço dentro do código não é do Supabase.'); process.exit(1); }
const r = await fetch(`${url}/rest/v1/rpc/home_take`, { method: 'POST', headers: { apikey: chave, 'content-type': 'application/json' }, body: JSON.stringify({ p_token: m[1] }) }).catch(() => null);
if (!r?.ok) { console.error(r ? '\nO LifeOS não reconheceu este código. Gere outro.' : '\nNão consegui falar com o banco do LifeOS. Confira a internet.'); process.exit(1); }
gravarConfig({ banco: { url, chave, codigo: m[1] } });
console.log('\nConectado.');
if (VINCULO && process.argv.length < 3) {
  if (await sim('\nQuer que ele ligue sozinho, em uma janela minimizada, quando você entrar no Windows?')) {
    writeFileSync(VINCULO, `@echo off\r\nstart "LifeOS IA" /min "${process.execPath}" "${join(PROGRAMA, 'ligar.mjs')}"\r\n`);
    console.log('Combinado. Para desfazer, abra o 3-conectar de novo e responda N, ou use o desinstalar.');
  } else { rmSync(VINCULO, { force: true }); console.log('Tudo bem. Quando quiser usar, abra o 4-ligar.'); }
}
