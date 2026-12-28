// IA avançada, opcional e paga. Fica desligada até existirem dois segredos no Supabase:
// ANTHROPIC_API_KEY (a chave) e MODELO_IA (o modelo a usar). A chave nunca vai para o aplicativo.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const responder = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
const lista = (ids: string[], vazio = false) => ({ type: "string", enum: vazio ? ["", ...ids] : ids });
const objeto = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });

const FICHA = `Você identifica uma única peça de roupa, calçado, bolsa ou acessório a partir da foto recortada.
Descreva só o que dá para ver. Se um campo não se aplica ou não é visível, devolva texto vazio.
Em "duvidas", liste os campos em que a foto não permite certeza. Nunca chute a categoria sem marcar a dúvida.`;
const STYLIST = `Você é stylist pessoal e escreve em português do Brasil, sem supor o gênero de quem lê.
Monte looks somente com as peças da lista, citando cada uma pelo número. Nunca invente peças.
Um look tem parte de cima e parte de baixo, ou uma peça inteira, mais um calçado. Terceira peça, bolsa e acessórios entram quando melhoram o conjunto.
Nunca use duas peças do mesmo grupo no mesmo look, exceto acessórios de tipos diferentes.
Considere harmonia de cores, proporção entre volumes, mistura de estampas, tecidos, temperatura e formalidade.
Se houver peças obrigatórias, elas entram em todos os looks. Looks diferentes devem ter propostas realmente diferentes.
A justificativa tem no máximo duas frases e explica a escolha concreta de cores, proporções ou tecidos, sem elogios genéricos.
Se o closet não permite atender ao pedido, devolva menos looks.`;

async function perguntar(ia: Anthropic, model: string, system: string, content: Anthropic.Beta.BetaContentBlockParam[], schema: Record<string, unknown>) {
  for (let i = 0; i < 2; i++) {
    const r = await ia.beta.messages.create({ model, max_tokens: 12000, system, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config: { effort: "medium", format: { type: "json_schema", schema } }, messages: [{ role: "user", content }] } as Anthropic.Beta.MessageCreateParamsNonStreaming);
    if (r.stop_reason === "end_turn") { const t = r.content.filter((b) => b.type === "text").at(-1); if (t && t.type === "text") return JSON.parse(t.text); }
    if (r.stop_reason === "refusal") throw new Error("A IA não quis responder a este pedido.");
  }
  throw new Error("A IA não devolveu uma resposta completa. Tente de novo.");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "", sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data: { user } } = await sb.auth.getUser(token); if (!user) return responder({ erro: "Entre na sua conta para usar a IA avançada." }, 401);
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY"), modelo = Deno.env.get("MODELO_IA"); if (!apiKey || !modelo) return responder({ erro: "A IA avançada ainda não foi configurada no Supabase." }, 503);
  try {
    const p = await req.json(), ia = new Anthropic({ apiKey }); if (p.modo === "estado") return responder({ ok: true });
    if (p.modo === "ficha") {
      const c = p.campos as Record<string, string[]>, props: Record<string, unknown> = {}; if (!p.imagem || p.imagem.length > 4e6 || !c?.categoria) return responder({ erro: "Foto inválida." }, 400);
      for (const [k, ids] of Object.entries(c)) props[k] = k === "estilos" || k === "cores" ? { type: "array", items: lista(ids) } : lista(ids, !["categoria", "cor", "estampa"].includes(k));
      return responder(await perguntar(ia, modelo, FICHA, [{ type: "image", source: { type: "base64", media_type: p.tipo, data: p.imagem } }, { type: "text", text: "Preencha a ficha desta peça." }], objeto({ ...props, detalhes: { type: "string" }, duvidas: { type: "array", items: lista(Object.keys(c)) } })));
    }
    if (p.modo === "stylist") {
      if (!Array.isArray(p.pecas) || p.pecas.length > 1500 || String(p.pedido).length > 2000) return responder({ erro: "Pedido inválido." }, 400);
      const looks = { type: "array", items: objeto({ pecas: { type: "array", items: { type: "integer" } }, ocasiao: lista(p.ocasioes), justificativa: { type: "string" } }) };
      return responder(await perguntar(ia, modelo, STYLIST, [{ type: "text", text: `Peças do closet, uma por linha:\n${p.pecas.join("\n")}`, cache_control: { type: "ephemeral" } }, { type: "text", text: JSON.stringify({ pedido: p.pedido, quantidade: p.n, data: p.hoje, clima: p.clima ?? "não informado", pecas_obrigatorias: p.incluir, combinacoes_ja_mostradas: p.evitar, preferencias: p.preferencias }) }], objeto({ looks })));
    }
    return responder({ erro: "Modo desconhecido." }, 400);
  } catch (e) {
    console.error(e); if (e instanceof Anthropic.AuthenticationError) return responder({ erro: "A chave da Anthropic foi recusada." }, 502); if (e instanceof Anthropic.RateLimitError) return responder({ erro: "Limite de uso da IA atingido. Tente daqui a pouco." }, 429);
    return responder({ erro: e instanceof Anthropic.APIError ? "A IA avançada não respondeu." : (e as Error).message }, 502);
  }
});
