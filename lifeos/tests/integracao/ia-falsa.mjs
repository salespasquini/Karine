// Faz o papel da OpenAI nos testes: devolve o roteiro combinado e guarda o que recebeu. Não prova nada sobre o modelo real.
import { createServer } from 'node:http';

export const PORTA_IA = 54428;
export async function abrirIA() {
  const roteiro = [];
  const pedidos = [];
  let n = 0;
  const srv = createServer(async (req, res) => {
    let corpo = '';
    for await (const c of req) corpo += c;
    const p = JSON.parse(corpo);
    pedidos.push({ ...p, autorizacao: req.headers.authorization });
    let passo = roteiro.shift() ?? { texto: 'Certo.' };
    if (typeof passo === 'function') passo = passo(p);
    if (passo.status) return res.writeHead(passo.status, { 'content-type': 'application/json' }).end(JSON.stringify({ error: { code: passo.code, message: 'x' } }));
    const output = passo.texto !== undefined
      ? [{ type: 'message', id: `m${++n}`, role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: passo.texto, annotations: [] }] }]
      : [{ type: 'reasoning', id: `r${++n}`, summary: [], encrypted_content: 'cifrado' },
        ...passo.chamar.map(([name, args]) => ({ type: 'function_call', id: `f${++n}`, call_id: `c${n}`, name, arguments: typeof args === 'string' ? args : JSON.stringify(args), status: 'completed' }))];
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id: `resp${n}`, status: 'completed', output }));
  });
  await new Promise((ok, erro) => { srv.once('error', erro); srv.listen(PORTA_IA, '0.0.0.0', ok); });
  return {
    pedidos,
    roteiro: (...p) => { roteiro.length = 0; pedidos.length = 0; roteiro.push(...p); },
    /** O que as ferramentas devolveram ao modelo, na ordem. */
    saidas: () => (pedidos.at(-1)?.input ?? []).filter((i) => i.type === 'function_call_output').map((i) => JSON.parse(i.output)),
    fechar: () => new Promise((ok) => { srv.closeAllConnections(); srv.close(ok); }),
  };
}
