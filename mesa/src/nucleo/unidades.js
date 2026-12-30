import { PRODUTOS } from './catalogo.js';
/** Tudo vira grama (1 ml ≈ 1 g) para comparar o que há com o que a receita pede. null = não dá para comparar. */
export function emGramas(quantidade, unidade, k) {
  const p = PRODUTOS[k]; if (quantidade === null || quantidade === undefined) return null;
  const q = Number(quantidade);
  switch (unidade) {
    case 'g': case 'ml': return q;
    case 'kg': case 'L': return q * 1000;
    case 'un': return p?.gUn ? q * p.gUn : p && !p.porPeso ? q * p.emb : null;
    case 'fatia': return p?.gFatia ? q * p.gFatia : p?.gUn ? q * p.gUn : null;
    case 'bandeja': return k === 'ovo' ? null : p ? (p.porPeso ? null : q * p.emb) : null;
    default: return p ? (p.porPeso ? null : q * p.emb) : null;
  }
}
/** O caminho de volta, para sugerir quanto dar baixa. */
export function deGramas(g, unidade, k) {
  const um = emGramas(1, unidade, k); if (!um) return null;
  const q = g / um; return unidade === 'g' || unidade === 'ml' ? Math.round(q) : unidade === 'kg' || unidade === 'L' ? Math.round(q * 100) / 100 : Math.max(Math.round(q * 4) / 4, 0.25);
}
export const passo = (unidade, quantidade) => (unidade === 'g' || unidade === 'ml' ? (quantidade > 100 ? 100 : 50) : unidade === 'kg' || unidade === 'L' ? 0.5 : 1);
export const numeroBr = (n) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(n);
const PLURAL = { pacote: 'pacotes', caixa: 'caixas', lata: 'latas', pote: 'potes', garrafa: 'garrafas', 'maço': 'maços', bandeja: 'bandejas', fatia: 'fatias' };
export const medida = (q, u) => (q === null || q === undefined ? '' : `${numeroBr(q)} ${q > 1 ? PLURAL[u] ?? u : u}`);
export const reais = (centavos) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: centavos % 100 && centavos < 10000 ? 2 : 0 }).format(centavos / 100);
