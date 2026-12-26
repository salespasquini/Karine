// Assistente de maquiagem: regras sobre a coleção registrada. Não inventa produto e não manda comprar.
import { fmtFull, listPt } from '../engine/dates.js';
import { expiryStatus } from '../engine/expiry.js';
import { findProducts, norm } from '../engine/assistant.js';
import { brushInfo, brushesOf, FINISHES, howOf, isOld, isTool, MCATS, oldEye, ONE, STYLES, toneName, tonesOf, usable, usesOf, washStatus } from './catalog.js';
import { alike, bestFor, EFFECTS, forEffect, match, rankFor } from './combos.js';
import { ALL_LESSONS, productsFor } from './lessons.js';
import { KITS, occFor, lookOptions, suggestKit } from './studio.js';

const GENERIC = new Set('batom blush base gloss lapis olhos olho po solto compacto pincel esponja puff paleta sombra sombras mascara cilios corretivo delineador caneta gel sobrancelha sobrancelhas primer fixador bruma maquiagem liquido liquida labial kit contorno bronzer cream love tint cor marrom preto pen eyeliner glowing stick setting spray grande pequeno medio chato chanfrado natural matte edition facial pele'.split(' '));
const OCC = [['faculdade', /faculdade|aula|universidade/], ['trabalho', /trabalho|reuniao|escritorio|entrevista/], ['almoco', /almoco|domingo/], ['jantar', /jantar/], ['encontro', /encontro|date\b/], ['casamento', /casamento|madrinha/], ['formatura', /formatura/], ['viagem', /viagem|viajar/], ['fotos', /foto|ensaio/], ['festa', /festa|balada|aniversario/], ['evento_noite', /evento.*noite|noite.*evento/], ['evento_dia', /evento/], ['dia', /dia a dia|basica|rapida|todo dia/]];
const STY = [['clean', /clean/], ['softglam', /soft ?glam/], ['natural', /natural|leve\b/], ['elegante', /elegante|discreta|sofisticad/], ['classica', /classic/], ['romantica', /romantic|rosad/], ['delicada', /delicad/], ['marcante', /marcante|forte|poderos/], ['esfumada', /esfumad/], ['glam', /glam|brilho|glitter/], ['criativa', /criativ|diferente|colorid|artistic/]];
const CAT = [['lapis_labial', /lapis labi|lapiseira|contorno labial/], ['mascara', /mascara|rimel/], ['sobrancelha', /sobrancelha/], ['iluminador', /iluminador/], ['contorno', /contorno|bronzer/], ['corretivo', /corretivo/], ['blush', /blush/], ['batom', /batom|batons/], ['gloss', /gloss/], ['po_solto', /\bpos?\b/], ['base', /\bbases?\b/], ['paleta', /paleta|sombras?/], ['delineador', /delinead/], ['lapis', /lapis/], ['primer', /primer/], ['fixador', /fixador|bruma/], ['esponja', /esponja|puff/], ['pincel', /pinc/]];
const LESSON = [['esfumado', /esfum/], ['delineado', /delinead|gatinho/], ['olheiras', /olheira/], ['corretivo', /corretivo/], ['contorno_labial', /lapis labi|contorno labial/], ['contorno', /contorno|bronzer/], ['blush', /blush/], ['iluminador', /iluminador/], ['mascara', /mascara|rimel/], ['preencher', /sobrancelha/], ['volume', /volume.*(labi|boca)|(labi|boca).*volume/], ['durar', /durar|duracao|derret/], ['retocar', /retoc/], ['leve', /pesad|craquel|carregad/], ['selar', /selar|\bpo\b/], ['base', /\bbase\b/], ['batom', /batom/], ['sombra', /sombra/], ['primer', /primer/], ['fixacao', /fixa/]];
const one = (t, l) => l.find(([, re]) => re.test(t))?.[0];
const lc = (t) => /\d/.test(t) ? t : t.toLowerCase(), bullets = (l) => l.map((p) => `• ${p.name}${p.color ? `, ${lc(p.color)}` : ''}`).join('\n');
const NUM = { duas: 2, dois: 2, tres: 3, quatro: 4, cinco: 5 };

export function makeAnswer(q, env) {
  const { ctx, today, profile = {}, skin = [], kits = {} } = env, n = norm(q), ps = ctx.products, use = ps.filter((p) => usable(p, today)), has = (re) => re.test(n), R = (text, x = {}) => ({ text, ...x });
  if (!ps.length) return R('Você ainda não tem maquiagem cadastrada. Comece por Makeup, Minha coleção.');
  let found = findProducts(q, ps, GENERIC); const cat = one(n, CAT), occ = one(n, OCC), sty = one(n, STY), base = { products: ps, skin, today, prefs: profile };
  // "esse batom" ou "minha paleta": quando só existe um, é ele
  const ofCat = (c) => use.filter((p) => p.category === c || (c === 'paleta' && p.category === 'sombra') || (c === 'po_solto' && p.category === 'po_compacto') || (c === 'fixador' && p.category === 'bruma'));

  if (has(/ardendo|arde\b|coceira|alergi|inchad|irritou|vermelh.*olho|conjuntivite|tercol/)) return R('Retire o produto agora, com água ou demaquilante suave, e pare de usar. Se o olho doer, inchar, ou a visão embaçar, procure atendimento. Produto de olho usado durante uma irritação deve ir para o lixo.');
  if (has(/venc|validade|jogar fora|velh/)) {
    const e = ps.filter((p) => p.status === 'em_uso' && !isTool(p)).map((p) => ({ p, e: expiryStatus(p, today) })).filter((x) => x.e).sort((a, b) => a.e.days - b.e.days).slice(0, 5), old = ps.filter((p) => p.status === 'em_uso' && isOld(p, today)), miss = ps.filter((p) => p.status === 'em_uso' && !isTool(p) && !p.expiresAt && !(p.paoMonths && p.openedAt)).length;
    return R([e.length ? e.map((x) => `• ${x.p.name}: ${x.e.days < 0 ? 'venceu' : 'vence'} em ${fmtFull(x.e.date)}`).join('\n') : 'Nenhum produto tem validade completa na ficha.', old.length && `Comprados há mais de 2 anos, confira cheiro, cor e textura: ${listPt(old.map((p) => p.name))}.`, miss && `Faltam datas em ${miss} produtos. Comece pelas máscaras de cílios e delineadores, que duram menos.`].filter(Boolean).join('\n\n'), { products: [...e.map((x) => x.p), ...old].slice(0, 6) });
  }
  if (has(/(lavar|higieniz|limpar|limpeza).*(pinc|espon|puff)|(pinc|espon|puff).*(lavar|higieniz|limp|suj)/)) {
    const l = ps.filter((p) => p.status === 'em_uso' && washStatus(p, today)), late = l.filter((p) => washStatus(p, today).late), never = l.filter((p) => washStatus(p, today).never);
    return R([late.length ? `Já passou da hora: ${listPt(late.map((p) => p.name))}.` : 'Nenhum registro atrasado.', never.length && `${never.length} ainda não têm nenhuma lavagem registrada.`, 'Produto cremoso ou perto dos olhos: toda semana. Pó: a cada 15 dias. Use água morna e sabonete neutro, enxágue com a ponta para baixo e seque deitado.'].filter(Boolean).join('\n\n'), { products: late.slice(0, 6), action: { label: 'Abrir mapa de pincéis', page: 'm-pinceis' } });
  }
  if (has(/qual (pincel|esponja)|que pincel|pincel (uso|usar|para)/)) {
    const c = CAT.find(([k, re]) => k !== 'pincel' && k !== 'esponja' && re.test(n))?.[0], key = { paleta: ['depositar', 'esfumar'], po_solto: ['po', 'puff'], batom: ['labios'], lapis_labial: ['labios'], delineador: ['delineado'], lapis: ['delineado'] }[c] || (c ? [c] : has(/esfum/) ? ['esfumar'] : []);
    const l = use.filter((p) => brushesOf(p).some((b) => key.includes(b) || (b === 'esponja' && ['base', 'corretivo'].includes(key[0]))));
    if (key.length) return R(l.length ? `Dos seus, use:\n${bullets(l)}\n\n${brushInfo(key[0])?.[4] || ''}` : `Nenhum dos seus pincéis está marcado para isso.${ps.some((p) => p.brushesUnsure) ? ' Marque os formatos do seu kit no mapa de pincéis, pode ter um lá.' : ' Dedos limpos resolvem, com batidinhas.'}`, { products: l, action: { label: 'Abrir mapa de pincéis', page: 'm-pinceis' } });
  }
  if (has(/levar|necessaire|bolsa|\bmala\b/)) {
    const k = has(/viage|viaj|mala/) ? 'viagem' : has(/fim de semana|finais de semana/) ? 'fds' : occ && KITS[occ] ? occ : occ === 'casamento' || occ === 'formatura' || occ?.startsWith('evento') ? 'evento' : 'dia', s = suggestKit(k, base), l = s.items.map((x) => ({ ...x, p: ctx.byId[x.id] }));
    return R(`Para ${KITS[k][0].toLowerCase()}, ${l.length} itens bastam:\n${l.map((x) => `• ${x.p.name}: ${x.why.toLowerCase()}`).join('\n')}${s.lacks.length ? `\n\nNão achei ${listPt(s.lacks)} na sua coleção. Dá para ir sem.` : ''}`, { products: l.map((x) => x.p), action: { label: 'Abrir nécessaire', page: 'm-necessaire', props: { kind: k } } });
  }
  // Combinação entre produtos
  if (has(/combin|\bcom (esse|este|meu|minha|o|a)\b.*(batom|gloss|blush|sombra)|vai bem|fica bem/) && !has(/mont|cri(e|ar)|quero uma maqui/)) {
    if (found.length >= 2 && !has(/quais|qual|^que /)) { const [a, b] = found, m = match(a, b); return R(m ? `${a.name} e ${b.name}: ${m.score >= 4 ? 'combinam muito.' : m.score >= 3 ? 'combinam.' : 'pedem cuidado.'} ${m.why}` : `Falta a cor de ${listPt([a, b].filter((p) => !tonesOf(p).length).map((p) => p.name)) || 'um deles'}. Informe na ficha e eu comparo.`, { products: [a, b] }); }
    const ask1 = n.match(/(?:qua(?:l|is)|que) (?:d[oa]s )?(?:meus? |minhas? )?([a-z]+)/)?.[1] || '', want = one(ask1, CAT), after = n.split(/combin\w*|vai bem|fica bem/)[1] || '', srcCat = one(after, CAT) || CAT.find(([k, re]) => k !== want && re.test(n))?.[0];
    let src = found.find((p) => p.category !== want && !(want === 'blush' && p.category === 'blush')) || found[0]; const opts = srcCat ? ofCat(srcCat) : [];
    if (!src && opts.length === 1) src = opts[0];
    if (!src && opts.length > 1) return R(`Qual deles? Toque no produto para ver as combinações ou escreva o nome:\n${bullets(opts)}`, { products: opts });
    if (src) {
      if (!tonesOf(src).length) return R(`Ainda não sei a cor de ${src.name}. Informe na ficha e eu comparo com o resto da coleção.`, { products: [src] });
      const l = (want ? rankFor(src, use.filter((p) => usesOf(p).includes(want) || ofCat(want).includes(p))).filter((x) => x.m.score >= 2) : bestFor(src, use)).slice(0, 4);
      return l.length ? R(`Com ${src.name}${src.color ? ` (${lc(src.color)})` : ''}:\n${l.map((x, i) => `${i + 1}. ${x.p.name}. ${x.m.why}`).join('\n')}`, { products: [src, ...l.map((x) => x.p)] }) : R(`Não achei par forte para ${src.name} entre os produtos com cor cadastrada.`, { products: [src] });
    }
  }
  const eff = has(/rosad/) ? 'rosada' : has(/soft ?glam/) ? 'softglam' : has(/iluminad|vico|glow/) ? 'iluminada' : has(/natural/) ? 'natural' : null;
  if (eff && has(/quais|que produto/)) { const l = forEffect(eff, use).slice(0, 6); if (l.length) return R(`${EFFECTS[eff][0]}. ${EFFECTS[eff][3]}\n\n${l.map((x) => `• ${x.p.name}: ${x.why}`).join('\n')}`, { products: l.map((x) => x.p) }); }
  if (has(/parecid|semelhant|mesmo acabamento/) && found[0]) { const l = alike(found[0], use); return R(l.length ? `Com o mesmo acabamento (${FINISHES[found[0].finish].toLowerCase()}):\n${bullets(l.slice(0, 6))}` : found[0].finish ? 'Nenhum outro tem o mesmo acabamento.' : `Falta o acabamento de ${found[0].name} na ficha.`, { products: l.slice(0, 6) }); }

  // Montar look
  const asksHow = has(/como (faco|fazer|uso|usar|utiliz|aplic|passo|passar|esfum|delin|escond|cobr|disfar)/);
  if (!asksHow && (has(/mont|cri(e|ar) |sugir|suger|quero|preciso|maquiagem para|make para|look|opco|me maqui|que maquiagem/) || occ || (sty && has(/maqui|make/)))) {
    const few = has(/pouc|rapid|minimo|simples|pratic/), focus = has(/(destaqu|realc|foco|valoriz).*(olho|olhar)|olhos? (marcad|em destaque)/) ? 'olhos' : null, cnt = Math.min(5, +(n.match(/\b([2-5])\b/)?.[1] || 0) || NUM[n.split(' ').find((w) => NUM[w])] || (has(/opcoes|opções/) ? 3 : 1));
    const anchor = found.find((p) => usable(p, today) && ['batom', 'gloss', 'tint', 'blush', 'paleta', 'sombra'].includes(p.category))?.id;
    const looks = lookOptions({ occasion: occ || 'dia', style: sty || (focus ? 'esfumada' : has(/discret/) ? 'elegante' : undefined), few, focus, anchor }, base, cnt);
    if (!looks.length) return R('Não achei produtos liberados para montar um look. Confira se estão "em uso" e dentro da validade.');
    const l = looks[0], miss = l.missing.slice(0, 2).map((m) => `${m.title}. ${m.alt}`).join(' ');
    return R(`${looks.length > 1 ? `Montei ${looks.length} opções` : `Montei "${l.name}"`} para ${occFor(l.occasion)}, só com o que você tem.${looks.length < cnt ? ' Com a coleção atual, não dá para variar mais sem repetir.' : ''}${miss ? `\n\n${miss}` : ''}\n\nToque para ver o passo a passo.`, { looks });
  }
  // Técnica
  if (asksHow || has(/evitar|esconder|disfar|dura(r|cao)|tecnica|ensina|aprend/)) {
    const id = one(n, LESSON);
    if (found.length && !['esfumado', 'delineado'].includes(id)) { const p = found[0]; return R(`${p.name}. ${howOf(p)}${p.cautions ? `\n\n${p.cautions}` : ''}`, { products: [p], action: id ? { label: 'Ver a aula', page: 'm-aula', props: { id } } : null }); }
    const l = ALL_LESSONS.find((x) => x.id === id);
    if (l) { const mine = productsFor(l, ps); return R(`${l.title}\n\n${l.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nErro comum: ${l.err}${mine.length ? '\n\nSeus produtos para isso:' : ''}`, { products: mine, action: { label: 'Abrir a aula', page: 'm-aula', props: { id: l.id } } }); }
  }
  if (has(/quant/) && has(/tenho|produto|sao/)) { const l = cat ? ofCat(cat) : ps.filter((p) => p.status === 'em_uso'); return R(cat ? `${l.length} ${MCATS[cat].toLowerCase()}:\n${bullets(l)}` : `Você tem ${l.length} itens em uso, em ${new Set(l.map((p) => p.category)).size} categorias.`, { products: cat ? l : [] }); }
  if (found.length && !(cat && has(/quais|meus|minhas/))) {
    const p = found[0], t = tonesOf(p), b = oldEye(p, today) ? 'Comprado há mais de 2 anos: fica fora dos looks até você informar a data de abertura ou a validade.' : '';
    return R([`${p.name} (${p.brand}). ${[p.color, p.finish && `acabamento ${FINISHES[p.finish].toLowerCase()}`].filter(Boolean).join(', ') || t.map(toneName).join(', ')}${p.color || p.finish || t.length ? '.' : ''}`, howOf(p), b, p.cautions].filter(Boolean).join('\n\n'), { products: [p] });
  }
  if (cat) { const l = ofCat(cat); return R(l.length ? `${MCATS[cat]}:\n${bullets(l)}` : `Não há ${ONE[cat]} em uso na sua coleção.`, { products: l }); }
  return R('Não entendi essa. Eu monto looks, combino cores, explico técnicas e consulto a sua coleção. Para perguntas abertas, toque em "Levar para o Claude".', { suggest: true });
}
export const MAKE_SUGGESTIONS = ['Monte uma maquiagem para jantar', 'Quero uma maquiagem elegante, mas discreta', 'Monte três opções para a faculdade', 'Qual dos meus blushes combina com meu batom?', 'Como faço um esfumado com minha paleta?', 'Quero uma maquiagem que destaque meus olhos', 'Quais produtos devo levar para uma viagem?', 'Monte uma maquiagem completa com poucos produtos', 'Como usar corretamente meu corretivo?'];
export function makeContext(q, { ctx, profile = {} }) {
  return ['Você é minha assistente de maquiagem. Use só os produtos abaixo, não invente produtos, cores nem acabamentos e não recomende compras.', `Pergunta: ${q || '(escreva aqui)'}`, profile.notes && `Preferências: ${profile.notes}.`, profile.styles?.length && `Estilos de que gosto: ${listPt(profile.styles.map((s) => STYLES[s]))}.`,
    `Minha coleção:\n${ctx.products.filter((p) => p.status === 'em_uso').map((p) => `- ${p.name} (${p.brand}, ${ONE[p.category]}): ${[p.color, p.finish && FINISHES[p.finish]].filter(Boolean).join(', ') || 'cor não informada'}`).join('\n')}`].filter(Boolean).join('\n\n');
}
