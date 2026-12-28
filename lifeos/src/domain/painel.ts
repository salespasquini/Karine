import type { Area } from '@/services/registros';

export const CARTOES = {
  minha: { atalhos: 'Atalhos', proximo: 'Próximo compromisso', dia: 'Resumo do dia', tarefas: 'Tarefas pendentes', contas: 'Próximas contas', habitos: 'Hábitos de hoje', metas: 'Progresso das metas', estudos: 'Provas e entregas', casal: 'Atividades do casal', anotacoes: 'Minhas anotações' },
  nossa: { compromissos: 'Compromissos do casal', tarefas: 'Tarefas compartilhadas', contas: 'Contas da casa', compras: 'Compras pendentes', viagens: 'Próximas viagens', pets: 'Cuidados dos pets', metas: 'Metas do casal', pessoas: 'Pendências de cada um', anotacoes: 'Nossas anotações', atividade: 'Atividade recente' },
} as const;
export type Cartoes = Partial<Record<Area, string[]>>;

/** Cartões visíveis, na ordem escolhida. Sem escolha salva, todos na ordem padrão. */
export function cartoesDe(area: Area, salvo: unknown): string[] {
  const validos = Object.keys(CARTOES[area]);
  const lista: unknown = salvo && typeof salvo === 'object' && !Array.isArray(salvo) ? (salvo as Cartoes)[area] : undefined;
  return Array.isArray(lista) ? [...new Set(lista)].filter((x): x is string => validos.includes(x)) : validos;
}
export const nomeDoCartao = (area: Area, id: string): string => (CARTOES[area] as Record<string, string>)[id] ?? id;

export function mover(lista: readonly string[], id: string, passo: -1 | 1): string[] {
  const i = lista.indexOf(id);
  const j = i + passo;
  if (i < 0 || j < 0 || j >= lista.length) return [...lista];
  const nova = [...lista];
  [nova[i], nova[j]] = [nova[j]!, nova[i]!];
  return nova;
}
