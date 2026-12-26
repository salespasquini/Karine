// Dicionário de ativos e regras de combinação. Texto sempre condicional:
// concentração, fórmula e estado da pele mudam o resultado.
export const ACTIVES = {
  retinoide: { name: 'Retinoide', role: 'Renova a pele, clareia marcas e firma', strong: true, re: /retin(al|ol|oate|yl)|retinoic|retinoide|adapalen|tretino|bakuchiol(?=.*retin)/i },
  aha: { name: 'Ácido AHA (glicólico, lático, mandélico)', role: 'Esfolia a superfície e uniformiza', strong: true, re: /glyc?olic|glic[óo]lico|lactic acid|[áa]cido l[áa]tico|mandelic|mand[ée]lico/i },
  bha: { name: 'Ácido salicílico (BHA)', role: 'Desobstrui os poros', strong: true, re: /salicylic|salic[íi]lico/i },
  esfoliante_fisico: { name: 'Esfoliação física', role: 'Remove pele morta por atrito ou vibração', strong: true, re: /ultrass[ôo]nic|apricot seed|walnut shell|casca de arroz|perlite/i },
  azelaico: { name: 'Ácido azelaico', role: 'Acalma vermelhidão e clareia', strong: true, re: /azela(ic|ico)|azeloglic/i },
  peroxido: { name: 'Peróxido de benzoíla', role: 'Combate a acne', strong: true, re: /benzoyl peroxide|per[óo]xido de benzo/i },
  vitamina_c: { name: 'Vitamina C', role: 'Antioxidante, dá viço', re: /ascorb|vitamina c\b/i },
  niacinamida: { name: 'Niacinamida', role: 'Barreira, poros e tom', re: /niacinamid/i },
  tranexamico: { name: 'Ácido tranexâmico', role: 'Clareia marcas', re: /tranex/i },
  clareador: { name: 'Outros clareadores', role: 'Uniformizam o tom', re: /arbutin|melazero|melasyl|illuminyl|thiamidol|kojic|k[óo]jico/i },
  peptideo: { name: 'Peptídeos', role: 'Firmeza', re: /peptide|pept[íi]deo|matrixyl/i },
  hialuronico: { name: 'Ácido hialurônico', role: 'Hidratação', re: /hyaluron|hialur/i },
  pantenol: { name: 'Pantenol', role: 'Acalma e repara', re: /panthenol|pantenol/i },
  centella: { name: 'Centella', role: 'Acalma', re: /centella|madecass|asiatic/i },
  bisabolol: { name: 'Bisabolol', role: 'Acalma', re: /bisabolol/i },
  ceramida: { name: 'Ceramidas', role: 'Repõem a barreira', re: /ceramid/i },
  aloe: { name: 'Aloe vera', role: 'Refresca', re: /aloe/i },
  alantoina: { name: 'Alantoína', role: 'Acalma', re: /allantoin|alanto[íi]na/i },
  zinco: { name: 'Zinco', role: 'Controla a oleosidade', re: /zinc (pca|gluconate)|zinco/i },
  vitamina_e: { name: 'Vitamina E', role: 'Antioxidante', re: /tocopher|vitamina e\b/i },
  cafeina: { name: 'Cafeína', role: 'Ajuda a desinchar', re: /caffeine|cafe[íi]na/i },
  oclusivo: { name: 'Vaselina', role: 'Sela e protege', re: /petrolatum|vaselina/i },
  protetor: { name: 'Filtro solar', role: 'Protege do sol', re: /\bfps\b|\bspf\b|octocrylene|avobenzone|methoxydibenzoylmethane|ethylhexyl triazone|bemotrizinol/i },
  argila: { name: 'Argila', role: 'Absorve oleosidade', re: /kaolin|argila|bentonite/i },
  melaleuca: { name: 'Melaleuca', role: 'Purificante', re: /melaleuca|tea tree/i },
  colageno: { name: 'Colágeno', role: 'Hidrata a superfície', re: /collagen|col[áa]geno/i },
  pdrn: { name: 'PDRN', role: 'Viço e reparo', re: /pdrn|sodium dna/i },
  alcool: { name: 'Álcool', role: 'Pode ressecar', re: /alcohol denat|[áa]lcool\b/i },
  fragrancia: { name: 'Perfume', role: 'Pode irritar pele sensível', re: /parfum|fragrance|perfume/i },
  oleo_limpeza: { name: 'Óleo de limpeza', role: 'Dissolve protetor e make', re: /óleo de limpeza|cleansing oil/i },
  micelar: { name: 'Micelas', role: 'Limpeza sem enxágue', re: /micela/i },
  limpeza_suave: { name: 'Limpeza suave', role: 'Limpa sem agredir', re: /cocamidopropyl|coco-glucoside/i },
  emoliente_cravos: { name: 'Trietanolamina', role: 'Amolece cravos', re: /trietanolamina/i },
  hidrocoloide: { name: 'Hidrocoloide', role: 'Protege a espinha', re: /hydrocolloid|hidrocoloide/i },
  peel_off: { name: 'Peel-off', role: 'Remoção por tração', strong: true, re: /peel-?off/i },
};
export const isExf = (p) => p.actives.some((a) => ['aha', 'bha', 'esfoliante_fisico', 'peel_off'].includes(a));
export const isRet = (p) => p.actives.includes('retinoide');
export const isStrong = (p) => !p.local && p.actives.some((a) => ACTIVES[a]?.strong);
// Área de uso: pelo nome e pela descrição, já que os ativos não dizem onde o produto vai
const about = (p) => `${p.name} ${p.description || ''}`;
export const isLip = (p) => /l[áa]bi|\blips?\b/i.test(about(p));
export const isEye = (p) => ['tratamento', 'hidratacao', 'mascaras'].includes(p.category) && !isRet(p) && /\beyes?\b|\bolhos\b|olheira|periocular/i.test(about(p));
export const isOcclusive = (p) => p.category === 'hidratacao' && p.actives.includes('oclusivo');
export const names = (keys) => keys.map((k) => ACTIVES[k]?.name).filter(Boolean);

export function detectActives(text) {
  return Object.keys(ACTIVES).filter((k) => ACTIVES[k].re.test(text || ''));
}

const DEP = 'Isso depende da concentração, da fórmula e de como a sua pele está.';
const has = (p, k) => p.actives.includes(k);
const either = (a, b, x, y) => (has(a, x) && has(b, y)) || (has(b, x) && has(a, y));

// Avalia dois produtos na mesma aplicação. level: evitar | cuidado | ok
export function pair(a, b) {
  const out = [];
  if (a.id === b.id) return out;
  if (isRet(a) && isRet(b)) out.push({ level: 'evitar', why: `São dois retinoides. Somar os dois na mesma noite costuma irritar sem trazer ganho proporcional. ${DEP}` });
  if ((isRet(a) && isExf(b)) || (isRet(b) && isExf(a))) out.push({ level: 'evitar', why: `Retinoide com esfoliante na mesma noite aumenta a chance de ardência e descamação. Noites separadas são mais seguras. ${DEP}` });
  if (isExf(a) && isExf(b)) out.push({ level: a.local || b.local ? 'cuidado' : 'evitar', why: `Os dois esfoliam. Juntos, podem ressecar e sensibilizar a barreira da pele. ${DEP}` });
  if (either(a, b, 'azelaico', 'retinoide')) out.push({ level: 'cuidado', why: `Ácido azelaico com retinoide pode pinicar. Se usar os dois, comece em noites alternadas. ${DEP}` });
  if ((has(a, 'azelaico') && isExf(b)) || (has(b, 'azelaico') && isExf(a))) out.push({ level: 'cuidado', why: `Ácido azelaico com esfoliante soma ácidos na mesma noite. ${DEP}` });
  if (either(a, b, 'peroxido', 'retinoide')) out.push({ level: 'cuidado', why: `Peróxido de benzoíla pode irritar com retinoide, e alguns retinoides perdem estabilidade perto dele. ${DEP}` });
  if (either(a, b, 'vitamina_c', 'retinoide')) out.push({ level: 'cuidado', why: `Vitamina C e retinoide costumam ser mais bem tolerados em horários diferentes. ${DEP}` });
  if (either(a, b, 'argila', 'aha') || either(a, b, 'argila', 'bha')) out.push({ level: 'cuidado', why: `Argila depois de ácido pode ressecar. Deixe a argila pouco tempo e hidrate em seguida. ${DEP}` });
  if (!out.length) {
    if (either(a, b, 'retinoide', 'niacinamida')) out.push({ level: 'ok', why: 'Niacinamida ajuda a barreira e costuma melhorar a tolerância ao retinoide.' });
    else if (either(a, b, 'retinoide', 'oclusivo')) out.push({ level: 'ok', why: 'A vaselina protege os cantos do nariz. Aplique antes do retinoide e deixe a olheira de fora.' });
    else if ([a, b].some((p) => ['pantenol', 'centella', 'bisabolol', 'ceramida'].some((k) => has(p, k)))) out.push({ level: 'ok', why: 'Um deles é calmante e ajuda a pele a tolerar o outro.' });
  }
  return out;
}

export const RANK = { evitar: 2, cuidado: 1, ok: 0 };
export function analyzeSet(products, { includeOk = false } = {}) {
  const list = [];
  for (let i = 0; i < products.length; i++) for (let j = i + 1; j < products.length; j++)
    for (const r of pair(products[i], products[j])) if (includeOk || r.level !== 'ok') list.push({ ...r, a: products[i], b: products[j] });
  return list.sort((x, y) => RANK[y.level] - RANK[x.level]);
}

// Produtos com função parecida
export function overlaps(products) {
  const live = products.filter((p) => p.status === 'em_uso');
  const groups = [
    ['Sabonetes', (p) => has(p, 'limpeza_suave'), 'Fazem o mesmo papel. Termine um antes de abrir o outro.'],
    ['Demaquilantes', (p) => has(p, 'oleo_limpeza'), 'Os dois dissolvem protetor e make. Um em uso basta.'],
    ['Retinoides', isRet, 'Use um por noite, nunca os dois juntos. Não precisa de um terceiro.'],
    ['Niacinamida repetida', (p) => has(p, 'niacinamida') && !p.local, 'Costuma ser bem tolerada, mas repetir não multiplica o efeito. Se a pele ficar vermelha, tire o sérum mais concentrado primeiro.'],
    ['Ácido tranexâmico repetido', (p) => has(p, 'tranexamico'), 'Costumam conviver bem, mas não falta outro clareador.'],
    ['Esfoliantes', (p) => isExf(p) && !p.local, 'Um por vez. Em rodízio, e longe das noites de retinoide.'],
    ['Protetores solares', (p) => has(p, 'protetor') && !p.local, 'Um por manhã: escolha pelo estado da pele.'],
  ];
  return groups.map(([title, f, why]) => ({ title, why, items: live.filter(f) })).filter((g) => g.items.length > 1);
}
