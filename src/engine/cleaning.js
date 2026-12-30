// Pausa da limpeza de pele. D é o dia da limpeza; a pausa vai de D-3 a D+3.
import { addDays, diffDays, dow, fmtFull, listPt } from './dates.js';
import { isExf, isEye, isLip, isRet, isStrong } from './actives.js';

export const CLEAN_RULES = { livre: 'Livre', antes_depois: 'Só antes e depois', bloqueado: 'Pausar' };
const has = (p, ...ks) => ks.some((k) => p.actives.includes(k));
const isPatch = (p) => p.category === 'espinha' && (has(p, 'hidrocoloide') || /patch|adesivo/i.test(`${p.name} ${p.description || ''}`));
export const exfoliates = (p) => isExf(p) || ['esfoliacao', 'aparelhos'].includes(p.category) || has(p, 'emoliente_cravos');

// Valor padrão, pelos ativos e pela categoria. O campo limpezaPro do produto vence.
export function defaultCleaning(p) {
  if (isPatch(p)) return 'livre';
  if (isRet(p) || isStrong(p) || exfoliates(p) || has(p, 'argila') || p.category === 'espinha') return 'bloqueado';
  if (isLip(p) || isEye(p) || p.category === 'limpeza' || p.category === 'hidratacao') return 'livre';
  if (p.category === 'protecao') return has(p, 'alcool', 'fragrancia') ? 'antes_depois' : 'livre';
  // Clareador suave de uso diário volta logo; sérum concentrado de niacinamida ou vitamina C espera
  if (p.category === 'tratamento') return has(p, 'clareador', 'tranexamico') ? 'antes_depois' : has(p, 'niacinamida', 'vitamina_c', 'melaleuca', 'alcool') ? 'bloqueado' : 'livre';
  return 'antes_depois';
}
export const cleaningRule = (p) => CLEAN_RULES[p.limpezaPro] ? p.limpezaPro : defaultCleaning(p);

export const cleaningDay = (ov) => addDays(ov.start, 3);
const relDay = (date, ov) => diffDays(cleaningDay(ov), date);

export function allowed(p, date, period, ov) {
  const r = relDay(date, ov), rule = cleaningRule(p);
  if (rule === 'bloqueado') return false;
  if (rule === 'antes_depois') return r !== 0 && r !== 1;
  // Área dos olhos: a máscara descansa no dia; o creme, na noite do dia e na manhã seguinte
  if (isEye(p)) return p.category === 'mascaras' ? r !== 0 : !((r === 0 && period === 'noite') || (r === 1 && period === 'manha'));
  return true;
}

export function applyCleaning(list, date, period, ov, products, byId) {
  const ok = (p) => p?.status === 'em_uso' && allowed(p, date, period, ov);
  return list.map((s) => {
    if (allowed(s.product, date, period, ov)) return s;
    if (s.product.category === 'protecao' && !isLip(s.product)) {
      // Nunca fica sem protetor: calmante primeiro, depois qualquer outro liberado
      const alts = products.filter((p) => p.category === 'protecao' && !isLip(p) && ok(p)), alt = alts.find((p) => has(p, 'pantenol')) || alts.find((p) => s.options.includes(p.id)) || alts[0];
      return alt ? { ...s, product: alt } : s;
    }
    const alt = ['limpeza', 'hidratacao'].includes(s.product.category) && s.options.map((id) => byId[id]).find(ok);
    return alt ? { ...s, product: alt } : null;
  }).filter(Boolean);
}

// Primeiro domingo depois da pausa: sem esfoliar, porque a limpeza já esfoliou
export const skipsExfoliation = (date, overrides = []) => dow(date) === 0 && overrides.some((o) => o.type === 'limpeza_pro' && addDays(o.end, 7 - dow(o.end)) === date);

export function cleaningText(date, ov, paused = []) {
  const r = relDay(date, ov), n = Math.abs(r);
  const why = r < 0 ? `${n === 1 ? 'Véspera' : `Faltam ${n} dias para o dia`} da limpeza de pele. Sem ativos fortes, para a pele não chegar sensível.`
    : r === 0 ? 'Dia da limpeza de pele. A extração deixa a pele sensível.'
      : r === 1 ? 'Dia seguinte à limpeza de pele. Ela ainda está sensível.'
        : `A pele ainda se recupera da limpeza. Os ativos fortes voltam depois de ${fmtFull(ov.end)}.`;
  return why + (paused.length ? ` Pausados: ${listPt(paused.map((p) => p.name))}.` : '');
}
export const SUNDAY_TEXT = 'Sem esfoliação neste domingo: a limpeza de pele já esfoliou.';
