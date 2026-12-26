// Meu Estúdio: monta looks por regras, só com produtos cadastrados, confirmados, em uso e dentro da validade.
import { listPt } from '../engine/dates.js';
import { autoFor, BRUSHES, FINISHES, MCATS, OCCASIONS, ONE, SPONGE, STYLES, TONES, brushesOf, hexOf, howOf, isOld, oldEye, toneName, tonesOf, usable, usesOf } from './catalog.js';
import { match } from './combos.js';

const NIGHT = new Set(['jantar', 'encontro', 'festa', 'casamento', 'formatura', 'evento_noite']);
const LONG = new Set(['festa', 'casamento', 'formatura', 'evento_dia', 'evento_noite', 'fotos', 'viagem', 'faculdade', 'trabalho']);
// Como a ocasião entra na frase
export const occFor = (o) => ({ dia: 'o dia a dia', faculdade: 'a faculdade', trabalho: 'o trabalho', almoco: 'o almoço de domingo', encontro: 'um encontro', jantar: 'um jantar', viagem: 'viagem', fotos: 'fotografias' })[o] || OCCASIONS[o].toLowerCase();
const fem = (t) => toneName(t).toLowerCase().replace(/^(vermelh|rox|amarel|dourad|branc|pret|translúcid|multicolorid)[oa]$/, '$1a');
export const isNight = (o) => NIGHT.has(o);
// boca, bochecha, olhos, acabamentos, etapas além do básico, intensidade, resultado e dica
const S = {
  natural: [['nude', 'pessego', 'rosa', 'coral', 'malva'], ['pessego', 'rosa', 'coral'], ['nude', 'champagne', 'bege'], ['natural', 'cremoso', 'acetinado'], [], 1, 'Pele com cara de pele e só um toque de cor.', 'Aplique menos do que acha que precisa e olhe na luz do dia.'],
  clean: [['nude', 'pessego', 'rosa', 'translucido', 'coral'], ['pessego', 'rosa', 'coral'], ['champagne', 'nude'], ['luminoso', 'cremoso', 'vinilico', 'acetinado'], ['iluminador'], 1, 'Pele fresca, viço e boca com brilho.', 'Fique nos cremosos e use pó só na zona T.'],
  softglam: [['marrom', 'nude', 'pessego', 'malva', 'terracota'], ['pessego', 'bronze', 'malva', 'coral'], ['marrom', 'bronze', 'terracota', 'champagne'], ['natural', 'acetinado', 'matte'], ['contorno', 'sombra', 'delineador', 'iluminador', 'lapis_labial'], 2, 'Tudo definido, nada marcado: tons de terra bem esfumados.', 'O segredo é não deixar nenhum limite visível.'],
  classica: [['vermelho', 'vinho', 'marrom', 'nude'], ['pessego', 'rosa', 'bronze'], ['nude', 'champagne', 'taupe'], ['matte', 'natural'], ['delineador', 'lapis_labial'], 2, 'Delineado limpo e boca bem desenhada.', 'Capriche na simetria. O resto fica discreto.'],
  elegante: [['marrom', 'vinho', 'malva', 'nude'], ['malva', 'bronze', 'pessego'], ['taupe', 'marrom', 'champagne'], ['matte', 'acetinado', 'natural'], ['contorno', 'delineador', 'lapis_labial'], 2, 'Tons sóbrios, traço fino e um único ponto de destaque.', 'Escolha um destaque só: olho ou boca.'],
  romantica: [['rosa', 'malva', 'pessego', 'coral'], ['rosa', 'malva', 'pessego', 'coral'], ['rosa', 'malva', 'champagne'], ['cremoso', 'acetinado', 'luminoso'], ['iluminador'], 1, 'Bochecha corada e boca macia, em tons próximos.', 'Repita a mesma família de cor na bochecha e na boca.'],
  delicada: [['nude', 'rosa', 'pessego', 'translucido'], ['rosa', 'pessego'], ['champagne', 'nude'], ['natural', 'cremoso'], [], 1, 'Cor quase transparente e traço nenhum.', 'Esfume com a ponta dos dedos.'],
  marcante: [['vermelho', 'vinho', 'marrom', 'pink'], ['bronze', 'terracota', 'malva', 'coral'], ['marrom', 'preto', 'vinho', 'bronze'], ['matte', 'vinilico'], ['contorno', 'sombra', 'delineador', 'lapis_labial'], 3, 'Boca forte e olhar definido.', 'Com a boca forte, deixe a bochecha só de apoio.'],
  esfumada: [['nude', 'marrom', 'malva'], ['bronze', 'malva', 'pessego'], ['marrom', 'preto', 'cinza', 'bronze', 'taupe'], ['matte', 'acetinado'], ['sombra', 'delineador', 'contorno'], 3, 'Olho esfumado como protagonista e boca quieta.', 'Esfume mais tempo do que parece necessário.'],
  glam: [['marrom', 'vermelho', 'nude', 'pink'], ['bronze', 'coral', 'pessego'], ['dourado', 'bronze', 'champagne', 'marrom'], ['vinilico', 'cintilante', 'luminoso'], ['contorno', 'sombra', 'delineador', 'iluminador', 'lapis_labial', 'gloss'], 3, 'Contorno, brilho e boca com efeito espelhado.', 'Brilho em dois pontos, no máximo.'],
  criativa: [['pink', 'roxo', 'laranja', 'vermelho', 'azul', 'coral'], ['coral', 'pink', 'laranja'], ['multicor', 'azul', 'roxo', 'verde', 'laranja', 'pink'], ['cintilante', 'vinilico', 'matte'], ['sombra', 'delineador', 'brilho'], 3, 'Uma cor ou um traço inesperado como centro do look.', 'Brinque em um ponto e mantenha a pele limpa.'],
};
const DEFAULT_STYLE = { faculdade: 'natural', trabalho: 'elegante', dia: 'clean', almoco: 'romantica', jantar: 'elegante', encontro: 'romantica', festa: 'glam', casamento: 'softglam', formatura: 'softglam', evento_dia: 'delicada', evento_noite: 'marcante', fotos: 'softglam', viagem: 'natural' };
export const styleFor = (o, prefs) => prefs?.styles?.length && prefs.styles.includes(DEFAULT_STYLE[o]) ? DEFAULT_STYLE[o] : prefs?.styles?.[0] || DEFAULT_STYLE[o] || 'natural';

const TITLES = { protecao: 'Protetor solar', preparo: 'Preparação', primer: 'Primer', base: 'Base', corretivo_cor: 'Correção de cor', corretivo: 'Corretivo', contorno: 'Contorno', blush: 'Blush', po: 'Pó', iluminador: 'Iluminador', sobrancelha: 'Sobrancelhas', sombra: 'Sombra', olho_adaptado: 'Cor nos olhos', delineador: 'Delineado', curvex: 'Curvex', mascara: 'Máscara de cílios', brilho: 'Toque de brilho', balm: 'Preparo dos lábios', lapis_labial: 'Contorno dos lábios', boca: 'Lábios', gloss: 'Brilho', fixador: 'Fixação' };
const SLOT_CATS = { primer: ['primer'], base: ['base'], corretivo_cor: ['corretivo_cor'], corretivo: ['corretivo'], contorno: ['contorno'], blush: ['blush'], po: ['po_solto', 'po_compacto'], iluminador: ['iluminador'], sobrancelha: ['sobrancelha'], sombra: ['paleta', 'sombra'], delineador: ['delineador', 'lapis'], curvex: ['curvex'], mascara: ['mascara'], brilho: ['glitter'], balm: ['balm'], lapis_labial: ['lapis_labial'], boca: ['batom', 'tint', 'gloss'], gloss: ['gloss'], fixador: ['fixador', 'bruma'] };
const BRUSH_FOR = { base: ['base'], corretivo: ['corretivo'], corretivo_cor: ['corretivo'], contorno: ['contorno', 'blush'], blush: ['blush', 'contorno', 'po'], po: ['po'], iluminador: ['iluminador'], sobrancelha: ['sobrancelha'], sombra: ['esfumar', 'depositar'], olho_adaptado: ['esfumar', 'depositar'] };
const COLORED = new Set(['boca', 'blush', 'sombra', 'contorno', 'iluminador', 'lapis_labial', 'gloss']), SPONGY = new Set(['base', 'corretivo', 'po']), CREAMY = new Set(['creme', 'bastao', 'liquido', 'gel']);
const TECH = {
  protecao: 'Dois dedos de produto. Espere uns minutos: maquiagem sobre protetor úmido escorrega.', preparo: 'Camada fina, para a maquiagem deslizar sem acumular.', primer: 'Só onde os poros aparecem ou a maquiagem sai.',
  base: 'Uma camada fina no rosto todo e uma segunda só onde precisar.', corretivo_cor: 'Camada mínima, só sobre a mancha.', corretivo: 'Um ponto no canto interno e outro no fim da sombra da olheira. Esfume a borda, não o centro.',
  contorno: 'Encoste na altura da orelha, puxe até o meio da bochecha e esfume para cima.', blush: 'Comece dois dedos ao lado do nariz e suba em direção à têmpora.', po: 'Pressione pouco pó na testa, no nariz, no queixo e sob os olhos. Não varra.',
  iluminador: 'Alto das maçãs e arco do cupido.', sobrancelha: 'Fios curtos só nas falhas, depois penteie para cima.', sombra: 'Tom claro na pálpebra, médio no côncavo e o mais escuro no canto externo. Esfume em vai e vem.', olho_adaptado: 'Bem pouco produto no côncavo, em vai e vem. Fique longe da linha dos cílios e pare se arder.',
  delineador: 'Traços curtos do meio para fora, colados aos cílios. Una no fim.', curvex: 'Aperte na raiz por 5 segundos, antes da máscara.', mascara: 'Zigue-zague da raiz às pontas, duas camadas finas.', balm: 'Alguns minutos antes. Retire o excesso.',
  brilho: 'Pontos pequenos no alto da maçã ou na têmpora. Longe dos olhos.', lapis_labial: 'Desenhe o arco do cupido e o centro de baixo, depois ligue os cantos.', boca: 'Do centro para os cantos. Corrija a borda com o que sobrou na esponja.', gloss: 'Só no centro dos lábios, para dar volume.', fixador: 'A um palmo do rosto, em X e em T, de olhos fechados.',
};
const FINGERS = { protecao: 'Mãos limpas', preparo: 'Mãos limpas', primer: 'Ponta dos dedos', base: 'Ponta dos dedos, com batidinhas', corretivo: 'Dedo anelar, com batidinhas', corretivo_cor: 'Dedo anelar', po: 'O aplicador da embalagem ou uma esponja seca', blush: 'Ponta dos dedos, se for cremoso', contorno: 'Um pincel médio e macio', iluminador: 'Dedo indicador', sombra: 'Dedo anelar', olho_adaptado: 'Dedo anelar, com pouco produto', boca: 'O aplicador do produto', gloss: 'O aplicador do produto' };

const ref = (p) => ({ id: p.id, name: p.name, brand: p.brand, ...(p.mod ? { mod: p.mod } : { mod: 'skin' }) });
const hit = (p, list) => tonesOf(p).some((t) => list.includes(t));
const deep = (p) => Math.max(0, ...tonesOf(p).map((t) => TONES[t]?.[2] ?? 0));

function score(p, slot, o, r) {
  const [lip, cheek, eye, fins, , lvl] = r, want = ['boca', 'gloss', 'lapis_labial'].includes(slot) ? lip : ['blush', 'contorno', 'iluminador'].includes(slot) ? cheek : slot === 'sombra' ? eye : [];
  let s = SLOT_CATS[slot].includes(p.category) ? 1.5 : 0;
  const t = tonesOf(p); if (want.length) s += t.length ? (hit(p, want) ? 3 - 0.2 * Math.min(...t.map((x) => want.indexOf(x)).filter((i) => i >= 0)) : 0) : -0.5;
  if (fins.includes(p.finish)) s += 1; if (o.prefs?.finish && o.prefs.finish === p.finish) s += 0.7; if (p.favorite) s += 0.6;
  // De dia e leve, máscara marrom; no resto, preta
  if (slot === 'mascara') s += t.includes('marrom') === (lvl === 1 && !isNight(o.occasion)) ? 0.8 : 0;
  if (slot === 'boca' && t.length) s -= Math.abs(deep(p) - (o.focus === 'olhos' ? 1 : isNight(o.occasion) ? Math.min(3, lvl + 1) : lvl)) * 0.6;
  if (slot === 'sombra' && p.styleTips?.[o.styleKey]) s += 0.8;
  if (slot === 'boca' && p.category === 'gloss' && ['vinilico', 'luminoso'].some((f) => fins.includes(f))) s += 0.6;
  return s;
}

export const LACKS = {
  base: ['Sem base cadastrada', (h) => h.tinted ? `Use ${h.tinted.name}, que já tem cor, como única camada.` : 'Deixe a pele à mostra: protetor bem assentado e pó só onde brilha.'],
  corretivo: ['Sem corretivo cadastrado', (h) => h.tinted ? `Repita uma camada fina de ${h.tinted.name} na olheira. Ameniza, mas não cobre.` : 'A olheira vai aparecer um pouco. Leve a cor para as maçãs e a boca, que puxam o olhar para baixo.'],
  mascara: ['Sem máscara de cílios cadastrada', (h) => h.curvex ? `O ${h.curvex.name} sozinho já abre o olhar.` : h.delineador ? 'Um traço fino rente aos cílios dá definição.' : 'Penteie os cílios e deixe o destaque para a boca.'],
  sombra: ['Sem sombra cadastrada', (h) => h.eyeAlt ? `Dá para adaptar com ${h.eyeAlt.name}, em pó: veja a etapa "Cor nos olhos". Confira antes se o rótulo não proíbe usar perto dos olhos.` : 'O olho fica limpo e a boca vira o destaque.'],
  boca: ['Sem produto de boca disponível', () => 'Use um hidratante labial e deixe os olhos em destaque.'], blush: ['Sem blush disponível', () => 'Dê duas batidinhas do batom nas maçãs, se ele for cremoso.'],
  delineador: ['Sem delineador disponível', (h) => h.old ? `${h.old.name} foi comprado há mais de 2 anos. Produto de olho velho pode irritar, então deixei de fora. Se abriu há pouco tempo, informe a data na ficha.` : 'Esfume a cor mais escura que tiver rente aos cílios ou deixe o olho limpo.'],
  contorno: ['Sem contorno cadastrado', () => 'Suba o blush em direção à têmpora: já dá definição.'], fixador: ['Sem fixador cadastrado', (h) => h.po ? `Para durar, pressione ${h.po.name} com a esponja quase seca e leve para retocar.` : 'Para durar, faça camadas finas e espere cada uma assentar.'],
  iluminador: ['Sem iluminador cadastrado', (h) => h.glow ? `${h.glow.name}, na preparação, já dá viço.` : 'Deixe as maçãs sem pó: o brilho natural resolve.'],
};

// o: { occasion, style, focus: 'olhos' | 'boca', few, variant, anchor (id) }
export function buildLook(o, { products, skin = [], today, prefs = {} }) {
  o = { ...o, prefs }; const occasion = OCCASIONS[o.occasion] ? o.occasion : 'dia'; o.occasion = occasion; o.styleKey = STYLES[o.style] ? o.style : styleFor(occasion, prefs);
  const style = STYLES[o.style] ? o.style : styleFor(occasion, prefs), r = S[style], v = o.variant || 0, day = !isNight(occasion);
  const live = products.filter((p) => usable(p, today) && (autoFor(p, style) || p.id === o.anchor)), can = (slot) => live.filter((p) => usesOf(p).some((u) => SLOT_CATS[slot].includes(u)));
  const used = new Map(), chosen = {};
  const pick = (slot, idx = 0, list = can(slot)) => {
    const l = list.map((p) => { let s = score(p, slot, o, r); if (COLORED.has(slot)) for (const q of new Set([chosen.boca, chosen.blush, chosen.sombra])) if (q && q.id !== p.id) { const m = match(p, q); if (m) s += (m.score - 3) * 0.7; } if (used.has(p.id)) s += o.few ? 1.5 : -2; return { p, s }; }).sort((a, b) => b.s - a.s || a.p.id.localeCompare(b.p.id));
    const near = l.filter((e) => e.s >= l[0].s - (slot === 'boca' || slot === 'blush' ? 3 : 1.2)), x = l.length ? near[idx % near.length].p : null; if (x) { chosen[slot] = x; used.set(x.id, slot); } return x;
  };
  if (!live.some((p) => !['pincel', 'esponja', 'curvex', 'apontador', 'acessorio'].includes(p.category))) return null;
  const fixed = o.anchor && live.find((p) => p.id === o.anchor);
  if (fixed) { const slot = Object.keys(SLOT_CATS).find((k) => (k === 'boca' || k !== 'gloss') && SLOT_CATS[k].includes(fixed.category)); if (slot) { chosen[slot] = fixed; used.set(fixed.id, slot); } }
  const nLip = Math.max(1, can('boca').length);
  if (o.focus === 'olhos') { chosen.sombra || pick('sombra', v); chosen.boca || pick('boca', v); } else { chosen.boca || pick('boca', v); }
  chosen.blush || pick('blush', Math.floor(v / nLip));
  const want = new Set(['blush', 'boca', ...(o.few ? [] : ['primer', 'base', 'corretivo_cor', 'corretivo', 'po', 'sobrancelha', 'mascara', 'fixador', ...r[4]])]);
  if (o.focus === 'olhos') for (const s of ['sombra', 'delineador', 'mascara', 'curvex']) want.add(s);
  if (want.has('mascara')) want.add('curvex');
  if (o.few) for (const s of o.focus === 'olhos' ? ['corretivo'] : ['corretivo', 'mascara', 'po']) if (can(s).length && want.size < 5) want.add(s);
  if (!day && LONG.has(occasion)) want.add('fixador');
  for (const s of ['primer', 'base', 'corretivo_cor', 'corretivo', 'contorno', 'po', 'iluminador', 'sobrancelha', 'sombra', 'delineador', 'curvex', 'mascara', 'brilho', 'lapis_labial', 'gloss', 'fixador']) if (want.has(s) && !chosen[s]) pick(s, v);
  if (chosen.gloss && chosen.boca && (chosen.gloss.id === chosen.boca.id || ['gloss', 'tint'].includes(chosen.boca.category) || chosen.boca.finish === 'vinilico')) delete chosen.gloss;
  if (chosen.lapis_labial && chosen.boca?.id === chosen.lapis_labial.id) delete chosen.lapis_labial;
  // Correção de cor só entra em pele com cobertura
  if (chosen.corretivo_cor && !chosen.corretivo && !chosen.base) delete chosen.corretivo_cor;

  // Preparação vem da coleção de skincare
  const sk = skin.filter((p) => p.status === 'em_uso'), text = (p) => `${p.name} ${p.description || ''} ${p.howTo || ''}`.toLowerCase(), lipCare = (p) => /l[aá]bio|labial/.test(text(p));
  const tinted = sk.find((p) => p.category === 'protecao' && /com cor|cor \d/.test(text(p))), preps = sk.filter((p) => p.category === 'preparacao'), glow = live.find((p) => p.category === 'hidratante' && p.finish === 'luminoso') || preps.find((p) => /ilumin|glow|vi[cç]o/.test(text(p)));
  const matteDay = ['marcante', 'classica', 'esfumada'].includes(style), prep = live.find((p) => p.category === 'hidratante' && !(matteDay && p.finish === 'luminoso')) || (['clean', 'glam', 'romantica'].includes(style) && glow) || preps.find((p) => p !== glow) || (matteDay ? null : preps[0]);
  const sun = day ? (!chosen.base && tinted) || sk.filter((p) => p.category === 'protecao' && !lipCare(p)).sort((a, b) => /base de maquiagem|antes da make/.test(text(b)) - /base de maquiagem|antes da make/.test(text(a)))[0] : null;
  const balm = live.find((p) => p.category === 'balm') || (day ? sk.find((p) => p.category === 'protecao' && lipCare(p)) : null);
  const eyeAlt = want.has('sombra') && !chosen.sombra ? live.find((p) => p.texture === 'po' && usesOf(p).some((u) => ['contorno', 'blush'].includes(u)) && hit(p, ['bronze', 'marrom', 'terracota', 'pessego', 'coral', 'malva', 'taupe', 'laranja'])) : null;
  if (eyeAlt) chosen.olho_adaptado = eyeAlt;

  const creamy = (p) => p && CREAMY.has(p.texture);
  const order = ['preparo', 'protecao', 'balm', 'primer', 'base', 'corretivo_cor', 'corretivo', ...(creamy(chosen.contorno) ? ['contorno'] : []), ...(creamy(chosen.blush) ? ['blush'] : []), 'po', ...(creamy(chosen.contorno) ? [] : ['contorno']), ...(creamy(chosen.blush) ? [] : ['blush']), 'iluminador', 'sobrancelha', 'sombra', 'olho_adaptado', 'delineador', 'curvex', 'mascara', 'brilho', 'lapis_labial', 'boca', 'gloss', 'fixador'];
  const all = { ...chosen, preparo: prep, protecao: sun, balm: o.few ? null : balm };
  const tools = live.filter((p) => ['pincel', 'esponja'].includes(p.category));
  const toolFor = (slot, p) => {
    if (p.own) return { text: 'O aplicador do próprio produto', p: null };
    if (['delineador', 'lapis_labial', 'mascara', 'fixador', 'curvex', 'balm', 'brilho'].includes(slot)) return { text: 'O próprio produto', p: null };
    if (slot === 'boca' || slot === 'gloss') { const b = tools.find((t) => brushesOf(t).includes('labios')); return b ? { text: `${b.name}: pincel de lábios`, p: b } : { text: p.category === 'batom' && p.texture !== 'liquido' ? 'Direto da bala' : FINGERS.boca, p: null }; }
    const puff = tools.find((t) => t.puff && !t.spare) || tools.find((t) => t.puff), own = (k) => tools.find((t) => t.category === 'pincel' && brushesOf(t).includes(k) && !t.brushesUnsure);
    if (v % 2 && ['base', 'corretivo'].includes(slot) && own(slot)) return { text: own(slot).name, p: own(slot) };
    if (slot === 'po' && puff) return { text: `${puff.name}, seco`, p: puff };
    const sp = tools.find((t) => t.category === 'esponja' && !t.puff && !t.spare); if (sp && (SPONGY.has(slot) || (creamy(p) && ['blush', 'contorno', 'iluminador'].includes(slot)))) return { text: `${sp.name}, ${slot === 'po' ? 'quase seca' : 'úmida e bem espremida'}`, p: sp };
    for (const k of BRUSH_FOR[slot] || []) { const b = tools.find((t) => brushesOf(t).includes(k)); if (b) return { text: b.name, p: b }; }
    return { text: FINGERS[slot] || 'Ponta dos dedos', p: null };
  };
  const steps = order.filter((k) => all[k]).map((slot) => {
    const p = all[slot], t = toolFor(slot, p), skinItem = !p.mod || p.mod === 'skin', notes = [];
    if (!skinItem && ['boca', 'blush', 'lapis_labial', 'gloss'].includes(slot) && !tonesOf(p).length) notes.push('Você ainda não informou a cor. Confira se combina antes de aplicar.');
    if (!skinItem && isOld(p, today)) notes.push('Comprado há mais de 2 anos: confira cheiro, cor e textura antes de usar.');
    if (slot === 'protecao' && p === tinted && !chosen.base) notes.push('Já tem cor e faz o papel de base.');
    return { slot, title: TITLES[slot], ref: ref(p), how: skinItem ? p.howTo || TECH[slot] : p.useTips?.[slot] || (slot === 'sombra' && p.styleTips?.[style]) || howOf(p), technique: TECH[slot], tool: t.text, toolRef: t.p ? ref(t.p) : null, note: notes.join(' ') };
  });
  const old = products.find((p) => p.status === 'em_uso' && !p.needsConfirm && oldEye(p, today)), help = { tinted, eyeAlt, glow, old, po: chosen.po, curvex: chosen.curvex, delineador: chosen.delineador };
  const essential = o.few ? ['blush', 'boca', ...(o.focus === 'olhos' ? ['sombra', 'mascara'] : [])] : ['base', 'corretivo', 'blush', 'boca', 'mascara', ...[...want].filter((s) => ['sombra', 'delineador', 'contorno', 'iluminador', 'fixador'].includes(s))];
  const missing = [...new Set(essential)].filter((s) => !chosen[s] && LACKS[s]).map((s) => ({ slot: s, title: LACKS[s][0], alt: LACKS[s][1](help) }));

  const lip = chosen.boca, blush = chosen.blush, pairs = [[lip, blush], [lip, chosen.sombra || eyeAlt], [blush, chosen.sombra]].filter(([a, b]) => a && b && a.id !== b.id).map(([a, b]) => ({ a: a.name, b: b.name, m: match(a, b) })).filter((x) => x.m);
  // De uma paleta grande, só os tons que o estilo pede
  const rk = (t) => { const i = r[2].indexOf(t); return i < 0 ? 99 : i; };
  const pal = [...new Map([chosen.sombra || eyeAlt, blush, chosen.contorno, lip].filter(Boolean).flatMap((p) => (p === chosen.sombra && tonesOf(p).length > 3 ? [...tonesOf(p)].sort((a, b) => rk(a) - rk(b)).slice(0, 3) : tonesOf(p)).map((t) => [t, { tone: t, name: toneName(t), hex: hexOf(t), from: p.name }]))).values()];
  const main = lip && tonesOf(lip)[0], star = o.focus === 'olhos' ? 'olhos em destaque' : main ? `boca ${fem(main)}` : 'bochechas coradas';
  const makeItems = steps.filter((s) => s.ref.mod === 'make'), fin = [...new Set([lip, blush, chosen.po, chosen.sombra].filter((p) => p?.finish).map((p) => FINISHES[p.finish].toLowerCase()))];
  const colors = pairs.map((x) => `${x.a} com ${x.b}: ${x.m.why}`);
  if (!colors.length) colors.push(lip && blush && lip.id !== blush.id ? 'Falta a cor de algum produto na ficha. Complete para eu explicar a combinação.' : lip && blush ? 'O mesmo produto na boca e nas maçãs: não tem como errar o tom.' : 'Poucos produtos com cor neste look, então nada briga.');
  const finish = [r[7], fin.length ? `Acabamentos do look: ${listPt(fin)}.` : '', !chosen.po ? '' : creamy(blush) ? 'Os cremosos vêm antes do pó. Ao contrário, mancham.' : 'O pó vem antes do blush em pó, para ele deslizar.', day ? 'Confira na luz da janela antes de sair.' : 'À noite a luz apaga a cor: pode aplicar um pouco mais de blush.'].filter(Boolean);
  const carry = [chosen.po, lip].filter(Boolean).map((p) => p.name);
  const fix = [chosen.fixador ? `Termine com ${chosen.fixador.name}, a um palmo do rosto.` : LACKS.fixador[1](help), occasion === 'casamento' || occasion === 'formatura' ? 'Para o choro: pressione um lenço, sem esfregar.' : '', LONG.has(occasion) || !day ? carry.length ? `Leve para retocar: ${listPt(carry)}. Tire o brilho com um lenço antes do pó.` : '' : '', lip?.finish === 'vinilico' ? 'Espere o batom secar por completo antes de encostar os lábios.' : lip?.finish === 'matte' ? 'Batom matte: pressione um lenço e passe a segunda camada.' : ''].filter(Boolean);
  return { name: `${STYLES[style]}, ${star}`, desc: `${r[6]} Para ${occFor(occasion)}${o.few ? ', com poucos produtos' : ''}.`, occasion, style, focus: o.focus || null, few: !!o.few, variant: v, steps, missing, palette: pal, colors, finish, fix, count: new Set(makeItems.map((s) => s.ref.id)).size };
}
const sig = (l) => l.steps.filter((s) => s.ref.mod === 'make').map((s) => s.slot + s.ref.id).join();
// Opções realmente diferentes entre si. Pode devolver menos do que o pedido.
export function lookOptions(o, env, n = 3) {
  const out = [], seen = new Set();
  for (let v = o.variant || 0, k = 0; k < 24 && out.length < n; v++, k++) { const l = buildLook({ ...o, variant: v }, env); if (!l) break; const s = sig(l); if (!seen.has(s)) { seen.add(s); out.push(l); } }
  return out;
}
// Quantas opções de blush e boca existem: usado para "outra opção"
export const lookText = (l) => [`${l.name}`, l.desc, ...l.steps.map((s, i) => `${i + 1}. ${s.title}: ${s.ref.name}. ${s.how}`), ...l.fix].join('\n');

// ---------- Nécessaire
export const KITS = { faculdade: ['Faculdade', 4, 'faculdade'], trabalho: ['Trabalho', 5, 'trabalho'], dia: ['Dia a dia', 4, 'dia'], viagem: ['Viagem', 9, 'viagem'], fds: ['Fim de semana', 6, 'almoco'], festa: ['Festa', 7, 'festa'], evento: ['Evento especial', 7, 'casamento'] };
const NEED = ['corretivo', 'blush', 'boca', 'po', 'mascara', 'base', 'delineador', 'sobrancelha', 'sombra', 'iluminador', 'lapis_labial', 'fixador', 'primer'];
export function suggestKit(kind, { products, today, prefs }) {
  const [, max, occ] = KITS[kind] || KITS.dia, live = products.filter((p) => usable(p, today) && autoFor(p, 'natural')), look = buildLook({ occasion: occ, few: max < 6 }, { products, today, prefs }), out = [];
  const add = (p, why) => { if (p && !out.some((x) => x.id === p.id) && out.length < max) out.push({ id: p.id, why }); };
  // Multiuso primeiro: ocupa menos espaço
  for (const p of live.filter((x) => usesOf(x).length > 1 && !['pincel', 'fixador', 'base'].includes(x.category)).sort((a, b) => usesOf(b).length - usesOf(a).length).slice(0, 2)) add(p, `Vale por ${usesOf(p).length}: ${listPt(usesOf(p).map((u) => ONE[u]))}`);
  const covered = new Set(out.flatMap((x) => usesOf(live.find((p) => p.id === x.id))));
  for (const s of NEED) { if (SLOT_CATS[s].some((c) => covered.has(c)) && !(max > 6 && s === 'boca')) continue; const id = look?.steps.find((x) => x.slot === s)?.ref.id, p = live.find((x) => x.id === id) || live.find((x) => SLOT_CATS[s].includes(x.category)); if (p) { add(p, s === 'po' ? 'Para retocar o brilho' : s === 'boca' ? 'Para retocar a boca' : TITLES[s]); usesOf(p).forEach((u) => covered.add(u)); } }
  if (max > 6) for (const p of live.filter((x) => ['esponja', 'pincel', 'curvex'].includes(x.category)).slice(0, 2)) add(p, 'Aplicação');
  const lacks = ['corretivo', 'mascara', ...(max > 4 ? ['base'] : [])].filter((s) => !live.some((p) => usesOf(p).some((u) => SLOT_CATS[s].includes(u)))).map((s) => ONE[SLOT_CATS[s][0]]);
  return { items: out, lacks };
}
export { SLOT_CATS, SPONGE, MCATS };
