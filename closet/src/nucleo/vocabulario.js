// Vocabulário de moda do closet. É a mesma lista usada na ficha, nos filtros, no reconhecimento
// por imagem (campo `en`, em inglês, comparado com a foto) e nas regras da stylist.

// grupo: papel da peça no look. calor: 0 (fresca) a 4 (muito quente). form: 1 (esportiva) a 5 (gala).
export const CATEGORIAS = [
  { id: 'blusa', nome: 'Blusa', plural: 'Blusas', g: 'f', grupo: 'topo', calor: 1, form: 3, en: ['a blouse', 'a women\'s blouse top'] },
  { id: 'camiseta', nome: 'Camiseta', plural: 'Camisetas', g: 'f', grupo: 'topo', calor: 1, form: 2, en: ['a t-shirt', 'a short sleeve jersey tee'] },
  { id: 'camisa', nome: 'Camisa', plural: 'Camisas', g: 'f', grupo: 'topo', calor: 1, form: 3, en: ['a button-up shirt with collar', 'a dress shirt'] },
  { id: 'regata', nome: 'Regata', plural: 'Regatas', g: 'f', grupo: 'topo', calor: 0, form: 2, en: ['a tank top', 'a sleeveless camisole top'] },
  { id: 'cropped', nome: 'Cropped', plural: 'Croppeds', g: 'm', grupo: 'topo', calor: 0, form: 2, en: ['a crop top', 'a short cropped bustier top'] },
  { id: 'body', nome: 'Body', plural: 'Bodies', g: 'm', grupo: 'topo', calor: 1, form: 3, en: ['a bodysuit'] },
  { id: 'sueter', nome: 'Suéter', plural: 'Suéteres', g: 'm', grupo: 'topo', calor: 3, form: 3, en: ['a knit sweater', 'a sweatshirt pullover', 'a hoodie'] },
  { id: 'cardiga', nome: 'Cardigã', plural: 'Cardigãs', g: 'm', grupo: 'terceira', calor: 2, form: 3, en: ['a cardigan', 'an open front knit cardigan with buttons'] },
  { id: 'casaco', nome: 'Casaco', plural: 'Casacos', g: 'm', grupo: 'terceira', calor: 4, form: 4, en: ['a long coat', 'a winter overcoat', 'a trench coat'] },
  { id: 'blazer', nome: 'Blazer', plural: 'Blazers', g: 'm', grupo: 'terceira', calor: 2, form: 4, en: ['a blazer', 'a tailored suit jacket with lapels'] },
  { id: 'jaqueta', nome: 'Jaqueta', plural: 'Jaquetas', g: 'f', grupo: 'terceira', calor: 3, form: 2, en: ['a jacket', 'a denim jacket', 'a leather biker jacket', 'a puffer jacket'] },
  { id: 'calca', nome: 'Calça', plural: 'Calças', g: 'f', grupo: 'base', calor: 2, form: 3, en: ['trousers', 'dress pants', 'leggings', 'wide leg pants'] },
  { id: 'jeans', nome: 'Calça jeans', plural: 'Jeans', g: 'f', grupo: 'base', calor: 2, form: 2, en: ['denim jeans', 'a pair of jeans pants'] },
  { id: 'short', nome: 'Short', plural: 'Shorts', g: 'm', grupo: 'base', calor: 0, form: 2, en: ['women\'s shorts', 'denim shorts'] },
  { id: 'bermuda', nome: 'Bermuda', plural: 'Bermudas', g: 'f', grupo: 'base', calor: 0, form: 2, en: ['knee-length bermuda shorts'] },
  { id: 'saia', nome: 'Saia', plural: 'Saias', g: 'f', grupo: 'base', calor: 1, form: 3, en: ['a skirt', 'a midi skirt', 'a mini skirt'] },
  { id: 'vestido', nome: 'Vestido', plural: 'Vestidos', g: 'm', grupo: 'inteiro', calor: 1, form: 3, en: ['a dress', 'a long gown', 'a summer dress'] },
  { id: 'macacao', nome: 'Macacão', plural: 'Macacões', g: 'm', grupo: 'inteiro', calor: 2, form: 3, en: ['a jumpsuit', 'a romper playsuit', 'overalls'] },
  { id: 'conjunto', nome: 'Conjunto', plural: 'Conjuntos', g: 'm', grupo: 'inteiro', calor: 1, form: 3, en: ['a matching two-piece set of top and bottom'] },
  { id: 'sapato', nome: 'Sapato', plural: 'Sapatos', g: 'm', grupo: 'calcado', calor: 1, form: 4, en: ['high heel pumps', 'loafers shoes', 'ballet flats', 'oxford shoes'] },
  { id: 'tenis', nome: 'Tênis', plural: 'Tênis', g: 'm', grupo: 'calcado', calor: 2, form: 1, en: ['sneakers', 'athletic trainers shoes'] },
  { id: 'sandalia', nome: 'Sandália', plural: 'Sandálias', g: 'f', grupo: 'calcado', calor: 0, form: 3, en: ['heeled sandals', 'strappy high heel sandals', 'platform wedge sandals'] },
  { id: 'bota', nome: 'Bota', plural: 'Botas', g: 'f', grupo: 'calcado', calor: 3, form: 3, en: ['boots', 'ankle boots', 'knee-high boots'] },
  { id: 'rasteira', nome: 'Rasteira', plural: 'Rasteiras', g: 'f', grupo: 'calcado', calor: 0, form: 2, en: ['flat sandals', 'flip flops', 'flat slide sandals'] },
  { id: 'bolsa', nome: 'Bolsa', plural: 'Bolsas', g: 'f', grupo: 'bolsa', calor: 0, form: 3, en: ['a handbag', 'a shoulder bag', 'a clutch purse', 'a backpack', 'a tote bag'] },
  { id: 'cinto', nome: 'Cinto', plural: 'Cintos', g: 'm', grupo: 'acessorio', calor: 0, form: 3, en: ['a belt'] },
  { id: 'acessorio', nome: 'Acessório', plural: 'Acessórios', g: 'm', grupo: 'acessorio', calor: 0, form: 3, en: ['a necklace', 'earrings', 'a bracelet', 'a wrist watch', 'sunglasses', 'a hat', 'a scarf', 'a hair accessory', 'a ring'] },
  { id: 'outro', nome: 'Outra peça', plural: 'Outros', g: 'f', grupo: 'outro', calor: 1, form: 2, en: ['a swimsuit bikini', 'lingerie bra', 'pajamas', 'socks'] },
];
export const CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));
export const GRUPOS = { topo: 'Partes de cima', base: 'Partes de baixo', inteiro: 'Peças inteiras', terceira: 'Terceiras peças', calcado: 'Calçados', bolsa: 'Bolsas', acessorio: 'Acessórios', outro: 'Outros' };

// Tipos de acessório: servem para não sugerir dois colares ou dois chapéus no mesmo look
export const TIPOS_ACESSORIO = [
  ['colar', 'Colar', 'a necklace'], ['brinco', 'Brinco', 'a pair of earrings'], ['pulseira', 'Pulseira', 'a bracelet'], ['relogio', 'Relógio', 'a wrist watch'], ['anel', 'Anel', 'a ring'],
  ['oculos', 'Óculos', 'sunglasses'], ['chapeu', 'Chapéu ou boné', 'a hat or cap'], ['lenco', 'Lenço ou cachecol', 'a scarf'], ['cabelo', 'Acessório de cabelo', 'a hair clip or headband'], ['cinto', 'Cinto', 'a belt'],
].map(([id, nome, en]) => ({ id, nome, en: [en] }));

const T = (l) => l.map(([id, nome, ...en]) => ({ id, nome, en }));
export const ESTAMPAS = T([
  ['lisa', 'Lisa', 'a plain solid color garment without pattern'], ['listrada', 'Listrada', 'a striped garment'], ['xadrez', 'Xadrez', 'a plaid checkered tartan garment', 'a gingham or houndstooth garment'], ['floral', 'Floral', 'a floral print garment with flowers'],
  ['poa', 'Poá', 'a polka dot garment'], ['animal', 'Animal print', 'a leopard print garment', 'a snake or zebra print garment'], ['geometrica', 'Geométrica', 'a geometric print garment'], ['abstrata', 'Abstrata', 'an abstract multicolor print garment', 'a tie dye garment'],
  ['grafica', 'Gráfica ou frase', 'a garment with a graphic print, logo or text on the chest'],
]);
export const TECIDOS = T([
  ['algodao', 'Algodão', 'a cotton jersey garment'], ['jeans', 'Jeans', 'a denim garment'], ['trico', 'Tricô', 'a knitted wool garment'], ['linho', 'Linho', 'a linen garment'], ['cetim', 'Cetim ou seda', 'a shiny satin silk garment'],
  ['couro', 'Couro', 'a leather garment'], ['camurca', 'Camurça', 'a suede garment'], ['renda', 'Renda', 'a lace garment'], ['transparente', 'Tule ou chiffon', 'a sheer chiffon tulle garment'], ['alfaiataria', 'Alfaiataria', 'a tailored woven suit fabric garment'],
  ['veludo', 'Veludo', 'a velvet garment'], ['pelo', 'Pelo', 'a fur or faux fur garment'], ['paete', 'Paetê ou brilho', 'a sequin glitter garment'], ['moletom', 'Moletom', 'a fleece sweatshirt garment'], ['sintetico', 'Sintético esportivo', 'a nylon sportswear garment'],
]);
export const GOLAS = T([
  ['redonda', 'Redonda', 'a top with a round crew neck'], ['v', 'Decote V', 'a top with a v-neck'], ['alta', 'Gola alta', 'a top with a turtleneck high collar'], ['colarinho', 'Colarinho', 'a shirt with a pointed button collar'], ['lapela', 'Lapela', 'a jacket with notched lapels'],
  ['ombro', 'Ombro a ombro', 'an off-shoulder top'], ['quadrada', 'Decote quadrado', 'a top with a square neckline'], ['alcas', 'Alças', 'a top with thin spaghetti straps'], ['capuz', 'Capuz', 'a garment with a hood'], ['tomaraquecaia', 'Tomara que caia', 'a strapless top'],
]);
export const MANGAS = T([['sem', 'Sem manga', 'a sleeveless garment'], ['curta', 'Curta', 'a garment with short sleeves'], ['media', 'Três quartos', 'a garment with three-quarter elbow sleeves'], ['longa', 'Longa', 'a garment with long sleeves'], ['bufante', 'Bufante', 'a garment with puff balloon sleeves']]);
export const MODELAGENS = T([
  ['ajustada', 'Ajustada', 'a tight fitted garment', 'skinny pants'], ['reta', 'Reta', 'a straight cut garment', 'straight leg pants'], ['ampla', 'Ampla', 'a loose oversized garment', 'wide leg pants'], ['evase', 'Evasê', 'a flared a-line garment', 'flared bootcut pants'],
]);
export const COMPRIMENTOS = T([['curto', 'Curto', 'a short mini length garment'], ['medio', 'Médio', 'a midi knee length garment'], ['longo', 'Longo', 'a long maxi ankle length garment']]);
// Estilos universais usados em consultoria de imagem
export const ESTILOS = T([
  ['classico', 'Clássico', 'a classic timeless traditional garment'], ['elegante', 'Elegante', 'an elegant refined sophisticated garment'], ['casual', 'Casual', 'a casual relaxed everyday garment'], ['romantico', 'Romântico', 'a romantic delicate feminine garment with ruffles or lace'],
  ['sensual', 'Sensual', 'a sexy revealing garment'], ['criativo', 'Criativo', 'a creative bohemian colorful garment'], ['moderno', 'Moderno', 'a modern edgy urban garment'], ['esportivo', 'Esportivo', 'a sporty athletic garment'],
]);
export const ESTACOES = [['primavera', 'Primavera'], ['verao', 'Verão'], ['outono', 'Outono'], ['inverno', 'Inverno']].map(([id, nome]) => ({ id, nome }));

// Ocasiões: faixa de formalidade aceita, alvo e estilos que combinam. conforto pesa contra salto e peça justa.
export const OCASIOES = [
  ['trabalho', 'Trabalho', 2.7, 4.2, 3.4, ['classico', 'elegante', 'moderno'], 0.4], ['faculdade', 'Faculdade', 1.3, 3.2, 2.2, ['casual', 'moderno', 'esportivo', 'criativo'], 0.7], ['diaadia', 'Dia a dia', 1.3, 3.2, 2.2, ['casual', 'classico', 'moderno'], 0.7],
  ['passeio', 'Passeio', 1.3, 3.3, 2.4, ['casual', 'criativo', 'romantico', 'moderno'], 0.8], ['shopping', 'Shopping', 1.5, 3.3, 2.4, ['casual', 'moderno', 'elegante'], 0.9], ['almoco', 'Almoço de domingo', 2, 3.6, 2.8, ['casual', 'romantico', 'classico', 'criativo'], 0.5],
  ['jantar', 'Jantar', 2.7, 4.5, 3.5, ['elegante', 'sensual', 'classico', 'moderno'], 0.2], ['encontro', 'Encontro', 2.5, 4.3, 3.3, ['romantico', 'sensual', 'elegante', 'moderno'], 0.2], ['festa', 'Festa', 2.8, 5, 3.9, ['sensual', 'elegante', 'moderno', 'criativo'], 0.1],
  ['formal', 'Evento formal', 3.6, 5, 4.4, ['elegante', 'classico'], 0], ['viagem', 'Viagem', 1.2, 3, 2, ['casual', 'esportivo', 'moderno'], 1], ['ferias', 'Férias', 1, 3, 2, ['casual', 'criativo', 'romantico'], 0.9],
].map(([id, nome, min, max, alvo, estilos, conforto]) => ({ id, nome, min, max, alvo, estilos, conforto }));
export const OCA = Object.fromEntries(OCASIOES.map((o) => [o.id, o]));
// Climas de estilo que a pessoa pode pedir além da ocasião
export const INTENCOES = [
  { id: 'casual', nome: 'Casual', form: -0.6, estilos: ['casual', 'esportivo'], conforto: 0.5 }, { id: 'elegante', nome: 'Elegante', form: 0.6, estilos: ['elegante', 'classico'], conforto: 0 },
  { id: 'sofisticado', nome: 'Sofisticado', form: 0.9, estilos: ['elegante', 'classico', 'moderno'], conforto: 0, sobrio: true }, { id: 'confortavel', nome: 'Confortável', form: -0.4, estilos: ['casual', 'esportivo'], conforto: 1 },
];
export const nomeDe = (lista, id) => lista.find((x) => x.id === id)?.nome || '';

// Quais campos fazem sentido para cada tipo de peça
export const TEM = (cat) => {
  const g = CAT[cat]?.grupo;
  return { gola: ['topo', 'terceira', 'inteiro'].includes(g), manga: ['topo', 'terceira', 'inteiro'].includes(g), modelagem: ['topo', 'base', 'inteiro', 'terceira'].includes(g), comprimento: ['base', 'inteiro', 'terceira'].includes(g), salto: g === 'calcado', tipoAcessorio: cat === 'acessorio' };
};
