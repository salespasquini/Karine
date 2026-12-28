import { somarMeses, primeiroDoMes, type Dia } from './calendario';

/** Dinheiro é sempre um inteiro de centavos. Nada aqui passa por número com vírgula. */
export function reais(centavos: number): string {
  const c = Math.abs(centavos);
  const inteiro = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${centavos < 0 ? '−' : ''}R$ ${inteiro},${String(c % 100).padStart(2, '0')}`;
}
/** Digitação como em app de banco: os números entram pela direita, já em centavos. */
export const lerCentavos = (texto: string): number => Number(texto.replace(/\D/g, '').slice(0, 13));

/** Parcelas que somam exatamente o total. A sobra vai para as primeiras, como no banco. */
export const parcelas = (total: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => Math.floor(total / n) + (i < total % n ? 1 : 0));

/** Parte de quem tem `bps` (10000 = 100%), arredondada ao centavo; o outro fica com o resto. */
export const parteDe = (total: number, bps: number): number => Number((BigInt(total) * BigInt(bps) + 5000n) / 10000n);

const noMes = (mes: Dia, dia: number): Dia => {
  const ultimo = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate();
  return `${mes.slice(0, 8)}${String(Math.min(dia, ultimo)).padStart(2, '0')}`;
};
/** Mesma conta do banco (app_private.invoice_month), para mostrar antes de salvar. */
export function faturaDe(compra: Dia, fecha: number, vence: number, deslocar = 0): { mes: Dia; fechaEm: Dia; venceEm: Dia } {
  const m = primeiroDoMes(compra);
  const vira = vence <= fecha ? 1 : 0;
  const mes = somarMeses(m, (compra >= noMes(m, fecha) ? 1 : 0) + vira + deslocar);
  return { mes, fechaEm: noMes(somarMeses(mes, -vira), fecha), venceEm: noMes(mes, vence) };
}

export type SituacaoFatura = 'aberta' | 'fechada' | 'atrasada' | 'paga';
export function situacaoFatura(f: { closes_on: Dia; due_on: Dia; total_cents: number; paid_cents: number }, hoje: Dia): SituacaoFatura {
  if (hoje < f.closes_on) return 'aberta';
  if (f.paid_cents >= f.total_cents) return 'paga';
  return hoje > f.due_on ? 'atrasada' : 'fechada';
}

export const CATEGORIAS = {
  expense: ['Mercado', 'Moradia', 'Contas da casa', 'Transporte', 'Saúde', 'Restaurante', 'Lazer', 'Pets', 'Estudos', 'Roupas', 'Assinaturas', 'Viagem', 'Outros'],
  income: ['Salário', 'Renda extra', 'Reembolso', 'Outras entradas'],
} as const;

/** Lê um valor escrito por alguém: “180”, “1.234,56”, “R$ 89,9”. Devolve centavos, ou null se houver dúvida. */
export function centavosDe(texto: string): number | null {
  const t = texto.replace(/R\$|\s/g, '');
  const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(t) ?? /^(\d+)\.(\d{1,2})$/.exec(t);
  if (!m) return null;
  const inteiro = m[1]!.replace(/\./g, '');
  return inteiro.length > 11 ? null : Number(inteiro) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}
