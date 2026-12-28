import type { SupabaseClient } from '@supabase/supabase-js';

import { diaDaSemana, diaExiste, instante, noFuso, nomeDoDia, type Dia } from '@/domain/calendario';
import { centavosDe } from '@/domain/dinheiro';
import { mensagemDeErro } from '@/domain/erros';
import { escreverRegra, type Regra } from '@/domain/recorrencia';

export type Pessoa = { id: string; nome: string };
/** `db` usa o acesso de quem pediu: a RLS vale para a assistente como vale para o aplicativo. */
export type Contexto = {
  db: SupabaseClient; eu: Pessoa; par: Pessoa | null; fuso: string; agora: Date; hoje: Dia; conversa: string;
  leNotas: boolean; leDiario: boolean;
};
export type Args = Record<string, unknown>;
export type Linha = Record<string, unknown> & { id: string; updated_at: string; visibility: string; owner_id: string; assigned_to: string | null; created_by: string | null; completed_at: string | null };
export type Cartao = { fez: 'criou' | 'alterou' | 'concluiu' | 'reabriu' | 'excluiu' | 'registrou'; tabela: string; id: string; titulo: string; detalhe?: string };
/** `plano` é uma proposta: nada foi gravado na agenda até a pessoa aprovar. */
export type Saida = { dados: unknown; cartao?: Cartao; plano?: { id: string; titulo: string; itens: number } };
export type Visto = { tabela: string; id: string; updated_at: string };
export type Ferramenta = {
  nome: string; descricao: string; campos: Record<string, Esquema>;
  /** Quando devolve algo, nada é feito: a pessoa precisa tocar em Confirmar no aplicativo. */
  sensivel?(c: Contexto, a: Args): Promise<{ resumo: string; visto?: Visto } | null>;
  executar(c: Contexto, a: Args): Promise<Saida>;
};

/** Recusa com texto pronto para a assistente explicar. */
export class Recusa extends Error { code = 'P0001'; }
export const textoDoErro = (e: unknown): string => (e instanceof Recusa ? e.message : mensagemDeErro(e));

export async function ler<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw error;
  return data as T;
}

// ---------- parâmetros: o subconjunto de JSON Schema aceito no modo estrito ----------
export type Esquema = { type: string | string[]; description?: string; enum?: (string | null)[]; items?: Esquema; properties?: Record<string, Esquema>; required?: string[]; additionalProperties?: false };
export const texto = (description: string): Esquema => ({ type: 'string', description });
export const talvez = (e: Esquema): Esquema => ({ ...e, type: [e.type as string, 'null'], ...(e.enum ? { enum: [...e.enum, null] } : {}) });
export const numero = (description: string): Esquema => ({ type: 'number', description });
export const inteiro = (description: string): Esquema => ({ type: 'integer', description });
export const simNao = (description: string): Esquema => ({ type: 'boolean', description });
export const um = (description: string, lista: readonly string[]): Esquema => ({ type: 'string', description, enum: [...lista] });
export const lista = (description: string, items: Esquema): Esquema => ({ type: 'array', description, items });
export const objeto = (properties: Record<string, Esquema>, description?: string): Esquema =>
  ({ type: 'object', ...(description ? { description } : {}), properties, required: Object.keys(properties), additionalProperties: false });

/** O modo estrito já deveria garantir isto; o servidor confere de novo porque é ele quem responde pelos dados. */
export function conferir(e: Esquema, v: unknown, onde = 'parâmetros'): string | null {
  const tipos = Array.isArray(e.type) ? e.type : [e.type];
  const tipo = v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
  if (!tipos.includes(tipo) && !(tipo === 'integer' && tipos.includes('number'))) return `${onde}: tipo inválido.`;
  if (e.enum && !e.enum.includes(v as string | null)) return `${onde}: opção inválida.`;
  if (typeof v === 'string' && v.length > 8000) return `${onde}: texto longo demais.`;
  if (tipo === 'array') {
    if ((v as unknown[]).length > 100) return `${onde}: itens demais.`;
    for (const x of v as unknown[]) { const r = conferir(e.items!, x, onde); if (r) return r; }
  }
  if (tipo === 'object') {
    const props = e.properties ?? {};
    for (const k of Object.keys(v as Args)) if (!Object.hasOwn(props, k)) return `${onde}: “${k}” não existe.`;
    for (const [k, p] of Object.entries(props)) {
      const x = (v as Args)[k];
      if (x === undefined) return `${onde}: falta “${k}”.`;
      const r = conferir(p, x, k);
      if (r) return r;
    }
  }
  return null;
}

// ---------- campos comuns ----------
export const PARA = ['so_eu', 'nos_dois', 'meu_par', 'eu_para_nos_dois'] as const;
export const campoPara = um('Para quem é: so_eu (privado), nos_dois (compartilhado sem responsável), meu_par (compartilhado, o par é responsável), eu_para_nos_dois (compartilhado, eu sou responsável). Na dúvida, so_eu.', PARA);
export const campoData = (d: string) => texto(`${d}. Formato AAAA-MM-DD.`);
export const campoHora = (d: string) => texto(`${d}. Formato HH:MM, no fuso da pessoa.`);
export const campoValor = texto('Valor em reais exatamente como a pessoa disse, por exemplo “180” ou “1.234,56”. Nunca calcule nem estime.');
export const campoId = texto('Id do registro, vindo de uma consulta ou dos registros recentes. Nunca invente.');
export const campoRepetir = talvez(objeto({
  frequencia: um('Unidade', ['dia', 'semana', 'mes', 'ano']), intervalo: inteiro('A cada quantas unidades; normalmente 1'),
  dias: lista('Só para semana: dias, 0 = domingo a 6 = sábado. Vazio usa o dia da data inicial.', { type: 'integer' }),
  ate: talvez(campoData('Último dia da repetição')),
}, 'Repetição, ou null'));

export function para(c: Contexto, v: unknown): { visibility: string; assigned_to: string | null } {
  if (v === 'so_eu') return { visibility: 'private', assigned_to: null };
  if (!c.par) throw new Recusa('Ainda não há outra pessoa no Nosso Espaço. Crie como só da pessoa ou peça para convidar o par.');
  if (v === 'nos_dois') return { visibility: 'shared', assigned_to: null };
  return { visibility: 'shared_assigned', assigned_to: v === 'meu_par' ? c.par.id : c.eu.id };
}
export function dia(v: unknown): Dia {
  if (typeof v !== 'string' || !diaExiste(v)) throw new Recusa(`A data “${String(v)}” não existe.`);
  return v;
}
export function hora(v: unknown): string {
  if (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new Recusa(`O horário “${String(v)}” não é válido.`);
  return v;
}
export function centavos(v: unknown): number {
  const c = typeof v === 'string' ? centavosDe(v) : null;
  if (!c) throw new Recusa('Não entendi o valor. Peça o valor em reais.');
  return c;
}
export function id(v: unknown): string {
  if (typeof v !== 'string' || !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v)) throw new Recusa('Registro não encontrado. Consulte a lista antes para pegar o id.');
  return v;
}
export function regra(v: unknown, inicio: Dia): string | null {
  if (!v) return null;
  const r = v as { frequencia: string; intervalo: number; dias: number[]; ate: string | null };
  if (r.intervalo < 1 || r.intervalo > 99 || r.dias.some((d) => d < 0 || d > 6)) throw new Recusa('Repetição inválida.');
  const ate = r.ate ? dia(r.ate) : undefined;
  if (ate && ate < inicio) throw new Recusa('A repetição termina antes de começar.');
  const freq = ({ dia: 'DAILY', semana: 'WEEKLY', mes: 'MONTHLY', ano: 'YEARLY' } as const)[r.frequencia as 'dia'] as Regra['freq'];
  return escreverRegra({ freq, intervalo: r.intervalo, ...(freq === 'WEEKLY' && r.dias.length ? { dias: r.dias } : {}), ...(ate ? { ate } : {}) });
}
export const instanteDe = (d: Dia, h: string, fuso: string): string => instante(d, h, fuso).toISOString();
export const momento = (c: Contexto, d: unknown, h: unknown): string => instanteDe(dia(d), hora(h), c.fuso);

// ---------- leitura e escrita ----------
export async function buscar(c: Contexto, tabela: string, oId: unknown): Promise<Linha> {
  const l = await ler<Linha | null>(c.db.from(tabela).select('*').eq('id', id(oId)).maybeSingle());
  if (!l) throw new Recusa('Registro não encontrado. Ele pode ter sido apagado ou não ser visível para esta pessoa.');
  return l;
}
export async function criar(c: Contexto, tabela: string, valores: Args): Promise<Linha> {
  return ler<Linha>(c.db.from(tabela).insert(valores as never).select().single());
}
export async function alterar(c: Contexto, tabela: string, l: Linha, mudancas: Args): Promise<Linha> {
  if (!Object.keys(mudancas).length) throw new Recusa('Nada para mudar.');
  const n = await ler<Linha | null>(c.db.from(tabela).update(mudancas as never).eq('id', l.id).eq('updated_at', l.updated_at).select().maybeSingle());
  if (!n) throw new Recusa('O registro mudou neste instante em outro aparelho. Consulte de novo antes de alterar.');
  return n;
}
/** Só o que veio preenchido; null quer dizer “não mexer”. */
export const preenchidos = (a: Args): Args => Object.fromEntries(Object.entries(a).filter(([, v]) => v !== null && v !== undefined));

/** Compartilhar algo privado mostra ao par o que ele não via: sempre pede confirmação. */
export async function avisoDePartilha(c: Contexto, tabela: string, a: Args, nome: (l: Linha) => string): Promise<{ resumo: string; visto: Visto } | null> {
  if (!a.para || a.para === 'so_eu') return null;
  const l = await buscar(c, tabela, a.id);
  if (l.visibility !== 'private') return null;
  if (!c.par) throw new Recusa('Ainda não há outra pessoa no Nosso Espaço.');
  return { resumo: `Compartilhar “${nome(l)}” com ${c.par.nome}, que passará a ver e editar`, visto: { tabela, id: l.id, updated_at: l.updated_at } };
}

export const deQuem = (c: Contexto, l: { visibility: string; assigned_to?: string | null }): string => {
  if (l.visibility === 'private') return 'privado';
  if (!l.assigned_to) return 'compartilhado';
  return `compartilhado, responsável: ${l.assigned_to === c.eu.id ? 'você' : c.par?.id === l.assigned_to ? c.par.nome : 'quem saiu'}`;
};
export const quem = (c: Contexto, i: unknown): string | null => (i === c.eu.id ? 'você' : i && i === c.par?.id ? c.par.nome : null);
export const comSemana = (d: Dia): string => `${d} (${nomeDoDia(diaDaSemana(d))})`;
export function quando(c: Contexto, iso: unknown): string | null {
  if (typeof iso !== 'string') return null;
  const l = noFuso(iso, c.fuso);
  return `${comSemana(l.dia)} ${l.hora}`;
}
/** “sexta-feira, 08/01, às 19:00”, para o cartão que a pessoa vê. */
export function dataHumana(d: Dia, h?: string | null): string {
  return `${nomeDoDia(diaDaSemana(d))}, ${d.slice(8, 10)}/${d.slice(5, 7)}${h ? `, às ${h.slice(0, 5)}` : ''}`;
}
