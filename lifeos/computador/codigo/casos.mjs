// Pedidos como se fala de verdade, de propósito diferentes dos exemplos dados ao modelo. Cada item: mensagem, ações esperadas em ordem, palavra que o título precisa ter.
export const CASOS = [
  ['Meu marido precisa buscar o carro na oficina amanhã', ['tarefa'], ['carro']],
  ['queria que você visse se sobra algum horário pra mim na quinta', ['ver_agenda'], ['']],
  ['fui no mercado e deixei 180 reais lá, passei no pix', ['despesa'], ['mercado']],
  ['a consulta da dermato ficou pra terça às 15h30', ['compromisso|mudar'], ['dermato']],
  ['joga o dentista pra semana que vem, quinta às 9h', ['mudar'], ['dentista']],
  ['não vou mais na academia sábado, pode tirar', ['excluir'], ['academia']],
  ['acabou o leite e o papel higiênico', ['compras'], ['leite']],
  ['já dei o remédio do Bidu', ['concluir'], ['remédio']],
  ['quitei a conta de luz', ['concluir'], ['luz']],
  ['caiu meu salário, 4.200', ['receita'], ['salário']],
  ['quanto a gente torrou de restaurante esse mês?', ['ver_gastos'], ['']],
  ['tem alguma conta vencendo?', ['ver_contas'], ['']],
  ['quanto vem a fatura do roxinho?', ['ver_faturas'], ['']],
  ['o que ficou pra trás essa semana?', ['ver_tarefas|reorganizar'], ['']],
  ['tô perdida, me ajuda a arrumar minha semana', ['planejar_semana'], ['']],
  ['como encaixo tudo isso no dia de hoje?', ['planejar_dia'], ['']],
  ['quero começar a ler 20 minutos toda noite', ['habito'], ['ler']],
  ['até dezembro quero juntar 10 mil pra viagem', ['meta'], ['viagem|juntar']],
  ['pra você saber: eu nunca marco nada antes das 9', ['memoria'], ['']],
  ['tive uma ideia de quadro pro programa: ouvir moradores na feira', ['ideia'], ['']],
  ['anota aí que a senha do portão muda todo mês', ['nota'], ['portão']],
  ['hoje foi um dia pesado, briguei no trabalho mas o jantar salvou', ['diario'], ['']],
  ['faz um balanço do mês pra nós', ['relatorio'], ['']],
  ['o que falta comprar?', ['ver_compras'], ['']],
  ['tenho reunião com a equipe segunda às 14h e preciso mandar o relatório até domingo', ['compromisso', 'tarefa'], ['reunião', 'relatório']],
  ['paguei 45 de uber ontem no crédito e 30 na padaria em dinheiro', ['despesa', 'despesa'], ['uber', 'padaria']],
  ['sugere um presente de aniversário pra minha sogra', ['conversar'], ['']],
  ['estou cansada, alguma dica pra descansar melhor no domingo?', ['conversar'], ['']],
  ['resume o que eu escrevi no diário essa semana', ['resumir_diario'], ['']],
  ['tô bebendo água direitinho?', ['ver_habitos'], ['']],
  // Escritos depois do ajuste das instruções, para não medir só o que já se conhecia.
  ['deu 62 reais o almoço de hoje, no débito', ['despesa'], ['almoço']],
  ['a gente tem casamento da Paula dia 20 às 17h', ['compromisso'], ['casamento']],
  ['alguém tem que levar o gato pra vacinar até sexta', ['tarefa'], ['gato|vacin']],
  ['tá faltando detergente e esponja', ['compras'], ['detergente']],
  ['o encontro com o pessoal da faculdade mudou pra domingo', ['mudar'], ['faculdade|encontro']],
  ['pode riscar a consulta do oftalmo, resolvi não ir', ['excluir'], ['oftalmo|consulta']],
  ['pronto, mandei o contrato pro cliente', ['concluir'], ['contrato']],
  ['quero voltar a caminhar três vezes por semana', ['habito'], ['caminh']],
  ['tem alguma coisa marcada no feriado?', ['ver_agenda'], ['']],
  ['me pagaram 350 do freela', ['receita'], ['freela']],
  ['não sei se aceito o convite pra palestrar, o que você acha?', ['conversar'], ['']],
  ['minha semana virou uma bagunça, põe ordem nisso', ['planejar_semana|reorganizar'], ['']],
];
const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Devolve null se passou, ou o motivo. */
export function conferir([texto, acoes, titulos], r) {
  const p = r?.pedidos ?? [];
  const veio = p.map((x) => x.acao).join(' + ') || 'nada';
  if (p.length !== acoes.length || acoes.some((a, i) => !a.split('|').includes(p[i].acao))) return `esperava ${acoes.join(' + ')}, veio ${veio}`;
  const t = titulos.findIndex((x, i) => x && !x.split('|').some((y) => plano(p[i].titulo).includes(plano(y))));
  if (t >= 0) return `título “${p[t].titulo}” sem “${titulos[t]}”`;
  if (p.some((x) => !plano(texto).includes(plano(x.trecho).replace(/[.!?]$/, '')))) return 'mudou as palavras da pessoa';
  return null;
}
