import { describe, expect, it } from 'vitest';
import { interpretar, reconhecer } from '../src/nucleo/texto.js';
import { PRODUTOS, ACEITA } from '../src/nucleo/catalogo.js';
import { avaliar, daGeladeira, paraLista, proporBaixa, somarEstoque, sugerir, temEvitado } from '../src/nucleo/cozinha.js';
import { emLinhas, montarEdicao, refazerUsos, lerIngrediente, lerIngredientes, lerPassos, montar, usos } from '../src/nucleo/receita.js';
import { reposicao } from '../src/nucleo/reposicao.js';
import { abrir, chaveDoCodigo, fechar, salDe } from '../src/nucleo/cofre.js';
const HOJE = '2027-01-05'; let n = 0;
const it_ = (nome, quantidade, unidade = 'un', o = {}) => ({ id: `i${n++}`, nome, chave: reconhecer(nome) ?? nome, quantidade, unidade, validade: null, acabou_em: null, categoria: 'outros', ...o });
const R = (id, usa, o = {}) => ({ id, t: id, min: 20, ref: ['jantar'], ing: [], trocas: {}, usa: usa.map(([k, g, x]) => ({ k, g, ...x })), ...o });
const ctx = (itens, o = {}) => ({ itens, marcas: [], preparos: [], evitar: [], precos: {}, hoje: HOJE, ...o });
const ids = (l) => l.map((a) => a.r.id);

describe('frases', () => {
  const v = (f) => interpretar(f).map((x) => [x.nome, x.quantidade, x.unidade]);
  it('entende o exemplo do pedido', () => expect(v('Comprei 2 kg de peito de frango, 1 pacote de arroz e 12 ovos.')).toEqual([['Peito de frango', 2, 'kg'], ['Arroz', 1, 'pacote'], ['Ovos', 12, 'un']]));
  it('entende variações', () => {
    expect(v('meio quilo de carne moída, leite e uma dúzia de ovos')).toEqual([['Carne moída', 0.5, 'kg'], ['Leite', null, 'L'], ['Ovos', 12, 'un']]);
    expect(v('2 pacotes de 500g de macarrão, 1,5 kg de batata')).toEqual([['Macarrão', 1000, 'g'], ['Batata', 1.5, 'kg']]);
    expect(v('1 kg e meio de batata e 200g mussarela')).toEqual([['Batata', 1.5, 'kg'], ['Mussarela', 200, 'g']]);
    expect(v('3 creme de leite')).toEqual([['Creme de leite', 3, 'caixa']]); expect(v('')).toEqual([]); expect(v('detergente')).toEqual([['Detergente', null, 'un']]);
  });
  it('não confunde alimentos parecidos', () => { for (const [a, k] of [['creme de leite', 'creme_leite'], ['leite condensado', 'leite_condensado'], ['cebola roxa', 'cebola_roxa'], ['batatas doces', 'batata_doce'], ['molho de tomate', 'molho_tomate'], ['pão de queijo', 'pao_queijo'], ['farinha de rosca', 'farinha_rosca'], ['camarões', 'camarao'], ['linguiça calabresa', 'calabresa'], ['detergente', null]]) expect(reconhecer(a), a).toBe(k); });
  it('catálogo coerente', () => { for (const p of Object.values(PRODUTOS)) { expect(p.emb > 0 && p.preco > 0, p.k).toBe(true); expect(reconhecer(p.nome), p.nome).toBe(p.k); } for (const [k, l] of Object.entries(ACEITA)) for (const x of [k, ...l]) expect(PRODUTOS[x], x).toBeTruthy(); });
});
describe('receitas', () => {
  const om = R('omelete', [['ovo', 200], ['queijo', 60], ['sal', 3]]);
  it('compara com o estoque, em unidades diferentes', () => {
    const e = (l) => avaliar(om, somarEstoque(l)).linhas.map((x) => x.estado);
    expect(e([it_('Ovos', 4), it_('Muçarela', 200, 'g'), it_('Sal', null)])).toEqual(['tem', 'tem', 'confira']); expect(e([it_('Ovos', 2)])).toEqual(['pouco', 'falta', 'falta']);
    expect(e([it_('Ovos', 12, 'un', { acabou_em: 'x' })])).toEqual(['falta', 'falta', 'falta']);
  });
  it('estoque vazio não vira estoque inventado', () => { const [a] = sugerir([om], ctx([]), 'jantar'); expect(a.faltam).toHaveLength(3); expect(daGeladeira([om], ctx([])).agora).toEqual([]); });
  it('troca do livro resolve a falta e é identificada', () => { const r = R('x', [['frango_peito', 400]], { trocas: { frango_peito: ['alcatra'] } }); expect(avaliar(r, somarEstoque([it_('Alcatra', 1, 'kg')])).linhas[0]).toMatchObject({ estado: 'troca', com: 'alcatra', comprar: null }); });
  it('orçamento vale pelo que falta comprar', () => {
    const caro = R('caro', [['picanha', 500]]), l = [om, caro]; expect(ids(sugerir(l, ctx([]), 'jantar', 3000))).toEqual(['omelete']); expect(ids(sugerir(l, ctx([it_('Picanha', 1, 'kg')]), 'jantar', 0))).toEqual(['caro']);
    for (const teto of [2000, 4000, 6000]) for (const a of sugerir(l, ctx([]), 'jantar', teto)) expect(a.completar).toBeLessThanOrEqual(teto);
  });
  it('preço corrigido pela casa é o que vale', () => expect(sugerir([R('x', [['camarao', 300]])], ctx([], { precos: { camarao: 100 } }), 'jantar')[0].completar).toBe(3000));
  it('prioriza o que dá para fazer, o que vence e as favoritas; evita repetir', () => {
    const a = R('a', [['frango_peito', 400]]), b = R('b', [['alcatra', 400]]); expect(ids(sugerir([a, b], ctx([it_('Alcatra', 1, 'kg')]), 'jantar'))[0]).toBe('b');
    const casa = [it_('Alcatra', 1, 'kg'), it_('Peito de frango', 1, 'kg', { validade: '2027-01-06' })]; const s = sugerir([a, b], ctx(casa), 'jantar'); expect(ids(s)[0]).toBe('a'); expect(s[0].motivos.join()).toMatch(/vence amanhã/);
    const iguais = [it_('Alcatra', 1, 'kg'), it_('Peito de frango', 1, 'kg')]; expect(ids(sugerir([a, b], ctx(iguais, { marcas: [{ receita: 'b', favorita: true }] }), 'jantar'))[0]).toBe('b');
    expect(ids(sugerir([a, b], ctx(iguais, { preparos: [{ receita: 'b', dia: '2027-01-04', nota: 3 }] }), 'jantar'))[0]).toBe('a'); expect(ids(sugerir([a, b], ctx(iguais, { marcas: [{ receita: 'a', nao_gostamos: true }] }), 'jantar'))).toEqual(['b']);
  });
  it('respeita o que vocês não comem', () => {
    const c = R('Camarão no catupiry', [['camarao', 300]], { ing: ['300 g de camarão'] }), ab = R('refogado', [['abobrinha', 200]], { ing: ['1 abobrinha'] }), q = R('q', [['carne_moida', 200]], { ing: ['100 g de quiabo'] });
    expect([c, ab, q].map((r) => temEvitado(r, ['quiabo', 'abobrinha']))).toEqual([false, true, true]); expect(temEvitado(c, ['camarão'])).toBe(true);
    expect(temEvitado(R('w', [['creme_leite', 100]]), ['leite'])).toBe(false); expect(temEvitado(R('w', [['mel', 5, { opc: true }]]), ['mel'])).toBe(false);
  });
  it('geladeira: agora, faltando 1 ou 2, e perto de vencer', () => {
    const g = daGeladeira([om, R('b', [['frango_peito', 400], ['cream_cheese', 60]]), R('c', [['salmao', 300], ['batata', 300], ['limao', 80]])], ctx([it_('Ovos', 6), it_('Queijo prato', 200, 'g'), it_('Sal', null), it_('Peito de frango', 500, 'g', { validade: '2027-01-07' })]));
    expect([ids(g.agora), ids(g.quase)]).toEqual([['omelete'], ['b']]); expect(g.vencendo[0]).toMatchObject({ k: 'frango_peito', validade: '2027-01-07' }); expect(ids(g.vencendo[0].receitas)).toEqual(['b']);
  });
  it('o que falta vira lista com medida de mercado', () => { const [a] = sugerir([R('x', [['carne_moida', 320], ['tomate', 260], ['creme_leite', 200], ['arroz', 180]])], ctx([]), 'jantar'); expect(paraLista(a).map((x) => [x.nome, x.quantidade, x.unidade])).toEqual([['Carne moída', 350, 'g'], ['Tomate', 2, 'un'], ['Creme de leite', 1, 'caixa'], ['Arroz', 1, 'kg']]); });
  it('baixa proposta: na unidade do item, sem chutar tempero', () => { const [a] = sugerir([om], ctx([it_('Ovos', 12), it_('Muçarela', 60, 'g'), it_('Sal', 1, 'kg')]), 'jantar'); expect(proporBaixa(a).map((b) => [b.item.nome, b.quantidade, b.acabou])).toEqual([['Ovos', 4, false], ['Muçarela', 60, true]]); });
});
describe('reposição', () => {
  const m = (dia, motivo, delta, o = {}) => ({ chave: 'leite', nome: 'Leite', motivo, delta, unidade: 'L', quando: `${dia}T15:00:00`, ...o }), leite = (q, o) => [it_('Leite', q, 'L', o)];
  const hist = [m('2026-12-08', 'compra', 4), m('2026-12-16', 'compra', 4), m('2026-12-24', 'compra', 6), m('2026-12-31', 'compra', 4)];
  it('sem histórico, não inventa padrão', () => { expect(reposicao(hist.slice(0, 2), leite(1), [], HOJE)).toEqual({ sugestoes: [], aprendendo: 1 }); expect(reposicao([m('2027-01-01', 'compra', 1), m('2027-01-02', 'compra', 1), m('2027-01-03', 'compra', 1)], leite(1), [], HOJE).sugestoes).toEqual([]); expect(reposicao([m('2026-12-01', 'inicial', 3)], leite(1), [], HOJE)).toEqual({ sugestoes: [], aprendendo: 0 }); });
  it('avisa na hora certa, com quantidade e motivo', () => { expect(reposicao(hist, leite(3), [], '2027-01-02').sugestoes).toEqual([]); const [s] = reposicao(hist, leite(2), [], '2027-01-07').sugestoes; expect(s).toMatchObject({ nome: 'Leite', quantidade: 4, unidade: 'L' }); expect(s.porque).toMatch(/4 vezes, a cada 8 dias.*há 7 dias/); });
  it('acabou antes da hora: avisa; já está na lista ou ainda sobra: não', () => { expect(reposicao(hist, leite(0, { acabou_em: 'x' }), [], '2027-01-01').sugestoes[0].porque).toMatch(/^Acabou/); expect(reposicao(hist, leite(0, { acabou_em: 'x' }), [{ chave: 'leite' }], '2027-01-01').sugestoes).toEqual([]); expect(reposicao(hist, leite(9), [], '2027-01-07').sugestoes).toEqual([]); });
  it('ignora o que foi desfeito', () => expect(reposicao(hist.map((x, i) => (i ? { ...x, desfeito_em: 'x' } : x)), leite(1), [], HOJE)).toEqual({ sugestoes: [], aprendendo: 1 }));
});
it('livro cifrado abre só com o código', async () => { const f = await fechar(new Uint8Array([1, 2, 3]), 'ABCD-EFGH'); expect([...await abrir(f, await chaveDoCodigo('abcd efgh', salDe(f)))]).toEqual([1, 2, 3]); expect(await abrir(f, await chaveDoCodigo('ABCDEFGX', salDe(f)))).toBeNull(); });

describe('receitas de vocês', () => {
  const L = (l) => lerIngrediente(l).map((x) => [x.k, x.g]);
  it('lê ingredientes como se escreve', () => {
    for (const [l, r] of [['2 e 1/2 xícaras de farinha de trigo', [['farinha_trigo', 300]]], ['200g de queijo coalho', [['queijo_coalho', 200]]], ['1 colher de chá de sal', [['sal', 6]]], ['2 a 3 dentes de alho', [['alho', 15]]], ['meia cebola picadinha', [['cebola', 75]]], ['1 caixinha (200 g) de creme de leite', [['creme_leite', 200]]], ['2 latas (170 g cada) de atum', [['atum', 340]]],
      ['50 g de muçarela e 2 colheres (sopa) de parmesão ralados', [['mucarela', 50], ['parmesao', 12]]], ['Sal e pimenta a gosto', [['sal', 3], ['pimenta', 1]]], ['300 ml de água quente', []], ['Suco de ½ limão', [['limao', 40]]], ['400 ml de caldo de galinha', [['caldo_galinha', 10]]], ['300 g de cogumelo paris fresco', [['cogumelo_paris', 300]]], ['???', []]]) expect(L(l), l).toEqual(r);
    expect(lerIngrediente('azeite ou óleo')[0]).toMatchObject({ k: 'azeite', ou: ['oleo'] }); expect(lerIngrediente('Batata palha para servir')[0].opc).toBe(true);
  });
  it('tira marcadores e números colados de sites, sem comer a quantidade', () => { expect(lerIngredientes('- 2 ovos\n• sal\n\nMassa:')).toEqual(['2 ovos', 'sal', 'Massa:']); expect(lerPassos('1. Corte\n2) Asse 30 min\n10 minutos no forno\n1.5 litro')).toEqual(['Corte', 'Asse 30 min', '10 minutos no forno', '1.5 litro']); });
  it('soma o mesmo alimento e ignora títulos', () => expect(usos(['Massa:', '2 ovos', '1 ovo']).map((u) => [u.k, u.g])).toEqual([['ovo', 150]]));
  const linha = { id: 'a', titulo: 'Arroz com sumagre', resumo: '', minutos: 20, rende: '', nivel: 1, refeicoes: ['jantar'], ingredientes: ['Para servir:', '200 g de arroz', 'Sumagre a gosto'], passos: [], dica: '' };
  it('o que o app não conhece conta como falta, sem preço, e casa com o estoque pelo nome', () => {
    const r = montar(linha), sem = avaliar(r, somarEstoque([it_('Arroz', 1, 'kg')]), {}); expect(sem.faltam.map((l) => l.nome)).toEqual(['Sumagre']); expect(sem.completar).toBe(0); expect(paraLista(sem)[0]).toMatchObject({ nome: 'Sumagre', chave: 'sumagre', quantidade: null, categoria: 'outros' });
    expect(sugerir([r], ctx([it_('Arroz', 1, 'kg')]), 'jantar')[0].motivos).toEqual(['Falta só sumagre']);
    const itens = [it_('Arroz', 1, 'kg'), it_('sumagre', 1, 'pote', { validade: '2027-01-06' })], com = sugerir([r], ctx(itens), 'jantar')[0]; expect(com.faltam).toEqual([]); expect(com.linhas[1].estado).toBe('confira'); expect(com.motivos).toEqual(['Dá para fazer agora', expect.stringMatching(/^Usa sumagre, que/)]); expect(proporBaixa(com).map((b) => b.quantidade)).toEqual([0.2, null]);
    expect(daGeladeira([r], ctx(itens)).agora).toHaveLength(1); expect(temEvitado(r, ['sumagre'])).toBe(true); expect(temEvitado(r, ['quiabo', 'leite'])).toBe(false);
  });
});

describe('editar receita do livro', () => {
  const r = { id: 'x', t: 'X', ing: [{ sec: 'Massa (2 porções)' }, '200 g de espaguete', '100 g de bacon (ou pancetta) em cubinhos', '1 receita de molho da casa', 'Sal a gosto'], usa: [{ k: 'espaguete', g: 200, nome: 'Talharim' }, { k: 'bacon', g: 100, ou: ['pancetta'] }, { k: 'tomate', g: 300 }, { k: 'sal', g: 3 }], trocas: { bacon: ['calabresa'] }, origem: 'livro' }, l = emLinhas(r.ing);
  it('vai e volta sem mudar nada', () => { expect(l[0]).toBe('Massa (2 porções):'); expect(refazerUsos(r, l)).toBe(r.usa); expect(refazerUsos(r, [...l].reverse())).toEqual(r.usa); });
  it('só relê o que mudou', () => {
    expect(refazerUsos(r, l.map((x) => x.replace('100 g de bacon', '150 g de bacon'))).find((u) => u.k === 'bacon')).toEqual({ k: 'bacon', g: 150, ou: ['pancetta'] });
    expect(refazerUsos(r, l.filter((x) => !/bacon/.test(x))).map((u) => u.k)).toEqual(['espaguete', 'tomate', 'sal']);
    expect(refazerUsos(r, [...l, '2 ovos']).map((u) => u.k)).toEqual(['espaguete', 'bacon', 'tomate', 'sal', 'ovo']);
    expect(refazerUsos(r, l.map((x) => (/bacon/.test(x) ? '100 g de linguiça calabresa' : x))).map((u) => u.k)).toEqual(['espaguete', 'tomate', 'sal', 'calabresa']);
  });
  it('a edição entra no lugar da original, com o mesmo identificador', () => { const e = montarEdicao(r, { receita: 'x', editada_em: '2027-01-01', edicao: { titulo: 'Y', resumo: '', capitulo: 'massas', minutos: 5, rende: '', nivel: 1, refeicoes: ['jantar'], ingredientes: l, passos: ['a'], dica: '', sub: '', com: '' } }); expect(e).toMatchObject({ id: 'x', t: 'Y', origem: 'livro', cap: 'massas', ing: r.ing, usa: r.usa, trocas: r.trocas, editada: '2027-01-01' }); });
});
