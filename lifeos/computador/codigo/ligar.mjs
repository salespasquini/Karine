// Fica perguntando ao banco do LifeOS se há um pedido, responde e volta a esperar. Só faz conexões de saída: não abre porta nenhuma.
import { lerConfig, ocuparCanal, ARQUIVO, sair } from './comum.mjs';

const { banco, placa } = lerConfig();
if (!banco) { console.error('Ainda não está conectado. Abra o 3-conectar.'); await sair(1); }
if (placa) process.env.GGML_VK_VISIBLE_DEVICES = placa;
let ligado = true; let acordar = () => undefined;
const parar = () => { ligado = false; acordar(); };
const canal = await ocuparCanal(parar);
if (!canal) { console.log('Já está ligado em outra janela.'); await sair(0); }
process.on('SIGINT', parar); process.on('SIGTERM', parar);
const { abrirMotor } = await import('./motor.mjs');
const motor = await abrirMotor({ modelo: ARQUIVO, so: process.argv.includes('--processador') ? 'cpu' : 'gpu' }).catch(() => null);
if (!motor) { console.error('Não consegui usar a placa de vídeo. Reinicie o computador e tente de novo. Se continuar, abra o 2-testar e me envie o resultado.'); await sair(1); }
const esperar = (ms) => new Promise((ok) => { const t = setTimeout(ok, ms); acordar = () => { clearTimeout(t); ok(); }; });
const hora = () => new Date().toLocaleTimeString('pt-BR');

async function chamar(nome, corpo) {
  const r = await fetch(`${banco.url}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { apikey: banco.chave, 'content-type': 'application/json' }, body: JSON.stringify({ p_token: banco.codigo, ...corpo }), signal: AbortSignal.timeout(15_000) });
  if (r.ok) return r.json();
  const e = await r.json().catch(() => null);
  throw Object.assign(new Error(e?.message ?? `resposta ${r.status}`), { recusado: e?.code === 'P0001' });
}

console.log(`LifeOS IA ligada às ${hora()}. Pode minimizar esta janela; fechar desliga.\nO texto dos pedidos não é mostrado nem guardado aqui.`);
let falhas = 0; let recente = 0;
while (ligado) {
  try {
    const j = await chamar('home_take', {});
    if (falhas) console.log(`${hora()} Conexão de volta.`);
    falhas = 0;
    if (j) {
      const t = Date.now();
      let resposta = null;
      try { resposta = await motor.responder({ ...j.pedido, limite: Math.min(j.pedido.limite ?? 400, 600), sinal: AbortSignal.timeout(40_000) }); } catch (e) { console.log(`${hora()} Não consegui responder: ${e.message.split('\n')[0]}`); }
      await chamar('home_finish', { p_id: j.id, p_result: resposta });
      if (resposta !== null) console.log(`${hora()} Respondi um pedido em ${((Date.now() - t) / 1000).toFixed(1)} s.`);
      recente = Date.now();
      continue;
    }
  } catch (e) {
    if (e.recusado) { console.error('O LifeOS não reconhece mais este computador. Gere um código novo no aplicativo e abra o 3-conectar.'); process.exitCode = 1; break; }
    if (++falhas === 1) console.log(`${hora()} Sem conexão com o LifeOS. Vou tentando.`);
  }
  // Mais atento logo depois de um pedido; quieto no resto do tempo.
  await esperar(falhas ? Math.min(60_000, 3000 * falhas) : Date.now() - recente < 120_000 ? 700 : 3000);
}
await motor.fechar();
canal.close();
console.log('Desligada.');
await sair(process.exitCode ?? 0);
