// A lista dos 100 ingredientes da casa: cada um com a própria identidade. nome | NÃO é | é o mesmo que | troca possível
import { describe, expect, it } from 'vitest';
import { interpretar, reconhecer } from '../src/nucleo/texto.js';
import { ACEITA, HERDEIROS, PRODUTOS, QUAL, TROCA, precosDaCasa } from '../src/nucleo/catalogo.js';
import { avaliar, daGeladeira, paraLista, somarEstoque, sugerir } from '../src/nucleo/cozinha.js';
import { montar } from '../src/nucleo/receita.js';
const LISTA = `
Limão-taiti|limão-siciliano, limão-cravo|limão, limão tahiti|limão-siciliano
Limão-siciliano|limão-taiti|limão amarelo, limone|limão-taiti
Limão-cravo|limão-taiti, tangerina|limão-rosa, limão-capeta|limão-taiti
Maçã|pera|maçã gala, maçã fuji|
Pera|maçã||
Banana-prata|banana-da-terra|banana, banana-nanica|
Banana-da-terra|banana-prata, banana-nanica|banana comprida|
Uva-passa|uva fresca|passas|
Coco ralado|leite de coco|coco seco ralado|
Cebola|cebola roxa, cebolinha, cebola em pó|cebola branca, cebola amarela|cebola roxa
Cebola roxa|cebola branca||cebola
Cebolinha|cebola, salsinha|cebolinha-verde|
Alho|alho-poró, alho em pó|dente de alho|alho em pó
Alho-poró|alho|alho-porro|cebola
Tomate|tomate-cereja, tomate pelado, tomate seco|tomate italiano, tomate salada|tomate-cereja
Tomate-cereja|tomate, tomate seco|tomate grape, sweet grape|tomate
Pimentão vermelho|pimentão verde|pimentão amarelo|pimentão verde
Pimentão verde|pimentão vermelho||pimentão vermelho
Batata|batata-doce, batata congelada, mandioquinha|batata-inglesa|
Mandioquinha|batata, mandioca|batata-baroa, batata-salsa|
Mandioca|mandioquinha, farinha de mandioca|aipim, macaxeira|
Alface|rúcula, repolho|alface crespa, alface americana|mix de folhas
Rúcula|alface, agrião||agrião
Repolho roxo|repolho branco||repolho branco
Ervilha|ervilha-torta|ervilha em lata, ervilha congelada|
Ervilha-torta|ervilha em grão|ervilha de vagem|vagem
Milho em lata|espiga de milho, milho de pipoca, ervilha|milho em conserva|milho da espiga
Milho de pipoca|milho em lata|pipoca|
Salsinha|coentro, cebolinha|salsa|cheiro-verde
Coentro|salsinha||
Alecrim|tomilho, sálvia|alecrim fresco|
Tomilho|alecrim, orégano||
Sálvia|alecrim, louro||
Pimenta-do-reino|pimenta dedo-de-moça, pimenta calabresa, pimenta síria|pimenta-preta|
Pimenta dedo-de-moça|pimenta-do-reino, pimentão|dedo-de-moça|pimenta calabresa
Pimenta calabresa|linguiça calabresa, pimenta-do-reino|calabresa em flocos|pimenta caiena
Chipotle|pimenta calabresa|pimenta chipotle|páprica defumada
Páprica doce|páprica picante, páprica defumada, colorau|páprica|
Páprica defumada|páprica doce, colorau||
Páprica picante|páprica doce||
Colorau|páprica|colorífico, urucum|
Gengibre em pó|gengibre fresco||gengibre fresco
Arroz branco|arroz arbóreo, arroz japonês, arroz integral|arroz, arroz agulhinha, arroz parboilizado|
Arroz integral|arroz branco||arroz branco
Arroz arbóreo|arroz branco|arroz carnaroli, arroz para risoto|
Arroz japonês|arroz branco, arroz arbóreo|arroz para sushi|
Feijão-carioca|feijão-preto, feijão-branco|feijão|
Feijão-preto|feijão-carioca||
Feijão-branco|grão-de-bico, feijão-carioca||
Feijão-vermelho|feijão-carioca||feijão-carioca
Grão-de-bico|feijão-branco||
Massa longa|massa curta, macarrão instantâneo, massa de lasanha|espaguete, talharim, linguine, fettuccine|massa curta
Massa curta|massa longa|penne, fusilli, parafuso, rigatoni|massa longa
Farinha de trigo|farinha de rosca, amido, farinha de amêndoas, semolina|farinha, farinha branca|
Farinha de amêndoas|farinha de trigo||
Farinha de rosca|farinha panko, farinha de trigo||farinha panko
Farinha panko|farinha de rosca|panko|farinha de rosca
Farinha de mandioca|farofa pronta, farinha de trigo|farinha de mandioca torrada|
Farofa pronta|farinha de mandioca|farofa temperada|
Fubá|amido de milho, farinha de milho em flocos||
Amido de milho|fubá, polvilho|maisena|
Fermento em pó|fermento biológico, bicarbonato|fermento químico|
Fermento biológico|fermento em pó|fermento de pão, fermento seco|
Açúcar|açúcar de confeiteiro, açúcar mascavo|açúcar refinado, açúcar cristal|
Açúcar de confeiteiro|açúcar refinado, açúcar cristal|açúcar impalpável|
Açúcar mascavo|açúcar refinado||açúcar demerara
Cacau em pó|achocolatado, chocolate em pó|cacau 100%|
Achocolatado|cacau em pó, chocolate em pó|Nescau, Toddy|
Chocolate amargo|chocolate ao leite, cacau em pó|chocolate meio amargo|
Chocolate ao leite|leite, chocolate amargo|barra de chocolate|
Leite|leite condensado, leite em pó, leite de coco|leite integral, leite desnatado|
Leite condensado|leite, creme de leite||
Leite de coco|leite, água de coco||
Creme de leite de caixinha|creme de leite fresco, creme azedo|creme de leite, creme de leite de lata|
Creme de leite fresco|creme de leite de caixinha|nata fresca, creme de leite de garrafa|
Creme azedo|creme de leite, iogurte|sour cream|iogurte natural com limão
Iogurte natural|iogurte de morango, iogurte grego adoçado|iogurte sem açúcar|
Cream cheese|requeijão|Philadelphia|requeijão
Requeijão|cream cheese|requeijão cremoso, Catupiry|cream cheese
Muçarela|muçarela de búfala, queijo prato|mussarela, mozarela|queijo prato
Muçarela de búfala|muçarela fatiada|búfala|
Queijo coalho|muçarela, queijo minas||
Queijo minas frescal|queijo minas padrão, muçarela|queijo branco|
Parmesão|muçarela, queijo ralado genérico|parmesão ralado|pecorino
Manteiga|margarina|manteiga sem sal|
Peito de frango|sobrecoxa, frango inteiro|filé de frango, sassami|
Sobrecoxa|peito de frango, asa|coxa, coxa e sobrecoxa|
Filé-mignon|alcatra, filé-mignon suíno||alcatra
Filé-mignon suíno|filé-mignon bovino, lombo|filezinho suíno|lombo suíno
Linguiça toscana|linguiça calabresa|linguiça de churrasco, linguiça fresca|
Linguiça calabresa|linguiça toscana, pimenta calabresa|calabresa defumada|
Carne-seca|carne de panela, carne moída|charque, jabá|
Presunto cru|presunto cozido|prosciutto, jamón|
Atum em lata|sardinha em lata, atum fresco|atum em conserva|
Sardinha em lata|atum em lata||
Azeite de dendê|azeite de oliva|dendê|
Óleo de gergelim|gergelim em grão, óleo de soja||
Vinagre balsâmico|vinagre de álcool, vinagre de maçã|aceto balsâmico|
Mostarda Dijon|mostarda amarela|dijon|mostarda amarela
Vinho tinto|vinho branco||`.trim().split('\n').map((l) => { const [nome, nao, mesmo, troca] = l.split('|').map((c) => c.split(',').map((x) => x.trim()).filter(Boolean)); return { nome: nome[0], nao, mesmo, troca }; });
let n = 0; const item = (nome, quantidade = 5, unidade = 'kg') => ({ id: `i${n++}`, nome, quantidade, unidade, validade: null, acabou_em: null });
const R = (id, usa, o = {}) => ({ id, t: id, min: 20, ref: ['jantar'], ing: [], trocas: {}, usa: usa.map(([k, g, x]) => ({ k, g, ...x })), ...o }), ctx = (itens) => ({ itens, marcas: [], preparos: [], evitar: [], precos: {}, hoje: '2027-01-05' });
const estado = (k, ...nomes) => avaliar(R('x', [[k, 50]]), somarEstoque(nomes.map((x) => item(x)))).linhas[0];

it('são 100', () => expect(LISTA).toHaveLength(100));
describe.each(LISTA)('$nome', ({ nome, nao, mesmo, troca }) => {
  const k = reconhecer(nome);
  it('nome e sinônimos dão a mesma chave, e contam como "tem"', () => { expect(PRODUTOS[k], nome).toBeTruthy(); for (const x of mesmo) expect(reconhecer(x), x).toBe(k); expect(estado(k, nome).estado).toBe('tem'); });
  it('o que NÃO é nunca dá essa chave nem conta como "tem"', () => { for (const x of nao) { expect(reconhecer(x), x).not.toBe(k); expect(['tem', 'confira'], x).not.toContain(estado(k, x).estado); } });
  it('troca possível é só sugestão, e o original pode ir para a lista', () => { for (const x of troca) { const y = x.replace(' com limão', ''); expect(TROCA[k], x).toContain(reconhecer(y)); const l = estado(k, y); expect(l, x).toMatchObject({ estado: 'troca', com: reconhecer(y), comprar: null, original: { k } }); } if (!troca.length) expect(TROCA[k] ?? [], nome).toEqual([]); });
});
describe('o que motivou a mudança', () => {
  const risoto = R('risoto', [['limao_siciliano', 100], ['arroz_arboreo', 180]]), arroz = item('arroz arbóreo', 1);
  it('limão não é limão-siciliano: aparece como troca, sem "Dá para fazer agora"', () => {
    const [a] = sugerir([risoto], ctx([item('limão', 4, 'un'), arroz]), 'jantar'); expect(a.linhas[0]).toMatchObject({ estado: 'troca', com: 'limao' }); expect(a.motivos).toEqual(['Dá com 1 troca']); expect(paraLista(a)).toEqual([]); expect(paraLista(a, [a.linhas[0]])[0]).toMatchObject({ nome: 'Limão-siciliano', chave: 'limao_siciliano', unidade: 'un' });
    const [b] = sugerir([risoto], ctx([item('limão-siciliano', 4, 'un'), arroz]), 'jantar'); expect(b.linhas[0].estado).toBe('tem'); expect(b.motivos).toEqual(['Dá para fazer agora']);
  });
  it('com troca fica abaixo das completas, na geladeira e nas sugestões', () => {
    const ovo = (i) => R(`ovo${i}`, [['ovo', 50]], { min: 40 }), casa = ctx([item('limão', 4, 'un'), arroz, item('ovos', 12, 'un')]), l = [risoto, ovo(1), ovo(2), ovo(3)], g = daGeladeira(l, casa);
    expect(g.agora.map((a) => a.r.id).sort()).toEqual(['ovo1', 'ovo2', 'ovo3']); expect(g.troca.map((a) => a.r.id)).toEqual(['risoto']); expect(g.quase).toEqual([]); expect(sugerir(l, casa, 'jantar').at(-1).r.id).toBe('risoto');
  });
  it('troca escrita na receita também é só troca; "ou" vale como "tem"', () => { const l = (x) => avaliar(R('x', [['cream_cheese', 40, x]], x ? {} : { trocas: { cream_cheese: ['creme_leite'] } }), somarEstoque([item('creme de leite', 1, 'caixa')])).linhas[0].estado; expect(l()).toBe('troca'); expect(l({ ou: ['creme_leite'] })).toBe('tem'); });
  it('nome dentro de outro nome não engana', () => { for (const [x, k] of [['chocolate ao leite', 'chocolate_leite'], ['óleo de gergelim', 'oleo_gergelim'], ['azeite de dendê', 'dende'], ['queijo brie', 'brie'], ['leite fermentado', 'leite_fermentado'], ['arroz negro', null], ['ovo de codorna', null], ['suco de limão', null], ['banana chips', null], ['farinha láctea', null], ['azeite de trufas', null], ['iogurte de morango', 'iogurte_sabor'], ['mostarda em grãos', 'mostarda_grao'], ['frango', 'frango'], ['castanha do pará', 'castanha_para']]) expect(reconhecer(x), x).toBe(k); });
  it('marca, corte e preparo não atrapalham', () => { for (const [x, k] of [['Arroz Tio João 5kg', 'arroz'], ['Peito de frango em cubos congelado', 'frango_peito'], ['leite Piracanjuba', 'leite'], ['queijo muçarela fatiado', 'mucarela'], ['Tomates maduros picados', 'tomate'], ['gengibre fresco ralado', 'gengibre'], ['café moído na hora', 'cafe'], ['pães franceses', 'pao_frances'], ['azeite extra virgem Gallo', 'azeite'], ['cenoura ralada fina', 'cenoura']]) expect(reconhecer(x), x).toBe(k); });
  it('nome genérico: o comum vale; o que não diz qual é pergunta', () => {
    for (const [x, k] of [['limão', 'limao'], ['arroz', 'arroz'], ['feijão', 'feijao'], ['açúcar', 'acucar'], ['creme de leite', 'creme_leite']]) expect(reconhecer(x)).toBe(k); expect(reconhecer('feijão')).toBe(reconhecer('feijão-carioca'));
    for (const x of ['queijo', 'peixe', 'pimenta', 'vinho', 'macarrão', 'linguiça']) { const [i] = interpretar(x), q = QUAL[i.k]; expect(q, x).toBeTruthy(); for (const o of q[1]) { expect(reconhecer(PRODUTOS[o].nome)).toBe(o); expect(['tem', 'confira'], `${x} → ${o}`).not.toContain(estado(o, x).estado); } }
    expect(estado('queijo', 'muçarela').estado).toBe('tem'); expect(estado('mucarela', 'queijo').estado).toBe('troca');
  });
  it('receita de vocês segue a mesma regra', () => { const r = montar({ id: 'a', titulo: 'x', resumo: '', minutos: 9, rende: '', nivel: 1, refeicoes: ['jantar'], ingredientes: ['Raspas de 1 limão-siciliano', 'Sal, pimenta e suco de ½ limão', '¾ de xícara de arroz', '300 g de frango cozido e desfiado'], passos: [], dica: '' }); expect(r.usa.map((u) => u.k)).toEqual(['limao_siciliano', 'sal', 'pimenta', 'limao', 'arroz', 'frango_desfiado']); });
  it('mapas coerentes: nada é "tem" e troca ao mesmo tempo, e sinônimo não se repete', () => {
    for (const m of [ACEITA, TROCA]) for (const [k, l] of Object.entries(m)) for (const x of [k, ...l]) expect(PRODUTOS[x], x).toBeTruthy(); for (const [k, l] of Object.entries(TROCA)) for (const x of l) expect(ACEITA[k] ?? []).not.toContain(x);
    for (const p of Object.values(PRODUTOS)) for (const x of p.outros) expect(reconhecer(x), x).toBe(p.k);
  });
  it('preço que a casa corrigiu continua valendo no que se dividiu', () => expect(precosDaCasa({ pimentao: 9, talharim: 8, espaguete: 6 })).toEqual({ pimentao: 9, pimentao_vermelho: 9, pimentao_verde: 9, talharim: 8, espaguete: 6 }));
});
