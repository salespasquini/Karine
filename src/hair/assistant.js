// Assistente de cabelo: responde só com os produtos e a rotina do módulo de cabelo.
import { addDays, DAYS, diffDays, dow, fmtFull, iso, listPt, weekOf } from '../engine/dates.js';
import { expiryStatus } from '../engine/expiry.js';
import { findProducts, norm } from '../engine/assistant.js';
import { rangeProgress, streak, usage } from '../engine/stats.js';
import { HCATS, HPERIODS, TREATS, RINSE, hasProtein, isMask, isRecon, pairHair, treatOf } from './catalog.js';
import { hairDay, hairIssues, hairTheme, HTHEMES, isTreatDay, nextTreats, treatsOn, RECON_GAP, nthText } from './schedule.js';
import { missingHair } from './reminders.js';

// Palavras comuns no nome dos produtos: sozinhas não identificam nenhum
const GENERIC = new Set('leave shampoo condicionador capilar cabelo cabelos pentear oleo ondas onda cachos nutri nutricao hidratacao reconstrucao reparacao proteina brilho banho noturna noturno gelatina mousse perfume sem frizz hidratante super waves bond repair pre in'.split(' '));
const Cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const when = (d, today) => d === today ? 'hoje' : d === addDays(today, 1) ? 'amanhã' : `${DAYS[dow(d)]}, ${fmtFull(d)}`;
const NOTE = 'Isso é orientação geral, não substitui dermatologista.';
const bullets = (l) => l.map((p) => `• ${p.name} (${p.brand})`).join('\n');
const how = (p) => [p.howTo, p.pauseText && `Pausa: ${p.pauseText}.`].filter(Boolean).join(' ');

// O último registro do diário pode pedir uma mudança de plano
export function diaryHint(last, ctx, today) {
  if (!last || diffDays(last.date, today) > 10) return null;
  const m = last.m || {};
  if (m.quebra >= 3 || m.pontas >= 4) return { t: 'reconstrucao', why: 'Você registrou bastante quebra no diário.' };
  if (m.ressecamento >= 3) return { t: 'hidratacao', why: 'Você registrou o cabelo ressecado no diário.' };
  if (m.oleosidade >= 3) return { t: 'detox', why: 'Você registrou bastante oleosidade no diário.' };
  return null;
}

export function hairAnswer(q, env) {
  const { ctx, logs, snaps, first, now, lastDiary } = env, n = norm(q), today = iso(now), ps = ctx.products, use = ps.filter((p) => p.status === 'em_uso');
  const has = (re) => re.test(n), found = findProducts(q, ps, GENERIC), R = (text, extra = {}) => ({ text, ...extra }), open = { label: 'Abrir rotina capilar', hair: true };
  const inR = new Set(ctx.steps.filter((s) => s.active).flatMap((s) => s.options));
  if (!ps.length) return R('Você ainda não tem produtos de cabelo cadastrados. Comece por Haircare, Meus produtos.');

  if (has(/queda|caindo|careca|falha|feridas?\b|machucad|sangr|alergia/)) return R(`Perder até uns 100 fios por dia é comum. Procure um dermatologista se a queda aumentou, se aparecerem falhas, feridas ou coceira forte. Eu organizo a rotina, não avalio a causa.\n\nAté lá, evite prender o cabelo molhado, coques apertados e excesso de produto na raiz.`);
  if (has(/venc|validade|expir/)) {
    const e = use.map((p) => ({ p, e: expiryStatus(p, today) })).filter((x) => x.e).sort((a, b) => a.e.days - b.e.days), miss = use.filter((p) => missingHair(p).includes('validade')).length;
    const m = miss ? `\n\nAinda não sei a validade de ${miss} produtos de cabelo. Preencha em Dados dos produtos e eu aviso antes.` : '';
    return R(e.length ? `${e.slice(0, 4).map(({ p, e: x }) => `${p.name}: ${x.days < 0 ? 'venceu' : 'vence'} em ${fmtFull(x.date)}`).join('\n')}${m}` : `Nenhum produto de cabelo tem validade registrada.${m}`, { products: e.slice(0, 4).map((x) => x.p) });
  }
  if (has(/reconstru|proteina/) && has(/muit|frequen|excess|demais|exager|quantas/)) {
    const a = nextTreats(today, ctx, 42).filter((x) => x.t === 'reconstrucao'), iss = hairIssues(today, ctx).filter((x) => x.recon), past = [...new Set(logs.filter((l) => l.date >= addDays(today, -59) && ctx.byId[l.productId] && isRecon(ctx.byId[l.productId])).map((l) => l.date))].sort();
    const gaps = past.slice(1).map((d, i) => diffDays(past[i], d)), tight = iss.length || gaps.some((g) => g < RECON_GAP), soft = use.filter((p) => hasProtein(p) && !isRecon(p) && inR.has(p.id));
    return R([a.length ? `${tight ? 'Sim, está apertado.' : 'Não, o intervalo está bom.'} No plano: ${listPt(a.slice(0, 3).map((x) => fmtFull(x.date)))}, com ${a[0].s.product.name}.` : 'Não. Não há reconstrução nas próximas 6 semanas.', past.length ? `Feitas nos últimos 60 dias: ${past.length}${gaps.length ? `, com intervalo mínimo de ${Math.min(...gaps)} dias` : ''}.` : 'Você ainda não registrou nenhuma.', soft.length && `Um pouco de proteína também vem de ${listPt(soft.map((p) => p.name))}.`, 'Se o cabelo ficar duro ou áspero, pule a próxima e hidrate.'].filter(Boolean).join('\n\n'), { products: [...new Set(a.map((x) => x.s.product))] });
  }
  if (has(/combin|junt|mistur|mesmo dia|ao mesmo tempo|pode.* com |posso.* com /)) {
    if (found.length >= 2) {
      const [a, b] = found, r = pairHair(a, b), w = r.sort((x) => x.level === 'evitar' ? -1 : 1)[0];
      return R(`${a.name} e ${b.name}: ${!w ? 'não vi motivo de alerta.' : w.level === 'evitar' ? 'melhor em dias separados.' : 'pode, com cuidado.'}${w ? `\n\n${w.why}` : ''}\n\n${NOTE}`, { products: [a, b] });
    }
    const th = hairTheme(today, ctx), d = isTreatDay(th) || hairDay(today, ctx).length ? today : null, plan = hairDay(d || today, ctx).filter((s) => !s.optional && s.period !== 'acordar');
    return R(`Uma combinação que funciona, nesta ordem, é a de hoje:\n${plan.map((s, i) => `${i + 1}. ${s.product.name}`).join('\n')}\n\nEvite no mesmo dia:\n• Duas máscaras\n• Leave-in com creme de pentear\n• Dois modeladores, como gelatina e mousse\n• Duas reconstruções na mesma quinzena\n\nPara um par específico, escreva o nome dos dois.`, { products: plan.map((s) => s.product) });
  }
  if (has(/nao (est|entr|faz|uso|usei|sendo)|aproveit|sem uso|fora da rotina|parad[oa]|esquecid/)) {
    const out = use.filter((p) => !inR.has(p.id)), paused = ps.filter((p) => p.status === 'pausado'), u = usage(logs, addDays(today, -29)), idle = logs.length && first <= addDays(today, -30) ? use.filter((p) => inR.has(p.id) && !u[p.id]) : [];
    return R([out.length ? `Em uso, mas fora da rotina: ${listPt(out.map((p) => p.name))}.` : 'Todos os produtos em uso estão na rotina.', paused.length && `Pausados: ${listPt(paused.map((p) => p.name))}.`, idle.length && `Na rotina, mas sem registro em 30 dias: ${listPt(idle.map((p) => p.name))}.`].filter(Boolean).join('\n\n'), { products: [...out, ...paused, ...idle].slice(0, 12) });
  }
  if (has(/defin|sem forma|onda.*(murch|pesad|cai)|melhorar.*onda|ondas? melhor/) && found.length < 1) {
    const fin = new Set(ctx.steps.filter((s) => s.active && s.kind === 'finalizacao').flatMap((s) => s.options)), ondas = use.filter((p) => p.category === 'ondas'), fix = ondas.some((p) => fin.has(p.id)) ? ondas.filter((p) => fin.has(p.id)) : ondas, m = lastDiary?.m || {}, heavy = m.oleosidade >= 3 || m.definicao <= 1;
    return R(`Quatro ajustes que mais mudam a onda:\n1. Finalize com o cabelo encharcado.\n2. Creme de pentear ou leave-in, nunca os dois.\n3. Um modelador por vez${fix.length ? `: ${listPt(fix.map((p) => p.name)).replace(/ e (?=[^e]*$)/, ' ou ')}` : ''}. Amasse e não mexa até secar.\n4. Seque com camiseta de algodão e difusor morno, ou ao natural.${heavy ? '\n\nSeu último registro sugere ondas pesadas: use menos creme e antecipe a limpeza do couro cabeludo.' : ''}\n\nSe estiver duro, é sinal de proteína demais. Se estiver elástico, de menos.`, { products: fix, action: { label: 'Ver guia das ondas', page: 'h-guia' } });
  }
  if (has(/\b(elastic|emborrach)/)) return R('Fio elástico quando molhado pode ser falta de proteína. Você pode antecipar a reconstrução uma vez e hidratar na lavagem seguinte.', { products: use.filter(isRecon) });
  if (has(/\b(dur[oa]|aspero|aspera|rigid)/)) return R('Fio duro ou áspero pode ser proteína demais. Pule a próxima reconstrução e fique na hidratação por 2 semanas.', { products: use.filter((p) => treatOf(p) === 'hidratacao') });
  if (has(/frizz|arrepiad/) && !found.length) { const l = use.filter((p) => /frizz/i.test(`${p.benefits} ${p.description}`)); return R(`Contra o frizz: água na hora de finalizar, camiseta de algodão no lugar da toalha e nada de pentear seco.${l.length ? `\n\nNa sua coleção, ajudam:\n${bullets(l)}` : ''}`, { products: l }); }

  const treatQ = has(/nutric|nutrit/) ? 'nutricao' : has(/hidrata/) ? 'hidratacao' : has(/reconstru|proteina/) ? 'reconstrucao' : has(/brilho|cor\b/) ? 'brilho' : null;
  if (treatQ && !found.length && has(/quais|qual|produto|tenho|meus|minha/) && !has(/hoje|quando/)) {
    const l = ps.filter((p) => treatOf(p) === treatQ && p.status !== 'finalizado'), nx = nextTreats(today, ctx).find((x) => x.t === treatQ);
    return R(`${l.length ? `${TREATS[treatQ]}: ${l.length} ${l.length === 1 ? 'produto' : 'produtos'}.\n${bullets(l)}` : `Nenhum produto seu está marcado como ${TREATS[treatQ].toLowerCase()}.`}${nx ? `\n\nPróximo no cronograma: ${when(nx.date, today)}, com ${nx.s.product.name}.` : ''}`, { products: l });
  }
  if (has(/mascara/) && !found.length) {
    const nx = nextTreats(today, ctx).find((x) => isMask(x.s.product)), all = use.filter(isMask);
    return R(nx ? `${Cap(when(nx.date, today))}: ${nx.s.product.name}, que é de ${TREATS[nx.t].toLowerCase()}. ${how(nx.s.product)}${all.length > 1 ? `\n\nSuas outras máscaras: ${listPt(all.filter((p) => p !== nx.s.product).map((p) => `${p.name} (${TREATS[treatOf(p)].toLowerCase()})`))}.` : ''}` : 'Não há máscara no seu cronograma.', { products: nx ? [nx.s.product] : all });
  }
  if (has(/leave|creme (de|para) pentear|sem enxague/) && !found.length) {
    const pick = (d) => hairDay(d, ctx).filter((s) => !s.optional && ['leavein', 'creme'].includes(s.product.category)), d = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(today, i)).find((x) => pick(x).length), l = d ? pick(d) : [], all = use.filter((p) => ['leavein', 'creme'].includes(p.category));
    return R(l.length ? `${Cap(when(d, today))}: ${l[0].product.name}, ${l[0].amount.toLowerCase()}. ${l[0].how || how(l[0].product)}${l[0].product.category === 'creme' ? '\n\nÉ dia de creme de pentear, então pule o leave-in.' : ''}\n\nNa semana:\n${weekOf(today).map((x) => `• ${Cap(DAYS[dow(x)])}: ${listPt(pick(x).map((s) => s.product.name)) || 'nenhum'}`).join('\n')}` : 'Nenhum leave-in na rotina.', { products: l.length ? l.map((s) => s.product) : all });
  }
  if (has(/difusor|secador|termic|calor|chapinha/) && !found.length) { const l = use.filter((p) => p.heat || p.category === 'termico'); return R(l.length ? `Antes do difusor ou secador, use um destes:\n${bullets(l)}\n\nAr morno, velocidade baixa.` : 'Nenhum produto seu tem proteção térmica registrada. Confira os rótulos antes de usar calor.', { products: l }); }
  if (has(/frequencia|constan|progresso|como estou indo|sequencia/) && !found.length) {
    if (!logs.length) return R('Você ainda não marcou nenhuma etapa do cabelo. Comece pela rotina de hoje e eu acompanho daqui.');
    const wk = rangeProgress(weekOf(today)[0], today, logs, ctx, snaps, first), mo = rangeProgress(addDays(today, -29), today, logs, ctx, snaps, first), st = streak(today, logs, ctx, snaps, first);
    return R(`Nesta semana você fez ${Math.round(wk.pct * 100)}% das etapas do cabelo. Nos últimos 30 dias, ${Math.round(mo.pct * 100)}%.\n\nSequência atual: ${st} ${st === 1 ? 'dia' : 'dias'}.`);
  }
  const di = DAYS.findIndex((d) => n.includes(norm(d))), day = has(/\bamanha\b/) ? addDays(today, 1) : di >= 0 ? [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(today, i)).find((d) => dow(d) === di) : today;
  if (has(/tratamento|cronograma/) && !found.length) {
    const t = treatsOn(day, ctx), nx = nextTreats(addDays(day, 1), ctx).slice(0, 3), hint = diaryHint(lastDiary, ctx, today), soon = hint && nextTreats(today, ctx, 8).find((x) => x.t === hint.t);
    const h = hint && hairTheme(day, ctx) !== hint.t && use.some((p) => treatOf(p) === hint.t) ? `\n\n${hint.why} ${soon ? `A ${TREATS[hint.t].toLowerCase()} já está no plano: ${when(soon.date, today)}. Não precisa antecipar.` : `Se quiser, troque por ${TREATS[hint.t].toLowerCase()} na próxima lavagem.`}` : '';
    return R(`${t.length ? `${Cap(when(day, today))} é ${HTHEMES[hairTheme(day, ctx)].title.toLowerCase()}: ${listPt(t.map((s) => `${s.product.name}${s.timer ? `, ${s.timer} min` : ''}`))}. ${how(t[0].product)}` : `${Cap(when(day, today))} não tem tratamento. ${hairTheme(day, ctx) === 'leve' ? 'É dia leve, só condicionador e finalização.' : 'Siga a rotina básica.'}`}${h}\n\nDepois:\n${nx.map((x) => `• ${Cap(when(x.date, today))}: ${TREATS[x.t].toLowerCase()}, com ${x.s.product.name}`).join('\n')}`, { products: t.map((s) => s.product), action: day === today ? open : null });
  }
  if (!found.length && has(/rotina|hoje|amanha|passo|etapa|lavar|lavagem|usar/)) {
    const l = hairDay(day, ctx).filter((s) => !s.optional);
    return R(`${Cap(when(day, today))}: ${HTHEMES[hairTheme(day, ctx)].title.toLowerCase()}.\n\n${Object.entries(HPERIODS).map(([k, t]) => { const x = l.filter((s) => s.period === k); return x.length ? `${t}\n${x.map((s, i) => `${i + 1}. ${s.product.name}: ${s.amount.toLowerCase()}`).join('\n')}` : ''; }).filter(Boolean).join('\n\n')}`, { action: day === today ? open : null });
  }
  const cat = [['shampoo', /shampoo/], ['condicionador', /condicionador/], ['oleo', /oleo/], ['ondas', /gelatina|mousse|modelador/]].find(([, re]) => re.test(n));
  if (cat && (!found.length || has(/quais|quantos/))) { const l = use.filter((p) => p.category === cat[0]); if (l.length) return R(`${HCATS[cat[0]]}:\n${bullets(l)}`, { products: l }); }
  if (found.length) {
    const p = found[0], nx = Array.from({ length: 42 }, (_, i) => addDays(today, i)).find((d) => hairDay(d, ctx).some((s) => s.product.id === p.id)), st = ctx.steps.find((s) => s.options.includes(p.id) && s.nth?.length);
    return R(`${p.name} (${p.brand}). ${p.benefits}\n\nComo usar: ${how(p)}${p.rinse ? ` ${RINSE[p.rinse]}.` : ''}\nFrequência: ${p.frequency}${st ? ` (${nthText(st)})` : ''}.${nx ? `\nPróximo uso: ${when(nx, today)}.` : ''}${p.cautions ? `\n\nCuidados: ${p.cautions}` : ''}`, { products: [p] });
  }
  const ing = n.match(/(?:com|contem|tem) ([a-z0-9 ]{4,})$/)?.[1]?.trim();
  if (ing) { const l = ps.filter((p) => norm(p.ingredients.join(' ')).includes(ing)); if (l.length) return R(`Com ${ing}:\n${bullets(l)}`, { products: l }); }
  return R('Não entendi essa pergunta. Consulto seus produtos de cabelo, a rotina, o cronograma, combinações e validade. Para perguntas abertas, toque em "Levar para o Claude".', { suggest: true });
}
export const HAIR_SUGGESTIONS = ['Qual tratamento devo fazer hoje?', 'Qual máscara devo usar na próxima lavagem?', 'Quais produtos meus são de nutrição?', 'Qual leave-in devo usar?', 'Estou fazendo reconstrução com muita frequência?', 'Quais produtos posso combinar?', 'Quais produtos ainda não estão sendo aproveitados?', 'Como posso melhorar a definição das minhas ondas?', 'Qual produto está próximo do vencimento?'];
export function hairContext(q, { ctx, now, profile }) {
  const today = iso(now);
  return ['Você é minha assistente de cabelo. Use só os dados abaixo, não invente produtos nem ingredientes e não substitua o dermatologista.', `Pergunta: ${q || '(escreva aqui)'}`,
    profile && `Meu cabelo: ${(profile.traits || []).map(([k, v]) => `${k}: ${v}`).join('; ')}. Objetivos: ${listPt(profile.goals || [])}.`,
    `Produtos em uso:\n${ctx.products.filter((p) => p.status === 'em_uso').map((p) => `- ${p.name} (${p.brand}, ${HCATS[p.category]}): ${p.ingredients.join(', ') || 'ingredientes não informados'}`).join('\n')}`,
    `Minha semana:\n${weekOf(today).map((d) => `- ${DAYS[dow(d)]}: ${hairDay(d, ctx).filter((s) => !s.optional).map((s) => s.product.name).join(' > ')}`).join('\n')}`].filter(Boolean).join('\n\n');
}
