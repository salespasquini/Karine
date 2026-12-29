import { CATEGORIAS } from '@/domain/dinheiro';
import type { Dia } from '@/domain/calendario';
import type { Acao, Pedido } from './pedido';
import { lerTempo, lerValor, plano, Sobra, type Tempo } from './tempo';

export type Quem = { hoje: Dia; par: string | null };
export type Forma = 'pix' | 'debito' | 'credito' | 'dinheiro' | 'boleto' | 'transferencia';
export type Detalhes = Tempo & {
  valor: string | null; forma: Forma | null; parcelas: number | null; para: 'so_eu' | 'nos_dois' | 'meu_par' | 'eu_para_nos_dois';
  pagou: 'eu' | 'meu_par' | 'conta_conjunta' | null; divisao: 'metade' | 'sem_divisao' | null; resto: string;
};

const FORMAS: [Forma, RegExp][] = [
  ['pix', /\b(?:passei |paguei |foi |,\s*)?(?:n[oa] |com |por |via |em )?pix\b/], ['debito', /\b(?:passei |paguei |foi )?(?:n[oa] |com |em )?(?:cartao de )?debito\b/], ['credito', /\b(?:passei |paguei |foi )?(?:n[oa] |com |em )?(?:cartao de )?credito\b|\b(?:n[oa]|com o) cartao\b/],
  ['dinheiro', /\b(?:em |com |no )?dinheiro\b/], ['boleto', /\b(?:n[oa] |com |por |de )?boleto\b/], ['transferencia', /\b(?:por |via |com )?(?:transferencia|ted)\b/],
];
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PAR = (par: string | null) => `(?:meu marido|minha esposa|minha mulher|meu amor|meu par|meu companheiro|minha companheira${par ? `|(?:o |a )?${escapar(plano(par))}` : ''})`;

/** Detalhes tirados das palavras da pessoa. A IA nunca preenche dinheiro, data nem com quem compartilhar. */
export function detalhar(trecho: string, q: Quem, o: { passado?: boolean; dinheiro?: boolean } = {}): Detalhes {
  const s = new Sobra(trecho);
  let parcelas: number | null = null;
  const x = s.tira(/\b(?:em |de |parcelad[oa] em )?(\d{1,2}) ?(?:x|vezes|parcelas)\b(?: sem juros)?/);
  if (x) parcelas = Number(x[1]);
  const pagou = s.tira(/\b(?:da|na|pela|com a) (?:nossa )?conta (?:conjunta|do casal)\b/) ? 'conta_conjunta' : new RegExp(`${PAR(q.par)} (?:pagou|comprou|gastou|recebeu)|\\b(?:quem pagou foi|pago por|pel[oa]) ${PAR(q.par)}`).test(s.p) ? 'meu_par' : /\b(?:eu )?(?:paguei|comprei|gastei|recebi|passei)\b/.test(s.p) ? 'eu' : null;
  const divisao = s.tira(/\b(?:sem dividir|sem divisao|nao (?:precisa )?divid\w+)\b/) ? 'sem_divisao' : s.tira(/\b(?:meio a meio|metade (?:para )?cada(?: um)?|metade(?: pra| para) cada um|dividi(?:mos|do|r)?(?: por dois| no meio| igual)?|rachad\w+|rachamos)\b/) ? 'metade' : null;
  const so = s.tira(/\b(?:so para mim|so pra mim|so meu|so minha|privad[oa]|particular)\b/);
  const nos = s.tira(/\b(?:para|pra|de|d|com) ?(?:nos dois|a gente|nos|o casal)\b|\bnos dois\b|\bdo casal\b|\bjuntos\b|\bcompartilhad[oa]\b/) ?? /\b(?:nosso|nossa|nossos|nossas|a gente|gastamos|pagamos|compramos|recebemos|precisamos|temos que)\b/.exec(s.p);
  const doPar = new RegExp(`\\b(?:para |pra |pro |o |a )?${PAR(q.par)} (?:precisa|tem que|tem de|vai|deve|ficou de)\\b|\\b(?:para|pra|pro|com) (?:o |a )?${PAR(q.par)}(?: fazer| cuidar| resolver| buscar| comprar)?\\b(?=\\s*$|[.!,]| ate\\b| hoje| amanha)`);
  const tarefaDele = doPar.test(s.p);
  const para = so ? 'so_eu' : tarefaDele && !nos ? 'meu_par' : nos ? 'nos_dois' : pagou === 'meu_par' ? 'nos_dois' : 'so_eu';
  // O valor vem antes das horas: “R$ 19” não é horário. Número solto só depois, para não engolir “às 19”.
  let valor = lerValor(s, false);
  const tempo = lerTempo(s, q.hoje, o.passado);
  if (!valor && o.dinheiro) valor = lerValor(s, true);
  let forma: Forma | null = null;
  for (const [f, r] of FORMAS) if (s.tira(r)) { forma = f; break; }
  if (parcelas && !forma) forma = 'credito';
  return { ...tempo, valor, forma, parcelas, para, pagou, divisao, resto: s.o };
}

const CAT: [string, RegExp][] = [
  ['Mercado', /mercado|supermercado|feira|padaria|acougue|hortifruti|sacolao|atacad/], ['Restaurante', /restaurante|lanch|almoc|jantar|ifood|delivery|pizza|cafe\b|bar\b|hamburg|sorvet/], ['Transporte', /uber|99\b|taxi|gasolina|posto|combustivel|estacionamento|onibus|metro\b|pedagio|oficina|carro/],
  ['Contas da casa', /\bluz\b|energia|\bagua\b|internet|\bgas\b|telefone|celular/], ['Moradia', /aluguel|condominio|iptu|reforma|movel|moveis/], ['Pets', /racao|\bpet|veterinari|banho e tosa/], ['Saúde', /farmacia|remedio|medic|consulta|dentista|exame|terapia|psicolog|academia|plano de saude/],
  ['Assinaturas', /netflix|spotify|assinatura|streaming|icloud|prime/], ['Estudos', /curso|faculdade|livro|mensalidade|escola|apostila/], ['Roupas', /roupa|sapato|tenis|vestido|camis|calca/], ['Viagem', /viagem|passagem|hotel|airbnb|hospedagem/], ['Lazer', /cinema|show|teatro|ingresso|festa|jogo|passeio/],
];
export const categoriaDe = (t: string): string => CAT.find(([, r]) => r.test(plano(t)))?.[0] ?? 'Outros';
export const categoriaDita = (t: string): string | null => { const p = plano(t); return CATEGORIAS.expense.find((c) => new RegExp(`\\b${plano(c)}s?\\b`).test(p)) ?? CAT.find(([, r]) => r.test(p))?.[0] ?? null; };

const VAZIAS = /^(?:que|de|do|da|dos|das|no|na|nos|nas|em|o|a|os|as|um|uma|para|pra|pro|com|por|e|ao|meu|minha|pelo|pela|la|ai|foi|foram|tambem|isso|,|-|:)\s+/i;
const FIM = /\s+(?:de|do|da|no|na|em|o|a|para|pra|pro|com|por|e|ate|as|que|la|ai|foi|eu|nos)$/i;
export function arrumar(t: string): string {
  let s = t.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/([,;])(?=[,;.])/g, '').trim();
  for (let antes = ''; antes !== s;) {
    antes = s;
    s = s.replace(/^[\s,.;:!?-]+|[\s,.;:!?-]+$/g, '');
    const p = plano(s);
    const a = VAZIAS.exec(p); if (a) s = s.slice(a[0].length);
    const z = FIM.exec(plano(s)); if (z) s = s.slice(0, -z[0].length);
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Texto guardado como foi dito: só tira as pontas. */
const frase = (t: string): string => { const s = t.replace(/^[\s,.:;-]+|\s+$/g, ''); return s.charAt(0).toUpperCase() + s.slice(1); };
/** Em metas o número faz parte do nome: “juntar 10 mil”. */
export function tituloDaMeta(t: string, q: Quem): string { const s = new Sobra(t); lerTempo(s, q.hoje); return arrumar(s.o); }

/** Itens de “2 kg de arroz, feijão e 3 leites”. */
export function lerItens(t: string): { nome: string; quantidade: number | null; unidade: string | null }[] {
  return t.split(/,|;|\n|\s+e\s+/).map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = /^(\d{1,3})\s*(kg|g|l|litros?|ml|caixas?|pacotes?|garrafas?|latas?|d[uú]zias?|unidades?)?\b\s*(?:de\s+)?(.+)$/i.exec(x);
    return m ? { nome: arrumar(m[3]!), quantidade: Number(m[1]), unidade: m[2]?.toLowerCase() ?? null } : { nome: arrumar(x), quantidade: null, unidade: null };
  }).filter((x) => x.nome).slice(0, 30);
}

type Regra = [RegExp, Acao];
const PEDE = /^(?:por favor,? |oi,? |ola,? |lia,? |pode |voce pode |consegue |da pra |quero |queria |gostaria de |me |vamos |preciso que voce )+/;
const PERGUNTA = /\?\s*$|^(?:o que|que |quais|qual|quanto|quantos|quantas|como|quando|onde|tem |tenho .*\?|temos .*\?|mostr\w+|list\w+|ver |veja|diga|falta|faltam|resum\w+|tô|estou)/;
const VER: Regra[] = [
  [/\bfaturas?\b/, 'ver_faturas'], [/\b(?:o que|quais itens).*\bcomprar\b|\blista de compras\b|\bfalta(?:m)? comprar\b/, 'ver_compras'],
  [/\b(?:contas?|boletos?)\b.*\b(?:pagar|venc\w+|aberto|pendentes?)\b|\bo que (?:tenho|temos|falta) .*pagar\b/, 'ver_contas'],
  [/\bquanto\b.*\b(?:gast\w+|pagu?\w+|recebi|sobrou)\b|\bfinanceir[oa]s?\b|\bfinancas\b|\bgastos\b|\bdespesas\b|\bsaldo\b/, 'ver_gastos'],
  [/\bhabitos?\b/, 'ver_habitos'], [/\bmetas?\b/, 'ver_metas'], [/\btarefas?\b|\bpendencias?\b|\bpendentes?\b|\batrasad[ao]s?\b|\bpra fazer\b|\bpara fazer\b/, 'ver_tarefas'],
  [/\bagenda\b|\bcompromissos?\b|\bo que (?:eu |nos |a gente )?(?:tenho|temos|tem)\b|\blivre\b/, 'ver_agenda'],
];
const FAZER: Regra[] = [
  [/^(?:reorganiz\w+|remarc\w+ (?:o que|tudo)|replanej\w+)/, 'reorganizar'],
  [/^(?:organiz\w+|planej\w+|mont\w+|arrum\w+)(?: (?:a|o|pra mim|para mim))*(?: (?:minha|nossa))? semana\b/, 'planejar_semana'], [/^(?:organiz\w+|planej\w+|mont\w+|arrum\w+)(?: (?:a|o|pra mim|para mim))*(?: (?:meu|nosso))? dia\b/, 'planejar_dia'],
  [/^(?:explique o |gera? (?:o |um )?|faz(?:er)? (?:o |um )?|como (?:foi|esta) (?:o |a )?)?(?:relatorio|balanco)\b|^como foi (?:a |minha |nossa |o |meu |nosso )*(?:semana|mes|dia)\b/, 'relatorio'],
  [/^resum\w+ .*\bdiario\b/, 'resumir_diario'], [/^resum\w+ .*\b(?:notas?|anotac\w+)\b/, 'resumir_notas'],
  [/^(?:apag\w+|exclu\w+|delet\w+|remov\w+|cancel\w+|desmar\w+)\b/, 'excluir'], [/^(?:mud\w+|alter\w+|remar\w+|adi(?:a|ar|e)\b|antecip\w+|troc\w+|corrig\w+|passa(?:r)? (?=.* (?:para|pra) ))/, 'mudar'],
  [/^(?:querido diario|diario\b|(?:escrev\w+|anot\w+|guard\w+|registr\w+)(?: isso)? no (?:meu )?diario\b)/, 'diario'], [/^(?:ideia\b|tive uma ideia|anot\w+ (?:a |uma |essa )?ideia)/, 'ideia'],
  [/^(?:lembr\w+|guard\w+|memoriz\w+) (?:de )?que\b/, 'memoria'], [/^(?:cri\w+ )?(?:um |o )?(?:novo )?habito\b/, 'habito'], [/^(?:cri\w+ )?(?:uma |a )?(?:nova )?(?:minha )?meta\b/, 'meta'],
  [/^(?:anot\w+|nota\b|cri\w+ (?:uma )?(?:nota|anotacao))/, 'nota'], [/^(?:cri\w+ )?(?:uma |a )?(?:nova )?tarefa\b|^(?:me )?lembr\w+ de\b|^nao (?:me deixa? )?esquecer\b/, 'tarefa'],
];
const LIMPA: Partial<Record<Acao, RegExp>> = {
  excluir: /^(?:apag\w+|exclu\w+|delet\w+|remov\w+|cancel\w+|desmar\w+)(?: (?:a tarefa|o compromisso|o habito|a meta|a despesa|o gasto|o lancamento))?/, mudar: /^(?:mud\w+|alter\w+|remar\w+|adi\w+|antecip\w+|troc\w+|corrig\w+|pass\w+)(?: (?:a data|o horario|a hora|o valor|o dia))?/,
  diario: /^(?:querido diario|diario|(?:escrev\w+|anot\w+|guard\w+|registr\w+)(?: isso)? no (?:meu )?diario)[:,. ]*/, ideia: /^(?:ideia|tive uma ideia|anot\w+ (?:a |uma |essa )?ideia)[:,. ]*/, memoria: /^(?:lembr\w+|guard\w+|memoriz\w+) (?:de )?que /,
  habito: /^(?:cri\w+ )?(?:um |o )?(?:novo )?habito(?: de)?[:,. ]*/, meta: /^(?:cri\w+ )?(?:uma |a )?(?:nova )?(?:minha )?meta(?: de| para| e)?[:,. ]*/, nota: /^(?:anot\w+|nota|cri\w+ (?:uma )?(?:nota|anotacao))(?: ai| que| para mim)*[:,. ]*/,
  tarefa: /^(?:cri\w+ )?(?:uma |a )?(?:nova )?tarefa(?: de| para)?[:,. ]*|^(?:me )?lembr\w+ de |^nao (?:me deixa? )?esquecer (?:de )?/,
};
const GASTO = /^(?:eu )?(?:gastei|gastamos|paguei|pagamos|comprei|compramos|despesa|gasto|registr\w+ (?:um |uma )?(?:gasto|despesa))\b/;
const DIVIDA = /\b(?:vence|vencendo|vencimento|a pagar|pagar)\b/;
const GANHO = /^(?:eu )?(?:recebi|recebemos|ganhei|caiu|entrou|registr\w+ (?:uma )?(?:receita|entrada))\b/;
const COMPRAR = /^(?:compr(?:a|ar|e)|coloc\w+|adicion\w+|bot\w+|poe|inclu\w+|falt\w+|acab(?:ou|aram)|precis\w+ (?:de )?comprar|precisamos de)\b/;
const FEITO = /^(?:ja )?(?:conclu\w+|termin(?:ei|amos)|fiz|fizemos|marca\w* .*\bcomo\b|paguei|pagamos|quitei|comprei|tomei|bebi|li|treinei|meditei|feit[oa]|resolvi)\b/;
const DEVE = (par: string | null) => new RegExp(`^(?:eu |nos |a gente )?(?:preciso|precisamos|precisa|tenho que|tenho de|temos que|tem que)\\b|^${PAR(par)} (?:precisa|tem que|tem de|deve|vai)\\b`);
const MARCADO = /^(?:marc\w+|agend\w+|tenho|temos|tem|vou|vamos|novo compromisso|compromisso|cri\w+ (?:um )?compromisso)\b/;
const EVENTO = /\b(?:reuniao|consulta|dentista|medic[oa]|prova|jantar|almoco|aniversario|festa|casamento|batizado|show|cinema|voo|viagem|entrevista|aula|exame|encontro|evento|gravacao|sessao|audiencia|compromisso)\b/;

function uma(texto: string, q: Quem): Pedido | null {
  const s = new Sobra(texto.trim());
  if (!s.p) return null;
  const pede = PEDE.exec(s.p);
  // “Quero ler todo dia” é hábito, não um pedido educado.
  const corte = pede && !/^(?:quero|queria) \w+r\b.*\b(?:todo|toda|todos|todas|por dia)\b/.test(s.p) ? pede[0].length : 0;
  const p = s.p.slice(corte); const o = s.o.slice(corte);
  const feito = (acao: Acao, titulo: string): Pedido => ({ acao, trecho: texto.trim(), titulo });
  if (/^(?:oi+|ola|bom dia|boa tarde|boa noite)(?:[ ,!]+(?:tudo (?:bem|bom)|de novo|[a-z]+))?[\s!?.,]*$|^(?:ajuda|o que voce (?:faz|sabe)(?: fazer)?|como (?:voce )?funciona)[\s!?.,]*$/.test(s.p) || !p.trim()) return feito('ajuda', '');
  if (/^(?:muito )?(?:obrigad[ao]|valeu|brigad[ao])[\s!.,]*$/.test(s.p)) return feito('agradecer', '');
  const semResto = (o2: { passado?: boolean; dinheiro?: boolean } = {}, corta?: RegExp) => { const m = corta?.exec(p); const d = detalhar(m ? o.slice(m[0].length) : o, q, o2); return { d, titulo: arrumar(d.resto) }; };

  for (const [r, acao] of FAZER) {
    if (!r.test(p)) continue;
    if (['nota', 'ideia', 'diario', 'memoria'].includes(acao)) { const m = LIMPA[acao]!.exec(p); return feito(acao, frase(m ? o.slice(m[0].length) : o)); }
    if (acao === 'meta') return feito(acao, tituloDaMeta(o.slice(LIMPA.meta!.exec(p)?.[0].length ?? 0), q));
    if (acao === 'mudar') {
      const m = LIMPA.mudar!.exec(p)!; const resto = o.slice(m[0].length); const corta = plano(resto).search(/(?:^| )(?:para|pra|pras|pro)\b(?!.* (?:para|pra|pras|pro)\b)/);
      return feito('mudar', corta < 0 ? arrumar(detalhar(resto, q).resto) : arrumar(resto.slice(0, corta)));
    }
    return feito(acao, LIMPA[acao] ? semResto({}, LIMPA[acao]).titulo : '');
  }
  if (PERGUNTA.test(p) || PERGUNTA.test(s.p) || /^(?:minha |meu |nossa |nosso )?(?:agenda|tarefas|habitos|metas|lista de compras|faturas?|gastos)\b/.test(p)) { const v = VER.find(([r]) => r.test(p)); return v ? feito(v[1], '') : null; }

  const dinheiro = GASTO.test(p) || GANHO.test(p);
  const { d } = semResto({ passado: dinheiro, dinheiro });
  if (GANHO.test(p)) { const x = semResto({ passado: true, dinheiro: true }, GANHO); return d.valor ? feito('receita', x.titulo || 'Entrada') : null; }
  if (GASTO.test(p) && d.valor) { const x = semResto({ passado: true, dinheiro: true }, GASTO); return feito('despesa', x.titulo); }
  if (new RegExp(`^(?:o |a )?${PAR(q.par)} (?:pagou|gastou|comprou)\\b`).test(p)) { const x = semResto({ passado: true, dinheiro: true }, new RegExp(`^(?:o |a )?${PAR(q.par)} (?:pagou|gastou|comprou)`)); return x.d.valor ? feito('despesa', x.titulo) : null; }
  if (d.valor && DIVIDA.test(p)) return feito('despesa', arrumar(d.resto.replace(/\b(?:preciso|precisamos|tenho que|temos que|pagar|vence|vencimento|vencendo|a conta d[aeo]|conta d[aeo])\b/gi, ' ')));
  if (FEITO.test(p)) return feito('concluir', arrumar(semResto({ passado: true }, FEITO).d.resto.replace(/\bcomo (?:feit[ao]|conclu[ií]d[ao]|pag[ao]|comprad[ao])\b/i, ' ')));
  const porSemana = /\b(?:\d|uma|duas|tres|quatro|cinco|seis) (?:vez|vezes|dias?) (?:por|na) semana\b/.test(p);
  if (/^(?:quero |queria )?(?:comecar a |voltar a )?\w+r\b/.test(p) && (d.repetir || porSemana) && !d.valor) {
    const x = semResto({}, /^(?:quero |queria )?(?:comecar a |voltar a )?/);
    return feito('habito', arrumar(x.titulo.replace(/\b(?:\d|uma|duas|tr[eê]s|quatro|cinco|seis) (?:vez|vezes|dias?) (?:por|na) semana\b/i, ' ')));
  }
  if (DEVE(q.par).test(p)) {
    const x = semResto({}, new RegExp(`^(?:eu |nos |a gente )?(?:preciso|precisamos|precisa|tenho que|tenho de|temos que|tem que)|^${PAR(q.par)} (?:precisa|tem que|tem de|deve|vai)`));
    if (/^(?:preciso|precisamos) (?:de )?comprar\b/.test(p) && !d.dia && !d.hora) return feito('compras', arrumar(x.titulo.replace(/^comprar/i, '')));
    return x.titulo ? feito('tarefa', x.titulo) : null;
  }
  if (COMPRAR.test(p)) {
    if (d.dia || d.hora) return feito('tarefa', semResto().titulo);
    return feito('compras', arrumar(o.replace(/^\S+/, '').replace(/^ (?:de )?comprar\b/i, '').replace(/\b(?:n[ao]|à|a) (?:nossa |minha )?lista(?: de compras| do mercado| da farm[aá]cia)?\b/i, '')));
  }
  if (MARCADO.test(p) || EVENTO.test(p)) {
    const x = semResto({}, /^(?:marc\w+|agend\w+|tenho|temos|tem|vou ao|vou a|vou|vamos|novo compromisso|compromisso|cri\w+ (?:um )?compromisso)\b/);
    if (x.titulo && (d.dia || d.hora || /^(?:marc|agend|novo comp|compr|cri)/.test(p))) return feito('compromisso', x.titulo);
    return null;
  }
  if (d.dia && d.hora && d.resto.trim().split(/\s+/).length <= 6) return feito('compromisso', semResto().titulo);
  return null;
}

/** Lê o que dá para ler com certeza. null: precisa da IA de casa ou de outras palavras. */
export function lerPedido(texto: string, q: Quem): Pedido[] | null {
  const t = texto.trim();
  if (/^(?:querido )?di[aá]rio\b|^(?:anot|nota\b|ideia\b|tive uma ideia)/i.test(t)) { const u = uma(t, q); return u && [u]; }
  const partes = t.split(/(?<=[^\d])[.;!]\s+|\n+|(?<=\?)\s+|,?\s+e (?:tamb[eé]m )?(?=(?:preciso|tenho que|tenho|marca|agenda|cria|compra|comprar|coloca|gastei|paguei|anota|me lembra|apaga|cancela|muda|recebi)\b)/i).filter((x) => x.trim());
  if (partes.length > 4) return null;
  const l = partes.map((x) => uma(x, q));
  return l.length && l.every((x) => x !== null) ? l as Pedido[] : null;
}
