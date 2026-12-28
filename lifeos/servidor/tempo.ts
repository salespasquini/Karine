import { diaDaSemana, diaExiste, inicioDaSemana, primeiroDoMes, somarDias, somarMeses, type Dia } from '@/domain/calendario';

/** Sem acento e em minúsculas, mas com o mesmo comprimento: a posição achada aqui vale no texto original. */
export const plano = (s: string): string => Array.from(s.normalize('NFC'), (x) => { const y = x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return y.length === x.length ? y : x; }).join('');

/** Texto que vai perdendo as partes já entendidas; o que sobra vira o título. */
export class Sobra {
  o: string; p: string;
  constructor(texto: string) { this.o = texto.normalize('NFC'); this.p = plano(this.o); }
  tira(r: RegExp): RegExpExecArray | null {
    const m = r.exec(this.p);
    if (!m) return null;
    const vazio = ' '.repeat(m[0].length);
    this.o = this.o.slice(0, m.index) + vazio + this.o.slice(m.index + m[0].length);
    this.p = this.p.slice(0, m.index) + vazio + this.p.slice(m.index + m[0].length);
    return m;
  }
}

export type Repetir = { frequencia: 'dia' | 'semana' | 'mes' | 'ano'; intervalo: number; dias: number[]; ate: null };
export type Tempo = { dia: Dia | null; hora: string | null; fim: string | null; repetir: Repetir | null; periodo: { de: Dia; ate: Dia } | null; mes: string | null };

const SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15 };
const N = `\\d{1,3}|${Object.keys(NUMEROS).join('|')}`;
const num = (s: string): number => NUMEROS[s] ?? Number(s);
const S = `(?:${SEMANA.join('|')})`;
const dois = (n: number) => String(n).padStart(2, '0');

function hora(h: string, m: string | undefined, meia: string | undefined, parte: string | undefined): string | null {
  let n = num(h);
  const min = m ? Number(m) : meia ? 30 : 0;
  if (parte && /tarde|noite/.test(parte) && n < 12) n += 12;
  if (parte && /noite|madrugada|manha/.test(parte) && n === 12) n = 0;
  if (n === 24) n = 0;
  return n > 23 || min > 59 ? null : `${dois(n)}:${dois(min)}`;
}
const PARTE = '(?: ?(?:da|de) (manha|tarde|noite|madrugada))?';
const H = `(\\d{1,2}|${Object.keys(NUMEROS).join('|')})(?:(?: ?h ?| ?: ?)(\\d{2})\\b| ?(?:hrs?|hs|horas?|h)\\b)?(?: (e meia))?`;

/** `passado`: “sexta” em “gastei sexta” é a que já foi. Em caso de dúvida devolve null, e a assistente pergunta. */
export function lerTempo(s: Sobra, hoje: Dia, passado = false): Tempo {
  const t: Tempo = { dia: null, hora: null, fim: null, repetir: null, periodo: null, mes: null };
  const semana = (d: number, frase = ''): Dia => {
    const falta = (d - diaDaSemana(hoje) + 7) % 7;
    return passado || /passad/.test(frase) ? somarDias(hoje, falta === 0 ? -7 : falta - 7) : somarDias(hoje, falta || 7);
  };
  const doMes = (d: number, m = primeiroDoMes(hoje)): Dia | null => { const x = `${m.slice(0, 8)}${dois(d)}`; return diaExiste(x) ? x : null; };
  const proximoDia = (d: number): Dia | null => {
    if (d < 1 || d > 31) return null;
    for (let i = 0; i < 4; i++) { const x = doMes(d, somarMeses(primeiroDoMes(hoje), passado ? -i : i)); if (x && (passado ? x <= hoje : x >= hoje)) return x; }
    return null;
  };
  let m: RegExpExecArray | null;

  // ----- repetição -----
  const rep = (frequencia: Repetir['frequencia'], dias: number[] = [], intervalo = 1) => { t.repetir = { frequencia, intervalo, dias, ate: null }; };
  const dias = (x: string) => [...new Set([...x.matchAll(new RegExp(S, 'g'))].map((y) => SEMANA.indexOf(y[0])))].sort();
  if ((m = s.tira(/\btod[oa]s? (?:os )?dias? (\d{1,2})\b/))) { rep('mes'); t.dia = proximoDia(Number(m[1])); }
  else if ((m = s.tira(/\b(?:de )?segunda a sexta(?:-feira| feira)?\b|\b(?:todos os |nos |em )?dias uteis\b/))) rep('semana', [1, 2, 3, 4, 5]);
  else if ((m = s.tira(new RegExp(`\\b(?:tod[oa]s?(?: [ao]s)?|[an]?[ao]s) ${S}s?(?:-feiras?| feiras?)?(?:(?:,| e)(?: [ao]s?)? ${S}s?(?:-feiras?| feiras?)?)*`))) && (/^tod/.test(m[0]) || /(segunda|terca|quarta|quinta|sexta|sabado|domingo)s/.test(m[0]))) rep('semana', dias(m[0]));
  else if (s.tira(/\btod[oa] (manha|tarde|noite)\b|\btodos os dias\b|\btodo (?:santo )?dia\b|\bdiariamente\b|\bpor dia\b/)) rep('dia');
  else if (s.tira(/\btoda semana\b|\btodas as semanas\b|\bsemanalmente\b/)) rep('semana');
  else if (s.tira(/\btodo mes\b|\btodos os meses\b|\bmensalmente\b|\bpor mes\b/)) rep('mes');
  else if (s.tira(/\btodo ano\b|\btodos os anos\b|\banualmente\b/)) rep('ano');
  else if ((m = s.tira(new RegExp(`\\ba cada (${N}) (dia|semana|mes|ano)(?:s|es)?\\b`)))) rep(m[2] as Repetir['frequencia'], [], num(m[1]!));

  // ----- horas -----
  if ((m = s.tira(new RegExp(`\\b(?:das|de) ${H}${PARTE} (?:as|ate as|ate|a) ${H}${PARTE}`)))) {
    t.fim = hora(m[5]!, m[6], m[7], m[8]); t.hora = hora(m[1]!, m[2], m[3], m[4] ?? (m[8] && num(m[1]!) < 12 && num(m[1]!) <= num(m[5]!) ? m[8] : undefined));
  } else if ((m = s.tira(/\b(?:ao |a |as |de |no )?(meio[- ]dia|meia[- ]noite)( e meia)?\b/))) t.hora = `${m[1]!.startsWith('meio') ? '12' : '00'}:${m[2] ? '30' : '00'}`;
  else if ((m = s.tira(new RegExp(`\\b(?:a partir das|ate as|p(?:a)?ras|para as|la pelas|pelas|as|a(?= uma\\b)) ${H}${PARTE}(?![\\d/])`)))
    || (m = s.tira(/\b(\d{1,2})(?: ?: ?| ?h ?)(\d{2})\b()(?: ?(?:da|de) (manha|tarde|noite|madrugada))?/))
    || (m = s.tira(new RegExp(`(?<!por )(?<!durante )\\b(\\d{1,2}) ?(?:h|hs|hrs|horas)\\b()( e meia)?${PARTE}(?! de | por )`)))
    || (m = s.tira(new RegExp(`\\b(\\d{1,2}|${Object.keys(NUMEROS).join('|')})()( e meia)? da (manha|tarde|noite|madrugada)\\b`)))) t.hora = hora(m[1]!, m[2] || undefined, m[3] || undefined, m[4]);

  // ----- datas -----
  if (s.tira(/\b(?:para |pra )?depois de amanha\b/)) t.dia = somarDias(hoje, 2);
  else if (s.tira(/\b(?:para |pra )?amanha\b/)) t.dia = somarDias(hoje, 1);
  else if (s.tira(/\banteontem\b/)) t.dia = somarDias(hoje, -2);
  else if (s.tira(/\bontem\b/)) t.dia = somarDias(hoje, -1);
  else if ((m = s.tira(new RegExp(`\\b(?:daqui a|daqui|em) (${N}) (dia|semana|mes)(?:s|es)?\\b`)))) t.dia = m[2] === 'mes' ? somarMeses(hoje, num(m[1]!)) : somarDias(hoje, num(m[1]!) * (m[2] === 'semana' ? 7 : 1));
  else if ((m = s.tira(new RegExp(`\\b(?:(?:n?o|para o|pro|ate o|ate) )?(?:dia )?(\\d{1,2})(?:o|º)? de (${MESES.join('|')})(?: de (\\d{4}))?\\b`))) || (m = s.tira(/\b(?:(?:n?o|para o|pro|ate o|ate|em) )?(?:dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/))) {
    const mm = MESES.includes(m[2]!) ? MESES.indexOf(m[2]!) + 1 : Number(m[2]);
    const monta = (a: number): Dia | null => { const x = `${a}-${dois(mm)}-${dois(Number(m![1]))}`; return diaExiste(x) ? x : null; };
    const ano = Number(hoje.slice(0, 4));
    const x = m[3] ? monta(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : monta(ano);
    t.dia = m[3] || !x ? x : !passado && x < hoje ? monta(ano + 1) : passado && x > hoje ? monta(ano - 1) : x;
  } else if (!t.dia && (m = s.tira(/\b(?:(?:n?o|para o|pro|ate o|ate) )?dia (\d{1,2})(?:o|º)?\b/))) t.dia = proximoDia(Number(m[1]));
  else if (!t.repetir && (m = s.tira(new RegExp(`\\b(?:(?:ate|para|pra|pro|n|nest|ness|est|ess|proxim|d)?(?:a|o|e)? ?)(?:proxim[ao] )?(${S})(?:-feira| feira)?( que vem| passad[ao])?\\b(?! via\\b| vez\\b| parte\\b)`)))) t.dia = semana(SEMANA.indexOf(m[1]!), m[2]);

  const ini = inicioDaSemana(hoje);
  if (s.tira(/\b(?:(?:n?a|para a|pra) )?(?:semana que vem|proxima semana)\b/)) { if (t.dia && t.dia < somarDias(ini, 7)) t.dia = somarDias(t.dia, 7); t.periodo = { de: somarDias(ini, 7), ate: somarDias(ini, 13) }; }
  else if (s.tira(/\b(?:n?a )?semana passada\b/)) t.periodo = { de: somarDias(ini, -7), ate: somarDias(ini, -1) };
  else if (s.tira(/\b(?:n?(?:est|ess)a semana|(?:n|d)?a semana)\b/)) t.periodo = { de: ini, ate: somarDias(ini, 6) };
  else if (s.tira(/\b(?:n?(?:est|ess)e |n?o |proximo )?(?:fim de semana|fds|final de semana)\b/)) { const sab = diaDaSemana(hoje) === 0 ? somarDias(hoje, -1) : somarDias(ini, 6); t.periodo = { de: sab, ate: somarDias(sab, 1) }; }
  else if (s.tira(/\b(?:(?:n?o) )?(?:mes que vem|proximo mes)\b/)) t.mes = somarMeses(primeiroDoMes(hoje), 1).slice(0, 7);
  else if (s.tira(/\b(?:n?o )?mes passado\b/)) t.mes = somarMeses(primeiroDoMes(hoje), -1).slice(0, 7);
  else if (s.tira(/\b(?:(?:n?(?:est|ess)|d?est|d?ess)e mes|(?:n|d)?o mes)\b/)) t.mes = hoje.slice(0, 7);
  else if ((m = s.tira(new RegExp(`\\b(?:em|de|ate) (${MESES.join('|')})(?: de (\\d{4}))?\\b`)))) {
    const i = MESES.indexOf(m[1]!) + 1; const ano = Number(hoje.slice(0, 4)); const este = Number(hoje.slice(5, 7));
    t.mes = `${m[2] ?? (passado && i > este ? ano - 1 : !passado && i < este ? ano + 1 : ano)}-${dois(i)}`;
  }
  // “hoje” por último: em “hoje à noite” e “de hoje até sexta” o outro dado manda.
  if (s.tira(/\b(?:de |para |pra |no dia de )?hoje\b/) && !t.dia) t.dia = hoje;
  s.tira(/\b(?:de|da|a|pela|cedo de) (?:manha|tarde|noite)\b|\bcedo\b/);
  return t;
}

/** Valores em reais como foram ditos. Número solto só conta quando `solto`. */
export function lerValor(s: Sobra, solto: boolean): string | null {
  const V = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:,\\d{1,2})?)';
  let m = s.tira(new RegExp(`\\b${V} mil(?: reais)?\\b`));
  if (m) { const [a, b = ''] = m[1]!.replace(/\./g, '').split(','); return String(Number(a) * 1000 + Number(b.padEnd(3, '0').slice(0, 3))); }
  m = s.tira(new RegExp(`(?:\\b(?:de|por|deu|custou|foi|foram|valor de) )?r\\$ ?${V}`)) ?? s.tira(new RegExp(`\\b(?:(?:de|por|deu|custou|foi|foram) )?${V} (?:reais|real|conto|contos|pila)(?: e (\\d{1,2}) centavos)?\\b`));
  if (m) return m[2] ? `${m[1]},${m[2]!.padStart(2, '0')}` : m[1]!;
  if (!solto) return null;
  m = s.tira(new RegExp(`(?<![\\d/:,.])\\b(?:(?:de|por|deu|custou|foi|foram) )?${V}\\b(?![\\d/:]|[.,]\\d| ?(?:x|h|vezes|hs|horas?|min|minutos|dias?|kg|litros?|unidades?|copos?)\\b)`));
  return m ? m[1]! : null;
}
