// Carrega o modelo e responde. Nada daqui usa a internet.
import { getLlama, LlamaChatSession, resolveChatWrapper, LlamaLogLevel } from 'node-llama-cpp';

const CONTEXTO = 4096;
/** Tenta a placa NVIDIA (CUDA), depois Vulkan e, se `so` for 'cpu', só o processador. Nunca compila nem baixa nada. */
async function abrirLlama(so) {
  const falhas = [];
  for (const gpu of so === 'cpu' ? [false] : ['cuda', 'vulkan']) {
    try { return await getLlama({ gpu, build: 'never', progressLogs: false, logLevel: LlamaLogLevel.error }); } catch (e) { falhas.push(`${gpu}: ${e.message.split('\n')[0]}`); }
  }
  throw new Error(`Não consegui usar a placa de vídeo. ${falhas.join(' | ')}`);
}

export async function abrirMotor({ modelo, so = 'gpu', resfriar = 10 * 60_000 }) {
  const llama = await abrirLlama(so);
  let carga = null, sessao = null, fila = Promise.resolve(), relogio = null;
  const gramaticas = new Map();

  async function carregar() {
    const inicio = Date.now();
    const model = await llama.loadModel({ modelPath: modelo, gpuLayers: so === 'cpu' ? 0 : 'max', useMmap: true });
    const context = await model.createContext({ contextSize: CONTEXTO, sequences: 1 });
    // Sem “pensar em voz alta”: aqui isso só gasta tempo.
    const chatWrapper = resolveChatWrapper(model, { customWrapperSettings: { qwen: { thoughts: 'discourage' }, qwen3: { thoughts: 'discourage' } } });
    carga = { model, context, sequencia: context.getSequence(), chatWrapper, segundos: (Date.now() - inicio) / 1000 };
  }
  async function descarregar() {
    if (!carga) return;
    const x = carga; carga = null; sessao = null;
    await x.context.dispose(); await x.model.dispose();
  }
  async function responder({ sistema, mensagem, esquema, limite = 500, sinal }) {
    clearTimeout(relogio);
    if (!carga) await carregar();
    // Trocar só a conversa mantém pronta a leitura das instruções, que é a parte demorada.
    if (sessao?.sistema !== sistema) {
      sessao?.s.dispose({ disposeSequence: false });
      sessao = { sistema, s: new LlamaChatSession({ contextSequence: carga.sequencia, systemPrompt: sistema, chatWrapper: carga.chatWrapper }) };
    } else sessao.s.resetChatHistory();
    let grammar;
    if (esquema) {
      const chave = JSON.stringify(esquema);
      grammar = gramaticas.get(chave) ?? await llama.createGrammarForJsonSchema(esquema);
      gramaticas.set(chave, grammar);
    }
    const texto = await sessao.s.prompt(mensagem, { grammar, maxTokens: limite, temperature: 0, budgets: { thoughtTokens: 0 }, signal: sinal });
    // Depois de um tempo parado, devolve a memória da placa.
    if (resfriar) { relogio = setTimeout(() => { fila = fila.then(descarregar, descarregar); }, resfriar); relogio.unref(); }
    return esquema ? JSON.stringify(grammar.parse(texto)) : texto.trim();
  }
  return {
    /** Um pedido por vez, na ordem em que chegam. */
    responder: (p) => { const r = fila.then(() => responder(p)); fila = r.then(() => undefined, () => undefined); return r; },
    carregar: () => { fila = fila.then(() => carga || carregar()); return fila; },
    async estado() {
      const v = llama.gpu ? await llama.getVramState() : null;
      return { usa: llama.gpu || 'processador', placas: llama.gpu ? await llama.getGpuDeviceNames() : [], camadas: carga ? `${carga.model.gpuLayers} de ${carga.model.fileInsights.totalLayers}` : null, inteiro: carga ? carga.model.gpuLayers >= carga.model.fileInsights.totalLayers : null,
        carregou_em: carga?.segundos, placa_usada_mb: v && Math.round(v.used / 2 ** 20), placa_total_mb: v && Math.round(v.total / 2 ** 20) };
    },
    fechar: async () => { clearTimeout(relogio); await fila.catch(() => undefined); await descarregar(); await llama.dispose(); },
  };
}
