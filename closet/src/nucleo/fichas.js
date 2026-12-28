// Completa a ficha de uma peça: formalidade, calor, estações, ocasiões e nome, a partir do que se vê nela.
import { CAT, OCASIOES, ESTAMPAS, TECIDOS, GOLAS, TIPOS_ACESSORIO, nomeDe, TEM } from './vocabulario.js';
import { COR } from './cores.js';
const lim = (v, a, b) => Math.max(a, Math.min(b, v));

export function formalidade(p) {
  let f = CAT[p.categoria]?.form ?? 3;
  f += { cetim: 0.7, alfaiataria: 0.8, renda: 0.5, veludo: 0.6, paete: 1, transparente: 0.4, couro: 0.1, linho: 0.1, jeans: -0.6, moletom: -1, sintetico: -1, algodao: -0.1 }[p.tecido] || 0;
  if (p.categoria === 'jeans' && p.tecido === 'jeans') f += 0.6; // já contado na categoria
  f += { grafica: -0.7, abstrata: -0.2, animal: -0.1 }[p.estampa] || 0;
  if (p.salto === 'alto') f += 0.5; if (p.salto === 'baixo' && p.categoria !== 'tenis') f -= 0.3;
  const e = p.estilos || []; if (e.includes('elegante')) f += 0.3; if (e.includes('classico')) f += 0.15; if (e.includes('esportivo')) f -= 0.6; if (e[0] === 'casual') f -= 0.3;
  return Math.round(lim(f, 1, 5) * 2) / 2;
}
export function calor(p) {
  let c = CAT[p.categoria]?.calor ?? 1;
  c += { trico: 0.7, moletom: 0.8, pelo: 1.2, veludo: 0.6, couro: 0.4, linho: -0.6, transparente: -0.5, cetim: -0.2, jeans: 0.1 }[p.tecido] || 0;
  if (TEM(p.categoria).manga) c += { sem: -0.6, curta: -0.2, media: 0.1, longa: 0.5, bufante: 0 }[p.manga] || 0;
  if (p.gola === 'alta') c += 0.6;
  if (p.comprimento === 'curto' && ['saia', 'vestido'].includes(p.categoria)) c -= 0.4; if (p.comprimento === 'longo' && ['saia', 'vestido', 'macacao'].includes(p.categoria)) c += 0.3;
  return Math.round(lim(c, 0, 4) * 2) / 2;
}
export function estacoes(p) {
  const g = CAT[p.categoria]?.grupo; if (g === 'bolsa' || g === 'acessorio') return ['primavera', 'verao', 'outono', 'inverno'];
  const c = p.calor; return c <= 0.5 ? ['primavera', 'verao'] : c <= 1.5 ? ['primavera', 'verao', 'outono'] : c <= 2.5 ? ['primavera', 'outono', 'inverno'] : ['outono', 'inverno'];
}
export const ocasioes = (p) => OCASIOES.filter((o) => p.formalidade >= o.min - 0.3 && p.formalidade <= o.max + 0.4 && !(o.id === 'trabalho' && (p.estilos?.[0] === 'sensual' || ['cropped', 'short'].includes(p.categoria)))).map((o) => o.id);

const FEM = { preto: 'preta', branco: 'branca', amarelo: 'amarela', roxo: 'roxa', vermelho: 'vermelha', dourado: 'dourada', prateado: 'prateada' };
export function nomeSugerido(p) {
  const c = CAT[p.categoria]; if (!c) return 'Peça';
  const base = p.categoria === 'acessorio' && p.tipo_acessorio ? nomeDe(TIPOS_ACESSORIO, p.tipo_acessorio).split(' ou ')[0] : c.nome;
  const fem = p.categoria === 'acessorio' && p.tipo_acessorio ? p.tipo_acessorio === 'pulseira' : c.g === 'f', dej = p.tecido === 'jeans' || p.categoria === 'jeans', cor = (dej && p.cor === 'jeans' ? 'azul' : (fem && FEM[p.cor]) || COR[p.cor]?.nome.toLowerCase() || '') + (p.tipo_acessorio === 'oculos' && /[ao]$/.test(p.cor) ? 's' : '');
  const mat = dej && p.categoria !== 'jeans' ? ' jeans' : ['jeans', 'couro', 'renda', 'cetim', 'trico', 'linho', 'veludo', 'camurca', 'paete'].includes(p.tecido) && !(p.categoria === 'jeans') ? ` de ${{ cetim: 'cetim', paete: 'paetê' }[p.tecido] || nomeDe(TECIDOS, p.tecido).toLowerCase()}` : '';
  const est = p.estampa && !['lisa', 'grafica'].includes(p.estampa) ? ` ${(({ listrada: 'listrado', geometrica: 'geométrico', abstrata: 'estampado' })[!fem && p.estampa]) || (p.estampa === 'abstrata' ? 'estampada' : nomeDe(ESTAMPAS, p.estampa).toLowerCase())}` : '';
  return `${base}${mat} ${cor}${est}`.replace(/\s+/g, ' ').trim();
}
// `manter`: campos que a pessoa já corrigiu e que não devem ser recalculados
export function completar(p, manter = []) {
  const q = { estampa: 'lisa', estilos: [], cores: [], ...p }, T = TEM(q.categoria);
  for (const [campo, chave] of [['gola', 'gola'], ['manga', 'manga'], ['modelagem', 'modelagem'], ['comprimento', 'comprimento'], ['salto', 'salto'], ['tipo_acessorio', 'tipoAcessorio']]) if (!T[chave]) q[campo] = '';
  const set = (k, f) => { if (!manter.includes(k)) q[k] = f(q); };
  set('formalidade', formalidade); set('calor', calor); set('estacoes', estacoes); set('ocasioes', ocasioes); set('nome', nomeSugerido);
  return q;
}
export const descrever = (p) => [p.gola && p.gola !== 'capuz' ? nomeDe(GOLAS, p.gola).toLowerCase() : '', p.manga ? { sem: 'sem manga', curta: 'manga curta', media: 'manga três quartos', longa: 'manga longa', bufante: 'manga bufante' }[p.manga] : '', p.modelagem ? `modelagem ${{ ajustada: 'ajustada', reta: 'reta', ampla: 'ampla', evase: 'evasê' }[p.modelagem]}` : ''].filter(Boolean).join(', ');
