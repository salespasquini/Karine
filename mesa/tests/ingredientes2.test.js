// A segunda lista da casa: mais 278 ingredientes. nome | NÃO é | é o mesmo que | local
import { describe, expect, it } from 'vitest';
import { interpretar, raiz, reconhecer } from '../src/nucleo/texto.js';
import { ACEITA, PRODUTOS, QUAL, TROCA, precosDaCasa } from '../src/nucleo/catalogo.js';
import { avaliar, somarEstoque, temEvitado } from '../src/nucleo/cozinha.js';
import { lerIngrediente, usos } from '../src/nucleo/receita.js';
const LISTA = `
Maracujá|polpa de maracujá|maracujá-azedo|geladeira
Goiaba|goiabada|goiaba vermelha|fruteira
Kiwi||quiuí|geladeira
Pêssego|pêssego em calda|pêssego fresco|geladeira
Ameixa fresca|ameixa seca|ameixa vermelha|geladeira
Melão|melancia|melão amarelo|fruteira
Coco seco|coco ralado, coco verde|coco inteiro|fruteira
Coco verde|coco seco, água de coco||geladeira
Caqui|||fruteira
Figo|figo em calda|figo fresco|geladeira
Acerola|cereja||geladeira
Jabuticaba|uva||geladeira
Mirtilo|uva|blueberry|geladeira
Framboesa|morango, amora||geladeira
Amora|framboesa||geladeira
Cereja fresca|cereja em calda, tomate-cereja||geladeira
Lichia|||geladeira
Romã|||fruteira
Pitaia||pitaya|geladeira
Graviola|fruta-do-conde||fruteira
Fruta-do-conde|graviola|pinha, ata|fruteira
Carambola|||geladeira
Nectarina|pêssego||geladeira
Maçã verde|maçã vermelha|granny smith|geladeira
Laranja-lima|laranja, limão||fruteira
Laranja-bahia|laranja-lima|laranja de umbigo|fruteira
Berinjela|abobrinha||geladeira
Vagem|ervilha-torta|vagem macarrão|geladeira
Inhame|cará, mandioca||fruteira
Cará|inhame||fruteira
Quiabo|||geladeira
Jiló|berinjela||geladeira
Rabanete|beterraba, nabo||geladeira
Nabo|rabanete||geladeira
Agrião|rúcula||geladeira
Acelga|couve, repolho||geladeira
Escarola|alface, acelga|chicória|geladeira
Almeirão|escarola||geladeira
Couve-de-bruxelas|repolho, couve||geladeira
Aspargo|aspargo em conserva|aspargos frescos|geladeira
Salsão|salsinha|aipo|geladeira
Erva-doce fresca (funcho)|chá de erva-doce|funcho|geladeira
Palmito|palmito fresco|palmito em conserva|despensa
Espiga de milho|milho em lata|milho na espiga|geladeira
Broto de feijão|feijão|moyashi|geladeira
Cogumelo Paris|champignon em conserva, shitake|champignon fresco|geladeira
Champignon em conserva|cogumelo Paris fresco||despensa
Shitake|shimeji, cogumelo Paris|shiitake|geladeira
Shimeji|shitake||geladeira
Abóbora cabotiá|abóbora-moranga, abóbora-de-pescoço|abóbora japonesa|geladeira
Abóbora-de-pescoço|abóbora cabotiá|abóbora seca|geladeira
Pimenta-de-cheiro|pimenta dedo-de-moça||geladeira
Pimenta biquinho|pimenta dedo-de-moça||geladeira
Pimenta jalapeño|pimenta dedo-de-moça|jalapenho|geladeira
Tomate verde|tomate maduro||geladeira
Cebola em conserva|cebola, cebolinha|cebolinha em conserva|geladeira
Ora-pro-nóbis|espinafre||geladeira
Mostarda em folha|molho de mostarda|folha de mostarda|geladeira
Hortelã|manjericão|menta fresca|geladeira
Endro|erva-doce, salsinha|dill|geladeira
Manjerona|orégano||despensa
Ervas finas|orégano, chimichurri||despensa
Lemon pepper|pimenta-do-reino||despensa
Curry|açafrão-da-terra|caril|despensa
Açafrão-da-terra|açafrão em pistilo, curry|cúrcuma|despensa
Pimenta síria|pimenta-do-reino|sete pimentas|despensa
Pimenta caiena|pimenta calabresa, páprica||despensa
Pimenta branca|pimenta-do-reino||despensa
Cravo-da-índia|canela|cravo|despensa
Canela em pau|canela em pó|canela em rama|despensa
Anis-estrelado|erva-doce||despensa
Cardamomo|||despensa
Coentro em grão|coentro fresco|semente de coentro|despensa
Cebola em pó|cebola, creme de cebola||despensa
Salsa desidratada|salsinha fresca|salsinha seca|despensa
Tempero pronto|sal, caldo em cubo|alho e sal|despensa
Sal rosa|sal grosso|sal do Himalaia|despensa
Fumaça líquida|||despensa
Mostarda em grão|molho de mostarda||despensa
Zaatar|orégano||despensa
Quinoa|cuscuz marroquino|quinua|despensa
Cuscuz marroquino|flocão de milho, quinoa||despensa
Flocão de milho|fubá, cuscuz marroquino|farinha de milho flocada|despensa
Trigo para quibe|farinha de trigo|triguilho|despensa
Canjica|milho de pipoca|milho branco|despensa
Feijão-fradinho|feijão-carioca|feijão-de-corda|despensa
Soja em grão|proteína de soja||despensa
Proteína de soja|carne moída|PTS, carne de soja|despensa
Arroz 7 grãos|arroz branco|arroz com grãos|despensa
Granola|aveia||despensa
Cereal matinal|granola|sucrilhos, corn flakes|despensa
Farelo de aveia|aveia em flocos||despensa
Farinha de aveia|farinha de trigo, aveia em flocos||despensa
Farinha de trigo integral|farinha de trigo branca||despensa
Semolina|farinha de trigo|sêmola|despensa
Polvilho azedo|polvilho doce||despensa
Polvilho doce|polvilho azedo, goma de tapioca|fécula de mandioca|despensa
Fécula de batata|amido de milho||despensa
Farinha de arroz|farinha de trigo||despensa
Farinha de grão-de-bico|grão-de-bico||despensa
Nhoque|batata|nhoque de batata|geladeira
Ravióli|massa curta|massa recheada, capeletti|geladeira
Bifum|macarrão instantâneo|macarrão de arroz|despensa
Aletria|espaguete|cabelo de anjo|despensa
Macarrão para yakisoba|macarrão instantâneo||despensa
Massa de pastel|massa folhada, massa de pizza||geladeira
Massa folhada|massa de pastel||freezer
Massa de pizza|pizza congelada|disco de pizza|geladeira
Mistura para bolo|farinha de trigo||despensa
Chia|linhaça, gergelim|semente de chia|despensa
Linhaça|chia|semente de linhaça|despensa
Bicarbonato de sódio|fermento em pó||despensa
Gelatina sem sabor|gelatina com sabor|gelatina incolor|despensa
Gelatina com sabor|gelatina sem sabor||despensa
Chocolate branco|chocolate amargo, leite||despensa
Chocolate granulado|chocolate em pó|granulado|despensa
Gotas de chocolate|chocolate granulado||despensa
Creme de avelã|avelã, doce de leite|Nutella|despensa
Goiabada|goiaba||despensa
Geleia|gelatina|geleia de frutas|geladeira
Melado de cana|mel|melado|despensa
Xarope de glicose|mel|glucose de milho, Karo|despensa
Adoçante|açúcar|stevia, sucralose|despensa
Leite condensado diet|leite condensado||despensa
Chantilly|creme de leite fresco|creme para chantilly|despensa
Coco em flocos|coco ralado, leite de coco||despensa
Pudim em pó|flan, amido de milho||despensa
Ameixa seca|ameixa fresca|ameixa-preta|despensa
Damasco seco|pêssego||despensa
Tâmara|||despensa
Cranberry seca|uva-passa|oxicoco|despensa
Pêssego em calda|pêssego fresco||despensa
Cereja em calda|cereja fresca|cereja marrasquino|despensa
Rapadura|açúcar mascavo||despensa
Marshmallow|||despensa
Biscoito champanhe|biscoito doce|biscoito inglês|despensa
Leite em pó sem lactose|leite em pó||despensa
Amêndoas|farinha de amêndoas, castanha de caju||despensa
Castanha-do-pará|castanha de caju|castanha-do-brasil|despensa
Nozes|castanha de caju, noz-moscada||despensa
Avelã|creme de avelã||despensa
Pistache|amendoim||despensa
Macadâmia|castanha de caju||despensa
Semente de abóbora|abóbora||despensa
Semente de girassol|óleo de girassol||despensa
Pasta de amendoim|amendoim, paçoca|manteiga de amendoim|despensa
Tahine|gergelim|pasta de gergelim|despensa
Ricota|queijo minas, cottage||geladeira
Cottage|ricota|queijo cottage|geladeira
Brie|camembert|queijo brie|geladeira
Camembert|brie||geladeira
Gruyère|queijo prato, emmental||geladeira
Emmental|gruyère|queijo suíço|geladeira
Gouda|queijo prato|queijo gouda|geladeira
Queijo meia cura|queijo minas frescal|queijo canastra|geladeira
Queijo minas padrão|queijo minas frescal||geladeira
Mascarpone|cream cheese||geladeira
Burrata|muçarela de búfala||geladeira
Cheddar cremoso|queijo cheddar fatiado|cheddar em pote|geladeira
Nata|creme de leite de caixinha||geladeira
Coalhada|iogurte||geladeira
Iogurte grego|iogurte natural||geladeira
Iogurte com sabor|iogurte natural|iogurte de morango|geladeira
Leite fermentado|iogurte, leite|Yakult|geladeira
Leite sem lactose|leite integral|leite zero lactose|despensa
Leite de amêndoas|leite|bebida de amêndoas|despensa
Leite de aveia|leite, aveia|bebida de aveia|despensa
Manteiga ghee|manteiga|ghee|despensa
Pecorino|parmesão||geladeira
Frango inteiro|peito de frango||freezer
Coração de frango|moela||freezer
Moela|coração de frango||freezer
Fígado bovino||bife de fígado|freezer
Peru|peito de peru fatiado, frango||freezer
Fraldinha|maminha||freezer
Maminha|alcatra, fraldinha||freezer
Cupim|||freezer
Costela bovina|costelinha suína|costela de boi|freezer
Músculo|acém, paleta|ossobuco sem osso|freezer
Ossobuco|músculo||freezer
Paleta bovina|paleta suína, acém||freezer
Lagarto|coxão mole||freezer
Coxão duro|coxão mole||freezer
Patinho|carne moída, coxão mole||freezer
Rabada||rabo de boi|freezer
Pernil suíno|lombo suíno||freezer
Panceta fresca (barriga de porco)|bacon, pancetta curada|barriga de porco|freezer
Carne de sol|carne-seca||geladeira
Carne de cordeiro||cordeiro, carneiro|freezer
Almôndega pronta|carne moída||freezer
Kafta|hambúrguer||freezer
Nuggets|peito de frango|empanado de frango|freezer
Linguiça de frango|linguiça toscana||freezer
Paio|linguiça calabresa||geladeira
Salame|pepperoni, copa|salame italiano|geladeira
Pepperoni|salame, pimentão||geladeira
Mortadela|presunto, salame||geladeira
Copa|salame, presunto cru||geladeira
Pastrami|rosbife||geladeira
Chorizo|bife de chorizo, linguiça|chouriço espanhol|geladeira
Morcela|linguiça|chouriço de sangue|geladeira
Patê|requeijão||geladeira
Pescada|merluza, tilápia||freezer
Atum fresco|atum em lata||freezer
Sardinha fresca|sardinha em lata||freezer
Salmão defumado|salmão fresco||geladeira
Truta|salmão||freezer
Linguado|tilápia||freezer
Cação|pescada||freezer
Robalo|pescada||freezer
Dourado|pescada||freezer
Lula|polvo|anéis de lula|freezer
Polvo|lula||freezer
Mexilhão|vôngole|marisco|freezer
Siri|caranguejo, kani|carne de siri|freezer
Kani|siri|kani kama|freezer
Aliche|sardinha em lata|anchova em conserva|geladeira
Passata|molho de tomate pronto, extrato de tomate|passata de tomate|despensa
Molho pesto|manjericão|pesto|geladeira
Molho de pimenta|pimenta fresca|Tabasco|despensa
Sriracha|molho de pimenta, ketchup||geladeira
Molho tarê|shoyu|tarê, teriyaki|geladeira
Molho de ostra|shoyu||geladeira
Molho agridoce|ketchup||geladeira
Molho branco pronto|creme de leite|bechamel|despensa
Molho de alho|alho, maionese||geladeira
Molho para salada|maionese||geladeira
Missô|shoyu|pasta de soja|geladeira
Homus|grão-de-bico, tahine|hummus|geladeira
Óleo de coco|óleo de soja, leite de coco||despensa
Vinagre de arroz|vinagre de álcool||despensa
Vinagre de vinho tinto|vinho tinto, vinagre balsâmico||despensa
Vinagre de maçã|maçã, vinagre de álcool||despensa
Caldo de carne|caldo de galinha, caldo de legumes||despensa
Creme de cebola|cebola, creme de leite|sopa de cebola em pó|despensa
Seleta de legumes em lata|mix de legumes congelado|jardineira|despensa
Pimentão em conserva|pimentão fresco|pimentão assado em pote|geladeira
Alga nori||nori|despensa
Leite de coco light|leite de coco||despensa
Pão integral|pão de forma branco|pão de forma integral|despensa
Pão de cachorro-quente|pão de hambúrguer|pão de hot dog|despensa
Pão ciabatta|pão francês|ciabatta|despensa
Pão italiano|pão francês||despensa
Baguete|pão francês||despensa
Croissant|pão francês||despensa
Torrada|pão de forma||despensa
Tortilha de milho|tortilha de trigo, nachos||despensa
Bolacha de arroz|arroz|biscoito de arroz|despensa
Croûton|torrada||despensa
Salgadinho|batata, batata palha|batata chips|despensa
Panetone|pão||despensa
Massa pronta de panqueca|rap10||geladeira
Água de coco|leite de coco||geladeira
Suco de laranja|laranja|suco de laranja pronto|geladeira
Suco de uva integral|vinho, uva||despensa
Polpa de fruta congelada|fruta fresca||freezer
Chá em sachê|ervas frescas|chá-preto, chá-verde, camomila|despensa
Chá-mate|chá-preto|mate|despensa
Cappuccino em pó|café, achocolatado||despensa
Café solúvel|café em pó para coar||despensa
Café em cápsula|café em pó||despensa
Cachaça|rum, vodca|pinga|despensa
Vodca|cachaça||despensa
Rum|cachaça||despensa
Conhaque|vinho||despensa
Saquê|vinagre de arroz||despensa
Espumante|vinho branco||geladeira
Licor|||despensa
Água tônica|água com gás||geladeira
Energético|refrigerante||geladeira
Açaí|sorvete|polpa de açaí|freezer
Lasanha congelada|massa de lasanha||freezer
Pão de alho|pão francês, alho||freezer
Salgados congelados|coxinha da asa|coxinha, quibe, bolinha de queijo|freezer
Frutas vermelhas congeladas|morango fresco||freezer
Mandioca congelada|mandioca fresca||freezer
Tofu|queijo minas||geladeira
Sopa pronta|caldo em cubo|sopa em pó|despensa`.trim().split('\n').map((l) => { const [nome, nao, mesmo, local] = l.split('|'), lista = (c) => c.split(',').map((x) => x.trim()).filter(Boolean); return { nome, nao: lista(nao), mesmo: lista(mesmo), local }; });
let n = 0; const item = (nome, quantidade = 5, unidade = 'kg') => ({ id: `i${n++}`, nome, quantidade, unidade, validade: null, acabou_em: null });
const estado = (k, nome) => avaliar({ id: 'x', t: 'x', min: 9, ref: ['jantar'], ing: [], trocas: {}, usa: [{ k, g: 50 }] }, somarEstoque([item(nome)])).linhas[0].estado;

it('são 278, cada um com a sua chave', () => { expect(LISTA).toHaveLength(278); expect(new Set(LISTA.map((l) => reconhecer(l.nome))).size).toBe(278); });
describe.each(LISTA)('$nome', ({ nome, nao, mesmo, local }) => {
  const k = reconhecer(nome);
  it('nome e sinônimos dão a mesma chave, com o mesmo nome e local da lista', () => { expect(PRODUTOS[k], nome).toMatchObject({ nome, local }); for (const x of mesmo) expect(reconhecer(x), x).toBe(k); expect(estado(k, nome)).toBe('tem'); });
  it('o que NÃO é nunca dá essa chave nem conta como "tem"', () => { for (const x of nao) { expect(reconhecer(x), x).not.toBe(k); expect(['tem', 'confira'], x).not.toContain(estado(k, x)); } });
});
describe('catálogo inteiro', () => {
  it('nenhum nome aparece em dois ingredientes', () => { const dono = new Map(); for (const p of Object.values(PRODUTOS)) for (const x of new Set([p.nome, ...p.outros].map(raiz))) { expect(dono.get(x) ?? p.k, x).toBe(p.k); dono.set(x, p.k); } });
  it('preço e peso preenchidos', () => { for (const p of Object.values(PRODUTOS)) { expect(p.preco, p.k).toBeGreaterThan(0); expect(p.emb, p.k).toBeGreaterThan(0); for (const c of ['gUn', 'gColher', 'gFatia']) if (p[c] !== null) expect(p[c], p.k).toBeGreaterThan(0); } });
  it('nada é "tem" e troca ao mesmo tempo', () => { for (const [k, l] of Object.entries(TROCA)) for (const x of l) expect(ACEITA[k] ?? []).not.toContain(x); });
});
describe('nomes que enganam', () => {
  it.each([['vinagre de maçã', 'vinagre_maca'], ['queijo suíço', 'emmental'], ['água de coco', 'agua_coco'], ['peito de peru', 'peito_peru'], ['peito de peru fatiado', 'peito_peru'], ['peru', 'peru'], ['salgadinho', 'salgadinho'], ['batata chips', 'salgadinho'], ['bife de chorizo', 'contrafile'], ['coxinha', 'salgados_congelados'], ['coxinha da asa', 'asa'], ['limão-cravo', 'limao_cravo'], ['cravo', 'cravo'], ['caranguejo', null], ['paleta suína', null], ['açafrão em pistilo', null], ['flan', null], ['nozes torradas', 'nozes'], ['ricota fresca', 'ricota'], ['leite integral sem lactose', 'leite_sem_lactose']])('%s', (x, k) => expect(reconhecer(x)).toBe(k));
  it('abóbora e cogumelo, sem dizer qual, o app pergunta', () => { for (const x of ['abóbora', 'cogumelo', 'champignon']) expect(QUAL[interpretar(x)[0].k], x).toBeTruthy(); expect(estado('abobora', 'abóbora cabotiá')).toBe('tem'); expect(estado('shitake', 'cogumelo')).toBe('troca'); });
  it('pancetta e erva-doce, sozinhas, o app pergunta; respondido, cada uma é uma', () => {
    for (const [x, ops] of [['pancetta', ['pancetta', 'panceta']], ['panceta', ['pancetta', 'panceta']], ['200 g de pancetta em cubos', ['pancetta', 'panceta']], ['erva-doce', ['erva_doce', 'erva_doce_semente', 'cha_erva_doce']]]) { const [i] = interpretar(x); expect(QUAL[i.k]?.[1], x).toEqual(ops); for (const o of ops) { expect(reconhecer(PRODUTOS[o].nome)).toBe(o); expect(estado(o, x), o).toBe('troca'); for (const y of ops) if (y !== o) expect(['tem', 'confira', 'troca']).not.toContain(estado(o, PRODUTOS[y].nome)); } }
    expect([PRODUTOS.pancetta.nome, PRODUTOS.panceta.nome]).toEqual(['Pancetta curada', 'Panceta fresca (barriga de porco)']);
  });
  it('na receita, o contexto decide qual pancetta e qual erva-doce', () => { const l = (...x) => usos(x).map((u) => u.k); for (const [x, k] of [['100 g de pancetta', 'pancetta'], ['500 g de panceta', 'panceta'], ['1 kg de barriga de porco', 'panceta'], ['1 colher (chá) de erva-doce', 'erva_doce_semente'], ['Erva-doce a gosto', 'erva_doce_semente'], ['1 pitada de erva-doce', 'erva_doce_semente'], ['5 g de erva-doce', 'erva_doce_semente'], ['1 erva-doce fatiada', 'erva_doce'], ['200 g de erva-doce', 'erva_doce'], ['2 sachês de chá de erva-doce', 'cha_erva_doce']]) expect(l(x), x).toEqual([k]); expect(l('200 g de espaguete', '100 g de panceta')).toEqual(['espaguete', 'pancetta']); expect(l('200 g de espaguete', '100 g de panceta fresca')).toEqual(['espaguete', 'panceta']); });
  it('receita: suco, gotas e contagem', () => { const l = (x) => lerIngrediente(x).map((u) => [u.k, u.g]); for (const [x, r] of [['Suco de 1 laranja', [['laranja', PRODUTOS.laranja.gUn]]], ['200 ml de suco de laranja', [['suco_laranja', 200]]], ['200 ml de suco de uva', [['suco_uva', 200]]], ['100 g de gotas de chocolate', [['gotas_chocolate', 100]]], ['3 cravos-da-índia', [['cravo', 1]]], ['5 damascos secos', [['damasco_seco', 40]]], ['2 talos de salsão', [['salsao', 80]]], ['350 ml de água tônica', [['agua_tonica', 350]]], ['Sal rosa a gosto', [['sal_rosa', 3]]], ['1 lata de pêssego em calda', [['pessego_calda', 450]]]]) expect(l(x), x).toEqual(r); });
  it('quem não come peixe, queijo ou cogumelo não recebe os novos', () => { const r = (k) => ({ t: 'x', ing: [], usa: [{ k, g: 50 }] }); for (const [t, k] of [['peixe', 'robalo'], ['queijo', 'brie'], ['cogumelo', 'shimeji'], ['frango', 'moela']]) expect(temEvitado(r(k), [t]), t).toBe(true); expect(temEvitado(r('goiaba'), ['goiabada'])).toBe(false); });
  it('preço corrigido pela casa não muda, e vale no que saiu dele', () => { const meus = { suco: 11, vinagre_vinho: 9, carne_sol: 40, vagem: 12 }; expect(precosDaCasa(meus)).toMatchObject({ ...meus, suco_laranja: 11, suco_uva: 11, vinagre_vinho_branco: 9 });
    // A embalagem a que o preço se refere também não pode mudar.
    for (const [k, emb, porPeso] of [['carne_sol', 500, false], ['vagem', 1000, true], ['gruyere', 1000, true], ['minas_padrao', 500, false], ['vinagre_vinho', 750, false], ['vinagre_maca', 750, false], ['cebola_po', 40, false], ['agriao', 150, false], ['hortela', 30, false]]) expect(PRODUTOS[k]).toMatchObject({ emb, porPeso }); });
});
