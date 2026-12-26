// Guia para cabelos ondulados: técnica geral + os produtos que a pessoa tem.
export const SIGNS = [
  ['Elástico ou emborrachado quando molhado', 'Pode ser falta de proteína. Antecipe a reconstrução, uma vez só, e hidrate na lavagem seguinte.'],
  ['Duro ou áspero', 'Pode ser proteína demais. Pule a próxima reconstrução e fique na máscara de hidratação.'],
  ['Ondas pesadas ou sem forma', 'Costuma ser resíduo de creme. Use menos leave-in e antecipe o esfoliante do couro cabeludo.'],
  ['Ressecado, com frizz', 'Capriche na hidratação da semana e na quantidade de água na hora de finalizar.'],
];
export const GUIDE = [
  { id: 'lavagem', title: 'Lavagem', kinds: ['shampoo', 'condicionador'], tips: ['Shampoo só na raiz, com a ponta dos dedos. A espuma que desce já limpa o comprimento.', 'Condicionador do meio às pontas. Desembarace com os dedos, com ele no cabelo.', 'Enxágue com água morna para fria.'] },
  { id: 'finalizacao', title: 'Finalização', kinds: ['creme', 'leavein'], tips: ['Aplique com o cabelo encharcado: a água ajuda a onda a se formar.', 'Mãos em posição de reza para espalhar, depois amasse de baixo para cima.', 'Creme de pentear ou leave-in, um dos dois. Fio fino pesa fácil.'] },
  { id: 'definicao', title: 'Definição das ondas', kinds: ['finalizacao', 'revitalizar'], tips: ['Por cima do creme, use um só: gelatina, mousse ou modelador.', 'Amasse sem esfregar e não mexa até secar.', 'Ficou durinho? Com o cabelo 100% seco, amasse com 1 ou 2 gotas de óleo.'] },
  { id: 'frizz', title: 'Controle do frizz', kinds: ['leavein', 'oleo'], tips: ['Troque a toalha felpuda por camiseta de algodão.', 'Não penteie nem escove seco.', 'Óleo em pouca quantidade, só no comprimento e nas pontas.'] },
  { id: 'volume', title: 'Volume', kinds: ['finalizacao'], tips: ['Seque com a cabeça de lado ou para baixo até uns 80%.', 'Levante a raiz com os dedos, sem abrir as ondas.', 'Quanto menos creme perto da raiz, mais volume.'] },
  { id: 'hidratacao', title: 'Hidratação', treats: ['hidratacao'], tips: ['Repõe água. É a que mais se repete no cronograma.', 'Tire o excesso de água antes, aplique mecha a mecha e respeite a pausa.'] },
  { id: 'nutricao', title: 'Nutrição', treats: ['nutricao'], tips: ['Repõe óleos e segura a hidratação no fio.', 'Fora da raiz, para não pesar.'] },
  { id: 'reconstrucao', title: 'Reconstrução', treats: ['reconstrucao'], tips: ['Repõe proteína. Dê pelo menos 15 dias entre uma e outra.', 'Se o fio endurecer, pare e volte para a hidratação.'] },
  { id: 'termica', title: 'Proteção térmica', heat: true, tips: ['Difusor só depois de um produto com proteção térmica.', 'Ar morno e velocidade baixa, sem encostar no couro cabeludo.'] },
  { id: 'noite', title: 'Cuidados noturnos', kinds: ['noturno'], tips: ['Durma com o cabelo seco, em um coque frouxo no alto da cabeça.', 'Prenda com piranha ou xuxinha de tecido. Fronha de cetim ajuda.', 'De manhã, solte, borrife e amasse. Não penteie.'] },
  { id: 'tecnicas', title: 'Técnicas para ondas', tips: ['Amassar (scrunch): aperte as mechas de baixo para cima, com o cabelo encharcado.', 'Plopping: enrole em uma camiseta de algodão por 10 a 15 minutos antes de secar.', 'Difusor: encaixe a mecha, segure parado e só depois passe para a próxima.', 'Quebrar o durinho: com tudo seco, amasse com um pouco de óleo.'] },
];
