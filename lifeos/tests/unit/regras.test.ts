import { describe, expect, it } from 'vitest';

import { detalhar, lerItens, lerPedido } from '../../servidor/regras';

// 2027-01-06 é uma quarta-feira.
const q = { hoje: '2027-01-06', par: 'Bruno' };
const ler = (t: string) => (lerPedido(t, q) ?? []).map((p) => `${p.acao}: ${p.titulo}`);
const det = (t: string, o = {}) => detalhar(t, q, o);

describe('entender o pedido', () => {
  it.each([
    ['Tenho prova sexta-feira às 19h.', 'compromisso: Prova'],
    ['marca dentista amanhã às 10h', 'compromisso: Dentista'],
    ['Reunião com a equipe segunda às 14h30', 'compromisso: Reunião com a equipe'],
    ['Meu marido precisa comprar ração.', 'tarefa: Comprar ração'],
    ['o Bruno tem que levar o carro na oficina até sexta', 'tarefa: Levar o carro na oficina'],
    ['preciso mandar o relatório até domingo', 'tarefa: Mandar o relatório'],
    ['me lembra de pagar o condomínio dia 10', 'tarefa: Pagar o condomínio'],
    ['comprar ração amanhã', 'tarefa: Comprar ração'],
    ['Gastei R$ 180 no supermercado.', 'despesa: Supermercado'],
    ['paguei 45,90 de uber ontem no crédito', 'despesa: Uber'],
    ['gastamos 320 no restaurante, eu paguei no pix, meio a meio', 'despesa: Restaurante'],
    ['conta de luz de R$ 210 vence dia 15', 'despesa: Luz'],
    ['recebi 4.200 de salário', 'receita: Salário'],
    ['compra leite, ovos e 2 kg de arroz', 'compras: Leite, ovos e 2 kg de arroz'],
    ['coloca café na lista', 'compras: Café'],
    ['paguei a luz', 'concluir: Luz'],
    ['já comprei o leite', 'concluir: Leite'],
    ['terminei o relatório', 'concluir: Relatório'],
    ['muda o dentista para quinta às 9h', 'mudar: Dentista'],
    ['muda para as 20h', 'mudar: '],
    ['desmarca o dentista', 'excluir: Dentista'],
    ['apaga a tarefa comprar ração', 'excluir: Comprar ração'],
    ['quero ler todo dia às 21h', 'habito: Ler'],
    ['quero voltar a caminhar três vezes por semana', 'habito: Caminhar'],
    ['quero começar a ler toda noite', 'habito: Ler'],
    ['cria um hábito de beber água', 'habito: Beber água'],
    ['meta: juntar 10 mil até dezembro', 'meta: Juntar 10 mil'],
    ['anota: a senha do portão muda todo mês', 'nota: A senha do portão muda todo mês'],
    ['lembra que eu prefiro treinar de manhã', 'memoria: Eu prefiro treinar de manhã'],
    ['O que tenho para amanhã?', 'ver_agenda: '],
    ['Quanto gastei este mês?', 'ver_gastos: '],
    ['Quanto gastamos no supermercado este mês?', 'ver_gastos: '],
    ['Como está nosso financeiro?', 'ver_gastos: '],
    ['Quais tarefas estão atrasadas?', 'ver_tarefas: '],
    ['quais contas vencem essa semana?', 'ver_contas: '],
    ['qual o valor da fatura?', 'ver_faturas: '],
    ['o que falta comprar?', 'ver_compras: '],
    ['Organize minha semana.', 'planejar_semana: '],
    ['Reorganize minha semana', 'reorganizar: '],
    ['Oi!', 'ajuda: '], ['Oi, tudo bem?', 'ajuda: '], ['bom dia Lia', 'ajuda: '], ['oi, marca dentista amanhã às 10h', 'compromisso: Dentista'],
  ])('%s', (t, r) => expect(ler(t)).toEqual([r]));

  it('separa dois pedidos claros e não chuta o que não entende', () => {
    expect(ler('Tenho reunião segunda às 14h e preciso mandar o relatório até domingo')).toEqual(['compromisso: Reunião', 'tarefa: Mandar o relatório']);
    for (const t of ['tô perdida com tanta coisa', 'sugere um presente pra minha sogra', 'já resolvi, mas talvez não', 'ele ficou bravo comigo hoje']) expect(ler(t).filter((x) => !x.startsWith('concluir'))).toEqual([]);
  });
});

describe('datas, horas e repetição', () => {
  it.each([
    ['amanhã às 10h', '2027-01-07', '10:00'], ['sexta às 19h30', '2027-01-08', '19:30'], ['quarta às 8', '2027-01-13', '08:00'], ['dia 5', '2027-02-05', null], ['dia 15 às 7 da noite', '2027-01-15', '19:00'], ['15/03', '2027-03-15', null],
    ['3 de janeiro', '2028-01-03', null], ['31 de fevereiro', null, null], ['daqui a duas semanas', '2027-01-20', null], ['depois de amanhã ao meio-dia', '2027-01-08', '12:00'], ['quinta da semana que vem às 9h', '2027-01-14', '09:00'], ['às 8 e meia da manhã de hoje', '2027-01-06', '08:30'], ['às 25h', null, null],
  ])('%s', (t, dia, hora) => expect([det(t).dia, det(t).hora]).toEqual([dia, hora]));
  it('fim, períodos, passado e repetições', () => {
    expect(det('das 14h às 16h30')).toMatchObject({ hora: '14:00', fim: '16:30' });
    expect(det('das 2 às 4 da tarde')).toMatchObject({ hora: '14:00', fim: '16:00' });
    expect(det('sexta', { passado: true }).dia).toBe('2027-01-01');
    expect(det('semana que vem').periodo).toEqual({ de: '2027-01-10', ate: '2027-01-16' });
    expect(det('mês passado').mes).toBe('2026-12');
    expect(det('toda terça e quinta às 7h')).toMatchObject({ hora: '07:00', repetir: { frequencia: 'semana', dias: [2, 4] } });
    expect(det('todo dia 10')).toMatchObject({ dia: '2027-01-10', repetir: { frequencia: 'mes' } });
    expect(det('de segunda a sexta às 6h').repetir!.dias).toEqual([1, 2, 3, 4, 5]);
    expect(det('a cada 2 semanas').repetir).toMatchObject({ frequencia: 'semana', intervalo: 2 });
  });
});

describe('dinheiro e pessoas', () => {
  it.each([['R$ 1.180,07 no pix', '1.180,07', 'pix'], ['180 no supermercado', '180', null], ['1,5 mil no crédito em 3x', '1500', 'credito'], ['32 reais e 50 centavos em dinheiro', '32,50', 'dinheiro'], ['50 às 19h', '50', null]])('%s', (t, v, f) => {
    const d = det(t, { dinheiro: true }); expect([d.valor, d.forma]).toEqual([v, f]);
  });
  it('só compartilha quando a pessoa fala dos dois', () => {
    expect(det('gastei 50 no mercado').para).toBe('so_eu');
    expect(det('jantar com a Ana').para).toBe('so_eu');
    expect(det('comprar um presente para o Bruno').para).not.toBe('nos_dois');
    expect(det('jantar para nós dois').para).toBe('nos_dois');
    expect(det('meu marido precisa levar o lixo').para).toBe('meu_par');
    expect(det('gastamos 100, metade cada um')).toMatchObject({ para: 'nos_dois', divisao: 'metade', pagou: null });
    expect(det('o Bruno pagou 90 de luz', { dinheiro: true })).toMatchObject({ para: 'nos_dois', pagou: 'meu_par', valor: '90' });
  });
  it('itens de compra', () => expect(lerItens('2 kg de arroz, feijão e 3 leites')).toEqual([{ nome: 'Arroz', quantidade: 2, unidade: 'kg' }, { nome: 'Feijão', quantidade: null, unidade: null }, { nome: 'Leites', quantidade: 3, unidade: null }]));
});
