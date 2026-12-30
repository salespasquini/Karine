import { PRODUTOS } from './catalogo.js';
export const limpo = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-–_/]/g, ' ').replace(/[^a-z0-9%½¼¾⅓,. ]/g, ' ').replace(/\s+/g, ' ').trim();
// "tomates" e "tomate", "pães" e "pão", "limões" e "limão" contam como a mesma palavra.
const singular = (p) => (p.length < 4 ? p : p.replace(/(oes|aes)$/, 'ao').replace(/([rz])es$/, '$1').replace(/([^s])s$/, '$1'));
export const raiz = (s) => limpo(s).replace(/[,.]/g, ' ').split(' ').filter(Boolean).map(singular).join(' ');

const INDICE = Object.values(PRODUTOS).flatMap((p) => [p.nome, ...p.outros].map((n) => [` ${raiz(n)} `, p.k])).sort((a, b) => b[0].length - a[0].length);
const memo = new Map();
/** Chave do catálogo para um nome escrito por gente. Vence o nome mais longo: "creme de leite" antes de "leite". */
export function reconhecer(nome) {
  const r = raiz(nome);
  if (!memo.has(r)) memo.set(r, INDICE.find(([n]) => ` ${r} `.includes(n))?.[1] ?? null);
  return memo.get(r);
}
export const mesmoNome = (a, b) => raiz(a) === raiz(b);

const PALAVRAS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12, meio: 0.5, meia: 0.5, 'uma duzia': 12, 'meia duzia': 6, duzia: 12 };
const FRACOES = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3 };
const UN = [['kg', /^(?:kgs?|kilos?|quilos?)$/], ['g', /^(?:g|gr|grs|gramas?)$/], ['ml', /^(?:ml|mls)$/], ['L', /^(?:l|lts?|litros?)$/], ['pacote', /^(?:pacotes?|pcts?|saquinhos?|sacos?|saches?)$/], ['caixa', /^(?:caixas?|caixinhas?|cx)$/], ['lata', /^(?:latas?|latinhas?)$/],
  ['pote', /^(?:potes?|copos?|vidros?)$/], ['garrafa', /^(?:garrafas?)$/], ['maço', /^(?:macos?)$/], ['bandeja', /^(?:bandejas?|cartelas?)$/], ['fatia', /^(?:fatias?)$/], ['un', /^(?:un|und|unids?|unidades?|pecas?|pes?|cabecas?)$/]];
const numero = (t) => { if (PALAVRAS[t] !== undefined) return PALAVRAS[t]; const f = /^(\d+)?([½¼¾⅓])$/.exec(t); if (f) return (Number(f[1]) || 0) + FRACOES[f[2]]; const d = /^(\d+)\/(\d+)$/.exec(t); if (d && Number(d[2])) return d[1] / d[2]; return /^\d+(?:[.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : null; };
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Lê um pedaço: "2 kg de peito de frango", "arroz", "12 ovos", "meio quilo de carne". */
function pedaco(texto) {
  const bruto = texto.trim().replace(/(\d)([a-zA-Z]+)\b/g, '$1 $2').split(/\s+/); const ch = bruto.map((p) => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.,;!]+$/, ''));
  let i = 0, quantidade = null, unidade = null;
  if (PALAVRAS[`${ch[0]} ${ch[1]}`]) { quantidade = PALAVRAS[`${ch[0]} ${ch[1]}`]; i = 2; } else if (numero(ch[0]) !== null) { quantidade = numero(ch[0]); i = 1; if (ch[1] === 'duzias' || ch[1] === 'duzia') { quantidade *= 12; i = 2; } }
  const lerUnidade = () => { const u = UN.find(([, r]) => r.test(ch[i] ?? '')); if (u && i < ch.length - 1) { unidade = u[0]; i++; return true; } return false; };
  if (quantidade !== null || /^(?:pacote|caixa|lata|pote|garrafa|maco|bandeja|quilo|litro)$/.test(ch[0])) { if (lerUnidade() && quantidade === null) quantidade = 1; }
  if (/^(?:de|do|da)$/.test(ch[i] ?? '') && i > 0) i++;
  let nome = bruto.slice(i).join(' ').replace(/[.,;!]+$/, '').replace(/^(?:o|a|os|as|mais)\s+/i, '');
  // "1 pacote de 500 g de macarrão": vale o peso total.
  const peso = /^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|litros?)\s+(?:de\s+)?(.+)$/i.exec(nome);
  if (peso && quantidade !== null) { const m = Number(peso[1].replace(',', '.')); unidade = UN.find(([, r]) => r.test(peso[2].toLowerCase()))[0]; quantidade = Math.round(quantidade * m * 1000) / 1000; nome = peso[3]; }
  if (!nome || !/[a-zà-ú]/i.test(nome)) return null;
  const k = reconhecer(nome), p = PRODUTOS[k];
  if (quantidade !== null && !unidade) unidade = p && (!p.gUn || p.gUn === p.emb) && !p.porPeso && !['kg', 'g', 'L'].includes(p.unidade) ? p.unidade : 'un';
  // Sem "s" no nome guardado: "12 ovos" → "Ovos"; nomes que só existem no singular vêm do catálogo.
  const nomeBonito = p && [p.nome, ...p.outros].some((n) => raiz(n) === raiz(nome)) && raiz(p.nome) === raiz(nome) ? p.nome : capital(nome);
  return { nome: nomeBonito, quantidade, unidade: unidade ?? p?.unidade ?? 'un', categoria: p?.categoria ?? 'outros', local: p?.local ?? 'despensa', k };
}
/** "Comprei 2 kg de peito de frango, 1 pacote de arroz e 12 ovos." → itens para a pessoa conferir. Nada é salvo aqui. */
export function interpretar(frase) {
  const t = String(frase).replace(/(\d),(\d)/g, '$1.$2').replace(/(\d+)\s*(kg|quilos?|kilos?|l|litros?)\s+e\s+mei[oa]\b/gi, '$1.5 $2').replace(/^\s*(?:hoje\s+)?(?:eu\s+|a gente\s+|n[oó]s\s+)?(?:comprei|compramos|comprou|trouxe|trouxemos|peguei|pegamos|chegou|chegaram|tem|temos|tenho|adiciona(?:r)?|coloca(?:r)?|p[oõ]e)\b[:\s]*/i, '');
  return t.split(/\s*(?:[,;\n+]|\be\b(?!\s+meio\b))\s*/i).reduce((l, p) => {
    if (!p.trim()) return l;
    // "coxa e sobrecoxa", "presunto e queijo": só separa quando o pedaço faz sentido sozinho.
    const x = pedaco(p); if (x) l.push(x); return l;
  }, []);
}
