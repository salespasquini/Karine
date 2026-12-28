import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { noFuso } from '@/domain/calendario';
import { primeiroNome } from '@/domain/pessoa';
import { conferir, ler, objeto, Recusa, textoDoErro, type Args, type Cartao, type Contexto, type Ferramenta, type Visto } from './base';
import { agenda } from './ferramentas/agenda';
import { financeiro } from './ferramentas/financeiro';
import { listas } from './ferramentas/listas';
import { planos } from './ferramentas/planos';
import { rotina } from './ferramentas/rotina';
import { tarefas } from './ferramentas/tarefas';
import { instrucoes, type Memoria, type Recente } from './instrucoes';
import { FalhaDaIA, perguntar, textoDe, type Config, type Definicao, type Item } from './openai';

export const FERRAMENTAS: Ferramenta[] = [...agenda, ...tarefas, ...financeiro, ...rotina, ...listas, ...planos];
const porNome = new Map(FERRAMENTAS.map((f) => [f.nome, f]));
export const definicoes: Definicao[] = FERRAMENTAS.map((f) => ({ type: 'function', name: f.nome, description: f.descricao, strict: true, parameters: objeto(f.campos) }));

export type Ambiente = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string; OPENAI_API_KEY?: string; OPENAI_MODEL?: string; OPENAI_BASE_URL?: string; OPENAI_EFFORT?: string; ASSISTANT_DAILY_LIMIT?: string; agora?: () => Date };
/** O que o aplicativo mostra junto da resposta: o que aconteceu de fato e o que espera um toque. */
export type Marca = { tipo: 'feito'; cartao: Cartao } | { tipo: 'confirmar'; acao: string } | { tipo: 'plano'; plano: { id: string; titulo: string; itens: number } };

const PASSOS = 10;
// O iOS desiste de um pedido parado em 60 segundos; a função termina antes disso.
const TEMPO = 50_000;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version', 'access-control-allow-methods': 'POST, OPTIONS' };
const responder = (dados: unknown, status = 200) => new Response(JSON.stringify(dados), { status, headers: { ...cors, 'content-type': 'application/json' } });
const recusar = (mensagem: string, status = 400, codigo = 'recusa') => responder({ erro: mensagem, codigo }, status);
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v);

type Preferencias = { assistant_name: string; assistant_tone: 'natural'; timezone: string; assistant_enabled_at: string | null; assistant_reads_notes: boolean; assistant_reads_diary: boolean };

async function montar(db: SupabaseClient, eu: string, conversa: string, agora: Date): Promise<{ c: Contexto; prefs: Preferencias }> {
  const [prefs, perfis, membros] = await Promise.all([
    ler<Preferencias>(db.from('user_preferences').select('*').eq('user_id', eu).single()),
    ler<{ id: string; display_name: string }[]>(db.from('profiles').select('id, display_name')),
    ler<{ user_id: string }[]>(db.from('household_members').select('user_id')),
  ]);
  const pessoa = (i: string) => ({ id: i, nome: primeiroNome(perfis.find((p) => p.id === i)?.display_name ?? 'a pessoa') });
  const par = membros.find((m) => m.user_id !== eu);
  return { prefs, c: { db, eu: pessoa(eu), par: par ? pessoa(par.user_id) : null, fuso: prefs.timezone, agora, hoje: noFuso(agora, prefs.timezone).dia, conversa, leNotas: prefs.assistant_reads_notes, leDiario: prefs.assistant_reads_diary } };
}

/** Executa uma chamada do modelo. Tudo é conferido aqui; o que é sensível só vira um pedido de confirmação. */
async function chamar(c: Contexto, nome: string, bruto: string): Promise<{ saida: unknown; marca?: Marca }> {
  const f = porNome.get(nome);
  if (!f) return { saida: { erro: 'Ferramenta inexistente.' } };
  let a: Args;
  try { a = JSON.parse(bruto || '{}') as Args; } catch { return { saida: { erro: 'Parâmetros ilegíveis. Nada foi feito.' } }; }
  const problema = conferir(objeto(f.campos), a);
  if (problema) return { saida: { erro: `${problema} Nada foi feito.` } };
  try {
    const s = await f.sensivel?.(c, a);
    if (s) {
      const x = await ler<{ id: string }>(c.db.from('assistant_actions').insert({ conversation_id: c.conversa, tool: nome, args: a, seen: s.visto ?? null, summary: s.resumo } as never).select('id').single());
      return { saida: { estado: 'aguardando_confirmacao', pedido: s.resumo, observacao: 'Nada foi feito ainda.' }, marca: { tipo: 'confirmar', acao: x.id } };
    }
    const r = await f.executar(c, a);
    return { saida: { ok: true, resultado: r.dados }, ...(r.plano ? { marca: { tipo: 'plano', plano: r.plano } } : r.cartao ? { marca: { tipo: 'feito', cartao: r.cartao } } : {}) };
  } catch (e) {
    if (!(e instanceof Recusa)) console.error('ferramenta', nome, (e as { code?: string }).code);
    return { saida: { erro: textoDoErro(e), observacao: 'Nada foi feito.' } };
  }
}

type Mensagem = { id: string; role: 'user' | 'assistant'; content: string; tool_data: { marcas?: Marca[] } | null };

async function conversar(c: Contexto, prefs: Preferencias, cfg: Config, texto: string): Promise<{ texto: string; marcas: Marca[]; falhou: boolean }> {
  const [historico, memorias] = await Promise.all([
    ler<Mensagem[]>(c.db.from('ai_messages').select('id, role, content, tool_data').eq('conversation_id', c.conversa).order('created_at', { ascending: false }).limit(24)),
    ler<Memoria[]>(c.db.from('assistant_memories').select('content, category, visibility').order('created_at').limit(100)),
  ]);
  historico.reverse();
  const recentes: Recente[] = historico.flatMap((m) => m.tool_data?.marcas ?? []).filter((m) => m.tipo === 'feito').slice(-12)
    .map(({ cartao }) => ({ fez: cartao.fez, tabela: cartao.tabela, id: cartao.id, titulo: cartao.titulo.slice(0, 120) }));
  const instructions = instrucoes(c, { nome: prefs.assistant_name, tom: prefs.assistant_tone, memorias, recentes });
  // A última mensagem do histórico é o pedido atual, que já foi gravado.
  const input: Item[] = historico.filter((m) => m.content).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (input.at(-1)?.role !== 'user') input.push({ role: 'user', content: texto });
  const marcas: Marca[] = [];
  const prazo = Date.now() + TEMPO;
  try {
    for (let i = 0; i < PASSOS; i++) {
      const itens = await perguntar(cfg, { instructions, input, tools: definicoes, safety_identifier: c.eu.id }, prazo);
      const chamadas = itens.filter((x) => x.type === 'function_call');
      if (!chamadas.length) {
        const t = textoDe(itens);
        if (t) return { texto: t, marcas, falhou: false };
        break;
      }
      // Os itens voltam inteiros e na ordem, com o raciocínio cifrado: sem eles a próxima chamada é recusada.
      input.push(...itens);
      for (const x of chamadas) {
        const r = await chamar(c, x.name ?? '', x.arguments ?? '');
        if (r.marca) marcas.push(r.marca);
        input.push({ type: 'function_call_output', call_id: x.call_id, output: JSON.stringify(r.saida).slice(0, 60_000) });
      }
    }
    return { texto: marcas.length ? 'Fiz o que aparece abaixo, mas não consegui terminar a resposta.' : 'Não consegui terminar este pedido. Tente dividir em partes menores.', marcas, falhou: true };
  } catch (e) {
    if (!(e instanceof FalhaDaIA)) throw e;
    // O que já foi gravado aconteceu mesmo; esconder isso levaria a pessoa a repetir.
    return { texto: marcas.length ? `O que aparece abaixo foi registrado, mas a resposta parou no meio. ${e.message}` : e.message, marcas, falhou: true };
  }
}

async function enviar(db: SupabaseClient, eu: string, amb: Ambiente, corpo: Args): Promise<Response> {
  const agora = amb.agora?.() ?? new Date();
  const texto = typeof corpo.texto === 'string' ? corpo.texto.trim() : '';
  if (!texto || texto.length > 4000) return recusar('Escreva uma mensagem de até 4.000 caracteres.');
  if (!uuid(corpo.mensagem) || (corpo.conversa !== null && !uuid(corpo.conversa))) return recusar('Pedido inválido.');
  if (!amb.OPENAI_API_KEY) return recusar('A assistente ainda não foi ligada: falta cadastrar a chave da OpenAI no Supabase. O passo a passo está em docs/INSTALACAO.md.', 503, 'sem_chave');
  const inicio = await montar(db, eu, '', agora);
  if (!inicio.prefs.assistant_enabled_at) return recusar('Ative a assistente antes de conversar.', 403, 'desligada');
  const limite = Number(amb.ASSISTANT_DAILY_LIMIT ?? 200);
  const { count } = await db.from('ai_messages').select('id', { count: 'exact', head: true }).eq('role', 'user').gte('created_at', new Date(agora.getTime() - 86_400_000).toISOString());
  if ((count ?? 0) >= limite) return recusar('Vocês passaram do limite de mensagens das últimas 24 horas, que existe para proteger a conta da OpenAI.', 429, 'limite');

  // O id da conversa nova também vem do aplicativo: se a resposta se perder no caminho, a tela sabe onde procurar.
  let conversa = corpo.conversa as string | null;
  if (!conversa || !await ler(db.from('ai_conversations').select('id').eq('id', conversa).maybeSingle())) {
    const n = await db.from('ai_conversations').insert({ ...(conversa ? { id: conversa } : {}), title: texto.replace(/\s+/g, ' ').slice(0, 60) } as never).select('id').single();
    if (n.error) return recusar('Conversa não encontrada.', 404);
    conversa = (n.data as { id: string }).id;
  }
  // O id vem do aplicativo: se o pedido chegar duas vezes, a segunda não executa nada.
  const g = await db.from('ai_messages').insert({ id: corpo.mensagem, conversation_id: conversa, role: 'user', content: texto } as never);
  if (g.error) return g.error.code === '23505' ? recusar('Esta mensagem já foi recebida.', 409, 'repetida') : recusar(textoDoErro(g.error));
  await db.from('ai_conversations').update({ updated_at: new Date().toISOString() } as never).eq('id', conversa);

  const cfg: Config = { chave: amb.OPENAI_API_KEY, url: amb.OPENAI_BASE_URL ?? 'https://api.openai.com/v1', modelo: amb.OPENAI_MODEL || 'gpt-6.1-terra', esforco: amb.OPENAI_EFFORT ?? 'low' };
  const r = await conversar({ ...inicio.c, conversa }, inicio.prefs, cfg, texto);
  await ler(db.from('ai_messages').insert({ conversation_id: conversa, role: 'assistant', content: r.texto, tool_data: { marcas: r.marcas, ...(r.falhou ? { falhou: true } : {}) } } as never).select('id').single());
  return responder({ conversa });
}

type Acao = { id: string; conversation_id: string | null; tool: string; args: Args; seen: Visto | null; summary: string };

/** Só chega aqui pelo botão do aplicativo. O modelo não tem ferramenta para confirmar. */
async function confirmar(db: SupabaseClient, eu: string, amb: Ambiente, acao: unknown): Promise<Response> {
  if (!uuid(acao)) return recusar('Pedido inválido.');
  const { data, error } = await db.from('assistant_actions').update({ status: 'running' } as never).eq('id', acao).eq('status', 'pending').select().maybeSingle();
  if (error) return recusar(textoDoErro(error));
  if (!data) return recusar('Este pedido já foi respondido.', 409, 'repetida');
  const x = data as unknown as Acao;
  const f = porNome.get(x.tool);
  let marcas: Marca[] = [];
  let texto: string;
  let feito = false;
  try {
    if (!f || conferir(objeto(f.campos), x.args)) throw new Recusa('Este pedido não vale mais. Peça de novo.');
    const { c } = await montar(db, eu, x.conversation_id ?? '', amb.agora?.() ?? new Date());
    if (x.seen) {
      const l = await ler<{ updated_at: string } | null>(db.from(x.seen.tabela).select('updated_at').eq('id', x.seen.id).maybeSingle());
      if (!l) throw new Recusa('Esse registro não existe mais ou deixou de ser visível para você.');
      if (l.updated_at !== x.seen.updated_at) throw new Recusa('Esse registro mudou depois do pedido. Peça de novo para ver a versão atual.');
    }
    const r = await f.executar(c, x.args);
    if (r.cartao) marcas = [{ tipo: 'feito', cartao: r.cartao }];
    texto = 'Pronto, confirmado.';
    feito = true;
  } catch (e) {
    texto = `Não foi feito. ${textoDoErro(e)}`;
  }
  await db.from('assistant_actions').update({ status: feito ? 'done' : 'failed', result: texto } as never).eq('id', x.id);
  if (x.conversation_id) await db.from('ai_messages').insert({ conversation_id: x.conversation_id, role: 'assistant', content: texto, tool_data: { marcas } } as never);
  return feito ? responder({ ok: true }) : recusar(texto, 409);
}

export async function atender(req: Request, amb: Ambiente): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return recusar('Método inválido.', 405);
  const acesso = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!acesso) return recusar('Entre na sua conta.', 401);
  // Chave pública mais o acesso da própria pessoa. A chave de serviço não é usada em lugar nenhum daqui.
  const db = createClient(amb.SUPABASE_URL, amb.SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${acesso}` } }, auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data } = await db.auth.getUser(acesso);
  if (!data.user) return recusar('Entre na sua conta.', 401);
  let corpo: Args;
  try { corpo = await req.json() as Args; } catch { return recusar('Pedido inválido.'); }
  if (!corpo || typeof corpo !== 'object') return recusar('Pedido inválido.');
  try {
    return corpo.confirmar !== undefined ? await confirmar(db, data.user.id, amb, corpo.confirmar) : await enviar(db, data.user.id, amb, corpo);
  } catch (e) {
    console.error('assistente', (e as { code?: string }).code, (e as Error).name);
    return recusar('Não foi possível concluir. Tente de novo.', 500);
  }
}
