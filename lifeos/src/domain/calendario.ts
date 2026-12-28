/** Dia do calendário, sem hora nem fuso: “2027-01-31”. Ordena como texto. */
export type Dia = string;

const numero = (d: Dia) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86_400_000;
const texto = (n: number): Dia => new Date(n * 86_400_000).toISOString().slice(0, 10);

export const somarDias = (d: Dia, n: number): Dia => texto(numero(d) + n);
export const diasEntre = (a: Dia, b: Dia): number => numero(b) - numero(a);
/** 0 = domingo. */
export const diaDaSemana = (d: Dia): number => (((numero(d) + 4) % 7) + 7) % 7;
export const inicioDaSemana = (d: Dia): Dia => somarDias(d, -diaDaSemana(d));
export const primeiroDoMes = (d: Dia): Dia => `${d.slice(0, 8)}01`;
export function diaExiste(d: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(numero(d)) && texto(numero(d)) === d;
}
/** Mesmo número de dia em outro mês; se não existir, o último dia dele. */
export function somarMeses(d: Dia, n: number): Dia {
  const total = +d.slice(0, 4) * 12 + (+d.slice(5, 7) - 1) + n;
  const mes = `${String(Math.floor(total / 12)).padStart(4, '0')}-${String((total % 12) + 1).padStart(2, '0')}`;
  const ultimo = new Date(Date.UTC(Math.floor(total / 12), (total % 12) + 1, 0)).getUTCDate();
  return `${mes}-${String(Math.min(+d.slice(8, 10), ultimo)).padStart(2, '0')}`;
}
/** Semanas completas, de domingo a sábado, que cobrem o mês. */
export function gradeDoMes(d: Dia): Dia[][] {
  const mes = d.slice(0, 7);
  const semanas: Dia[][] = [];
  for (let s = inicioDaSemana(primeiroDoMes(d)); s.slice(0, 7) <= mes; s = somarDias(s, 7)) {
    semanas.push(Array.from({ length: 7 }, (_, i) => somarDias(s, i)));
  }
  return semanas;
}

const formatos = new Map<string, Intl.DateTimeFormat>();
function relogio(fuso: string) {
  let f = formatos.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
    formatos.set(fuso, f);
  }
  return f;
}
/** Dia e hora que o relógio marca naquele fuso. */
export function noFuso(instante: Date | string, fuso: string): { dia: Dia; hora: string } {
  const p = Object.fromEntries(relogio(fuso).formatToParts(new Date(instante)).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}
/** Instante em que o relógio daquele fuso marca dia e hora. Aceita mudanças de horário de verão. */
export function instante(dia: Dia, hora: string, fuso: string): Date {
  const alvo = Date.parse(`${dia}T${hora.slice(0, 5)}:00Z`);
  const lido = (t: number) => { const l = noFuso(new Date(t), fuso); return Date.parse(`${l.dia}T${l.hora}:00Z`); };
  let t = alvo - (lido(alvo) - alvo);
  t -= lido(t) - alvo;
  return new Date(t);
}

const semana = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeDoDia = (n: number): string => semana[n] ?? '';
export const nomeDoMes = (d: Dia): string => meses[+d.slice(5, 7) - 1] ?? '';
export const tituloDoMes = (d: Dia): string => `${nomeDoMes(d).charAt(0).toUpperCase()}${nomeDoMes(d).slice(1)} de ${d.slice(0, 4)}`;
/** “Hoje”, “Amanhã”, “Ontem” ou “Sexta-feira, 8 de janeiro”. */
export function tituloDoDia(d: Dia, hoje: Dia): string {
  const n = diasEntre(hoje, d);
  if (n === 0) return 'Hoje';
  if (n === 1) return 'Amanhã';
  if (n === -1) return 'Ontem';
  const s = nomeDoDia(diaDaSemana(d));
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}, ${+d.slice(8, 10)} de ${nomeDoMes(d)}${d.slice(0, 4) === hoje.slice(0, 4) ? '' : ` de ${d.slice(0, 4)}`}`;
}
/** Versão para linhas de lista: “Hoje”, “seg, 11 jan”; com o ano só quando está longe. */
export function diaCurto(d: Dia, hoje: Dia): string {
  const n = diasEntre(hoje, d);
  if (Math.abs(n) <= 1) return tituloDoDia(d, hoje);
  return `${nomeDoDia(diaDaSemana(d)).slice(0, 3)}, ${+d.slice(8, 10)} ${nomeDoMes(d).slice(0, 3)}${Math.abs(n) > 300 ? ` ${d.slice(0, 4)}` : ''}`;
}
