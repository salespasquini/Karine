// Carrega o modelo na placa de vídeo e responde. Nada daqui usa a internet.
import { getLlama, LlamaChatSession, LlamaLogLevel, resolveChatWrapper } from 'node-llama-cpp';

const CONTEXTO = 4096;
export async function abrirMotor({ modelo, so = 'gpu', resfriar = 10 * 60_000 }) {
  // Vulkan usa só o driver que já existe. `never`: não compila nem baixa nada.
  const llama = await getLlama({ gpu: so === 'cpu' ? false : 'vulkan', build: 'never', progressLogs: false, logLevel: LlamaLogLevel.error });
  let carga = null; let sessao = null; let fila = Promise.resolve(); let relogio = null;
  const gramaticas = new Map();

  async function carregar() {
    const inicio = Date.now();
    // Indo para a placa, o arquivo é lido aos poucos: não chega a ocupar os 2,7 GB na memória do computador.
    // O tamanho já foi escolhido para caber; a simulação de memória do motor usa um contexto enorme e derruba o programa em placas modestas.
    const abrir = (gpuLayers) => llama.loadModel({ modelPath: modelo, gpuLayers, useMmap: so === 'cpu', ignoreMemorySafetyChecks: gpuLayers === 'max' });
    // Primeiro inteiro na placa. Se outro programa estiver usando a memória dela, põe o que couber em vez de falhar.
    const model = so === 'cpu' ? await abrir(0) : await abrir('max').catch(() => abrir('auto'));
    const context = await model.createContext({ contextSize: CONTEXTO, sequences: 1, batchSize: 512, ignoreMemorySafetyChecks: true });
    // Sem “pensar em voz alta”: para estas tarefas isso só gasta tempo.
    const chatWrapper = resolveChatWrapper(model, { customWrapperSettings: { qwen: { thoughts: 'discourage' } } });
    carga = { model, context, sequencia: context.getSequence(), chatWrapper, segundos: (Date.now() - inicio) / 1000 };
  }
  async function descarregar() {
    if (!carga) return;
    const x = carga; carga = null; sessao = null;
    await x.context.dispose(); await x.model.dispose();
  }
  async function responder({ sistema, mensagem, esquema, limite = 400, sinal }) {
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
    const texto = await sessao.s.prompt(mensagem, { grammar, maxTokens: limite, temperature: esquema ? 0 : 0.4, budgets: { thoughtTokens: 0 }, signal: sinal });
    // Depois de um tempo parado, devolve a memória da placa e do computador.
    if (resfriar) { relogio = setTimeout(() => { fila = fila.then(descarregar, descarregar); }, resfriar); relogio.unref(); }
    return esquema ? JSON.stringify(grammar.parse(texto)) : texto.trim();
  }
  const naFila = (f) => { const r = fila.then(f); fila = r.then(() => undefined, () => undefined); return r; };
  return {
    /** Um pedido por vez, na ordem em que chegam. */
    responder: (p) => naFila(() => responder(p)),
    carregar: () => naFila(() => carga ?? carregar()),
    async estado() {
      const m = carga?.model;
      return { placas: llama.gpu ? await llama.getGpuDeviceNames() : [], camadas: m ? m.gpuLayers : null, total: m ? m.fileInsights.totalLayers : null, inteiro: m ? m.gpuLayers >= m.fileInsights.totalLayers : null, segundos: carga?.segundos ?? null };
    },
    fechar: async () => { clearTimeout(relogio); await naFila(descarregar); await llama.dispose(); },
  };
}
