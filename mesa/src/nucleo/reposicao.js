// Quando comprar de novo. Aprende só com o que vocês registraram; com pouco histórico, não diz nada.
import { emGramas } from './unidades.js';
import { PRODUTOS } from './catalogo.js';
import { entre, isoLocal } from './datas.js';
const mediana = (l) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
export const MINIMO = { compras: 3, dias: 14 };

/** movimentos: linhas de mesa_movimentos. Devolve { sugestoes, aprendendo }. */
export function reposicao(movimentos, itens, compras, hoje) {
  const grupos = new Map(); for (const m of movimentos) if (!m.desfeito_em) grupos.set(m.chave, [...(grupos.get(m.chave) ?? []), m]);
  const naLista = new Set(compras.filter((c) => !c.guardado_em).map((c) => c.chave)), sugestoes = []; let aprendendo = 0;
  for (const [chave, ms] of grupos) {
    const k = PRODUTOS[chave] ? chave : null, g = (q, u) => (q === null ? null : k ? emGramas(Number(q), u, k) : Number(q));
    const compra = ms.filter((m) => m.motivo === 'compra').map((m) => ({ ...m, dia: isoLocal(new Date(m.quando)) })).sort((a, b) => (a.dia < b.dia ? -1 : 1)); if (!compra.length) continue;
    const dias = [...new Set(compra.map((m) => m.dia))], ult = dias.at(-1);
    if (dias.length < MINIMO.compras || entre(dias[0], ult) < MINIMO.dias) { aprendendo++; continue; }
    if (naLista.has(chave)) continue;
    const meus = itens.filter((i) => i.chave === chave), ritmo = Math.max(1, Math.round(mediana(dias.slice(1).map((d, i) => entre(dias[i], d))))), passou = entre(ult, hoje), modelo = compra.at(-1);
    const porDia = dias.map((d) => compra.filter((m) => m.dia === d && m.unidade === modelo.unidade && m.delta !== null).reduce((s, m) => s + Number(m.delta), 0)).filter(Boolean), quantidade = porDia.length ? Math.round(mediana(porDia) * 100) / 100 : null;
    const ativos = meus.filter((i) => !i.acabou_em), tem = ativos.every((i) => i.quantidade !== null) ? ativos.reduce((s, i) => { const x = g(i.quantidade, i.unidade); return s === null || x === null ? null : s + x; }, 0) : null, tipica = g(quantidade, modelo.unidade);
    const acabou = meus.length > 0 && ativos.length === 0; if (!meus.length) continue; // tiraram do estoque: não insistir
    // Consumo registrado: quanto sai por dia, do primeiro registro até hoje.
    const saidas = ms.filter((m) => ['consumo', 'receita', 'acabou', 'correcao'].includes(m.motivo) && m.delta !== null), gasto = -saidas.reduce((s, m) => s + (g(m.delta, m.unidade) ?? 0), 0), porDiaGasto = saidas.length >= 4 ? gasto / Math.max(entre(dias[0], hoje), 1) : 0;
    const restam = porDiaGasto > 0 && tem !== null ? Math.floor(tem / porDiaGasto) : null;
    const pouco = tem !== null && tipica !== null && tem <= tipica * 0.2, sobra = tem !== null && tipica !== null && tem >= tipica * 1.2;
    const chegou = passou >= ritmo * 0.8 && !sobra && !(restam !== null && restam > 5);
    if (!acabou && !pouco && !chegou && !(restam !== null && restam <= 2)) continue;
    const motivo = acabou ? 'Acabou.' : restam !== null && restam <= 5 ? `No ritmo de vocês, dura ${restam <= 0 ? 'só até hoje' : restam === 1 ? 'mais 1 dia' : `mais ${restam} dias`}.` : pouco ? 'Está no fim.' : '';
    sugestoes.push({ chave, nome: meus[0].nome, categoria: meus[0].categoria, quantidade, unidade: modelo.unidade, urgencia: acabou ? 9 : passou / ritmo, porque: `${motivo} Vocês compraram ${dias.length} vezes, a cada ${ritmo} ${ritmo === 1 ? 'dia' : 'dias'} mais ou menos. A última foi há ${passou} ${passou === 1 ? 'dia' : 'dias'}.`.trim() });
  }
  return { sugestoes: sugestoes.sort((a, b) => b.urgencia - a.urgencia), aprendendo };
}
