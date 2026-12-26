// Vocabulário do módulo de maquiagem. Nenhum dado pessoal aqui.
import { expiryStatus } from '../engine/expiry.js';
import { addDays, diffDays } from '../engine/dates.js';

// Seções da coleção e as categorias de cada uma
export const SECTIONS = {
  preparo: ['Preparação de pele', { hidratante: 'Hidratantes', primer: 'Primers', fixador: 'Fixadores', bruma: 'Brumas' }],
  pele: ['Pele', { base: 'Bases', corretivo: 'Corretivos', contorno: 'Contornos', corretivo_cor: 'Corretivos coloridos', po_compacto: 'Pós compactos', po_solto: 'Pós soltos', blush: 'Blushes', iluminador: 'Iluminadores' }],
  olhos: ['Olhos', { paleta: 'Paletas', sombra: 'Sombras individuais', delineador: 'Delineadores', mascara: 'Máscaras de cílios', lapis: 'Lápis', sobrancelha: 'Sobrancelhas', postico: 'Cílios postiços', glitter: 'Glitter e strass' }],
  boca: ['Boca', { batom: 'Batons', gloss: 'Glosses', lapis_labial: 'Lápis labiais', tint: 'Lip tints', balm: 'Hidratantes labiais' }],
  acessorios: ['Acessórios', { pincel: 'Pincéis', esponja: 'Esponjas e puffs', curvex: 'Curvex', apontador: 'Apontadores', acessorio: 'Outros' }],
};
export const MCATS = Object.assign({}, ...Object.values(SECTIONS).map(([, c]) => c));
export const ONE = { hidratante: 'hidratante', primer: 'primer', fixador: 'fixador', bruma: 'bruma', base: 'base', corretivo: 'corretivo', contorno: 'contorno', corretivo_cor: 'corretivo colorido', po_compacto: 'pó compacto', po_solto: 'pó solto', blush: 'blush', iluminador: 'iluminador', paleta: 'paleta de sombras', sombra: 'sombra', delineador: 'delineador', mascara: 'máscara de cílios', lapis: 'lápis de olho', sobrancelha: 'produto de sobrancelha', postico: 'cílios postiços', glitter: 'glitter', batom: 'batom', gloss: 'gloss', lapis_labial: 'lápis labial', tint: 'lip tint', balm: 'hidratante labial', pincel: 'pincel', esponja: 'esponja', curvex: 'curvex', apontador: 'apontador', acessorio: 'acessório' };
export const sectionOf = (cat) => Object.keys(SECTIONS).find((k) => SECTIONS[k][1][cat]) || 'acessorios';
export const isTool = (p) => sectionOf(p.category) === 'acessorios';

export const FINISHES = { matte: 'Matte', natural: 'Natural', acetinado: 'Acetinado', luminoso: 'Luminoso', cintilante: 'Cintilante', vinilico: 'Vinílico', cremoso: 'Cremoso' };
export const TEXTURES = { po: 'Pó', creme: 'Creme', liquido: 'Líquido', bastao: 'Bastão', gel: 'Gel', lapis: 'Lápis' };
export const COVERAGE = { leve: 'Leve', media: 'Média', alta: 'Alta' };
export const SUBTONES = { quente: 'Quente', frio: 'Frio', neutro: 'Neutro' };
export const CONDITIONS = { novo: 'Novo', bom: 'Bom', atencao: 'Pede atenção' };
export const OCCASIONS = { faculdade: 'Faculdade', trabalho: 'Trabalho', dia: 'Dia a dia', almoco: 'Almoço de domingo', jantar: 'Jantar', encontro: 'Encontro', festa: 'Festa', casamento: 'Casamento', formatura: 'Formatura', evento_dia: 'Evento de dia', evento_noite: 'Evento à noite', fotos: 'Fotografias', viagem: 'Viagem' };
export const STYLES = { natural: 'Natural', clean: 'Clean girl', softglam: 'Soft glam', classica: 'Clássica', elegante: 'Elegante', romantica: 'Romântica', delicada: 'Delicada', marcante: 'Marcante', esfumada: 'Esfumada', glam: 'Glamourosa', criativa: 'Criativa' };

// Famílias de cor: temperatura (1 quente, -1 fria, 0 neutra), intensidade de 0 a 3 e uma cor de referência para a tela
export const TONES = {
  multicor: ['Multicolorida', 0, 3, '#B07BC4'], translucido: ['Translúcido', 0, 0, '#F3E7E2'], nude: ['Nude', 0, 1, '#C9957C'], rosa: ['Rosa', -1, 1, '#E58AA0'], malva: ['Rosa queimado', -1, 2, '#B56576'], pessego: ['Pêssego', 1, 1, '#F2A47F'], coral: ['Coral', 1, 2, '#EC6F55'], laranja: ['Laranja', 1, 2, '#E0672F'],
  terracota: ['Terracota', 1, 2, '#B1573B'], vermelho: ['Vermelho', 0, 3, '#B9202E'], vinho: ['Vinho', -1, 3, '#6D1A33'], pink: ['Pink', -1, 3, '#D9307E'], marrom: ['Marrom', 1, 3, '#74402F'], taupe: ['Taupe', -1, 2, '#8A7268'], bronze: ['Bronze', 1, 2, '#A8693E'],
  champagne: ['Champagne', 1, 1, '#E9CBA7'], dourado: ['Dourado', 1, 2, '#C9973F'], prata: ['Prata', -1, 2, '#B4B7C0'], roxo: ['Roxo', -1, 3, '#7A4B98'], azul: ['Azul', -1, 3, '#3C6EA8'], verde: ['Verde', 0, 3, '#4E7F5B'], amarelo: ['Amarelo', 1, 2, '#E8C14D'], cinza: ['Cinza', -1, 2, '#77747C'], preto: ['Preto', 0, 3, '#1F1A20'], branco: ['Branco', 0, 1, '#F6F2EC'], bege: ['Bege', 0, 1, '#DDB795'],
};
export const toneName = (t) => TONES[t]?.[0] || t;
export const hexOf = (t) => TONES[t]?.[3] || '#D9C7D3';
const RX = [['translucido', /transl[uú]cid|transparente|incolor/], ['terracota', /terracota|telha/], ['malva', /malva|rosa (queimad|antig)|ros[eé]\b/], ['pessego', /p[eê]ssego|peach/], ['coral', /coral/], ['laranja', /laranja/], ['vinho', /vinho|marsala|bord[oôó]|ameixa/], ['vermelho', /vermelh|red\b/], ['pink', /pink|fúcsia|fucsia/], ['rosa', /rosa|pink claro/], ['marrom', /marrom|chocolate|caf[eé]|brown|mocha/], ['bronze', /bronze/], ['dourado', /dourad|gold/], ['champagne', /champa/], ['prata', /prata|prateado|silver/], ['nude', /nude/], ['bege', /bege|areia|beige/], ['taupe', /taupe/], ['roxo', /roxo|lil[aá]s|violeta/], ['azul', /azul|blue/], ['verde', /verde|green/], ['amarelo', /amarel/], ['cinza', /cinza|grafite/], ['preto', /preto|black/], ['branco', /branc|white/]];
export const guessTones = (text) => { const s = String(text || '').toLowerCase(), out = RX.filter(([, r]) => r.test(s)).map(([k]) => k); return out.includes('malva') || out.includes('pink') ? out.filter((x) => x !== 'rosa') : out; };
export const tonesOf = (p) => p.tones?.length ? p.tones : guessTones(p.color);
export const needsColor = (p) => ['base', 'corretivo', 'contorno', 'corretivo_cor', 'blush', 'iluminador', 'paleta', 'sombra', 'delineador', 'lapis', 'sobrancelha', 'batom', 'gloss', 'lapis_labial', 'tint'].includes(p.category);

// Um produto pode servir a mais de uma função, desde que isso esteja na ficha dele
export const usesOf = (p) => [...new Set([p.category, ...(p.uses || [])])];
// Produto de olho comprado há mais de 2 anos e sem data de abertura: fica fora dos looks até a pessoa conferir
export const oldEye = (p, today) => sectionOf(p.category) === 'olhos' && !['paleta', 'sombra', 'glitter'].includes(p.category) && isOld(p, today);
export const usable = (p, today) => p.status === 'em_uso' && !p.needsConfirm && expiryStatus(p, today)?.level !== 'vencido' && !oldEye(p, today);
export const missingMake = (p) => [...(p.status !== 'finalizado' && needsColor(p) && !tonesOf(p).length ? [p.color ? 'família da cor' : 'cor'] : []), ...(!isTool(p) && p.status === 'em_uso' ? [...(p.openedAt ? [] : ['data de abertura']), ...(p.expiresAt || p.paoMonths ? [] : ['validade'])] : []), ...(p.status === 'em_uso' ? p.missing || [] : []), ...(/não informad/i.test(p.brand) ? ['marca'] : []), ...(p.category === 'pincel' && (!p.brushes?.length || p.brushesUnsure) ? ['formatos'] : [])];

// Pincéis: formato, função, região, técnica e de quantos em quantos dias lavar
export const BRUSHES = {
  base: ['Base', 'Cerdas densas e retas ou arredondadas', 'Espalhar base líquida ou cremosa', 'Rosto todo', 'Comece no centro do rosto e leve para fora, em círculos curtos. Termine com batidinhas para apagar as marcas.', 7, ['base', 'hidratante', 'primer']],
  corretivo: ['Corretivo', 'Pequeno, chato ou arredondado', 'Depositar e esfumar corretivo', 'Olheira e pontos localizados', 'Deposite pouco no canto interno e nas marcas. Esfume só a borda.', 7, ['corretivo', 'corretivo_cor']],
  po: ['Pó', 'Grande, macio e fofo', 'Selar com pó', 'Zona T e abaixo dos olhos', 'Carregue, tire o excesso e pressione. Só varra no final.', 14, ['po_compacto', 'po_solto']],
  blush: ['Blush', 'Médio, macio, redondo ou chanfrado', 'Aplicar blush', 'Maçãs do rosto', 'Comece dois dedos ao lado do nariz e suba em direção à têmpora, sempre com pouco produto.', 14, ['blush']],
  contorno: ['Contorno', 'Chanfrado, denso', 'Contorno e bronzer', 'Abaixo da maçã, têmporas e mandíbula', 'Encoste na altura da orelha e puxe até o meio da bochecha. Esfume para cima, nunca para baixo.', 14, ['contorno']],
  iluminador: ['Iluminador', 'Leque ou pequeno e pontudo', 'Aplicar iluminador', 'Alto das maçãs e arco do cupido', 'Um toque leve só onde a luz bate.', 14, ['iluminador']],
  depositar: ['Depositar sombra', 'Pequeno, chato e firme', 'Colocar cor na pálpebra', 'Pálpebra móvel', 'Pressione a sombra. Não arraste, para não cair pó no rosto.', 14, ['sombra', 'paleta']],
  esfumar: ['Esfumar', 'Fofo, em formato de gota', 'Apagar os limites da sombra', 'Côncavo', 'Segure pela ponta do cabo e faça vai e vem, sem apertar. É a mão leve que esfuma.', 14, ['sombra', 'paleta']],
  delineado: ['Delineado', 'Fino ou chanfrado, firme', 'Traço e esfumado rente aos cílios', 'Raiz dos cílios', 'Faça traços curtos e depois una.', 7, ['delineador', 'lapis']],
  sobrancelha: ['Sobrancelha', 'Chanfrado fino, com escovinha', 'Preencher falhas e pentear', 'Sobrancelhas', 'Penteie para cima e desenhe fios só onde falta.', 14, ['sobrancelha']],
  labios: ['Lábios', 'Fino e chato', 'Aplicar batom com precisão', 'Contorno e centro dos lábios', 'Contorne primeiro e preencha do centro para fora.', 7, ['batom', 'gloss']],
};
export const brushesOf = (p) => p.category === 'esponja' ? [p.puff ? 'puff' : 'esponja'] : p.brushes || [];
export const SPONGE = ['Esponja', 'Macia, usada úmida', 'Assentar base, corretivo e produtos cremosos', 'Rosto todo', 'Molhe, esprema bem e dê batidinhas, sem arrastar. A ponta alcança os cantos do nariz e dos olhos.', 7, ['base', 'corretivo', 'po_solto']];
export const PUFF = ['Puff', 'Almofadinha macia, usada seca', 'Selar com pó', 'Zona T e abaixo dos olhos', 'Dobre com o pó dentro, tire o excesso e pressione, sem arrastar.', 7, ['po_solto', 'po_compacto']];
export const brushInfo = (k) => k === 'esponja' ? SPONGE : k === 'puff' ? PUFF : BRUSHES[k];
export const PURPOSES = { preparar: ['Preparar', ['hidratante', 'primer', 'balm']], uniformizar: ['Uniformizar', ['base']], cobrir: ['Cobrir', ['corretivo', 'corretivo_cor']], selar: ['Selar e tirar brilho', ['po_solto', 'po_compacto']], corar: ['Dar cor ao rosto', ['blush']], esculpir: ['Bronzear e contornar', ['contorno']], iluminar: ['Iluminar', ['iluminador']], colorir: ['Colorir os olhos', ['paleta', 'sombra', 'glitter']], definir: ['Definir o olhar', ['delineador', 'lapis', 'mascara', 'sobrancelha', 'postico', 'curvex']], boca: ['Colorir a boca', ['batom', 'gloss', 'tint', 'lapis_labial']], fixar: ['Fixar', ['fixador', 'bruma']], aplicar: ['Aplicar', ['pincel', 'esponja', 'acessorio', 'apontador']] };
export const purposesOf = (p) => Object.keys(PURPOSES).filter((k) => usesOf(p).some((u) => PURPOSES[k][1].includes(u)));
// Tirado dos looks automáticos: pede preparo antes, trata a pele ou só serve em alguns estilos
export const autoFor = (p, style) => !p.noAuto && (!p.onlyStyles || p.onlyStyles.includes(style));
export const isOld = (p, today) => !p.openedAt && !p.expiresAt && !!p.boughtAt && diffDays(p.boughtAt, today) > 730;
export const washEvery = (p) => Math.min(...(brushesOf(p).length ? brushesOf(p) : ['base']).map((k) => brushInfo(k)[5]));
export function washStatus(p, today) {
  if (!['pincel', 'esponja'].includes(p.category)) return null;
  const every = washEvery(p); if (!p.washedAt) return { every, never: true };
  const next = addDays(p.washedAt, every); return { every, next, days: diffDays(today, next), late: next < today };
}
export const HOWTO = {
  hidratante: 'Camada fina, espere assentar antes do próximo passo.', primer: 'Pouca quantidade, só onde a maquiagem costuma marcar ou sair.', fixador: 'No fim, de olhos fechados, a um palmo do rosto.', bruma: 'Uma névoa leve entre as camadas ou no fim.',
  base: 'Do centro para fora, em camada fina. Construa só onde precisar.', corretivo: 'Pouco produto no canto interno e na sombra da olheira. Dê batidinhas até sumir a borda.', contorno: 'Abaixo da maçã, nas têmporas e na mandíbula. Esfume para cima.', corretivo_cor: 'Só sobre a mancha, antes do corretivo comum.', po_compacto: 'Pressione na zona T. Leve na bolsa para retocar.', po_solto: 'Pressione pouco pó onde brilha e sob os olhos.', blush: 'Nas maçãs, subindo em direção à têmpora.', iluminador: 'Alto das maçãs, arco do cupido e canto interno dos olhos.',
  paleta: 'Tom claro na pálpebra, médio no côncavo e escuro no canto externo.', sombra: 'Pressione na pálpebra e esfume a borda.', delineador: 'Traços curtos rente aos cílios, unidos no fim.', mascara: 'Zigue-zague da raiz às pontas. Espere secar entre as camadas.', lapis: 'Rente aos cílios, esfumado antes de secar.', sobrancelha: 'Fios curtos só nas falhas. Penteie no fim.', glitter: 'Fixe com cola própria para o rosto, longe da linha dos cílios. Só use se for cosmético.', acessorio: 'Limpe antes e depois de usar.', postico: 'Meça, corte o excesso, espere a cola ficar pegajosa e encaixe pelo centro.',
  batom: 'Do centro para os cantos. Tire o excesso com um lenço.', gloss: 'No centro dos lábios, sozinho ou sobre o batom.', lapis_labial: 'Contorne e preencha os cantos antes do batom.', tint: 'Espalhe com o dedo logo depois de aplicar, porque seca rápido.', balm: 'Alguns minutos antes do batom. Retire o excesso.', esponja: SPONGE[4], pincel: 'Pouco produto, camadas finas.', curvex: 'Antes da máscara: aperte na raiz por 5 segundos.',
};
export const howOf = (p) => p.howTo || HOWTO[p.category] || '';
