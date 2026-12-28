/** Uma lista é texto comum, uma linha por item, com “[x] ” no que já foi. Continua legível na exportação. */
export type ItemDeLista = { texto: string; feito: boolean };
export const lerLista = (corpo: string): ItemDeLista[] =>
  corpo.split('\n').filter((l) => l.trim()).map((l) => ({ texto: l.replace(/^\[[x ]\] ?/, ''), feito: l.startsWith('[x]') }));
export const escreverLista = (itens: readonly ItemDeLista[]): string => itens.map((i) => `[${i.feito ? 'x' : ' '}] ${i.texto}`).join('\n');

const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Busca sem ligar para acentos; todas as palavras precisam aparecer. */
export function combina(n: { title: string | null; body: string; tags: readonly string[] }, busca: string): boolean {
  const texto = simples(`${n.title ?? ''} ${n.body} ${n.tags.join(' ')}`);
  return simples(busca).split(/\s+/).filter(Boolean).every((p) => texto.includes(p));
}

export const HUMORES = [{ v: 'otimo', nome: 'Ótimo' }, { v: 'bom', nome: 'Bom' }, { v: 'neutro', nome: 'Neutro' }, { v: 'cansado', nome: 'Cansado' }, { v: 'dificil', nome: 'Difícil' }] as const;
