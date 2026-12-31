// Lê os ingredientes de uma receita escrita por gente, para comparar com o estoque. Quem escreve vê na tela o que foi entendido.
import { PRODUTOS, SECOS } from './catalogo.js';
import { raiz, reconhecer } from './texto.js';

/** Alimento fora do catálogo: comparado pelo nome, sem peso nem preço. */
export const foraDoCatalogo = (nome) => `~${raiz(nome).slice(0, 79)}`;
export const ehFora = (k) => k.startsWith('~');

const PALAVRAS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, 'três': 3, quatro: 4, cinco: 5, seis: 6, meio: 0.5, meia: 0.5 }, FRACOES = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const UM = '(?:\\d+\\s*/\\s*\\d+|\\d+(?:[.,]\\d+)?|[½¼¾⅓⅔]|(?:uma?|dois|duas|tr[eê]s|quatro|cinco|seis|mei[oa])(?![a-zà-ú]))';
const QUANTO = new RegExp(`^(${UM})(?:\\s*(?:e\\s+)?([½¼¾⅓⅔]|\\d\\s*/\\s*\\d)|(?:\\s*(?:a|ou|-|–)\\s*)(${UM}))?\\s*`, 'i');
const valor = (t) => { const x = t.toLowerCase().replace(/\s/g, ''); if (PALAVRAS[x]) return PALAVRAS[x]; if (FRACOES[x]) return FRACOES[x]; const f = /^(\d+)\/(\d+)$/.exec(x); return f ? (Number(f[2]) ? f[1] / f[2] : 0) : Number(x.replace(',', '.')); };
const colher = (n) => (p) => (p?.gColher ?? 13) * n, emb = (p) => p?.emb ?? null;
// O estoque conta o pacote ou o maço; a receita conta "3 cravos", "5 damascos", "4 talos".
const UM_SO = { cravo: 0.1, canela_pau: 4, anis_estrelado: 1, cardamomo: 0.2, nozes: 5, amendoas: 1.2, castanha_para: 4, avela: 1, macadamia: 2, damasco_seco: 8, tamara: 8, ameixa_seca: 8, torrada: 8, biscoito_champanhe: 8, bolacha_arroz: 8, marshmallow: 7, pao_integral: 25, cogumelo_paris: 15, shitake: 15, champignon_conserva: 5, kani: 16, nuggets: 20, almondega_pronta: 25, cha: 2, cha_erva_doce: 2, alga_nori: 3, pessego_calda: 60, cereja_calda: 5, cereja_fresca: 8, acerola: 5, lichia: 15, aspargo: 15, rabanete: 20, salsao: 40, quiabo: 12, vagem: 5, pimenta_biquinho: 2, pimenta_jalapeno: 15, pimenta_cheiro: 5, massa_pastel: 20, aliche: 4, salgados_congelados: 25 };
const unidade = (p) => UM_SO[p?.k] ?? p?.gUn ?? (p ? (p.porPeso ? 150 : p.emb) : null);
// [como se escreve, quantos gramas vale]
const MEDIDAS = [
  [/^(?:kgs?|quilos?|kilos?)\b/i, () => 1000], [/^(?:g|gr|grs|gramas?)\b/i, () => 1], [/^(?:ml|mls)\b/i, () => 1], [/^(?:litros?|lts?|l)\b/i, () => 1000],
  [/^(?:colher(?:es)?|cols?\.?)\s*(?:\(\s*sobremesa\s*\)|de sobremesa\b)/i, colher(2 / 3)], [/^(?:colher(?:es)?|cols?\.?)\s*(?:\(\s*ch[aá]\s*\)|de ch[aá](?![a-zà-ú]))/i, colher(1 / 3)], [/^(?:colher(?:es)?|cols?\.?)\s*(?:\(\s*caf[eé]\s*\)|de caf[eé](?![a-zà-ú]))/i, colher(1 / 6)],
  [/^(?:colher(?:es)?|cols?\.?|cs)(?:\s*(?:\(\s*sopa\s*\)|de sopa\b)|(?![a-zà-ú]))/i, colher(1)], [/^(?:x[ií]caras?|x[ií]c\.?)(?:\s*(?:\(\s*ch[aá]\s*\)|de ch[aá](?![a-zà-ú])))?/i, (p) => (p?.gColher ? p.gColher * 16 : p?.categoria === 'hortifruti' ? 90 : 200)], [/^copos?(?:\s*\(?\s*americanos?\s*\)?)?/i, colher(13)],
  [/^dentes?\b/i, () => 5], [/^sach[eê]s?(?![a-zà-ú])/i, (p) => UM_SO[p?.k] ?? emb(p)], [/^talos?\b/i, (p) => UM_SO[p?.k] ?? 10], [/^pitadas?\b/i, () => 1], [/^fios?\b/i, () => 10], [/^(?:ramos?|folhas?|raminhos?)\b/i, (p) => (p?.k === 'lasanha' ? 20 : 2)], [/^punhados?\b/i, () => 20], [/^fatias?\b/i, (p) => p?.gFatia ?? 20],
  [/^(?:pacotes?|saquinhos?|caix(?:a|inha)s?|cxs?\.?|latas?|latinhas?|potes?|garrafas?|vidros?|ma[cç]os?|barras?|envelopes?|tabletes?)(?![a-zà-ú])/i, emb],
  [/^(?:unidades?|un|und|cabe[cç]as?|fil[eé]s?|postas?|bifes?|gomos?|peda[cç]os?)(?![a-zà-ú])/i, unidade],
];
const PREPARO = /\b(?:bem|picad|ralad|fatiad|cortad|desfiad|amassad|espremid|triturad|derretid|cozid|lavad|descascad|batid|peneirad|inteir|fresc|pequen|grand|m[eé]di|gelad|quent|morn|grelhad|torrad|escorrid)[a-zà-ú]*/gi;
const limpar = (t) => t.trim().replace(/^(?:de|do|da|dos|das|cheias?\s+de|rasas?\s+de)\s+/i, '').replace(/\s+/g, ' ').replace(/^[\s,.;:–-]+|[\s,.;:–-]+$/g, '');
const nomeFora = (t) => { const s = limpar(t.replace(PREPARO, ' ').replace(/\s(?:em|para|sem|com)\s.*$/i, '')).slice(0, 60); return s && s.charAt(0).toUpperCase() + s.slice(1); };
// "A gosto", "para servir": um pouco, só para o custo não sair absurdo.
const TEMPEROS = /^(?:pimenta|pimenta_calabresa|pimenta_caiena|chipotle|paprica|paprica_defumada|paprica_picante|colorau|cominho|oregano|louro|alho_po|cebola_po|gengibre_po|noz_moscada|chimichurri|alecrim|canela|tomilho|salvia)$/, FOLHAS = /^(?:salsinha|cebolinha|cheiro_verde|manjericao|coentro|hortela|endro|alface|rucula|gergelim)$/;
// No estoque, o app pergunta. Na receita, o contexto responde: "sal e pimenta" é pimenta-do-reino; "pancetta" é a curada e "panceta", a barriga; erva-doce em colher, pitada ou a gosto é a semente, e em unidade ou peso é a fresca.
const ler = (t, fresca = false) => { const s = t.replace(/^(?:raspas?|suco|sumo|gotas)(?: e (?:suco|raspas?))? de\s+/i, ''), todo = reconhecer(t), k = (todo === 'suco' ? null : todo) ?? reconhecer(s) ?? reconhecer(nomeFora(s)); return k === 'pimenta_qual' ? 'pimenta' : k === 'pancetta_qual' ? (/pancetta/i.test(t) ? 'pancetta' : 'panceta') : k === 'erva_doce_qual' ? (fresca ? 'erva_doce' : 'erva_doce_semente') : k; };
const semQuantidade = (p) => (/^sal(?:_grosso|_parrilla|_rosa)?$/.test(p.k) ? 3 : TEMPEROS.test(p.k) || SECOS.includes(p.k) ? 1 : /^(?:alface|rucula|agriao|mix_folhas)$/.test(p.k) ? 40 : FOLHAS.test(p.k) ? 4 : Math.min(p.gUn ?? (p.gColher ? (p.categoria === 'despensa' && p.gColher > 8 ? p.gColher : p.gColher * 3) : p.emb), p.emb, 250));
const AGUA = /^(?:[aá]gua|gelo|cubos? de gelo)(?![a-zà-ú])(?! com g[aá]s| de coco| t[oô]nica)/i;

/** "2 colheres (sopa) de manteiga" → [{ k, g }]. "Sal e pimenta" → dois. g=null: não deu para saber quanto. */
export function lerIngrediente(linha) {
  const opc = /opcional|para servir|se quiser|se tiver/i.test(linha); let t = linha.trim(), q = null, medida = null, pesoDito = null;
  t = t.replace(/^(?:para (?:servir|finalizar|decorar|untar|polvilhar)\s*:?|(?:raspas?|suco|sumo|gotas|caldo)(?: e suco)? d[eo]s?(?=\s+(?:[\d½¼¾⅓]|uma?\b|mei[oa]\b|lim|laranja)))\s*/i, '');
  const m = QUANTO.exec(t); if (m) { q = m[3] ? valor(m[3]) : valor(m[1]) + (m[2] ? valor(m[2]) : 0); t = t.slice(m[0].length); }
  if (q !== null) t = t.replace(/^de\s+(?=x[ií]c|colher|kg|quilo|litro)/i, ''); // "¾ de xícara"
  const u = (q !== null || /^(?:pitada|fio|punhado)/i.test(t)) && MEDIDAS.find(([r]) => r.test(t)); if (u) { u[2] = u[0].exec(t)[0]; medida = u[1]; t = t.replace(u[0], ''); q ??= 1; }
  const fresca = q !== null && !(u && /^(?:col|cs|pitada|punhado)/i.test(u[2])) && !(medida && medida(null) === 1 && q <= 20);
  const peso = /\(?\s*(?:de\s+)?(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|litros?)\b\s*(?:cada)?\s*\)?/i.exec(t); if (peso) { pesoDito = Number(peso[1].replace(',', '.')) * (/^(?:kg|l)/i.test(peso[2]) ? 1000 : 1); if (q !== null && (medida === emb || /cada/i.test(peso[0]))) pesoDito *= q; t = t.replace(peso[0], ' '); }
  t = limpar(t.replace(/\([^)]*\)/g, ' ').replace(/\b(?:a gosto|opcional|para servir|se quiser|se tiver|quanto baste|q\.?\s?b\.?)(?![a-zà-ú])/gi, ' '));
  if (!/[a-zà-ú]{2}/i.test(t)) return [];
  // Com quantidade, o que vem depois da vírgula é modo de cortar. Sem quantidade, é outro ingrediente.
  const [antes, ...depois] = q !== null ? t.split(/,|;/)[0].split(/\s+e\s+/) : []; const saida = [];
  // "50 g de muçarela e 2 colheres de parmesão", "½ xícara de milho e ervilha": o segundo só conta se for um alimento conhecido.
  const junto = depois.map((d) => (QUANTO.test(d) ? lerIngrediente(d).filter((x) => !ehFora(x.k)) : ler(d) && ler(d) !== ler(antes) ? [{ k: ler(d), g: null }] : []));
  const partes = q !== null ? [depois.length && !junto.flat().length && (ler(t.split(/,|;/)[0]) || !ler(antes)) ? t.split(/,|;/)[0] : antes] : t.split(/\s*[,;]\s*|\s+e\s+/);
  for (const parte of partes) {
    if (partes.length > 1 && QUANTO.test(parte)) { saida.push(...lerIngrediente(parte).map((x) => ({ ...x, opc }))); continue; }
    if (AGUA.test(parte)) continue;
    const [primeiro, ...outros] = parte.split(/\s+ou\s+/).map(limpar), k = ler(primeiro, fresca);
    if (!k) { const nome = nomeFora(primeiro); if (nome.length > 2 && !(partes.length > 1 && /^(?:mais|um pouco|o resto)/i.test(nome))) saida.push({ k: foraDoCatalogo(nome), nome, g: null, opc }); continue; }
    const p = PRODUTOS[k], dito = pesoDito ?? (q === null ? null : q * ((medida ?? unidade)(p) ?? 0)), g = dito && /^caldo_/.test(k) && dito >= 100 ? dito / 40 : dito, ou = outros.map(ler).filter((x) => x && x !== k);
    saida.push({ k, g: g ? Math.round(g) || 1 : semQuantidade(p), ...(g ? {} : { chute: true }), opc, ...(ou.length ? { ou } : {}) });
  }
  for (const x of junto.flat()) { const par = saida[0]; if (x.g === null && par?.g) par.g = Math.ceil(par.g / 2); if (!saida.some((y) => y.k === x.k)) saida.push({ ...x, g: x.g ?? par?.g ?? semQuantidade(PRODUTOS[x.k]), opc }); }
  return saida;
}

const linhas = (t) => String(t ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
/** Uma linha por ingrediente. Tira marcadores copiados de sites; linha terminada em ":" vira título. */
export const lerIngredientes = (t) => linhas(t).map((l) => l.replace(/^[-•*·▢☐–—]+\s*/, '')).filter(Boolean);
export const lerPassos = (t) => linhas(t).map((l) => l.replace(/^(?:[-•*·–—]+|(?:passo\s*)?\d{1,2}\s*(?:[):ºª-]|\.(?!\d)))\s*/i, '').trim()).filter(Boolean);
const titulo = (l) => (/:$/.test(l) && !/\d/.test(l.replace(/\([^)]*\)/g, '')) ? l.slice(0, -1).trim() : null);

/** Junta o que a receita usa; o mesmo alimento em duas linhas soma. */
const COM_CURADA = /^(?:espaguete|penne|macarrao|lasanha|ravioli|nhoque|aletria|arroz_arboreo)$/;
export function usos(ingredientes) {
  const lidos = ingredientes.filter((l) => !titulo(l)).map((l) => [l, lerIngrediente(l)]), massa = lidos.some(([, us]) => us.some((u) => COM_CURADA.test(u.k)));
  const m = new Map(); for (const [l, us] of lidos) { for (const u of us) {
    if (massa && u.k === 'panceta' && !/fresca|barriga/i.test(l)) u.k = 'pancetta'; // "panceta" numa massa ou num risoto é a curada
    const x = m.get(u.k); if (!x) m.set(u.k, { ...u }); else { if (x.g !== null) x.g += u.g; x.opc &&= u.opc; if (!u.chute) delete x.chute; } } }
  return [...m.values()];
}
const comSecoes = (l) => l.map((i) => (titulo(i) ? { sec: titulo(i) } : i));
/** Os ingredientes de uma receita do livro, como se escrevem no formulário. */
export const emLinhas = (ing) => ing.map((i) => (i.sec ? `${i.sec}:` : i));
const semNumeros = (l) => raiz(l.replace(/[½¼¾⅓⅔]/g, ' ').replace(/\d+(?:[.,/]\d+)?/g, ' '));
/** O livro foi conferido à mão. Numa receita editada, só o que mudou é lido de novo; o resto segue como estava. */
export function refazerUsos(r, ingredientes) {
  const antes = emLinhas(r.ing); if (JSON.stringify(antes) === JSON.stringify(ingredientes)) return r.usa;
  const por = (l) => { const m = new Map(); for (const i of l) for (const u of usos([i])) m.set(u.k, [...(m.get(u.k) ?? []), i]); return m; };
  const va = por(antes), vd = por(ingredientes), la = new Map(usos(antes).map((u) => [u.k, u])), lidos = usos(ingredientes), sumiuVago = [...va.keys()].some((k) => ehFora(k) && !vd.has(k)), pronto = new Set();
  const mesmo = (k, f) => vd.has(k) && JSON.stringify(va.get(k).map(f).sort()) === JSON.stringify(vd.get(k).map(f).sort());
  const fica = r.usa.flatMap((u) => {
    // "½ limão ou vinagre": o que o livro anotou pode ter sido lido como a outra opção.
    const k = [u.k, ...(u.ou ?? [])].find((x) => va.has(x)); if (!k) return sumiuVago || lidos.some((x) => x.k === u.k) ? [] : [u];
    if (mesmo(k, (i) => i)) { pronto.add(k); return [u]; } if (!mesmo(k, semNumeros)) return [];
    pronto.add(k); const x = la.get(k).g, y = lidos.find((l) => l.k === k).g; return [{ ...u, g: x && y ? Math.round((u.g * y) / x * 10) / 10 : u.g }];
  });
  return [...fica, ...lidos.filter((u) => !pronto.has(u.k) && !fica.some((f) => f.k === u.k) && !(va.has(u.k) && mesmo(u.k, semNumeros)))];
}
/** Receita do livro com a edição da casa por cima. O identificador e a origem não mudam. */
export const montarEdicao = (r, l) => { const d = l.edicao; return { ...r, editada: l.editada_em, t: d.titulo, s: d.resumo, cap: d.capitulo, min: d.minutos, rende: d.rende, nivel: d.nivel, ref: d.refeicoes, ing: comSecoes(d.ingredientes), usa: refazerUsos(r, d.ingredientes), passos: d.passos, dica: d.dica, sub: d.sub, com: d.com }; };
/** Linha do banco → o mesmo formato das receitas do livro. */
export const montar = (l, autor) => ({
  id: l.id, nossa: true, t: l.titulo, s: l.resumo, cap: 'nossas', min: l.minutos, rende: l.rende, nivel: l.nivel, ref: l.refeicoes, origem: 'nossas', autor, ing: comSecoes(l.ingredientes), usa: usos(l.ingredientes), passos: l.passos, dica: l.dica, sub: '', com: '', trocas: {},
});
