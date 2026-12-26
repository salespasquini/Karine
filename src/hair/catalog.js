// Vocabulário do módulo de cabelo. Nenhum dado pessoal aqui.
export const HCATS = {
  shampoo: 'Shampoos', condicionador: 'Condicionadores', m_hidratacao: 'Máscaras de hidratação', m_nutricao: 'Máscaras de nutrição', m_reconstrucao: 'Máscaras de reconstrução',
  leavein: 'Leave-ins', creme: 'Cremes para pentear', oleo: 'Óleos capilares', serum: 'Séruns', termico: 'Protetores térmicos', finalizador: 'Finalizadores', ondas: 'Definição de ondas', couro: 'Couro cabeludo', outros: 'Outros tratamentos',
};
export const TREATS = { hidratacao: 'Hidratação', nutricao: 'Nutrição', reconstrucao: 'Reconstrução', brilho: 'Brilho e cor', detox: 'Limpeza do couro' };
export const HPERIODS = { acordar: 'Ao acordar', banho: 'No banho', finalizacao: 'Depois do banho', noite: 'Antes de dormir' };
export const KINDS = { preshampoo: 'Pré-shampoo', shampoo: 'Shampoo', condicionador: 'Condicionador', mascara: 'Máscara', creme: 'Creme para pentear', leavein: 'Leave-in', termico: 'Proteção térmica', oleo: 'Óleo ou sérum', finalizacao: 'Finalização', noturno: 'Cuidado noturno', revitalizar: 'Revitalizar', tratamento: 'Tratamento' };
export const RINSE = { sim: 'Com enxágue', nao: 'Sem enxágue' };
const BY_CAT = { m_hidratacao: 'hidratacao', m_nutricao: 'nutricao', m_reconstrucao: 'reconstrucao' };
export const treatOf = (p) => p?.treat || BY_CAT[p?.category] || null;
export const isMask = (p) => !!BY_CAT[p.category];
const RX = { proteina: /prote[ií]na|queratina|keratin|amino[aá]cido|col[aá]geno|pept[ií]deo/i };
export const hasProtein = (p) => treatOf(p) === 'reconstrucao' || p.ingredients.some((i) => RX.proteina.test(i));
export const isRecon = (p) => treatOf(p) === 'reconstrucao';
export const KIND_OF = { shampoo: 'shampoo', condicionador: 'condicionador', m_hidratacao: 'mascara', m_nutricao: 'mascara', m_reconstrucao: 'mascara', leavein: 'leavein', creme: 'creme', oleo: 'oleo', serum: 'oleo', termico: 'termico', finalizador: 'finalizacao', ondas: 'finalizacao', couro: 'preshampoo', outros: 'tratamento' };
export const PERIOD_OF = (p) => p.rinse === 'sim' || ['shampoo', 'condicionador'].includes(p.category) || isMask(p) ? 'banho' : 'finalizacao';
export const ORDER_OF = { preshampoo: 10, shampoo: 20, tratamento: 30, mascara: 40, condicionador: 50, creme: 60, leavein: 10, termico: 40, oleo: 30, finalizacao: 50, noturno: 10, revitalizar: 10 };

// Dois produtos no mesmo dia. Mesmos níveis do módulo de pele: evitar, cuidado, ok.
export function pairHair(a, b) {
  const out = [], c = (x) => [a, b].some((p) => p.category === x), both = (f) => f(a) && f(b), add = (level, why) => out.push({ level, why, a, b });
  if (a.id === b.id) return out;
  if (both(isRecon)) add('evitar', 'São dois tratamentos de reconstrução. Proteína demais deixa o fio duro e quebradiço: use em semanas diferentes.');
  else if (both(isMask)) add('evitar', 'Uma máscara por lavagem já basta. Escolha pela necessidade do dia.');
  if (both((p) => p.category === 'shampoo')) add('cuidado', 'Intercale: um shampoo por lavagem.');
  if (c('condicionador') && [a, b].some(isMask)) add('cuidado', 'Na sua rotina a máscara entra no lugar do condicionador. Usar os dois pode pesar em fio fino.');
  if (c('leavein') && c('creme')) add('cuidado', 'No dia do creme de pentear, pule o leave-in. Juntos, pesam e tiram a definição.');
  if (both((p) => p.category === 'ondas' && !p.revive)) add('cuidado', 'Use um por vez: gelatina, mousse e modelador fazem a mesma função.');
  if ([a, b].some((p) => treatOf(p) === 'detox') && [a, b].some((p) => /salic[ií]lico/i.test(p.ingredients.join()))) add('evitar', 'Esfoliante e shampoo com ácido no mesmo dia irritam o couro cabeludo.');
  if (!both(isRecon) && [a, b].some(isRecon)) { const o = isRecon(a) ? b : a; if (hasProtein(o) && ['creme', 'leavein', 'm_hidratacao', 'm_nutricao'].includes(o.category)) add('cuidado', `${o.name} também tem proteína. No dia da reconstrução, prefira um sem.`); }
  return out;
}
