// Lê um pedido escrito em português e transforma em critérios para a stylist.
import { CATEGORIAS, ESTAMPAS, TECIDOS, TIPOS_ACESSORIO, OCA, INTENCOES } from './vocabulario.js';
import { CORES, COR } from './cores.js';
export const limpo = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
const OC = [['almoco', /\b(almoco|brunch|churrasco|domingo)\b/], ['formal', /\b(casamento|formatura|gala|black tie|formal|cerimonia|batizado|missa|solenidade|posse)\b/], ['jantar', /\b(jantar|restaurante|happy hour)\b/], ['encontro', /\b(encontro|date|namorad[oa])\b/], ['festa', /\b(festa|balada|aniversario|show|bar|barzinho|ano novo|reveillon|natal|confraternizacao)\b/], ['faculdade', /\b(faculdade|aula|universidade|curso|estudar|escola)\b/], ['trabalho', /\b(trabalh\w*|reuniao|escritorio|entrevista|expediente|cliente|palestra|evento corporativo)\b/], ['shopping', /\b(shopping|compras)\b/], ['ferias', /\b(ferias|praia|resort|piscina)\b/], ['viagem', /\b(viagem|viajar|aeroporto|aviao|estrada)\b/], ['passeio', /\b(passeio|passear|parque|cinema|cafe|museu|feira|teatro|andar)\b/], ['diaadia', /\b(dia a dia|dia-a-dia|cotidiano|mercado|resolver coisas|ficar em casa)\b/]];
const IN = [['sofisticado', /\b(sofisticad\w*|chique|refinad\w*|luxo|impecavel)\b/], ['elegante', /\b(elegan\w*|arrumad\w*|sociais|social)\b/], ['confortavel', /\b(confort\w*|comod\w*|pratic\w*|andar muito)\b/], ['casual', /\b(casua\w*|despojad\w*|descontraid\w*|basic\w*|simples|informal)\b/]];
const ES = [['romantico', /\b(romantic\w*|delicad\w*|feminin\w*)\b/], ['sensual', /\b(sensua\w*|sexy|ousad\w*|poderos\w*)\b/], ['criativo', /\b(criativ\w*|divertid\w*|boho|diferente)\b/], ['moderno', /\b(modern\w*|urban\w*|fashion|estilos\w*)\b/], ['esportivo', /\b(esportiv\w*|sporty|athleisure)\b/], ['classico', /\b(classic\w*|atempora\w*|tradiciona\w*)\b/]];
const sing = (w) => w.replace(/oes$/, 'ao').replace(/ais$/, 'al').replace(/eis$/, 'el').replace(/(r|z|s)es$/, '$1').replace(/ns$/, 'm').replace(/([^s])s$/, '$1');
const raiz = (w) => sing(w).replace(/[ao]$/, '');
const EXTRA = { sueter: ['blusa de frio', 'trico', 'moletom'], sapato: ['scarpin', 'mocassim', 'sapatilha', 'salto'], rasteira: ['rasteirinha', 'chinelo', 'papete'], jeans: ['calca jeans'], jaqueta: ['jaqueta jeans'], calca: ['pantalona', 'legging', 'alfaiataria'], casaco: ['sobretudo', 'trench', 'trench coat'], bolsa: ['mochila', 'clutch', 'carteira'], tenis: ['tenis'] };
const SIN = { animal: /\b(onc\w*|animal|leopard\w*|zebra|cobra)/, floral: /\b(flor\w*)/, poa: /\b(poa|bolinh\w*)/, listrada: /\b(listr\w*)/, xadrez: /\b(xadrez|quadricul\w*)/, grafica: /\b(estampad\w*|frase|grafic\w*)/ };
const PALAVRAS = CATEGORIAS.filter((c) => !['outro', 'acessorio'].includes(c.id)).flatMap((c) => [limpo(c.nome), limpo(c.plural), ...(EXTRA[c.id] || [])].map((w) => [w, c.id])).concat(TIPOS_ACESSORIO.flatMap((t) => limpo(t.nome).split(' ou ').map((w) => [w, 'acessorio:' + t.id]))).sort((a, b) => b[0].length - a[0].length);
const CP = CORES.flatMap((c) => { const w = limpo(c.nome).replace('-', ' '); return [[w, c.id], ...({ marinho: [['marinho', 'marinho'], ['azul escuro', 'marinho']], pink: [['rosa choque', 'pink'], ['magenta', 'pink']], offwhite: [['off white', 'offwhite'], ['creme', 'offwhite'], ['cru', 'offwhite']], vinho: [['bordo', 'vinho'], ['marsala', 'vinho']], caramelo: [['camel', 'caramelo'], ['caqui', 'caramelo']], cinza: [['grafite', 'chumbo']] }[c.id] || [])]; }).sort((a, b) => b[0].length - a[0].length);
const achaCor = (t) => CP.find(([w]) => new RegExp(`\\b${w.split(' ').map((p) => (p.length > 3 && /[ao]$/.test(p) ? p.slice(0, -1) + '[ao]s?' : p + '(s|es)?')).join('[ -]')}\\b`).test(t));

export function lerPedido(texto, closet = []) {
  let t = limpo(texto); const q = { incluir: [], excluir: [], semCategorias: [], intencoes: [], estilos: [], cores: [] }, entendi = [], duvidas = [];
  let n = 1; const mn = t.match(/\b(\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s+(?:\w+\s+)?(?:looks?|combinac\w*|producoes|opcoes|sugestoes|ideias|maneiras|jeitos)/); if (mn) n = Math.max(1, Math.min(10, NUM[mn[1]] || +mn[1])); else if (/\b(looks|opcoes|sugestoes|combinacoes|ideias)\b/.test(t) || /o que (combina|vai)|como usar|combina com/.test(t)) n = 3;
  // Negações primeiro, para "sem salto" ou "não quero vestido" não virarem pedido
  t = t.replace(/\b(sem|nao quero|nao gosto de|menos|evitar|evite|nada de)\s+(?:usar\s+)?(?:exager\w*|excesso\w*)/g, () => { q.sobrio = true; entendi.push('sem exageros'); return ' '; });
  t = t.replace(/\b(sem|nao quero|menos|evitar|evite|nada de)\s+(?:usar\s+|muit[ao]s?\s+)?(?:uma?\s+|[ao]s?\s+)?(salto\w*|estampa\w*|brilho|decote|[a-z]+)/g, (m, _, w) => {
    if (/^salto/.test(w)) { q.semSalto = true; entendi.push('sem salto'); return ' '; } if (/^estampa/.test(w)) { q.liso = true; entendi.push('sem estampa'); return ' '; }
    const c = PALAVRAS.find(([p]) => raiz(p) === raiz(w)); if (c) { if (c[1].startsWith('acessorio:')) q.excluir.push(...closet.filter((p) => p.tipo_acessorio === c[1].slice(10)).map((p) => p.id)); else q.semCategorias.push(c[1]); entendi.push('sem ' + w); return ' '; } return m;
  });
  const o = OC.find(([, r]) => r.test(t)); if (o) { q.ocasiao = o[0]; entendi.push(OCA[o[0]].nome.toLowerCase()); }
  // "calça social" é a peça; "look social" é a intenção
  for (const [k, r] of IN) if (r.test(t)) q.intencoes.push(k); if (q.intencoes.includes('sofisticado')) q.intencoes = q.intencoes.filter((i) => i !== 'elegante');
  if (q.sobrio && q.intencoes.includes('elegante')) { q.intencoes = q.intencoes.filter((i) => i !== 'elegante'); q.form = 0.3; entendi.push('arrumado'); }
  entendi.push(...q.intencoes.map((i) => INTENCOES.find((x) => x.id === i).nome.toLowerCase()));
  for (const [k, r] of ES) if (r.test(t)) { q.estilos.push(k); entendi.push(k === 'romantico' ? 'romântico' : k === 'classico' ? 'clássico' : k); }
  if (/\b(colorid\w*|cores vivas|vibrante)\b/.test(t)) { q.colorido = true; entendi.push('colorido'); } if (/\b(neutr[ao]s?|monocromatic\w*)\b/.test(t)) { q.neutro = true; entendi.push('tons neutros'); }
  if (/\b(esquecid\w*|nunca usei|pouco usad\w*|parad[ao]s?)\b/.test(t)) { q.esquecidas = true; entendi.push('peças esquecidas'); }
  // Clima citado no texto vale mais que a previsão
  let c = null; const g = t.match(/(\d{1,2})\s*(?:o c|c|graus)\b/);
  if (g) c = { min: +g[1] - 3, max: +g[1] + 1 }; else if (/\b(muito frio|gelad\w*|inverno)\b/.test(t)) c = { min: 8, max: 14 }; else if (/\b(frio|friozinho|esfriar)\b/.test(t)) c = { min: 12, max: 18 }; else if (/\b(muito quente|calorao|escaldante)\b/.test(t)) c = { min: 25, max: 35 }; else if (/\b(quente|calor|verao|ensolarad\w*)\b/.test(t)) c = { min: 22, max: 31 }; else if (/\b(ameno|fresquinho|meia estacao)\b/.test(t)) c = { min: 17, max: 23 };
  if (c) { q.clima = { ...c, chuva: 0, dito: true }; entendi.push(g ? `${g[1]} °C` : c.max >= 28 ? 'dia quente' : c.max <= 18 ? 'dia frio' : 'clima ameno'); }
  if (/\b(chuva|chover|chuvos\w*)\b/.test(t)) { q.chuva = true; if (q.clima) q.clima.chuva = 80; entendi.push('chuva'); }
  if (/\b(noite|noturn\w*)\b/.test(t)) { q.noite = true; if (!q.ocasiao) q.form = (q.form || 0) + 0.3; entendi.push('à noite'); }
  // Peças citadas: categoria com a cor, estampa e tecido que vierem logo depois
  const nomes = closet.filter((p) => limpo(p.nome).length > 4 && t.includes(limpo(p.nome))).sort((a, b) => b.nome.length - a.nome.length);
  if (nomes[0]) { q.incluir.push(nomes[0].id); entendi.push(nomes[0].nome); }
  else {
    const usado = [];
    for (const [w, cat] of PALAVRAS) {
      const m = t.match(new RegExp(`\\b${w}s?\\b`)); if (!m || usado.some(([a, b]) => m.index < b && m.index + m[0].length > a)) continue; usado.push([m.index, m.index + m[0].length]);
      const fr = t.slice(m.index + m[0].length).split(/\b(e|com|para|pra|que|num|numa|em)\b/)[0].trim().split(' ').slice(0, 5).join(' '), cor = achaCor(fr)?.[1], est = ESTAMPAS.find((e) => e.id !== 'lisa' && (SIN[e.id] || new RegExp(raiz(limpo(e.nome).split(' ')[0]))).test(fr)), tec = TECIDOS.find((e) => fr.includes(limpo(e.nome).split(' ')[0]));
      const [k, sub] = cat.split(':'); let L = closet.filter((p) => (sub ? p.tipo_acessorio === sub : p.categoria === k || (k === 'calca' && fr.includes('jeans') && p.categoria === 'jeans'))); const todos = L.length;
      if (/^salto/.test(w)) continue;
      if (est) L = L.filter((p) => p.estampa === est.id); if (tec && !(tec.id === 'jeans' && k === 'calca')) L = L.filter((p) => p.tecido === tec.id); const semCor = L;
      if (cor) { L = L.filter((p) => p.cor === cor); if (!L.length) L = semCor.filter((p) => [p.cor, ...(p.cores || [])].some((z) => z === cor || (COR[z] && COR[cor] && Math.abs(COR[z].L - COR[cor].L) < 0.12 && Math.hypot(COR[z].C - COR[cor].C, 0) < 0.05 && COR[z].neutro === COR[cor].neutro))); }
      const dito = `${w}${fr && (cor || est || tec) ? ' ' + fr : ''}`;
      if (!L.length) { duvidas.push(todos ? `Não achei “${dito}” no seu closet, só outras peças desse tipo.` : `Não há “${dito}” cadastrado no seu closet.`); continue; }
      if (cor || est || tec || L.length === 1 || /\b(minha|meu|minhas|meus|usar|com (a|o|uma?))\b/.test(t.slice(Math.max(0, m.index - 14), m.index))) { L.sort((a, b) => !!b.favorita - !!a.favorita); q.incluir.push(L[0].id); q.alternativas = { ...q.alternativas, [L[0].id]: L.slice(1).map((p) => p.id) }; entendi.push(L[0].nome); }
      else { q.querCategoria = [...(q.querCategoria || []), k]; entendi.push(w); }
    }
  }
  if (!q.incluir.length) { const c2 = achaCor(t); if (c2 && !q.neutro) { q.cores.push(c2[1]); entendi.push(COR[c2[1]].nome.toLowerCase()); } }
  if (q.querCategoria) { const s = new Set(q.querCategoria); q.bonus = (p) => (s.has(p.categoria) ? 0.9 : 0); }
  return { pedido: q, n, entendi: [...new Set(entendi)], duvidas };
}
