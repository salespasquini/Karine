import type { Esquema } from './base';

/** O que o modelo recebe e devolve na Responses API (contrato conferido nos tipos do pacote oficial `openai` 7.82). */
export type Item = { type?: string; role?: string; content?: unknown; call_id?: string; name?: string; arguments?: string; output?: string; [k: string]: unknown };
type Resposta = { status?: string; output?: Item[]; error?: { message?: string } | null; incomplete_details?: { reason?: string } | null };
export type Config = { chave: string; url: string; modelo: string; esforco: string };
export type Definicao = { type: 'function'; name: string; description: string; strict: true; parameters: Esquema };

/** Falha com texto para a pessoa. O detalhe técnico vai só para o registro da função. */
export class FalhaDaIA extends Error {}
const textos: Record<string, string> = {
  chave: 'A chave da OpenAI foi recusada. Confira o segredo OPENAI_API_KEY no Supabase.', saldo: 'A conta da OpenAI está sem saldo ou passou do limite de gasto.', limite: 'A OpenAI está recebendo pedidos demais agora. Tente em um minuto.',
  modelo: 'O modelo configurado não está disponível para esta chave. Confira OPENAI_MODEL no Supabase.', fora: 'A OpenAI não respondeu. Tente de novo.', tempo: 'A resposta demorou demais. Tente de novo ou divida o pedido.',
};
export const falha = (tipo: keyof typeof textos): FalhaDaIA => new FalhaDaIA(textos[tipo]);

export async function perguntar(cfg: Config, corpo: { instructions: string; input: Item[]; tools: Definicao[]; safety_identifier: string }, prazo: number): Promise<Item[]> {
  for (let tentativa = 0; ; tentativa++) {
    const resta = prazo - Date.now();
    if (resta < 1000) throw falha('tempo');
    let r: Response;
    try {
      r = await fetch(`${cfg.url}/responses`, {
        method: 'POST', headers: { authorization: `Bearer ${cfg.chave}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(resta),
        // store: false: a OpenAI não guarda a conversa como histórico; tudo de que ela precisa vai a cada pedido.
        body: JSON.stringify({ model: cfg.modelo, store: false, include: ['reasoning.encrypted_content'], max_output_tokens: 6000, ...(cfg.esforco ? { reasoning: { effort: cfg.esforco } } : {}), ...corpo }),
      });
    } catch (e) {
      if (e instanceof Error && e.name === 'TimeoutError') throw falha('tempo');
      if (tentativa === 0) continue;
      throw falha('fora');
    }
    if (r.ok) {
      const d = await r.json() as Resposta;
      if (d.status === 'failed') { console.error('openai failed', d.error?.message); throw falha('fora'); }
      return d.output ?? [];
    }
    const erro = await r.json().then((x: { error?: { code?: string; message?: string } }) => x.error, () => undefined);
    // Nunca registra o corpo do pedido: ele tem dados da pessoa.
    console.error('openai', r.status, erro?.code);
    if (r.status === 401 || r.status === 403) throw falha('chave');
    if (r.status === 429) throw falha(erro?.code === 'insufficient_quota' ? 'saldo' : 'limite');
    if (r.status === 404 || erro?.code === 'model_not_found') throw falha('modelo');
    if (r.status >= 500 && tentativa === 0) { await new Promise((ok) => setTimeout(ok, 600)); continue; }
    throw falha('fora');
  }
}

export const textoDe = (itens: Item[]): string => itens.filter((i) => i.type === 'message')
  .flatMap((i) => (i.content as { type: string; text?: string; refusal?: string }[]) ?? []).map((p) => p.text ?? p.refusal ?? '').join('\n').trim();
