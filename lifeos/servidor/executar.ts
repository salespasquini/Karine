import { diasEntre, noFuso, somarDias, somarMeses, tituloDoDia, type Dia } from '@/domain/calendario';
import { reais } from '@/domain/dinheiro';
import { dataHumana, ler, type Args, type Cartao, type Contexto, type Linha } from './base';
import type { Acao, Pedido } from './pedido';
import { arrumar, categoriaDe, categoriaDita, detalhar, lerItens, lerPedido, tituloDaMeta, type Detalhes } from './regras';
import { plano } from './tempo';

/** O que o aplicativo mostra junto da resposta: o que aconteceu de fato e o que espera um toque. */
export type Marca = { tipo: 'feito'; cartao: Cartao } | { tipo: 'confirmar'; acao: string } | { tipo: 'plano'; plano: { id: string; titulo: string; itens: number } };
export type Chamar = (nome: string, args: Args) => Promise<{ dados?: unknown; erro?: string; confirmar?: string; marca?: Marca }>;
export type Opcao = { tabela: string; id: string; titulo: string; detalhe?: string };
/** Uma pergunta em aberto. A próxima mensagem completa o pedido; nada foi gravado até lá. */
export type Espera = { pedido: Pedido; extras: Extras; falta: Falta; opcoes?: Opcao[]; depois: Pedido[] };
type Falta = 'titulo' | 'dia' | 'valor' | 'forma' | 'pagou' | 'divisao' | 'qual' | 'novo' | 'serie' | 'cartao' | 'lista' | 'dias';
type Extras = Partial<Detalhes> & { titulo?: string; dias?: number[]; alvo?: Opcao; serie?: 'um' | 'todas'; cartao?: string; lista?: string; vencimento?: boolean };
type Fim = { texto: string; marcas: Marca[]; espera?: Omit<Espera, 'depois' | 'pedido' | 'extras'> & { extras?: Extras } };
export type Apoio = { chamar: Chamar; ultimo: Opcao | null; resumir: ((textos: string) => Promise<string | null>) | null; comentar?: (numeros: string) => Promise<string | null> };

const TODOS = [0, 1, 2, 3, 4, 5, 6];
const quem = (c: Contexto) => ({ hoje: c.hoje, par: c.par?.nome ?? null });
const PASSADO: Partial<Record<Acao, boolean>> = { despesa: true, receita: true, concluir: true };
const A_PAGAR = /\b(?:vence|vencendo|vencimento|a pagar|a receber|vou pagar|vou receber|(?:preciso|precisamos|tenho que|temos que) pagar)\b/;
const ajuda = (c: Contexto) => `Pode me pedir com suas palavras. Alguns exemplos:
“Tenho prova sexta às 19h”
“Gastei 180 no mercado, no Pix”
${c.par ? `“${c.par.nome} precisa comprar ração amanhã”` : '“Preciso comprar ração amanhã”'}
“Compra leite, ovos e café”
“O que tenho para amanhã?”
“Quanto gastei este mês?”
“Organize minha semana”`;

/** “2027-01-08 (sexta-feira)” das ferramentas vira “sexta-feira, 8 de janeiro”. */
const humano = (c: Contexto, s: string): string => s.replace(/(\d{4}-\d\d-\d\d) \([^)]+\)/g, (_, d: Dia) => { const t = tituloDoDia(d, c.hoje); return t.charAt(0).toLowerCase() + t.slice(1); });
const linhas = (l: string[], limite = 15): string => l.slice(0, limite).map((x) => `• ${x}`).join('\n') + (l.length > limite ? `\n• e mais ${l.length - limite}` : '');
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const so = (texto: string): Fim => ({ texto, marcas: [] });
const pergunta = (falta: Falta, texto: string, extras?: Extras, opcoes?: Opcao[]): Fim => ({ texto, marcas: [], espera: { falta, ...(extras ? { extras } : {}), ...(opcoes ? { opcoes } : {}) } });

/** As palavras a guardar, sem o “anota aí que”. */
function conteudo(c: Contexto, p: Pedido): string {
  const r = lerPedido(p.trecho, quem(c));
  if (r?.length === 1 && r[0]!.acao === p.acao && r[0]!.titulo) return r[0]!.titulo;
  const t = p.trecho.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// ---------- achar o registro de que a pessoa fala ----------
const MIUDAS = new Set(['de', 'do', 'da', 'dos', 'das', 'o', 'a', 'os', 'as', 'um', 'uma', 'no', 'na', 'em', 'com', 'para', 'pra', 'e', 'que', 'meu', 'minha', 'conta', 'tarefa', 'compromisso', 'habito', 'meta', 'lista', 'aquele', 'aquela', 'negocio', 'coisa']);
const palavras = (s: string) => plano(s).split(/[^a-z0-9]+/).filter((x) => x.length > 1 && !MIUDAS.has(x));
const parecidas = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b.slice(0, Math.max(4, b.length - 2))) || b.startsWith(a.slice(0, Math.max(4, a.length - 2)))));
export function combinam<T extends { titulo: string }>(l: T[], busca: string): T[] {
  const q = palavras(busca);
  if (!q.length) return [];
  const notas = l.map((x) => { const t = palavras(x.titulo); const n = q.filter((w) => t.some((y) => parecidas(w, y))).length; return { x, n: n / q.length + (t.length ? n / t.length / 10 : 0) }; }).filter((x) => x.n >= 0.5);
  const melhor = Math.max(0, ...notas.map((x) => x.n));
  return notas.filter((x) => x.n >= melhor - 0.001).map((x) => x.x);
}

type Fonte = 'tasks' | 'events' | 'transactions' | 'shopping_items' | 'habits' | 'goals';
async function candidatos(c: Contexto, fontes: Fonte[], pendentes: boolean): Promise<Opcao[]> {
  const nome = { tasks: 'title', events: 'title', transactions: 'description', shopping_items: 'name', habits: 'name', goals: 'title' } as const;
  const tudo = await Promise.all(fontes.map(async (t) => {
    let q = c.db.from(t).select('*').order('created_at', { ascending: false }).limit(400);
    if (t === 'tasks') q = q.is('parent_id', null).is('completed_at', null);
    if (t === 'shopping_items' || t === 'goals') q = q.is('completed_at', null);
    if (t === 'habits') q = q.is('archived_at', null);
    if (t === 'events') q = q.or(`starts_at.gte.${c.hoje}T00:00:00Z,recurrence_rule.not.is.null`);
    if (t === 'transactions') q = pendentes ? q.eq('settled', false) : q.neq('kind', 'transfer').gte('occurred_on', somarDias(c.hoje, -62));
    return (await ler<Linha[]>(q)).map((l): Opcao => ({ tabela: t, id: l.id, titulo: String(l[nome[t]]), detalhe: detalheDe(c, t, l) }));
  }));
  return tudo.flat();
}
function detalheDe(c: Contexto, t: Fonte, l: Linha): string {
  if (t === 'events') { const x = noFuso(l.starts_at as string, l.all_day ? l.timezone as string : c.fuso); return `compromisso, ${dataHumana(x.dia, l.all_day ? null : x.hora)}`; }
  if (t === 'tasks') return l.due_date ? `tarefa, ${dataHumana(l.due_date as Dia)}` : 'tarefa';
  if (t === 'transactions') return `${reais(l.amount_cents as number)}, ${dataHumana(l.occurred_on as Dia)}`;
  return { shopping_items: 'item de compra', habits: 'hábito', goals: 'meta' }[t];
}
async function achar(c: Contexto, ap: Apoio, x: Extras, titulo: string, d: Detalhes, fontes: Fonte[], verbo: string, pendentes = false): Promise<Opcao | Fim> {
  if (x.alvo) return x.alvo;
  if (!palavras(titulo).length) return ap.ultimo && (fontes as string[]).includes(ap.ultimo.tabela) ? ap.ultimo : pergunta('titulo', `O que você quer ${verbo}?`);
  let l = combinam(await candidatos(c, fontes, pendentes), titulo);
  // “a reunião de sexta”: o dia dito ajuda a escolher entre registros parecidos.
  if (l.length > 1 && d.dia) { const n = l.filter((o) => o.detalhe?.includes(dataHumana(d.dia!))); if (n.length) l = n; }
  if (l.length === 1) return l[0]!;
  if (!l.length) return so(`Não achei nada parecido com “${titulo}” para ${verbo}. Nada foi mudado.`);
  const o = l.slice(0, 6);
  return pergunta('qual', `Achei mais de um. Qual deles?\n${o.map((y, i) => `${i + 1}. ${y.titulo}${y.detalhe ? ` (${y.detalhe})` : ''}`).join('\n')}`, {}, o);
}
const eFim = (x: Opcao | Fim): x is Fim => 'texto' in x;

/** Chama a ferramenta e só afirma o que ela confirmou. */
async function usar(ap: Apoio, nome: string, args: Args, pronto: string): Promise<Fim> {
  const r = await ap.chamar(nome, args);
  if (r.erro) return so(`Não foi feito. ${r.erro}`);
  const marcas = r.marca ? [r.marca] : [];
  return { texto: r.confirmar ? 'Confira e toque em Confirmar. Nada muda antes disso.' : pronto, marcas };
}

async function proximoDaSerie(c: Contexto, ap: Apoio, id: string, d: Detalhes): Promise<Dia | null> {
  const r = await ap.chamar('list_events', { de: c.hoje, ate: somarDias(c.hoje, 90), visao: 'tudo' });
  const l = ((r.dados as { compromissos: { id: string; dia_da_serie?: Dia }[] } | undefined)?.compromissos ?? []).filter((x) => x.id === id && x.dia_da_serie).map((x) => x.dia_da_serie!);
  return l.find((x) => x === d.dia) ?? l[0] ?? null;
}

function periodo(c: Contexto, d: Detalhes, padrao: number): { de: Dia; ate: Dia; nome: string } {
  if (d.dia) return { de: d.dia, ate: d.dia, nome: tituloDoDia(d.dia, c.hoje).toLowerCase() };
  if (d.periodo) return { ...d.periodo, nome: `de ${dataHumana(d.periodo.de)} a ${dataHumana(d.periodo.ate)}` };
  if (d.mes) { const de = `${d.mes}-01`; return { de, ate: somarDias(somarMeses(de, 1), -1), nome: d.mes === c.hoje.slice(0, 7) ? 'este mês' : `${d.mes.slice(5)}/${d.mes.slice(0, 4)}` }; }
  return { de: c.hoje, ate: somarDias(c.hoje, padrao), nome: padrao ? `os próximos ${padrao + 1} dias` : 'hoje' };
}

type Faz = (c: Contexto, p: Pedido, d: Detalhes, x: Extras, ap: Apoio) => Promise<Fim>;

const despesa: Faz = async (c, p, d, x, ap) => {
  const receita = p.acao === 'receita';
  if (!d.valor) return pergunta('valor', receita ? 'Qual foi o valor recebido?' : 'Qual foi o valor?');
  const futuro = Boolean(d.dia && d.dia > c.hoje) || A_PAGAR.test(plano(p.trecho));
  if (futuro && !d.dia) return pergunta('dia', receita ? 'Que dia esse dinheiro entra?' : 'Que dia vence?');
  const forma = d.forma;
  if (!receita && !futuro && !forma) return pergunta('forma', 'Como você pagou? Pix, débito, crédito, dinheiro, boleto ou transferência.');
  const casal = d.para !== 'so_eu' || d.divisao !== null || d.pagou === 'meu_par' || d.pagou === 'conta_conjunta';
  if (casal && !c.par) return so('Ainda não há outra pessoa no Nosso Espaço. Diga de novo sem “nós dois” e eu registro como só seu.');
  if (casal && !d.pagou) return pergunta('pagou', `Quem ${receita ? 'recebeu' : 'pagou'}: você, ${c.par!.nome} ou a conta conjunta?`);
  if (casal && !receita && !d.divisao && d.pagou !== 'conta_conjunta') return pergunta('divisao', 'Como fica a divisão: metade para cada um ou sem dividir? Se for outra proporção, registre em Finanças.');
  let cartao = x.cartao ?? null;
  if (forma === 'credito' && !cartao) {
    const l = await ler<{ id: string; name: string; visibility: string }[]>(c.db.from('credit_cards').select('id, name, visibility').is('archived_at', null));
    const servem = l.filter((k) => casal || k.visibility === 'private');
    if (!servem.length) return so(`Não achei cartão de crédito cadastrado para uma despesa ${casal ? 'do casal' : 'só sua'}. Cadastre em Finanças e peça de novo. Nada foi registrado.`);
    const dito = combinam(servem.map((k) => ({ ...k, titulo: k.name })), p.trecho.split(/\s+/).filter((w) => servem.some((k) => palavras(k.name).includes(plano(w)))).join(' '));
    const um = servem.length === 1 ? servem[0] : dito.length === 1 ? dito[0] : undefined;
    if (!um) return pergunta('cartao', `Qual cartão?\n${servem.slice(0, 8).map((k, i) => `${i + 1}. ${k.name}`).join('\n')}`, {}, servem.slice(0, 8).map((k) => ({ tabela: 'credit_cards', id: k.id, titulo: k.name })));
    cartao = um.id;
  }
  const t = arrumar(p.titulo).slice(0, 120);
  const comum = { valor: d.valor, conta_id: null, data: futuro ? null : d.dia, vencimento: futuro ? d.dia : null, repetir: futuro ? d.repetir : null, para: casal ? 'nos_dois' : 'so_eu', observacao: null, quem_pagou: casal ? d.pagou : null };
  if (receita) return usar(ap, 'create_income', { ...comum, descricao: t || 'Entrada', categoria: /salario|pagamento|decimo/.test(plano(p.trecho)) ? 'Salário' : /reembols/.test(plano(p.trecho)) ? 'Reembolso' : /freela|extra|bico/.test(plano(p.trecho)) ? 'Renda extra' : 'Outras entradas' }, 'Entrada registrada.');
  const categoria = categoriaDe(`${p.titulo} ${p.trecho}`);
  return usar(ap, 'create_expense', {
    ...comum, descricao: t || categoria, categoria, forma_pagamento: forma, cartao_id: cartao, parcelas: forma === 'credito' ? d.parcelas : null,
    divisao: casal ? (d.pagou === 'conta_conjunta' ? 'sem_divisao' : d.divisao) : null, minha_parte: null,
  }, futuro ? 'Conta anotada como pendente.' : 'Despesa registrada.');
};

const nota: Faz = async (c, p, _d, _x, ap) => {
  const t = conteudo(c, p);
  if (!t) return pergunta('titulo', 'O que você quer guardar?');
  const tipo = p.acao === 'nota' ? 'anotacao' : p.acao;
  // Anotação fala de muita coisa; só vai para os dois quando isso é dito com todas as letras.
  const junto = p.acao !== 'diario' && /\b(?:compartilhad[oa]|para nos dois|pra nos dois)\b/.test(plano(p.trecho));
  return usar(ap, 'create_note', { tipo, titulo: null, texto: t, itens: [], etiquetas: [], para: junto ? 'nos_dois' : 'so_eu' }, tipo === 'diario' ? 'Guardei no seu diário. Só você vê.' : tipo === 'ideia' ? 'Ideia guardada.' : 'Anotado.');
};

const plan = (ferramenta: string): Faz => async (c, _p, _d, _x, ap) => {
  const r = await ap.chamar(ferramenta, ferramenta === 'reorganize_week' ? {} : { primeiro: [], duracoes: [] });
  if (r.erro) return so(r.erro);
  const x = r.dados as { avisos: string[]; itens: { dia: string | null; titulo: string; detalhe?: string }[] };
  if (!x.itens.length) return { texto: humano(c, ['Não encontrei o que encaixar.', ...x.avisos].join('\n')), marcas: r.marca ? [r.marca] : [] };
  return { texto: humano(c, `Preparei uma proposta com ${plural(x.itens.length, 'item', 'itens')}. Nada mudou na sua agenda: revise e aprove no cartão.\n${linhas(x.itens.map((i) => [i.dia, i.titulo].filter(Boolean).join(': ')), 8)}${x.avisos.length ? `\n${x.avisos.join('\n')}` : ''}`), marcas: r.marca ? [r.marca] : [] };
};

const resumo = (diario: boolean): Faz => async (c, p, d, _x, ap) => {
  const t = plano(p.trecho);
  const per = periodo(c, d, 0);
  const passado = d.dia || d.periodo || d.mes ? per : { de: somarDias(c.hoje, -6), ate: c.hoje };
  const r = diario ? await ap.chamar('read_diary', { de: passado.de, ate: passado.ate }) : await ap.chamar('read_notes', { busca: /\bsobre (.+?)[.?!]*$/.exec(t)?.[1] ?? null });
  if (r.erro) return so(r.erro.includes('não autorizou') ? `Você ainda não autorizou a leitura ${diario ? 'do diário' : 'das anotações'}. Se quiser, ligue em Perfil, Memória e permissões.` : r.erro);
  const l = (diario ? r.dados : (r.dados as { anotacoes: unknown[] }).anotacoes) as { dia?: string; titulo?: string | null; texto: string }[];
  if (!l.length) return so(diario ? 'Não há nada no diário nesse período.' : 'Não achei anotações.');
  const feito = ap.resumir ? await ap.resumir(l.map((n) => [n.dia, n.titulo, n.texto].filter(Boolean).join('\n')).join('\n\n')) : null;
  if (feito) return so(feito);
  return so(humano(c, `Para resumir com outras palavras preciso do computador de casa ligado. Por enquanto, aqui está o que você escreveu:\n${linhas(l.map((n) => `${n.dia ? `${n.dia}: ` : ''}${n.titulo ? `${n.titulo}. ` : ''}${n.texto.replace(/\s+/g, ' ').slice(0, 140)}${n.texto.length > 140 ? '…' : ''}`), 8)}`));
};

const FAZER: Record<Acao, Faz> = {
  ajuda: async (c) => so(ajuda(c)),
  agradecer: async () => so('Por nada. Estou aqui.'),
  conversar: async () => so(''),
  async compromisso(c, p, d, _x, ap) {
    const t = arrumar(p.titulo);
    if (!t) return pergunta('titulo', 'Qual é o compromisso?');
    const dia = d.dia ?? (d.repetir ? c.hoje : null);
    if (!dia) return pergunta('dia', `Que dia é “${t}”?`);
    const r = await usar(ap, 'create_event', { titulo: t, data: dia, inicio: d.hora, fim: d.hora ? d.fim : null, local: null, descricao: null, categoria: null, para: d.para, repetir: d.repetir, lembretes_minutos: [] }, d.hora ? 'Está na agenda.' : 'Está na agenda como dia inteiro. Se tiver horário, é só me dizer.');
    if (r.marcas.length && /\bprova\b/.test(plano(t))) r.texto += ' Se cadastrar a prova em Estudos, posso distribuir o estudo até lá.';
    return r;
  },
  async tarefa(c, p, d, _x, ap) {
    const t = arrumar(p.titulo);
    if (!t) return pergunta('titulo', 'O que precisa ser feito?');
    const prazo = d.dia ?? (d.hora || d.repetir ? c.hoje : d.periodo?.ate ?? null);
    return usar(ap, 'create_task', { titulo: t, prazo, hora: prazo ? d.hora : null, prioridade: /\burgente|\bimportante/.test(plano(p.trecho)) ? 'alta' : 'media', categoria: null, comodo: null, descricao: null, para: d.para, repetir: d.repetir, etapas: [] }, d.para === 'meu_par' && c.par ? `Tarefa criada para ${c.par.nome}.` : 'Tarefa criada.');
  },
  despesa, receita: despesa, nota, ideia: nota, diario: nota,
  async compras(c, p, d, x, ap) {
    const itens = lerItens(p.titulo || arrumar(d.resto));
    if (!itens.length) return pergunta('titulo', 'O que falta comprar?');
    const s = plano(p.trecho);
    const tipo = /farmacia|remedio/.test(s) ? 'farmacia' : /\bpet|racao/.test(s) ? 'pets' : 'mercado';
    let lista = x.lista ?? null;
    if (!lista) {
      const l = await ler<{ id: string; name: string; visibility: string }[]>(c.db.from('shopping_lists').select('id, name, visibility').eq('category', { farmacia: 'pharmacy', pets: 'pets', mercado: 'market' }[tipo]).is('completed_at', null).order('created_at', { ascending: false }).limit(20));
      const servem = d.para === 'so_eu' ? l : l.filter((y) => y.visibility !== 'private');
      if (servem.length > 1) return pergunta('lista', `Em qual lista?\n${servem.slice(0, 8).map((y, i) => `${i + 1}. ${y.name}${y.visibility === 'private' ? '' : ' (de vocês)'}`).join('\n')}`, {}, servem.slice(0, 8).map((y) => ({ tabela: 'shopping_lists', id: y.id, titulo: y.name })));
      lista = servem[0]?.id ?? null;
    }
    return usar(ap, 'create_shopping_item', { itens, tipo, lista_id: lista, para: d.para === 'so_eu' ? 'so_eu' : 'nos_dois' }, `${plural(itens.length, 'item', 'itens')} na lista.`);
  },
  async habito(c, p, d, x, ap) {
    const semSobra = (s: string) => arrumar(s.replace(/\b\d{1,4} (?:copos?|litros?|vezes|minutos|min|p[aá]ginas?|km|passos)\b(?: de)?/i, ' ').replace(/^(?:quero |queria |come[cç]ar a |voltar a )+/i, '').replace(VEZES_NA_SEMANA, ' '));
    const m = /\b(\d{1,4}) (copos?|litros?|vezes|minutos|min|paginas?|km|passos)\b/.exec(plano(p.trecho));
    // A IA às vezes deixa o nome vazio; ele está na própria frase.
    const t = semSobra(p.titulo) || semSobra(detalhar(p.trecho, quem(c)).resto);
    if (!t) return pergunta('titulo', 'Qual hábito você quer criar?');
    const vezes = quantasNaSemana(p.trecho);
    if (vezes && vezes < 7 && !x.dias) return pergunta('dias', `Em quais ${vezes === 1 ? 'dia' : `${vezes} dias`} da semana? Por exemplo: segunda, quarta e sexta.`);
    const dias = x.dias ?? (d.repetir?.frequencia === 'semana' && d.repetir.dias.length ? d.repetir.dias : TODOS);
    return usar(ap, 'create_habit', { nome: t, dias, quantidade: m ? Number(m[1]) : 1, unidade: m && m[2] !== 'vezes' ? m[2] : null, lembretes: d.hora ? [d.hora] : [], para: d.para }, 'Hábito criado.');
  },
  async meta(c, p, d, _x, ap) {
    const t = tituloDaMeta(p.titulo || conteudo(c, p), quem(c));
    if (!t) return pergunta('titulo', 'Qual é a meta?');
    const prazo = d.dia ?? (d.mes ? somarDias(somarMeses(`${d.mes}-01`, 1), -1) : d.periodo?.ate ?? null);
    const n = prazo ? diasEntre(c.hoje, prazo) : 365;
    const guardar = /\b(?:juntar|economizar|guardar|poupar)\b/.test(plano(t)) && d.valor;
    const alvo = guardar ? Number(d.valor!.replace(/\./g, '').replace(',', '.')) : null;
    return usar(ap, 'create_goal', { titulo: t, periodo: n <= 7 ? 'semana' : n <= 31 ? 'mes' : n <= 92 ? 'trimestre' : n <= 183 ? 'semestre' : 'ano', prazo, prioridade: 'media', alvo, unidade: alvo ? 'reais' : null, descricao: null, etapas: [], para: d.para }, 'Meta criada.');
  },
  memoria: async (c, p, _d, _x, ap) => usar(ap, 'remember', { tipo: /\bprefiro|gosto|odeio|nao gosto\b/.test(plano(p.trecho)) ? 'preferencia' : 'outro', conteudo: conteudo(c, p), do_casal: false }, 'Vou lembrar disso.'),
  async concluir(c, p, d, x, ap) {
    const a = await achar(c, ap, x, p.titulo, d, ['tasks', 'transactions', 'shopping_items', 'habits', 'goals'], 'marcar como feito', true);
    if (eFim(a)) return !a.espera && /^(?:ja )?(?:paguei|pagamos|quitei)/.test(plano(p.trecho)) ? so(`Não achei uma conta pendente parecida com “${p.titulo}”. Se quiser registrar o gasto, me diga o valor e como pagou.`) : a;
    if (a.tabela === 'transactions') return usar(ap, 'mark_transaction_paid', { id: a.id, data: d.dia && d.dia <= c.hoje ? d.dia : null }, 'Baixa registrada.');
    if (a.tabela === 'tasks') return usar(ap, 'complete_task', { id: a.id }, 'Concluída.');
    if (a.tabela === 'shopping_items') return usar(ap, 'complete_shopping_item', { id: a.id }, 'Marcado como comprado.');
    if (a.tabela === 'goals') return usar(ap, 'update_goal', { id: a.id, valor_atual: null, titulo: null, prazo: null, concluir: true }, 'Meta concluída. Parabéns!');
    const h = await ler<{ target_count: number }>(c.db.from('habits').select('target_count').eq('id', a.id).single());
    const n = /\b(\d{1,4}) [a-z]/.exec(plano(p.trecho))?.[1];
    return usar(ap, 'log_habit', { id: a.id, data: d.dia && d.dia <= c.hoje ? d.dia : null, quantidade: n ? Number(n) : h.target_count }, 'Registrado.');
  },
  async mudar(c, p, d0, x, ap) {
    // O que vem depois do último “para” é o novo valor; o que vem antes descreve o registro.
    const i = plano(p.trecho).search(/(?:^| )(?:para|pra|pras|pro)\b(?!.* (?:para|pra|pras|pro)\b)/);
    const novo = i >= 0 ? detalhar(p.trecho.slice(i), quem(c), { dinheiro: true }) : d0;
    const [dia, hora, fim] = [x.dia ?? novo.dia, x.hora ?? novo.hora, x.fim ?? novo.fim];
    let valor = x.valor ?? (i >= 0 ? null : novo.valor);
    if (!valor && !dia && !hora) valor = novo.valor;
    const antes = i > 0 ? detalhar(p.trecho.slice(0, i), quem(c)) : { ...d0, dia: null };
    const a = await achar(c, ap, x, p.titulo, antes, valor ? ['transactions'] : ['events', 'tasks', 'goals'], 'mudar');
    if (eFim(a)) return a;
    if (a.tabela === 'transactions') return valor ? usar(ap, 'update_transaction', { id: a.id, valor, descricao: null, categoria: null, data: null }, 'Valor corrigido.') : pergunta('valor', 'Qual é o valor certo?', { alvo: a });
    if (!dia && !hora) return pergunta('novo', `Mudar “${a.titulo}” para quando?`, { alvo: a });
    if (a.tabela === 'goals') return dia ? usar(ap, 'update_goal', { id: a.id, valor_atual: null, titulo: null, prazo: dia, concluir: null }, 'Prazo da meta alterado.') : pergunta('dia', 'Para que dia?', { alvo: a });
    if (a.tabela === 'tasks') return usar(ap, 'update_task', { id: a.id, titulo: null, prazo: dia, hora, prioridade: null, descricao: null, situacao: null, para: null, limpar: [] }, 'Tarefa alterada.');
    const s = await serie(c, ap, a, x, antes, 'mudar', { ...(dia ? { dia } : {}), ...(hora ? { hora } : {}), ...(fim ? { fim } : {}) });
    if (typeof s === 'object' && s) return s;
    return usar(ap, 'update_event', { id: a.id, dia_da_serie: s, titulo: null, data: dia, inicio: hora, fim: hora ? fim : null, local: null, descricao: null, para: null }, 'Compromisso alterado.');
  },
  async excluir(c, p, d, x, ap) {
    const a = await achar(c, ap, x, p.titulo, d, ['events', 'tasks', 'shopping_items', 'habits', 'goals', 'transactions'], 'apagar');
    if (eFim(a)) return a;
    if (a.tabela === 'transactions') return usar(ap, 'delete_transaction', { id: a.id }, 'Excluído.');
    if (a.tabela !== 'events') return usar(ap, 'delete_item', { modulo: { tasks: 'tarefas', shopping_items: 'itens_de_compra', habits: 'habitos', goals: 'metas' }[a.tabela], id: a.id }, 'Excluído.');
    const s = await serie(c, ap, a, x, d, 'apagar', {});
    if (typeof s === 'object' && s) return s;
    return usar(ap, 'delete_event', { id: a.id, dia_da_serie: s }, 'Excluído.');
  },
  async ver_agenda(c, p, d, _x, ap) {
    const per = periodo(c, d, 0);
    if (/\blivres?\b|\bhorarios?\b.*\b(?:sobra|vag[oa]s?|vazi[oa]s?)\b|\b(?:sobra|vago|encaixar)\b/.test(plano(p.trecho))) {
      const r = await ap.chamar('analyze_schedule', { de: per.de, ate: per.ate > somarDias(per.de, 31) ? somarDias(per.de, 31) : per.ate });
      if (r.erro) return so(r.erro);
      const l = (r.dados as { dias: { dia: string; livre: unknown[] }[] }).dias;
      return so(humano(c, `Horários livres:\n${linhas(l.map((y) => `${y.dia}: ${y.livre.length ? y.livre.map((z) => (typeof z === 'string' ? z : Object.values(z as object).join(' às '))).join(', ') : 'nenhum'}`))}`));
    }
    const r = await ap.chamar('list_events', { de: per.de, ate: per.ate, visao: d.para === 'nos_dois' ? 'nossos' : 'tudo' });
    if (r.erro) return so(r.erro);
    const x = r.dados as { compromissos: { titulo: string; dia: string; horario: string; local?: string }[]; outros_com_data: { titulo: string; dia: string; hora?: string }[] };
    const um = per.de === per.ate;
    const l = [...x.compromissos.map((e) => ({ dia: e.dia, h: e.horario, t: `${e.titulo}${e.local ? `, ${e.local}` : ''}` })), ...x.outros_com_data.map((e) => ({ dia: e.dia, h: e.hora ?? '', t: e.titulo }))].sort((a, b) => a.dia.localeCompare(b.dia) || a.h.localeCompare(b.h));
    if (!l.length) return so(`Nada marcado para ${per.nome}.`);
    return so(humano(c, `${um ? `Para ${per.nome}` : `Agenda, ${per.nome}`}:\n${linhas(l.map((e) => `${um ? '' : `${e.dia}, `}${e.h ? `${e.h}: ` : ''}${e.t}`))}`));
  },
  async ver_tarefas(c, p, d, _x, ap) {
    const t = plano(p.trecho);
    const situacao = /atras|venceu|venceram|ficou pra tras|ficou para tras/.test(t) ? 'atrasadas' : /conclui|feitas|terminei/.test(t) ? 'concluidas_na_semana' : 'abertas';
    const tem = d.dia || d.periodo || d.mes;
    const r = await ap.chamar('list_tasks', { visao: d.para === 'nos_dois' || d.para === 'meu_par' ? 'nossos' : 'tudo', situacao, ate: situacao === 'abertas' && tem ? periodo(c, d, 0).ate : null, busca: null });
    if (r.erro) return so(r.erro);
    const x = r.dados as { total: number; tarefas: { titulo: string; prazo: string | null; atrasada?: boolean; de_quem: string }[] };
    if (!x.total) return so({ atrasadas: 'Nenhuma tarefa atrasada.', abertas: 'Nenhuma tarefa aberta.', concluidas_na_semana: 'Nenhuma tarefa concluída nos últimos sete dias.' }[situacao]);
    return so(humano(c, `${plural(x.total, 'tarefa', 'tarefas')} ${{ atrasadas: x.total === 1 ? 'atrasada' : 'atrasadas', abertas: x.total === 1 ? 'aberta' : 'abertas', concluidas_na_semana: x.total === 1 ? 'concluída' : 'concluídas' }[situacao]}:\n${linhas(x.tarefas.map((y) => `${y.titulo}${y.prazo ? `, ${y.prazo}` : ''}${y.atrasada && situacao === 'abertas' ? ' (atrasada)' : ''}`))}`));
  },
  async ver_gastos(c, p, d, _x, ap) {
    const t = plano(p.trecho);
    const visao = d.para === 'meu_par' || d.pagou === 'meu_par' ? 'par' : /\b(?:gastamos|pagamos|nosso|nossa|nossos|nossas|a gente|casal|nos dois)\b/.test(t) ? 'casal' : 'minha';
    if (visao !== 'minha' && !c.par) return so('Ainda não há outra pessoa no Nosso Espaço.');
    const categoria = categoriaDita(p.trecho);
    const dePar = visao === 'par' ? ` ${c.par!.nome}, no que compartilhou,` : visao === 'casal' ? ' Vocês' : ' Você';
    if (d.dia || d.periodo) {
      const per = periodo(c, d, 0);
      const r = await ap.chamar('list_transactions', { de: per.de, ate: per.ate, visao, categoria, busca: null, so_pendentes: false });
      if (r.erro) return so(r.erro);
      const x = r.dados as { quantidade: number; despesas_pagas: string; entradas_recebidas: string; aviso?: string; lancamentos: { descricao: string; valor: string; tipo: string }[] };
      return so(`${per.nome.charAt(0).toUpperCase()}${per.nome.slice(1)}:${dePar} ${visao === 'casal' ? 'gastaram' : 'gastou'} ${x.despesas_pagas}${categoria ? ` em ${categoria}` : ''}.${x.lancamentos.length ? `\n${linhas(x.lancamentos.filter((y) => y.tipo === 'despesa').map((y) => `${y.descricao}: ${y.valor}`), 10)}` : ''}${x.aviso ? `\n${x.aviso}` : ''}`);
    }
    const r = await ap.chamar('generate_financial_report', { mes: d.mes, visao, categoria });
    if (r.erro) return so(r.erro);
    const x = r.dados as { mes: string; entradas: string; despesas: string; saldo: string; a_pagar: string; a_receber: string; total_da_categoria?: string; por_categoria: { categoria: string; total: string }[]; acerto?: string };
    if (categoria) return so(`${x.mes}:${dePar} ${visao === 'casal' ? 'gastaram' : 'gastou'} ${x.total_da_categoria} em ${categoria}.`);
    return so(`${x.mes}${visao === 'casal' ? ', de vocês dois' : visao === 'par' ? `, de ${c.par!.nome} (só o compartilhado)` : ''}:\n${linhas([`Despesas: ${x.despesas}`, `Entradas: ${x.entradas}`, `Saldo do mês: ${x.saldo}`, `Ainda a pagar: ${x.a_pagar}`])}${x.por_categoria.length ? `\n\nPor categoria:\n${linhas(x.por_categoria.map((y) => `${y.categoria}: ${y.total}`), 6)}` : ''}${x.acerto ? `\n\n${x.acerto.replace('à pessoa', 'a você').replace('A pessoa deve', 'Você deve')}` : ''}`);
  },
  async ver_contas(c, _p, d, _x, ap) {
    const tem = d.dia || d.periodo || d.mes;
    const ate = tem ? periodo(c, d, 0).ate : somarDias(c.hoje, 30);
    const rs = await Promise.all((c.par ? ['minha', 'casal'] : ['minha']).map((visao) => ap.chamar('list_transactions', { de: somarDias(c.hoje, -365), ate, visao, categoria: null, busca: null, so_pendentes: true })));
    const erro = rs.find((r) => r.erro);
    if (erro) return so(erro.erro!);
    const l = [...new Map(rs.flatMap((r) => (r.dados as { lancamentos: { id: string; tipo: string; descricao: string; valor: string; situacao: string }[] }).lancamentos).filter((y) => y.tipo === 'despesa').map((y) => [y.id, y])).values()].sort((a, b) => a.situacao.localeCompare(b.situacao));
    if (!l.length) return so('Nenhuma conta pendente nesse período.');
    return so(humano(c, `Contas pendentes:\n${linhas(l.map((y) => `${y.descricao}, ${y.valor}, ${y.situacao.replace('pendente, ', '')}`))}`));
  },
  async ver_faturas(c, _p, _d, _x, ap) {
    const r = await ap.chamar('list_invoices', { situacao: 'em_aberto' });
    if (r.erro) return so(r.erro);
    const l = r.dados as { cartao: string; mes: string; falta: string; vence: string }[];
    return so(l.length ? humano(c, `Faturas em aberto:\n${linhas(l.map((y) => `${y.cartao}, ${y.mes}: ${y.falta}, vence ${y.vence}`))}`) : 'Nenhuma fatura em aberto.');
  },
  async ver_compras(c) {
    const l = await ler<{ name: string; quantity: number; unit: string | null; shopping_lists: { name: string; visibility: string } }[]>(c.db.from('shopping_items').select('name, quantity, unit, shopping_lists!inner(name, visibility, completed_at)').is('completed_at', null).is('shopping_lists.completed_at', null).order('created_at').limit(200));
    if (!l.length) return so('A lista de compras está vazia.');
    const por = new Map<string, string[]>();
    for (const i of l) { const k = `${i.shopping_lists.name}${i.shopping_lists.visibility === 'private' ? '' : ' (de vocês)'}`; por.set(k, [...por.get(k) ?? [], `${i.name}${i.quantity > 1 || i.unit ? `, ${i.quantity}${i.unit ? ` ${i.unit}` : ''}` : ''}`]); }
    return so([...por].map(([k, v]) => `${k}:\n${linhas(v, 30)}`).join('\n\n'));
  },
  async ver_habitos(_c, _p, _d, _x, ap) {
    const r = await ap.chamar('list_habits', {});
    if (r.erro) return so(r.erro);
    const l = r.dados as { nome: string; previsto_hoje: boolean; hoje: string; ultimos_30_dias: string }[];
    return so(l.length ? `Seus hábitos:\n${linhas(l.map((h) => `${h.nome}: ${h.previsto_hoje ? `hoje ${h.hoje}` : 'hoje é folga'}; nos últimos 30 dias, ${h.ultimos_30_dias}`))}` : 'Você ainda não tem hábitos cadastrados.');
  },
  async ver_metas(c, _p, _d, _x, ap) {
    const r = await ap.chamar('list_goals', {});
    if (r.erro) return so(r.erro);
    const l = r.dados as { titulo: string; prazo: string | null; progresso: string }[];
    return so(l.length ? humano(c, `Metas em andamento:\n${linhas(l.map((m) => `${m.titulo}: ${m.progresso}${m.prazo ? `, até ${m.prazo}` : ''}`))}`) : 'Nenhuma meta em andamento.');
  },
  planejar_dia: plan('generate_daily_plan'), planejar_semana: plan('generate_weekly_plan'), reorganizar: plan('reorganize_week'),
  async relatorio(c, p, d, _x, ap) {
    const t = plano(p.trecho);
    const visao = c.par && (d.para !== 'so_eu' || /\b(?:nosso|nossa|casal|voces|gente)\b/.test(t)) ? 'casal' : 'minha';
    const mensal = d.mes || /\bmes\b|mensal/.test(t);
    const semanal = !mensal && (d.periodo || /seman/.test(t) || !d.dia);
    const r = mensal ? await ap.chamar('generate_monthly_report', { mes: d.mes, visao }) : semanal ? await ap.chamar('generate_weekly_report', { dia_da_semana: d.periodo?.de ?? d.dia, visao }) : await ap.chamar('generate_daily_report', { data: d.dia, visao });
    if (r.erro) return so(r.erro);
    const x = r.dados as Record<string, unknown> & { habitos: { nome: string; feito: string }[]; metas_em_andamento: { titulo: string; progresso: string }[] };
    const l = [`Compromissos: ${x.compromissos}`, `Tarefas concluídas: ${x.tarefas_concluidas}`, ...(x.no_prazo ? [`No prazo: ${x.no_prazo}`] : []), `Abertas agora: ${x.tarefas_abertas_agora}, sendo ${x.atrasadas_agora} em atraso`, `Estudo: ${x.estudo}`, `Treinos: ${x.treinos}`,
      ...(x.sono_medio ? [`Sono: ${x.sono_medio}`] : []), ...x.habitos.slice(0, 6).map((h) => `${h.nome}: ${h.feito}`), ...x.metas_em_andamento.slice(0, 4).map((m) => `Meta ${m.titulo}: ${m.progresso}`), ...(x.despesas ? [`Despesas: ${x.despesas} (mês anterior: ${x.despesas_mes_anterior})`, `Entradas: ${x.entradas} (mês anterior: ${x.entradas_mes_anterior})`] : [])];
    const numeros = humano(c, `Balanço ${mensal ? `de ${String(x.mes).toLowerCase()}` : semanal ? 'da semana' : 'do dia'}${visao === 'casal' ? ', só com o que é compartilhado' : ''}:\n${linhas(l, 25)}`);
    if (!/\bexpli|\bcoment|\batencao\b/.test(t)) return so(`${numeros}\nOs gráficos estão em Relatórios.`);
    const fala = await ap.comentar?.(numeros);
    return so(`${numeros}\n\n${fala && soComOsNumerosDados(fala, numeros) ? fala : observar(x)}`);
  },
  resumir_notas: resumo(false), resumir_diario: resumo(true),
};

/** Um número que não está no relatório é invenção: o comentário inteiro cai. */
export function soComOsNumerosDados(fala: string, fonte: string): boolean {
  const n = (s: string) => s.match(/\d+(?:[.,]\d+)*/g) ?? [];
  const dados = new Set(n(fonte));
  return n(fala).every((x) => dados.has(x));
}
function observar(x: Record<string, unknown> & { habitos: { nome: string; feito: string }[] }): string {
  const par = (v: unknown) => /^(\d+) \(período anterior: (\d+)\)/.exec(String(v))?.slice(1).map(Number);
  const f = par(x.tarefas_concluidas);
  const dinheiro = (v: unknown) => Number(String(v).replace(/[^\d-]/g, ''));
  const l = [
    f && f[0]! > f[1]! ? 'Você concluiu mais tarefas que no período anterior.' : f && f[0]! < f[1]! ? 'Você concluiu menos tarefas que no período anterior.' : '',
    Number(x.atrasadas_agora) > 0 ? `Há ${plural(Number(x.atrasadas_agora), 'tarefa atrasada', 'tarefas atrasadas')}. Peça “reorganize minha semana” para eu propor novas datas.` : 'Nada atrasado.',
    ...x.habitos.map((h) => ({ h, m: /^(\d+) de (\d+)/.exec(h.feito) })).filter(({ m }) => m && Number(m[2]) >= 3 && Number(m[1]) < Number(m[2]) / 2).slice(0, 2).map(({ h }) => `${h.nome} ficou abaixo da metade dos dias previstos.`),
    x.despesas && dinheiro(x.despesas) > dinheiro(x.despesas_mes_anterior) ? 'As despesas passaram as do mês anterior.' : '',
  ].filter(Boolean);
  return `O que chama atenção:\n${linhas(l)}`;
}

/** Em compromisso que se repete, a pessoa escolhe entre um dia e todos. */
async function serie(c: Contexto, ap: Apoio, a: Opcao, x: Extras, d: Pick<Detalhes, 'dia'>, verbo: string, extras: Extras): Promise<Dia | null | Fim> {
  const e = await ler<{ recurrence_rule: string | null } | null>(c.db.from('events').select('recurrence_rule').eq('id', a.id).maybeSingle());
  if (!e?.recurrence_rule || x.serie === 'todas') return null;
  const prox = await proximoDaSerie(c, ap, a.id, d as Detalhes);
  if (!prox) return null;
  if (x.serie === 'um') return prox;
  return pergunta('serie', `“${a.titulo}” se repete. Quer ${verbo} só ${dataHumana(prox)} ou todas as vezes?`, { ...extras, alvo: a });
}

const chave = (d: Extras): Extras => Object.fromEntries(Object.entries(d).filter(([, v]) => v !== null && v !== undefined)) as Extras;

/** Cumpre os pedidos em ordem. Para na primeira pergunta e guarda o resto para depois da resposta. */
export async function cumprir(c: Contexto, ap: Apoio, pedidos: Pedido[], extras: Extras = {}): Promise<{ texto: string; marcas: Marca[]; espera?: Espera }> {
  const textos: string[] = []; const marcas: Marca[] = [];
  for (const [i, p] of pedidos.entries()) {
    const x = i === 0 ? extras : {};
    const passado = PASSADO[p.acao] && !A_PAGAR.test(plano(p.trecho));
    const d = { ...detalhar(p.trecho, quem(c), { passado, dinheiro: p.acao === 'despesa' || p.acao === 'receita' || p.acao === 'meta' }), ...chave(x) } as Detalhes;
    const r = await FAZER[p.acao](c, x.titulo ? { ...p, titulo: x.titulo } : p, d, x, ap);
    if (r.texto && !textos.includes(r.texto)) textos.push(r.texto);
    marcas.push(...r.marcas);
    if (r.espera) { const { extras: e, ...falta } = r.espera; return { texto: textos.join('\n\n'), marcas, espera: { pedido: p, extras: { ...x, ...e }, ...falta, depois: pedidos.slice(i + 1) } }; }
  }
  return { texto: textos.join('\n\n'), marcas };
}

/** Tenta ler a mensagem como resposta à pergunta em aberto. null: não era resposta. */
const NUMEROS = ['uma', 'duas', 'tres', 'quatro', 'cinco', 'seis', 'sete'];
const VEZES_NA_SEMANA = /\b(?:\d|uma|duas|tr[eê]s|quatro|cinco|seis|sete) (?:vez|vezes|dias?) (?:por|na|a cada) semana\b/i;
function quantasNaSemana(t: string): number | null {
  const m = /\b(\d|uma|duas|tres|quatro|cinco|seis|sete) (?:vez|vezes|dias?) (?:por|na|a cada) semana\b/.exec(plano(t))?.[1];
  return m ? Number(m) || NUMEROS.indexOf(m) + 1 : null;
}
/** Dias da semana ditos na resposta; domingo é 0. */
const diasDitos = (t: string): number[] => ['domingos?', 'segundas?', 'tercas?', 'quartas?', 'quintas?', 'sextas?', 'sabados?'].flatMap((r, i) => (new RegExp(`\\b${r}\\b`).test(t) ? [i] : []));

export function completar(c: Contexto, e: Espera, texto: string): Extras | 'desistiu' | null {
  const t = plano(texto).trim().replace(/[.!]+$/, '');
  if (/^(?:deixa(?: pra la| para la)?|esquece|cancela|nada|nao precisa|desisti|nao quero|para)$/.test(t)) return 'desistiu';
  const d = detalhar(texto, quem(c), { dinheiro: true, passado: PASSADO[e.pedido.acao] && !A_PAGAR.test(plano(e.pedido.trecho)) });
  const x = e.extras;
  if (e.opcoes) {
    const n = /^(?:(?:o|a|e|numero) )?(\d)$/.exec(t)?.[1] ?? { primeir: 1, segund: 2, terceir: 3, quart: 4 }[/^(?:[oa] )?(primeir|segund|terceir|quart)[oa]?$/.exec(t)?.[1] as 'primeir'];
    const l = n ? [e.opcoes[Number(n) - 1]] : combinam(e.opcoes.map((o) => ({ ...o, titulo: `${o.titulo} ${o.detalhe ?? ''}` })), texto).map((o) => e.opcoes!.find((y) => y.id === o.id));
    if (l.length !== 1 || !l[0]) return null;
    return e.falta === 'cartao' ? { ...x, cartao: l[0].id } : e.falta === 'lista' ? { ...x, lista: l[0].id } : { ...x, alvo: l[0] };
  }
  switch (e.falta) {
    case 'valor': return d.valor ? { ...x, valor: d.valor, ...(d.forma ? { forma: d.forma } : {}) } : null;
    case 'dia': return d.dia ? { ...x, dia: d.dia, ...(d.hora ? { hora: d.hora, ...(d.fim ? { fim: d.fim } : {}) } : {}) } : null;
    case 'novo': return d.dia || d.hora ? { ...x, ...(d.dia ? { dia: d.dia } : {}), ...(d.hora ? { hora: d.hora } : {}), ...(d.fim ? { fim: d.fim } : {}) } : null;
    case 'forma': return d.forma ? { ...x, forma: d.forma, ...(d.parcelas ? { parcelas: d.parcelas } : {}) } : null;
    case 'pagou': { const p = /conjunta|do casal/.test(t) ? 'conta_conjunta' : /^(?:fui )?(?:eu|voce)\b|\bpaguei\b|\brecebi\b/.test(t) ? 'eu' : c.par && (t.includes(plano(c.par.nome)) || /\b(?:marido|esposa|mulher|ele|ela|par)\b/.test(t)) ? 'meu_par' : null; return p ? { ...x, pagou: p, ...(d.divisao ? { divisao: d.divisao } : {}) } : null; }
    case 'divisao': return /\bsem\b|\bnao\b/.test(t) ? { ...x, divisao: 'sem_divisao' } : d.divisao || /\bmetade\b|\bmeio\b|\bigual\b|\bdois\b/.test(t) ? { ...x, divisao: d.divisao ?? 'metade' } : null;
    case 'serie': return /\btod[ao]s?\b|\bserie\b|\btudo\b/.test(t) ? { ...x, serie: 'todas' } : /\bso\b|\bess[ea]\b|\best[ea]\b|\buma?\b|\bdia\b/.test(t) || d.dia ? { ...x, serie: 'um' } : null;
    case 'dias': { const l = diasDitos(t); return l.length === quantasNaSemana(e.pedido.trecho) ? { ...x, dias: l } : null; }
    case 'titulo': return lerPedido(texto, quem(c)) && t.split(/\s+/).length > 3 ? null : { ...x, titulo: arrumar(texto).slice(0, 200) };
    default: return null;
  }
}
