// Combinação de cores e acabamentos. Só compara o que está na ficha; sem cor cadastrada, diz que falta.
import { FINISHES, TONES, needsColor, sectionOf, toneName, tonesOf, usesOf } from './catalog.js';

const NEUTRAL = new Set(['translucido', 'nude', 'bege', 'preto', 'branco', 'taupe', 'champagne']);
// Pares que ficam bem por razões conhecidas de cor, além da temperatura
const FRIENDS = [['marrom', 'pessego', 'O pêssego levanta o marrom e tira o peso da boca.'], ['marrom', 'coral', 'O coral aquece o rosto e acompanha o fundo quente do marrom.'], ['marrom', 'terracota', 'Terracota e marrom são da mesma família: visual monocromático.'], ['marrom', 'bronze', 'Bronze e marrom conversam: tudo fica em tons de terra.'], ['vermelho', 'rosa', 'Um rosa discreto na bochecha deixa a boca vermelha ser a protagonista.'], ['vermelho', 'bronze', 'O bronze esquenta a pele sem disputar com o vermelho.'], ['vinho', 'malva', 'Rosa queimado e vinho têm o mesmo fundo frio.'], ['malva', 'taupe', 'Taupe e rosa queimado formam um neutro frio, bem elegante.'], ['rosa', 'champagne', 'O champagne ilumina o rosa sem mudar a cor.'], ['coral', 'dourado', 'O dourado acende o coral.'], ['coral', 'bronze', 'Coral com bronze dá efeito de pele beijada de sol.'], ['pessego', 'champagne', 'Pêssego e champagne deixam o rosto luminoso e leve.'], ['azul', 'coral', 'Coral e azul são opostos: um destaca o outro.'], ['roxo', 'champagne', 'O champagne suaviza o roxo.']];
const friend = (a, b) => FRIENDS.find(([x, y]) => (x === a && y === b) || (x === b && y === a));

function tonePair(a, b) {
  const [, ta, ia] = TONES[a], [, tb, ib] = TONES[b], f = friend(a, b);
  if (f) return [5, f[2]];
  if (a === 'multicor' || b === 'multicor') return [3, 'A paleta tem várias cores: escolha nela um tom próximo da outra cor, ou um neutro.'];
  if (a === b) return [4, `Os dois são ${toneName(a).toLowerCase()}: efeito monocromático, difícil de errar.`];
  if (NEUTRAL.has(a) || NEUTRAL.has(b)) return [3, `${toneName(NEUTRAL.has(a) ? a : b)} é neutro e acompanha qualquer cor.`];
  if (ta && ta === tb) return ia + ib >= 6 ? [1, 'Mesma temperatura, mas as duas cores são fortes. Escolha uma para aparecer.'] : [4, `As duas cores são ${ta > 0 ? 'quentes' : 'frias'}: ficam harmônicas.`];
  if (!ta || !tb) return [3, 'Uma das cores é neutra na temperatura, então não briga.'];
  return [0, `Uma é quente e a outra é fria. Funciona melhor com ${ia > ib ? toneName(b).toLowerCase() : toneName(a).toLowerCase()} bem suave.`];
}
const SHINE = { matte: 0, natural: 1, cremoso: 1, acetinado: 2, luminoso: 3, cintilante: 3, vinilico: 3 };
// Compara dois produtos. null = falta a cor de algum
export function match(a, b) {
  if (a.id === b.id) return null;
  const A = tonesOf(a), B = tonesOf(b); if (!A.length || !B.length) return null;
  let best = [-1, '']; for (const x of A) for (const y of B) { if (!TONES[x] || !TONES[y]) continue; const r = tonePair(x, y); if (r[0] > best[0]) best = r; }
  if (best[0] < 0) return null;
  let why = best[1], score = best[0];
  if (a.finish && b.finish && sectionOf(a.category) !== sectionOf(b.category)) { const d = Math.abs(SHINE[a.finish] - SHINE[b.finish]); if (a.finish === b.finish) { score += 0.5; } else if (d === 3) { score += 0.25; why += ` O contraste de ${FINISHES[a.finish].toLowerCase()} com ${FINISHES[b.finish].toLowerCase()} deixa um só ponto de brilho.`; } }
  return { score, why };
}
export const rankFor = (p, list) => list.filter((x) => x.id !== p.id).map((x) => ({ p: x, m: match(p, x) })).filter((x) => x.m).sort((a, b) => b.m.score - a.m.score || a.p.name.localeCompare(b.p.name, 'pt'));
// Melhores combinações de um produto, uma por função
const PAIR_WITH = { boca: ['blush', 'lapis_labial', 'gloss', 'sombra', 'paleta', 'iluminador', 'contorno'], pele: ['batom', 'gloss', 'tint', 'sombra', 'paleta', 'iluminador', 'blush'], olhos: ['batom', 'gloss', 'tint', 'blush', 'delineador'] };
export function bestFor(p, list, n = 4) {
  const want = PAIR_WITH[sectionOf(p.category)] || [], pool = list.filter((x) => !['pincel', 'esponja'].includes(x.category) && x.category !== p.category && usesOf(x).some((u) => want.includes(u)));
  return rankFor(p, pool).filter((x) => x.m.score >= 3).slice(0, n);
}
export const alike = (p, list) => p.finish ? list.filter((x) => x.id !== p.id && x.finish === p.finish) : [];
export const withoutColor = (list) => list.filter((p) => needsColor(p) && !tonesOf(p).length);

// Efeitos: o que cada um pede em cor e acabamento
export const EFFECTS = {
  rosada: ['Maquiagem rosada', ['rosa', 'malva', 'pink'], [], 'Repita o rosa na bochecha, na boca e, se quiser, na pálpebra.'],
  softglam: ['Soft glam', ['nude', 'pessego', 'marrom', 'bronze', 'champagne', 'terracota', 'malva', 'coral'], ['natural', 'acetinado', 'matte'], 'Tudo esfumado: olho em tons de terra, bochecha suave e boca próxima do nude.'],
  natural: ['Aparência natural', ['nude', 'pessego', 'rosa', 'bege', 'translucido', 'coral'], ['natural', 'cremoso', 'acetinado'], 'Camadas finas e texturas cremosas, sem traço marcado.'],
  iluminada: ['Aparência iluminada', ['champagne', 'pessego', 'dourado', 'rosa', 'coral'], ['luminoso', 'cintilante', 'vinilico', 'acetinado', 'cremoso'], 'Produtos cremosos na pele, pó só na zona T e brilho na boca.'],
};
export function forEffect(k, list) {
  const [, tones, fins] = EFFECTS[k];
  return list.filter((p) => needsColor(p) || p.finish).map((p) => { const t = tonesOf(p).filter((x) => tones.includes(x)), f = fins.includes(p.finish); return { p, s: (t.length ? 2 : 0) + (f ? 1 : 0), why: [t.length && `cor ${t.map((x) => toneName(x).toLowerCase()).join(' e ')}`, f && `acabamento ${FINISHES[p.finish].toLowerCase()}`].filter(Boolean).join(', ') }; }).filter((x) => x.s > 0 && (x.s > 1 || !tonesOf(x.p).length)).sort((a, b) => b.s - a.s);
}
