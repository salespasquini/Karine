// Decide o que sugerir. São regras fixas em cima do estoque cadastrado: nada é inventado e nada sai do aparelho.
import { ACEITA, GRUPO, PRODUTOS, QUAL, SECOS, TROCA } from './catalogo.js';
import { raiz, reconhecer } from './texto.js';
import { ehFora, foraDoCatalogo, lerIngrediente } from './receita.js';
import { deGramas, emGramas } from './unidades.js';
import { entre, quandoVence, semana } from './datas.js';

export const REFEICOES = [['cafe', 'Café da manhã'], ['almoco', 'Almoço'], ['lanche', 'Lanche'], ['jantar', 'Jantar'], ['sobremesa', 'Sobremesa']];
const TEMPERO = new Set([...SECOS, 'oleo_coco', 'vinagre_vinho_branco', 'vinagre_arroz', 'molho_pimenta', 'sal', 'sal_grosso', 'pimenta', 'pimenta_calabresa', 'pimenta_qual', 'pimenta_caiena', 'chipotle', 'paprica', 'paprica_defumada', 'paprica_picante', 'colorau', 'cominho', 'oregano', 'louro', 'alho_po', 'cebola_po', 'gengibre_po', 'noz_moscada', 'chimichurri', 'alecrim', 'tomilho', 'salvia', 'canela', 'azeite', 'oleo', 'vinagre', 'vinagre_vinho', 'vinagre_maca', 'vinagre_balsamico', 'acucar', 'baunilha', 'sal_parrilla']);
export const temEmCasa = (i) => !i.acabou_em && (i.quantidade === null || Number(i.quantidade) > 0);

/** Soma o estoque por alimento, em gramas. exato=false quando alguém marcou só "tem". */
export function somarEstoque(itens) {
  const m = new Map();
  for (const i of itens) {
    if (!temEmCasa(i)) continue; const k = reconhecer(i.nome) ?? foraDoCatalogo(i.nome); if (k === '~') continue;
    const g = ehFora(k) ? null : emGramas(i.quantidade, i.unidade, k), e = m.get(k) ?? { g: 0, exato: true, itens: [], validade: null };
    if (g === null) e.exato = false; else e.g += g; e.itens.push(i);
    if (i.validade && (!e.validade || i.validade < e.validade)) e.validade = i.validade; m.set(k, e);
  }
  return m;
}
export const precoDe = (k, precos) => Math.round((precos?.[k] ?? PRODUTOS[k].preco) * 100);
const proporcional = (k, g, precos) => (g / PRODUTOS[k].emb) * precoDe(k, precos);
/** Quanto custa trazer o que falta. O que é vendido fechado conta a embalagem inteira. */
export const custoDeComprar = (k, g, precos) => (PRODUTOS[k].porPeso ? proporcional(k, g, precos) : Math.ceil(g / PRODUTOS[k].emb - 0.1) * precoDe(k, precos) || precoDe(k, precos));

// "Queijo", sem dizer qual, pode quebrar o galho da muçarela, mas não é "tem".
const semTipo = (k) => Object.keys(QUAL).filter((q) => QUAL[q][1].includes(k));
/** Confronta a receita com o estoque. estado: tem | confira | troca | pouco | falta | opcional. "Tem" é só o que a receita pede; o parecido é sempre troca. */
export function avaliar(r, estoque, precos) {
  let total = 0, completar = 0, peso = 0, pesoTem = 0, validade = null; const usados = [];
  const linhas = r.usa.map((u) => {
    const pede = [u.k, ...(u.ou ?? [])], diretos = [...new Set(pede.flatMap((k) => [k, ...(ACEITA[k] ?? [])]))];
    const ver = (k) => { const e = estoque.get(k); if (!e) return null; return { k, e, estado: ehFora(k) ? 'confira' : e.exato ? (e.g >= u.g * 0.85 ? 'tem' : 'pouco') : e.g >= u.g * 0.85 ? 'tem' : 'confira' }; };
    const vistos = diretos.map(ver).filter(Boolean), trocas = [...new Set(pede.flatMap((k) => [...(r.trocas?.[k] ?? []), ...(TROCA[k] ?? []), ...semTipo(k)]))].filter((k) => !diretos.includes(k)).map(ver).filter((v) => v && v.estado !== 'pouco');
    const v = vistos.find((x) => x.estado === 'tem') ?? vistos.find((x) => x.estado === 'confira') ?? (trocas[0] && { ...trocas[0], estado: 'troca' }) ?? vistos[0];
    const fora = ehFora(u.k), l = { k: u.k, nome: u.nome, g: u.g, opc: !!u.opc, estado: v?.estado ?? 'falta', com: v?.k ?? null, comprar: null, ...(v?.estado === 'troca' ? { original: { k: u.k, nome: u.nome, g: u.g } } : {}) };
    if (u.opc && (l.estado === 'falta' || l.estado === 'pouco')) l.estado = 'opcional';
    const ok = l.estado === 'tem' || l.estado === 'confira' || l.estado === 'troca';
    if (ok) { usados.push({ k: v.k, g: u.g, e: v.e }); if (v.e.validade && !TEMPERO.has(v.k) && (!validade || v.e.validade < validade.dia)) validade = { dia: v.e.validade, k: v.k, nome: v.e.itens[0].nome }; }
    if (!fora && (!u.opc || ok)) total += proporcional(ok ? v.k : u.k, u.g, precos);
    if (fora) { if (l.estado === 'falta') l.comprar = { k: u.k, nome: u.nome, g: null }; }
    else if (l.estado === 'falta' || l.estado === 'pouco') { const pouco = l.estado === 'pouco', g = pouco ? u.g - v.e.g : u.g; l.comprar = { k: pouco ? v.k : u.k, g, ...(u.nome && !(pouco && v.k !== u.k) ? { nome: u.nome } : {}) }; completar += custoDeComprar(l.comprar.k, g, precos); }
    if (!u.opc) { const p = TEMPERO.has(u.k) ? 0.3 : PRODUTOS[u.k]?.categoria === 'carnes' ? 3 : 1; peso += p; if (ok) pesoTem += l.estado === 'troca' ? p * 0.8 : p; }
    return l;
  });
  return { r, linhas, faltam: linhas.filter((l) => l.comprar), trocas: linhas.filter((l) => l.estado === 'troca' && !l.opc), total: Math.round(total), completar: Math.round(completar), cobertura: peso ? pesoTem / peso : 0, validade, usados };
}

export const proteina = (r) => r.usa.find((u) => !u.opc && PRODUTOS[u.k]?.categoria === 'carnes')?.k ?? null;
const FAMILIA = { frango_inteiro: 'frango', frango_peito: 'frango', frango_desfiado: 'frango', sobrecoxa: 'frango', asa: 'frango' };
const familia = (k) => FAMILIA[k] ?? k;

/** A receita leva algo que vocês não comem? Opcional pode ficar de fora, então não conta. */
export function temEvitado(r, evitar) {
  return (evitar ?? []).some((termo) => {
    const t = raiz(termo); if (!t) return false; const k = reconhecer(termo);
    if (` ${raiz(r.t)} `.includes(` ${t} `)) return true;
    if (k) {
      const eh = (x, nome) => x === k || QUAL[k]?.[1].includes(x) || GRUPO[k]?.includes(x) || ` ${raiz(PRODUTOS[x]?.nome ?? nome)} `.startsWith(` ${t}`), leva = (u) => !u.opc && eh(u.k, u.nome) && !(u.ou ?? []).some((o) => !eh(o));
      return r.usa.some(leva) || r.ing.some((i) => typeof i === 'string' && ` ${raiz(i)} `.includes(` ${t} `) && lerIngrediente(i).some((u) => u.k === k && leva(u)));
    }
    return r.ing.some((i) => typeof i === 'string' && !/opcional/i.test(i) && ` ${raiz(i)} `.includes(` ${t} `));
  });
}
const sorteio = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };

/** Pontua cada receita. ctx: { itens, marcas, preparos, evitar, precos, hoje } */
export function classificar(receitas, ctx, refeicao = null) {
  const estoque = somarEstoque(ctx.itens), marcas = new Map(ctx.marcas.map((m) => [m.receita, m])), feitas = new Map();
  for (const p of ctx.preparos) { const f = feitas.get(p.receita) ?? { vezes: 0, ultima: p.dia, notas: [] }; f.vezes++; if (p.dia > f.ultima) f.ultima = p.dia; if (p.nota) f.notas.push(p.nota); feitas.set(p.receita, f); }
  const porId = new Map(receitas.map((r) => [r.id, r]));
  const recentes = new Set(ctx.preparos.filter((p) => { const d = entre(p.dia, ctx.hoje); return d >= 0 && d <= 2; }).map((p) => porId.get(p.receita)).filter(Boolean).map((r) => familia(proteina(r))));
  const util = semana(ctx.hoje) >= 1 && semana(ctx.hoje) <= 5;
  return receitas.filter((r) => !marcas.get(r.id)?.nao_gostamos && !temEvitado(r, ctx.evitar) && (!refeicao || r.ref.includes(refeicao))).map((r) => {
    const a = avaliar(r, estoque, ctx.precos), m = marcas.get(r.id), f = feitas.get(r.id), motivos = [], nt = a.trocas.length, com = `${nt} ${nt === 1 ? 'troca' : 'trocas'}`; let s = a.cobertura * 50 - Math.min(a.faltam.length, 8) * 3;
    if (!a.faltam.length) motivos.push(nt ? `Dá com ${com}` : 'Dá para fazer agora'); else if (a.faltam.length <= 2) motivos.push(`Falta só ${a.faltam.map((l) => (l.comprar.nome ?? PRODUTOS[l.comprar.k].nome).toLowerCase()).join(' e ')}${nt ? `, com ${com}` : ''}`);
    if (a.validade) { const d = entre(ctx.hoje, a.validade.dia); if (d >= 0 && d <= 7) { s += d <= 3 ? 14 : 7; motivos.push(`Usa ${(PRODUTOS[a.validade.k]?.nome ?? a.validade.nome).toLowerCase()}, que ${quandoVence(a.validade.dia, ctx.hoje)}`); } }
    if (m?.favorita) { s += 10; motivos.push('Favorita de vocês'); } if (m?.experimentar) { s += 6; motivos.push('Vocês querem experimentar'); }
    if (f?.notas.length) s += (f.notas.reduce((x, y) => x + y, 0) / f.notas.length - 2) * 9;
    if (f) { const d = entre(f.ultima, ctx.hoje); s -= d < 7 ? 25 : d < 14 ? 12 : d < 21 ? 5 : 0; }
    const p = proteina(r); if (p && recentes.has(familia(p))) s -= 8;
    if (util && r.min > 45) s -= r.min > 90 ? 40 : 18; else if (util && refeicao === 'jantar' && r.min <= 20) s += 3;
    s -= r.min / 25; s += sorteio(ctx.hoje + r.id) * 5; // muda um pouco a cada dia, para não vir sempre a mesma
    return { ...a, pontos: s, motivos: motivos.slice(0, 2), feitas: f, marca: m };
  }).sort((x, y) => y.pontos - x.pontos);
}
/** Quem só fecha com troca vem depois de todas as completas. As outras ficam onde estavam. */
export function completasAntes(lista) {
  const fecha = lista.filter((a) => !a.faltam.length), fila = [...fecha.filter((a) => !a.trocas.length), ...fecha.filter((a) => a.trocas.length)]; return lista.map((a) => (a.faltam.length ? a : fila.shift()));
}
/** Mesma ordem, mas sem três frangos seguidos. */
export function variar(lista) {
  const fila = [...lista], saida = [];
  while (fila.length) { const ult = saida.slice(-2).map((a) => familia(proteina(a.r))).filter(Boolean); const i = fila.slice(0, 6).findIndex((a) => !ult.includes(familia(proteina(a.r)))); saida.push(...fila.splice(Math.max(i, 0), 1)); }
  return saida;
}
/** "O que vamos comer hoje?" Orçamento em centavos, comparado com o que falta gastar para completar. */
export const sugerir = (receitas, ctx, refeicao, orcamento = null) => completasAntes(variar(classificar(receitas, ctx, refeicao).filter((a) => orcamento === null || a.completar <= orcamento)));

/** "O que tem na geladeira?" Só com o estoque cadastrado. */
export function daGeladeira(receitas, ctx) {
  const prato = (a) => a.r.ref.includes('almoco') || a.r.ref.includes('jantar'); const c = classificar(receitas, ctx), todas = [...c.filter(prato), ...c.filter((a) => !prato(a))]; // refeições antes de lanches
  const alerta = [...somarEstoque(ctx.itens)].filter(([k, e]) => !ehFora(k) && e.validade && entre(ctx.hoje, e.validade) >= 0 && entre(ctx.hoje, e.validade) <= 7).sort((a, b) => (a[1].validade < b[1].validade ? -1 : 1)); const refeicoesAntes = (l) => [...variar(l.filter(prato)), ...variar(l.filter((a) => !prato(a)))];
  return {
    agora: refeicoesAntes(todas.filter((a) => !a.faltam.length && !a.trocas.length)), troca: refeicoesAntes(todas.filter((a) => !a.faltam.length && a.trocas.length)).sort((a, b) => a.trocas.length - b.trocas.length), quase: refeicoesAntes(todas.filter((a) => a.faltam.length >= 1 && a.faltam.length <= 2)).sort((a, b) => a.faltam.length - b.faltam.length),
    vencendo: alerta.map(([k, e]) => ({ k, validade: e.validade, item: e.itens.find((i) => i.validade === e.validade), receitas: todas.filter((a) => a.usados.some((u) => u.k === k)).sort((a, b) => a.faltam.length - b.faltam.length || a.trocas.length - b.trocas.length).slice(0, 4) })),
  };
}

/** O que falta, no formato da lista de compras. Com `linhas`, o ingrediente original de uma troca. */
export const paraLista = (a, linhas = a.faltam) => linhas.map((l) => l.comprar ?? l.original).map(({ k, g, nome }) => { if (ehFora(k)) return { nome, chave: k.slice(1), quantidade: null, unidade: 'un', categoria: 'outros', origem: 'receita', origem_texto: a.r.t }; const p = PRODUTOS[k], u = p.porPeso && ['un', 'kg'].includes(p.unidade) && p.gUn && p.categoria === 'hortifruti' ? 'un' : p.porPeso ? 'g' : p.unidade;
  const q = u === 'g' ? Math.ceil(g / 50) * 50 : u === 'un' ? Math.ceil(g / (p.gUn ?? p.emb) - 0.1) || 1 : Math.max(1, Math.ceil(g / (emGramas(1, u, k) ?? p.emb) - 0.1)); return { nome: nome ?? p.nome, chave: k, quantidade: u === 'L' || u === 'kg' ? 1 : q, unidade: u, categoria: p.categoria, origem: 'receita', origem_texto: a.r.t }; });

/** Proposta de baixa depois de cozinhar. Temperos e o que não tem quantidade não são adivinhados. */
export const proporBaixa = (a) => { const vistos = new Set(); return a.usados.flatMap(({ k, g, e }) => {
  if (TEMPERO.has(k)) return []; const i = [...e.itens].sort((x, y) => ((x.validade ?? '9') < (y.validade ?? '9') ? -1 : 1)).find((x) => !vistos.has(x.id)); if (!i) return []; vistos.add(i.id);
  const q = i.quantidade === null || g === null ? null : deGramas(g, i.unidade, k), tem = Number(i.quantidade); return [{ item: i, quantidade: q === null ? null : Math.min(q, tem), acabou: q !== null && q >= tem * 0.95 }]; }); };
