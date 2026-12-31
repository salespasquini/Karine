import { PRODUTOS } from './catalogo.js';
export const limpo = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-–_/]/g, ' ').replace(/[^a-z0-9%½¼¾⅓,. ]/g, ' ').replace(/\s+/g, ' ').trim();
// "tomates" e "tomate", "pães" e "pão", "limões" e "limão" contam como a mesma palavra.
const singular = (p) => (p.length < 4 ? p : p.replace(/(oes|aes)$/, 'ao').replace(/eses$/, 'es').replace(/([rz])es$/, '$1').replace(/([^s])s$/, '$1'));
export const raiz = (s) => limpo(s).replace(/[,.]/g, ' ').split(' ').filter(Boolean).map(singular).join(' ');

const INDICE = Object.values(PRODUTOS).flatMap((p) => [p.nome, ...p.outros].map((n) => [` ${raiz(n)} `, p.k])).sort((a, b) => b[0].length - a[0].length);
// O que pode sobrar em volta do nome sem mudar o alimento: corte, preparo, tamanho, embalagem e marca. Qualquer outra palavra ("ao leite", "de dendê", "japonês") pode ser outro alimento.
const conjunto = (t) => new Set(t.split(/\s+/).map(singular));
const NEUTRAS = conjunto(`de do da dos das em e com sem a o as os no na um uma ao
  picado picada picadinho picadinha ralado ralada fatiado fatiada fatia cortado cortada cubo cubinho tira tirinha rodela lamina gomo pedaco pedacinho petala palito lasca buque folha ramo raminho dente cabeca file bife posta peca unidade meia lua fino fina finamente grosso grossa
  cozido cozida assado assada grelhado grelhada frito frita refogado refogada torrado torrada derretido derretida batido batida amassado amassada espremido espremida triturado triturada desfiado desfiada descascado descascada lavado lavada higienizado higienizada limpo limpa escorrido escorrida peneirado peneirada dessalgado dessalgada hidratado hidratada congelado congelada resfriado resfriada quebrado quebrada aberto aberta marinado marinada temperado temperada
  gelado gelada quente morno morna temperatura ambiente maduro madura bem mal pouco muito inteiro inteira pequeno pequena medio media grande mini pele osso semente casca caroco talo gordura cerca aproximadamente
  tradicional tradicionais dissolvido dissolvida hora ate cm alto alta ja pre organico organica light zero lactose premium especial selecionado selecionada nacional importado importada caseiro caseira natural puro pura tipo comum normal bandeja pacote kg g ml l litro quilo grama
  camil kicaldo uniao guarani caravela nestle piracanjuba italac parmalat elege tirol itambe danone batavo vigor president aviacao sadia perdigao seara aurora swift friboi heinz hellmann fugini predilecta pomarola barilla renata adria petybon isabela gallo andorinha borge liza soya kitano yoki maggi knorr royal garoto lacta hershey pilao melitta wickbold pullman bauducco visconti plusvita panco tirolez polenghi scala sakura kikkoman cisne castelo bonduelle hemmer mccain tio joao dona benta qualita taeq carrefour`);
// "Fresco" e "moído" não mudam uma verdura; num queijo, num creme ou numa carne, mudam.
const POR_CATEGORIA = { hortifruti: conjunto('fresco fresca'), carnes: conjunto('fresco fresca'), despensa: conjunto('moido moida') }, EM_GRAO = new Set(['cafe', 'pimenta']);
// Em conserva não é o fresco, mesmo ficando na mesma categoria.
const EM_CONSERVA = new Set(['palmito', 'champignon_conserva', 'cebola_conserva', 'pimenta_biquinho']);
const memo = new Map();
/** Chave do catálogo para um nome escrito por gente. O nome conhecido tem de explicar o texto todo: na dúvida, não reconhece. */
export function reconhecer(nome) {
  const r = raiz(nome);
  if (!memo.has(r)) memo.set(r, INDICE.find(([n, k]) => {
    const i = ` ${r} `.indexOf(n); if (i < 0) return false; const extra = EM_CONSERVA.has(k) ? null : POR_CATEGORIA[PRODUTOS[k].categoria];
    return `${` ${r} `.slice(0, i)} ${` ${r} `.slice(i + n.length)}`.split(' ').every((p) => !p || /^[\d½¼¾⅓]+(?:%|kg|g|ml|l)?$/.test(p) || NEUTRAS.has(p) || (p === 'grao' ? EM_GRAO.has(k) : extra?.has(p)));
  })?.[1] ?? null);
  return memo.get(r);
}
/** A mesma conta para tudo o que é guardado: chave do catálogo ou, fora dele, o próprio nome. */
export const chaveDe = (nome) => reconhecer(nome) ?? (raiz(nome).slice(0, 80) || 'item');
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
