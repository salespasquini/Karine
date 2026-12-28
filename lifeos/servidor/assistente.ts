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
import { casaPronta, conversarPelaCasa, lerPelaCasa, resumirPelaCasa } from './casa';
import { completar, cumprir, type Apoio, type Chamar, type Espera, type Marca, type Opcao } from './executar';
import { SISTEMA_COMENTARIO, sistemaDaConversa } from './pedido';
import { arrumar, detalhar, lerPedido } from './regras';

export type { Marca } from './executar';

export const FERRAMENTAS: Ferramenta[] = [...agenda, ...tarefas, ...financeiro, ...rotina, ...listas, ...planos];
const porNome = new Map(FERRAMENTAS.map((f) => [f.nome, f]));

export type Ambiente = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string; ASSISTANT_DAILY_LIMIT?: string; agora?: () => Date };

// O iOS desiste de um pedido parado em 60 segundos; a função termina antes disso.
const TEMPO = 45_000;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version', 'access-control-allow-methods': 'POST, OPTIONS' };
const responder = (dados: unknown, status = 200) => new Response(JSON.stringify(dados), { status, headers: { ...cors, 'content-type': 'application/json' } });
const recusar = (mensagem: string, status = 400, codigo = 'recusa') => responder({ erro: mensagem, codigo }, status);
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v);

type Preferencias = { assistant_name: string; timezone: string; assistant_enabled_at: string | null; assistant_reads_notes: boolean; assistant_reads_diary: boolean; assistant_home_ai: boolean };

export async function montar(db: SupabaseClient, eu: string, conversa: string, agora: Date): Promise<{ c: Contexto; prefs: Preferencias }> {
  const [prefs, perfis, membros] = await Promise.all([
    ler<Preferencias>(db.from('user_preferences').select('*').eq('user_id', eu).single()),
    ler<{ id: string; display_name: string }[]>(db.from('profiles').select('id, display_name')),
    ler<{ user_id: string }[]>(db.from('household_members').select('user_id')),
  ]);
  const pessoa = (i: string) => ({ id: i, nome: primeiroNome(perfis.find((p) => p.id === i)?.display_name ?? 'a pessoa') });
  const par = membros.find((m) => m.user_id !== eu);
  return { prefs, c: { db, eu: pessoa(eu), par: par ? pessoa(par.user_id) : null, fuso: prefs.timezone, agora, hoje: noFuso(agora, prefs.timezone).dia, conversa, leNotas: prefs.assistant_reads_notes, leDiario: prefs.assistant_reads_diary } };
}

/** Toda ação passa por aqui, venha das regras ou da IA de casa. O que é sensível só vira um pedido de confirmação. */
export const chamador = (c: Contexto): Chamar => async (nome, a) => {
  const f = porNome.get(nome);
  if (!f) return { erro: 'Não sei fazer isso ainda.' };
  const problema = conferir(objeto(f.campos), a);
  if (problema) { console.error('ferramenta', nome, problema); return { erro: 'Não entendi todos os dados.' }; }
  try {
    const s = await f.sensivel?.(c, a);
    if (s) {
      const x = await ler<{ id: string }>(c.db.from('assistant_actions').insert({ conversation_id: c.conversa, tool: nome, args: a, seen: s.visto ?? null, summary: s.resumo } as never).select('id').single());
      return { confirmar: s.resumo, marca: { tipo: 'confirmar', acao: x.id } };
    }
    const r = await f.executar(c, a);
    return { dados: r.dados, ...(r.plano ? { marca: { tipo: 'plano' as const, plano: r.plano } } : r.cartao ? { marca: { tipo: 'feito' as const, cartao: r.cartao } } : {}) };
  } catch (e) {
    if (!(e instanceof Recusa)) console.error('ferramenta', nome, (e as { code?: string }).code);
    return { erro: textoDoErro(e) };
  }
};

type Mensagem = { role: 'user' | 'assistant'; content: string; tool_data: { marcas?: Marca[]; espera?: Espera } | null };
type Resposta = { texto: string; marcas: Marca[]; espera?: Espera; falhou?: boolean };
const COM_TITULO = new Set(['compromisso', 'tarefa', 'habito', 'compras']);
/** Quem conversa não grava nada: se a IA disser que gravou, a frase não chega à pessoa. */
const DISSE_QUE_FEZ = /\b(?:anotei|marquei|guardei|registrei|criei|adicionei|salvei|agendei|mudei|alterei|apaguei|excluí|cancelei|inclu[ií]|coloquei)\b/i;

async function conversar(c: Contexto, prefs: Preferencias, texto: string): Promise<Resposta> {
  const prazo = Date.now() + TEMPO;
  const historico = await ler<Mensagem[]>(c.db.from('ai_messages').select('role, content, tool_data').eq('conversation_id', c.conversa).order('created_at', { ascending: false }).limit(20));
  const cartao = historico.flatMap((m) => [...m.tool_data?.marcas ?? []].reverse()).find((m) => m.tipo === 'feito' && m.cartao.fez !== 'excluiu');
  const ultimo: Opcao | null = cartao?.tipo === 'feito' ? { tabela: cartao.cartao.tabela, id: cartao.cartao.id, titulo: cartao.cartao.titulo } : null;
  let casa: Promise<boolean> | null = null;
  const temCasa = () => (casa ??= prefs.assistant_home_ai ? casaPronta(c.db) : Promise.resolve(false));
  const ap: Apoio = { chamar: chamador(c), ultimo, resumir: async (t) => (await temCasa() ? resumirPelaCasa(c.db, t, prazo) : null),
    comentar: async (n) => (await temCasa() ? conversarPelaCasa(c.db, SISTEMA_COMENTARIO, n, prazo) : null) };

  // A mensagem atual já está gravada; a pergunta em aberto é a última fala da assistente.
  const espera = historico.find((m) => m.role === 'assistant')?.tool_data?.espera;
  if (espera) {
    const r = completar(c, espera, texto);
    if (r === 'desistiu') return { texto: 'Tudo bem, deixei como estava.', marcas: [] };
    if (r) return cumprir(c, ap, [espera.pedido, ...espera.depois], r);
  }
  const pedidos = lerPedido(texto, { hoje: c.hoje, par: c.par?.nome ?? null });
  if (pedidos) return cumprir(c, ap, pedidos);

  if (await temCasa()) {
    const l = await lerPelaCasa(c.db, texto, c.par?.nome ?? null, prazo);
    if (l) {
      // Sem título, valem as palavras da pessoa que não são data, valor nem quem.
      const r = await cumprir(c, ap, l.filter((p) => p.acao !== 'conversar').map((p) => ({ ...p, titulo: p.titulo || (COM_TITULO.has(p.acao) ? arrumar(detalhar(p.trecho, { hoje: c.hoje, par: c.par?.nome ?? null }).resto) : '') })));
      if (r.texto || r.marcas.length) return r;
      const memorias = await ler<{ content: string }[]>(c.db.from('assistant_memories').select('content').order('created_at', { ascending: false }).limit(30));
      const antes = historico.slice(1, 5).reverse().map((m) => `${m.role === 'user' ? c.eu.nome : prefs.assistant_name}: ${m.content.slice(0, 400)}`).join('\n');
      const t = await conversarPelaCasa(c.db, sistemaDaConversa({ nome: prefs.assistant_name, eu: c.eu.nome, par: c.par?.nome ?? null, memorias: memorias.map((m) => m.content) }), antes ? `Conversa até aqui:\n${antes}\n\nMensagem de agora: ${texto}` : texto, prazo);
      if (t && !DISSE_QUE_FEZ.test(t)) return { texto: t.slice(0, 3000), marcas: [] };
    }
    return { texto: 'Não consegui entender esse pedido. Tente dizer de outro jeito, em uma frase curta. Nada foi gravado.', marcas: [], falhou: true };
  }
  const porque = prefs.assistant_home_ai ? 'O computador de casa não está respondendo agora, então só entendo pedidos diretos.' : 'Ainda não entendi esse jeito de pedir.';
  return { texto: `${porque} Tente uma frase curta, como “dentista amanhã às 10h”, “gastei 50 na farmácia no Pix” ou “o que tenho hoje?”. Nada foi gravado.`, marcas: [] };
}

async function enviar(db: SupabaseClient, eu: string, amb: Ambiente, corpo: Args): Promise<Response> {
  const agora = amb.agora?.() ?? new Date();
  const texto = typeof corpo.texto === 'string' ? corpo.texto.trim() : '';
  if (!texto || texto.length > 4000) return recusar('Escreva uma mensagem de até 4.000 caracteres.');
  if (!uuid(corpo.mensagem) || (corpo.conversa !== null && !uuid(corpo.conversa))) return recusar('Pedido inválido.');
  const inicio = await montar(db, eu, '', agora);
  if (!inicio.prefs.assistant_enabled_at) return recusar('Ative a assistente antes de conversar.', 403, 'desligada');
  const limite = Number(amb.ASSISTANT_DAILY_LIMIT ?? 200);
  const { count } = await db.from('ai_messages').select('id', { count: 'exact', head: true }).eq('role', 'user').gte('created_at', new Date(agora.getTime() - 86_400_000).toISOString());
  if ((count ?? 0) >= limite) return recusar('Você passou do limite de mensagens das últimas 24 horas.', 429, 'limite');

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

  const r = await conversar({ ...inicio.c, conversa }, inicio.prefs, texto);
  await ler(db.from('ai_messages').insert({ conversation_id: conversa, role: 'assistant', content: r.texto, tool_data: { marcas: r.marcas, ...(r.espera ? { espera: r.espera } : {}), ...(r.falhou ? { falhou: true } : {}) } } as never).select('id').single());
  return responder({ conversa });
}

type Acao = { id: string; conversation_id: string | null; tool: string; args: Args; seen: Visto | null; summary: string };

/** Só chega aqui pelo botão do aplicativo. Um “sim” escrito na conversa não confirma. */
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
