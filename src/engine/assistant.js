// Assistente local: interpreta a pergunta e responde só com o que está no banco.
import { addDays, DAYS, dow, fmtFull, iso, listPt, weekOf } from './dates.js';
import { ACTIVES, detectActives, isExf, isEye, isOcclusive, isRet, isStrong, names, overlaps, pair } from './actives.js';
import { stepsFor, themeFor, THEMES, pauseNote, weekIssues, inRamp, rampText } from './schedule.js';
import { expiryStatus, missingInfo } from './expiry.js';
import { dayProgress, rangeProgress, streak, usage } from './stats.js';

export const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9%+ ]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set('de da do e a o os as com para facial cream creme gel mascara limpeza produto produtos meu minha esse esses essa dois qual posso usar skin cor protetor solar acido espuma calm shot baby'.split(' '));
// Apelidos vêm do próprio cadastro (campo nickname)
const nick = (p, words) => (p.nickname || []).some((n) => words.includes(n));

export function findProducts(q, products, generic) {
  const words = norm(q).split(' '), set = new Set(words), hits = [];
  const freq = {}; const tok = (p) => [...new Set(norm(`${p.name} ${p.brand}`).split(' '))].filter((w) => w.length > 2 && !STOP.has(w) && !generic?.has(w));
  for (const p of products) for (const w of tok(p)) freq[w] = (freq[w] || 0) + 1;
  for (const p of products) {
    let score = 0; for (const w of tok(p)) if (set.has(w)) score += 1 / freq[w];
    if (nick(p, words)) score += 1;
    if (score > 0 && generic) for (const w of new Set(norm(p.name).split(' '))) if (generic.has(w) && set.has(w)) score += 0.6; // desempata por palavra genérica
    if (score > 0) hits.push({ p, score: score + (p.status === 'em_uso' ? 0.01 : 0) });
  }
  hits.sort((a, b) => b.score - a.score);
  // cada palavra da pergunta aponta para o melhor produto que a contém
  const out = [];
  for (const h of hits) { const mine = tok(h.p).filter((w) => set.has(w)); if (mine.some((w) => !out.some((o) => tok(o).includes(w))) || h.score >= 1.01) out.push(h.p); }
  return out;
}
// Marca citada sem dizer qual produto: devolve os candidatos em uso
export function ambiguousBrands(q, products) {
  const words = new Set(norm(q).split(' ')), live = products.filter((p) => p.status === 'em_uso'), out = [];
  for (const brand of new Set(live.map((p) => p.brand))) {
    const bw = norm(brand).split(' ').filter((w) => w.length > 2 && !STOP.has(w));
    const mine = live.filter((p) => p.brand === brand);
    if (mine.length < 2 || !bw.some((w) => words.has(w))) continue;
    const named = mine.some((p) => norm(p.name).split(' ').some((w) => w.length > 2 && !STOP.has(w) && !bw.includes(w) && words.has(w)) || nick(p, [...words]));
    if (!named) out.push({ brand, items: mine });
  }
  return out;
}
const ALIAS = [['retinoide', /retino|retinal\b/], ['bha', /salicil|bha\b/], ['aha', /glicolic|latic|aha\b/], ['vitamina_c', /vitamina c\b|vit c\b/], ['niacinamida', /niacinamid/], ['tranexamico', /tranexamic/], ['hialuronico', /hialuron/], ['centella', /centella/], ['pantenol', /pantenol/], ['azelaico', /azelaic/], ['ceramida', /ceramida/], ['colageno', /colageno/], ['aloe', /aloe|babosa/], ['zinco', /zinco/], ['peptideo', /peptideo|matrixyl/], ['argila', /argila/], ['melaleuca', /melaleuca|tea tree/], ['fragrancia', /perfume|fragranc/], ['clareador', /clareador|arbutin|melazero/], ['protetor', /fps|filtro solar/], ['pdrn', /pdrn/], ['vitamina_e', /vitamina e\b/], ['peroxido', /peroxido/], ['bisabolol', /bisabolol/]];
export const findActives = (q) => ALIAS.filter(([, re]) => re.test(norm(q))).map(([k]) => k);

const words = (s) => s.split(' ').length;
const line = (s) => `${s.product.name}${s.amount ? `: ${s.amount.toLowerCase()}` : ''}`;
const routine = (date, period, ctx) => stepsFor(date, period, ctx).filter((s) => !s.optional);
const NOTE = 'Isso é orientação geral, não substitui dermatologista.';

export function answer(q, env) {
  const { ctx, logs, snaps, first, now, gaps = [] } = env, n = norm(q), today = iso(now), ps = ctx.products, use = ps.filter((p) => p.status === 'em_uso');
  const has = (re) => re.test(n), found = findProducts(q, ps), acts = findActives(q);
  const R = (text, extra = {}) => ({ text, ...extra });
  const nowPer = now.getHours() < 14 ? 'manha' : 'noite';

  if (has(/gravid|gestante|gestacao|amament|engravid/)) {
    const r = use.filter(isRet);
    return R(`Fale com sua médica antes de continuar. ${r.length ? `Na sua coleção, ${listPt(r.map((p) => p.name))} ${r.length > 1 ? 'têm' : 'tem'} retinoide, que não é indicado na gravidez nem na amamentação sem orientação médica.` : ''} Leve a lista de produtos à consulta.`, { products: r });
  }
  if (has(/\bmili(um|a|o|uns|ums)\b|(bolinha|pontinho|carocinho)s? branc/)) {
    const eye = use.filter((p) => isEye(p) && p.category !== 'mascaras'), occ = use.filter(isOcclusive), r = use.filter(isRet);
    return R(`Bolinhas brancas e firmes embaixo dos olhos costumam ser milium: queratina presa sob a pele.\n\n• Evite oclusivos grossos na olheira${occ.length ? `, como ${listPt(occ.map((p) => p.brand))}` : ''}.${eye.length ? ` Ali, fique só com ${listPt(eye.map((p) => p.name))}.` : ''}\n• Mantenha os retinoides${r.length ? ` (${listPt(r.map((p) => p.name))})` : ''} a 1 dedo de distância dos olhos.\n• Não esprema nem fure: pode marcar.\n• Peça a extração na limpeza de pele ou no dermatologista.\n\n${NOTE}`, { products: eye });
  }
  if (has(/ardend|ardeu|arde\b|ardencia|descam|irritad|irritou|irritacao|vermelh.*(pele|rosto)|repuxa|queimando/) && !has(/evolu|grafico/)) {
    const care = use.filter((p) => ['pantenol', 'bisabolol'].some((a) => p.actives.includes(a)) && p.category === 'hidratacao');
    return R(`Pare retinoides, ácidos e esfoliantes por 2 a 3 noites. Fique só com a limpeza e um reparador: ${care.map((p) => p.name).join(' ou ') || 'um hidratante calmante'}. De manhã, use o protetor para pele sensível. Volte com metade das noites.\n\nSe a ardência não passar, ou houver inchaço ou bolhas, procure um dermatologista.`, { products: care, action: { label: 'Ativar 3 noites de recuperação', override: 'recuperacao' } });
  }
  if (found.length < 2 && has(/espinha/) && !has(/marca|mancha/)) {
    const s = use.filter((p) => p.category === 'espinha'), ret = themeFor(today, ctx) === 'retinoide';
    return R(s.length ? `Você tem ${listPt(s.map((p) => p.name))}. ${ret ? 'Hoje é noite de retinoide: fique no adesivo e deixe o secativo para outra noite.' : 'O secativo vai só na espinha, em noites sem retinoide. O adesivo pode a qualquer hora.'}` : 'Não encontrei produto para espinha na sua coleção.', { products: s });
  }
  if (has(/combin|junt|mistur|mesma noite|mesmo dia|ao mesmo tempo|pode.* com |posso.* com /)) {
    const amb = ambiguousBrands(q, ps);
    if (amb.length) {
      const [x, y] = [amb[0].items, amb[1]?.items || found.filter((p) => !amb[0].items.includes(p)).slice(0, 1)];
      const bad = x.flatMap((i) => y.map((j) => [i, j, pair(i, j)[0]])).filter(([, , r]) => r?.level === 'evitar');
      return R(`Depende do produto. ${amb.map((b) => `Da ${b.brand} você tem ${listPt(b.items.map((p) => p.name))}.`).join(' ')}${bad.length ? `\n\nEvite na mesma noite:\n${bad.map(([i, j]) => `• ${i.name} com ${j.name}`).join('\n')}` : ''}\n\nDiga o nome dos dois para eu responder com certeza.`, { products: [...x, ...y] });
    }
    let a = found.slice(0, 2), label = null;
    if (a.length < 2 && acts.length) {
      const extra = acts.map((k) => ps.find((p) => p.status === 'em_uso' && p.actives.includes(k) && !a.includes(p))).filter(Boolean);
      a = [...a, ...extra].slice(0, 2);
      if (a.length === 2) label = `Usei como exemplo o que você tem com ${listPt(names(acts))}.`;
    }
    if (a.length < 2) return R('Diga o nome dos dois produtos. Por exemplo: "Posso combinar A e B?"');
    const r = pair(a[0], a[1]), w = r[0];
    const head = !w ? 'Não encontrei motivo de alerta entre eles.' : w.level === 'evitar' ? 'Melhor em noites separadas.' : w.level === 'cuidado' ? 'Pode, com cuidado.' : 'Combinam bem.';
    return R(`${a[0].name} e ${a[1].name}: ${head.charAt(0).toLowerCase() + head.slice(1)}\n\n${w ? w.why : 'Mesmo assim, introduza um produto por vez.'}${label ? `\n\n${label}` : ''}\n\n${NOTE}`, { products: a });
  }
  if (has(/venc|validade|expir/)) {
    const e = use.map((p) => ({ p, e: expiryStatus(p, today) })).filter((x) => x.e).sort((a, b) => a.e.days - b.e.days), miss = use.filter((p) => missingInfo(p).includes('validade'));
    const m = miss.length ? `\n\nAinda não sei a validade de ${miss.length} produtos em uso. Preencha a data de abertura e o símbolo do potinho (6M, 12M) para eu acompanhar.` : '';
    return R(e.length ? `${e.slice(0, 4).map(({ p, e: x }) => `${p.name}: ${x.days < 0 ? 'venceu' : 'vence'} em ${fmtFull(x.date)}`).join('\n')}${m}` : `Nenhum produto em uso tem validade registrada.${m}`, { products: e.slice(0, 4).map((x) => x.p) });
  }
  if (has(/frequencia|constan|consist|assidu|progresso|como estou indo|sequencia/) && !found.length) {
    const wk = rangeProgress(weekOf(today)[0], today, logs, ctx, snaps, first), mo = rangeProgress(addDays(today, -29), today, logs, ctx, snaps, first), st = streak(today, logs, ctx, snaps, first);
    if (!logs.length) return R('Você ainda não marcou nenhuma etapa. Comece pela rotina de hoje e eu acompanho daqui.');
    return R(`Nesta semana você fez ${Math.round(wk.pct * 100)}% das etapas. Nos últimos 30 dias, ${Math.round(mo.pct * 100)}%.\n\n${st ? `Sequência atual: ${st} ${st === 1 ? 'dia' : 'dias'} com pelo menos uma rotina completa.` : 'Sem sequência no momento.'}`);
  }
  if (has(/nao (est|entr|faz|uso|usei|inclu)|fora da rotina|sem uso|nao.*rotina|pouco us/)) {
    const inR = new Set(ctx.steps.filter((s) => s.active).flatMap((s) => s.options));
    const out = use.filter((p) => !inR.has(p.id)), paused = ps.filter((p) => p.status === 'pausado' && !inR.has(p.id));
    const u = usage(logs, addDays(today, -29)), idle = logs.length ? use.filter((p) => inR.has(p.id) && !u[p.id]) : [];
    return R([out.length ? `Em uso, mas fora da rotina fixa: ${listPt(out.map((p) => p.name))}.` : 'Todos os produtos em uso estão na rotina.', paused.length && `Pausados: ${listPt(paused.map((p) => `${p.name} (${p.brand})`))}.`, idle.length && has(/usei|pouco/) && `Sem registro nos últimos 30 dias: ${listPt(idle.map((p) => p.name))}.`].filter(Boolean).join('\n\n'), { products: [...out, ...paused] });
  }
  if (has(/esfoli|muitos ativos|exagerando|excesso|muito acido/)) {
    const ex = use.filter((p) => isExf(p) && !p.local), wk = weekOf(today).map((d) => ({ d, s: routine(d, 'noite', ctx).map((x) => x.product) }));
    const ed = wk.filter((x) => x.s.some(isExf)), rd = wk.filter((x) => x.s.some(isRet)), iss = weekIssues(today, ctx).filter((i) => i.level === 'evitar');
    const tot = ed.length + rd.length;
    return R(`Nesta semana são ${ed.length} ${ed.length === 1 ? 'noite' : 'noites'} com esfoliante (${listPt(ed.map((x) => DAYS[dow(x.d)])) || 'nenhuma'}) e ${rd.length} com retinoide (${listPt(rd.map((x) => DAYS[dow(x.d)])) || 'nenhuma'}).\n\n${iss.length ? `Atenção: ${iss[0].a.name} e ${iss[0].b.name} caem na mesma noite.` : 'Eles não caem na mesma noite.'} ${tot > 5 ? 'É bastante para uma pele que já descamou: considere tirar uma noite.' : 'O número é moderado, desde que a pele esteja confortável.'}\n\nEsfoliantes na coleção: ${listPt(ex.map((p) => p.name))}. Use um por vez.`, { products: ex });
  }
  if (has(/repetid|parecid|mesma funcao|duplicad|redundan/)) return R(overlaps(ps).map((g) => `${g.title}: ${listPt(g.items.map((p) => p.name))}. ${g.why}`).join('\n\n') || 'Não encontrei repetição.');
  if (has(/comprar|falta|preciso de|recomenda.*produto/) && !found.length) return R(gaps.length ? `Pela sua análise de pele:\n\n${gaps.join('\n\n')}` : 'Não tenho uma análise de lacunas registrada.');
  if (has(/adaptacao|semana 3|retinoide.*(comec|aument)/) && ctx.settings.routineStart) return R(inRamp(today, ctx.settings) ? `Você está na adaptação até ${fmtFull(addDays(ctx.settings.routineStart, 13))}: ${rampText(ctx)}` : 'A adaptação terminou. A grade completa está valendo.');

  const day = has(/\bamanha\b/) ? addDays(today, 1) : has(/\bontem\b/) ? addDays(today, -1) : (() => { const i = DAYS.findIndex((d) => n.includes(norm(d))); if (i < 0) return null; for (let k = 0; k < 7; k++) if (dow(addDays(today, k)) === i) return addDays(today, k); return null; })();
  if (!found.length && has(/serum|tratamento|ativo/) && has(/agora|hoje|devo|usar|utiliz|qual/) && !has(/contem|tem\b|com\b/)) {
    const d = day || today, t = routine(d, 'noite', ctx).filter((s) => s.group), am = routine(d, 'manha', ctx).filter((s) => s.product.category === 'tratamento');
    const morning = has(/manha/) || (!day && nowPer === 'manha' && !has(/noite/)), list = morning ? am : t;
    return R(list.length ? `${morning ? 'De manhã' : 'À noite'}: ${listPt(list.map(line))}.${list[0].how ? ` ${list[0].how}` : ''}${morning && t.length ? `\n\nMais tarde, à noite: ${listPt(t.map(line))}.` : ''}` : 'Nenhum tratamento neste horário. É descanso para a pele.', { products: list.map((s) => s.product) });
  }
  if (!found.length && (has(/rotina|passo|etapa/) || (has(/hoje|amanha|noite|manha/) && has(/o que|qual|devo|usar|uso|fazer/)) || (day && n.split(' ').length < 6))) {
    const d = day || today, ov = pauseNote(d, ctx), only = has(/noite/) ? ['noite'] : has(/de manha|da manha|pela manha/) ? ['manha'] : ['manha', 'noite'];
    const pr = dayProgress(d, logs, ctx, snaps[d]);
    return R([`${d === today ? 'Hoje' : `${DAYS[dow(d)].charAt(0).toUpperCase()}${DAYS[dow(d)].slice(1)}`}: ${THEMES[themeFor(d, ctx)].title.toLowerCase()}.${ov ? ` ${ov.text}` : ''}`, ...only.map((p) => `${p === 'manha' ? 'Manhã' : 'Noite'}\n${routine(d, p, ctx).map((s, i) => `${i + 1}. ${line(s)}`).join('\n')}`), d === today && pr.done ? `Você já fez ${pr.done} de ${pr.total} etapas.` : ''].filter(Boolean).join('\n\n'), { action: d === today ? { label: 'Abrir rotina', period: only.length === 1 ? only[0] : nowPer } : null });
  }
  if (acts.length && !(found.length === 1 && has(/para que|serve|como us|quando/)) && (has(/contem|tem\b|com\b|quais|qual|possui|onde/) || !found.length)) {
    const all = detectActives(q), k = acts[0] || all[0], m = ps.filter((p) => p.actives.includes(k) && p.status !== 'finalizado');
    const d = (p) => { const ing = p.ingredients.find((i) => ACTIVES[k].re.test(i)); return `${p.name} (${p.brand})${ing ? `: ${ing}` : ''}${p.status === 'pausado' ? ' · pausado' : ''}`; };
    return R(m.length ? `${ACTIVES[k].name}: ${m.length} ${m.length === 1 ? 'produto' : 'produtos'}.\n${m.map((p) => `• ${d(p)}`).join('\n')}\n\n${ACTIVES[k].role}.` : `Nenhum produto cadastrado tem ${ACTIVES[k].name.toLowerCase()}.`, { products: m });
  }
  const cat = [['protecao', /protetor|filtro/], ['hidratacao', /hidratante|hidratar/], ['limpeza', /sabonete|lavar o rosto|limpeza|demaquil/], ['esfoliacao', /esfoliante/], ['mascaras', /mascara/]].find(([, re]) => re.test(n));
  if (cat && (!found.length || words(n) < 5) && !found.some((p) => p.category !== cat[0])) {
    const list = use.filter((p) => p.category === cat[0]), tdy = [...routine(today, 'manha', ctx), ...routine(today, 'noite', ctx)].filter((s) => s.product.category === cat[0]);
    if (list.length) return R(`${tdy.length ? `Hoje: ${listPt([...new Set(tdy.map((s) => s.product.name))])}.\n\n` : 'Hoje não entra na rotina.\n\n'}Na coleção:\n${list.map((p) => `• ${p.name}: ${p.frequency.toLowerCase()}`).join('\n')}`, { products: list });
  }
  if (found.length) {
    const p = found[0], days = [...new Set(ctx.steps.filter((s) => s.active && s.options.includes(p.id)).flatMap((s) => s.days))];
    const next = Array.from({ length: 28 }, (_, i) => addDays(today, i)).find((d) => ['manha', 'noite'].some((x) => stepsFor(d, x, ctx).some((s) => s.product.id === p.id)));
    return R(`${p.name} (${p.brand}). ${p.benefits}\n\nComo usar: ${p.howTo}\nFrequência: ${p.frequency}.${next && days.length < 7 ? `\nPróximo uso: ${next === today ? 'hoje' : `${DAYS[dow(next)]}, ${fmtFull(next)}`}.` : ''}${p.cautions ? `\n\nCuidados: ${p.cautions}` : ''}`, { products: [p] });
  }
  return R('Não entendi essa pergunta. Consulto seus produtos, sua rotina, combinações, validade e frequência. Para perguntas abertas, toque em "Levar para o Claude".', { suggest: true });
}

export function suggestions(products) {
  const r = products.filter((p) => p.status === 'em_uso' && isStrong(p) && p.category === 'tratamento').slice(0, 2);
  return SUGGESTIONS.flatMap((s) => s !== 'COMBINAR' ? [s] : r.length === 2 ? [`Posso combinar ${r[0].name} e ${r[1].name}?`] : []);
}
const SUGGESTIONS = ['Qual é minha rotina de hoje?', 'Qual sérum devo utilizar agora?', 'COMBINAR', 'Qual produto contém niacinamida?', 'Estou utilizando muitos esfoliantes?', 'Quais produtos não estão na minha rotina?', 'Como está minha frequência de cuidados?', 'Qual produto está próximo do vencimento?', 'Minha pele está ardendo', 'O que falta comprar?'];

// Texto para colar no Claude, com os dados reais
export function contextFor(q, env) {
  const { ctx, now, profile } = env, today = iso(now);
  return [`Você é minha assistente de skincare. Use só os dados abaixo, não invente produtos nem ingredientes e não substitua o dermatologista.`, `Pergunta: ${q || '(escreva aqui)'}`,
    profile?.skin && `Minha pele: ${profile.skin}. Objetivos: ${listPt(profile.goals || [])}.`,
    `Produtos em uso:\n${ctx.products.filter((p) => p.status === 'em_uso').map((p) => `- ${p.name} (${p.brand}): ${p.ingredients.join(', ')}`).join('\n')}`,
    `Minha semana, à noite:\n${weekOf(today).map((d) => `- ${DAYS[dow(d)]}: ${routine(d, 'noite', ctx).map((s) => s.product.name).join(' > ')}`).join('\n')}`,
    `Manhã: ${routine(today, 'manha', ctx).map((s) => s.product.name).join(' > ')}`].filter(Boolean).join('\n\n');
}
export { isStrong };
