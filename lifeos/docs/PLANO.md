# Plano

| Fase | Conteúdo | Situação |
|---|---|---|
| 1 | Projeto, design system, contas, banco multiusuário | Concluída |
| 2 | Convite e aceite nas telas, Nosso Espaço, foto, sair, exportar e excluir conta | Concluída |
| 3 | Dashboard, agenda, tarefas | Concluída |
| 4 | Financeiro | Concluída |
| 5 | Hábitos, metas, diário, casa, compras | Concluída |
| 6 | Trabalho, estudos, treinos, sono, viagens, pets | Concluída |
| 7 | Assistente | Concluída, sem IA paga |
| 8 | Planejamento e relatórios | Concluída |
| 9 | Google Agenda, notificações, testes finais | Concluída na pilha local; falta o iPhone e as contas reais |

## Testes finais

Os 17 itens pedidos. “Local” é o Supabase real rodando em contêiner; “telas” é o app no navegador, em tamanho de iPhone, com duas contas.

| # | Item | Local | Telas | Falta |
|---|---|---|---|---|
| 1 | Autenticação | Sim | Sim | |
| 2 | Convite e aceitação | Sim | Sim | |
| 3 | Separação dos dados privados | Sim | Sim | |
| 4 | Sincronização dos compartilhados | Sim | Sim | |
| 5 | Autoria | Sim | Sim | |
| 6 | Edição por outro usuário | Sim | Sim | |
| 7 | Histórico | Sim | Sim | |
| 8 | Financeiro individual | Sim | Sim | |
| 9 | Financeiro compartilhado | Sim | Sim | |
| 10 | Faturas e parcelas | Sim | Sim | |
| 11 | Agenda e Google Agenda | Sim, Google simulado | Sim | Conta Google real |
| 12 | Notificações | Regras e envio, serviço de push simulado | Lista e ajustes | **Ver tocar em um iPhone** |
| 13 | Ferramentas da IA | Sim | Sim | Testada na RTX 3050 |
| 14 | Planejamento semanal | Sim | Sim | |
| 15 | Relatórios | Sim | Sim | |
| 16 | RLS | Todas as tabelas | | Projeto na nuvem |
| 17 | iPhone | | Compila e abre no simulador (CI) | **Aparelho físico** |

Primeiro teste a fazer com as contas reais: ligar os avisos, criar um compromisso para dali a poucos minutos e bloquear a tela.

## Fase 9: o que foi testado

- **Lembretes:** hora certa em cada repetição, dia inteiro, véspera, o que está com o par fica de fora, hábito já feito não insiste.
- **Aviso do par:** diz quem criou e quem é responsável; nada privado; sem rajada; o aparelho troca de dono ao trocar de conta.
- **Google:** sem duplicar mesmo com queda no meio, mudança e exclusão nos dois sentidos, compromisso alheio sem permissão de edição, acesso retirado, duas sincronizações ao mesmo tempo, desligar e religar.

**Limites:** o lembrete de algo que o par criou só fica agendado no seu iPhone depois que você abre o app (o push da criação chega antes). Quem passar 14 dias sem abrir deixa de receber lembretes. A Google Agenda sincroniza ao abrir o app e pelo botão, não sozinha em segundo plano, e só a agenda principal.

## Fase 1: o que foi testado

- **Banco** contra Supabase local real: contas, convite, isolamento em todas as tabelas, autoria, histórico, saída, exclusão e tempo real.
- **Telas** no navegador em tamanho de iPhone, contra o mesmo banco: cadastro, entrada, perfil, tema, troca e recuperação de senha, falta de conexão.

## Fase 2: o que foi testado

- **Banco:** prévia, aceite e cancelamento do convite, volta ao espaço, acesso às fotos, conteúdo da exportação.
- **Telas**, com dois navegadores ao mesmo tempo: convite e aceite ao vivo, nota privada invisível, nota compartilhada sincronizada, autoria, histórico, edição simultânea, voltar a privado, foto, exportação, saída e exclusão da conta.

As anotações simples foram adiantadas para que o compartilhamento tivesse um registro real desde já.

## Fase 8: o que foi testado

- **Regras:** nenhum bloco cai sobre compromisso, passa do prazo ou do limite diário; o que não cabe é avisado; estudos terminam na véspera, com revisão.
- **Banco:** a proposta é só de quem pediu, não pode ser trocada, vale uma vez, e entra inteira ou nada. Proposta forjada não alcança registro privado do par. Se algo mudou depois, ela é recusada.
- **Relatório do casal:** o filtro vai na consulta, então nem o dado privado de quem pede aparece.
- **Telas**, com duas contas: semana, estudos, casa, revisão do casal, relatórios de dia, semana e mês.

**Escolhas:** o encaixe de horários é feito por regra, não pela IA, e funciona sem IA; a assistente ajusta prioridades, tempos e conteúdos e comenta os números. “Reorganizar” só move blocos que o próprio planejamento criou e prazos vencidos; compromissos marcados à mão e séries ficam como estão. Os blocos nascem privados.

**Limite:** a data de conclusão é sempre a do servidor. Quem conclui hoje algo feito ontem conta em hoje.

## Fase 7: o que foi testado

- **Função de verdade**, no servidor de funções do Supabase: regras leem o pedido, conferem datas e valores e gravam com as permissões da pessoa.
- **Computador de casa:** fila com código por aparelho, resposta conferida contra as palavras da pessoa, nada inventado é aceito. Em uma RTX 3050 de 4 GB, o Qwen3.5 4B acertou 39 de 42 pedidos em português, em 1,4 s cada (o primeiro, 17 s), com 3,4 GB da placa e 1,4 GB de memória.
- **Permissões:** registro privado do par responde “não encontrado”, mesmo com o id na mão.
- **Confirmação:** excluir, alterar valor e compartilhar algo privado só acontecem pelo botão; dois toques executam uma vez; pedido não vale se o registro mudou.

**Escolhas:** as mensagens só vão ao computador de casa de quem autorizou; diário e anotações, só com autorização à parte.

## Tela de Início: o que foi testado

- Instalação na subpasta do GitHub Pages, abertura sem internet, nenhuma chave no que é publicado.
- **Avisos:** cifra igual ao exemplo oficial da RFC 8291; entrega de ponta a ponta com um serviço de push simulado; lembretes enviados pelo banco com o app fechado. **Falta** ver chegar em um iPhone.

## Fase 6: o que foi testado

- **Regras:** revisões espaçadas, somas por dia e semana, médias do sono, idades.
- **Banco:** próximo cuidado do pet criado uma única vez, pet particular intocável, visão única de prazos (`day_items`) respeitando fuso e privacidade, disciplina que segue o curso.
- **Telas**, com duas contas: projeto movido no quadro por um e visto pelo outro, prova que aparece na agenda, treino e sono com gráfico sem misturar as pessoas, viagem com orçamento e mala, cuidado do pet que se repete.

**Limites:** os documentos de viagem são uma lista de conferência; o app não guarda arquivos. Autocuidado é acompanhado como hábito. O sono e os treinos são digitados: não há ligação com o app Saúde.

## Fase 5: o que foi testado

- **Regras:** sequência e taxa de hábitos sem contar dias fora do plano, períodos de meta pelo calendário, progresso por número ou por etapas, busca sem acento.
- **Banco:** diário recusado como compartilhado ao criar e ao alterar; hábito do casal com registro separado de cada pessoa.
- **Telas**, com duas contas ao mesmo tempo: hábito, meta, lista de compras marcada por um e vista pelo outro, serviço da casa por cômodo, diário invisível para o par, listas, etiquetas e busca.

**Decisão da Karine:** não existe diário compartilhado. Uma regra do banco impede.

## Fase 4: o que foi testado

- **Contas exatas:** parcelas e partes somam o total ao centavo; faturas em meses curtos, viradas de ano e dias trocados, com banco e tela conferidos um contra o outro.
- **Banco:** pagamento parcial, estorno, baixa simultânea sem duplicar a próxima conta, acerto mês a mês, orçamento, saída do espaço e exclusão de conta.
- **Privacidade:** o par não alcança conta, cartão, fatura, saldo, relatório nem operação sobre o que é privado.
- **Telas:** duas contas ao mesmo tempo, do cadastro do cartão ao acerto.

**Limites conhecidos:** o app não se conecta a bancos; saldos dependem do que é lançado. Só reais. Moeda estrangeira, juros e importação de extrato não existem.

## Fase 3: o que foi testado

- **Regras:** fusos e horário de verão, repetição (dia 31, 29/02, quinzenal, com fim), eventos de vários dias, choque de horários, grupos de tarefas.
- **Banco:** próxima tarefa criada uma única vez mesmo com toques simultâneos, desfazer, separar um dia da série preservando o autor.
- **Telas:** série do casal, mudança de um dia só, compromisso privado ausente em todas as visões do outro, tarefa atribuída, quadro, calendário, tela inicial personalizada.

**De propósito fora:** o quadro move por botões, não por arraste. A previsão do tempo depende de escolher um serviço.

**Ainda não testado:** seletores de data e hora nativos; seletor de fotos e folha de compartilhamento nativos do iOS; app em um iPhone físico e em um projeto Supabase na nuvem. Dependem dos aparelhos e da conta do Supabase.

## Dependências externas

| O quê | Para quê | Quando |
|---|---|---|
| Projeto Supabase | Usar o app | Agora |
| Notebook com Windows e NVIDIA | IA para frases livres | Opcional |
| Credencial OAuth do Google | Google Agenda | Opcional |
| Serviço de previsão do tempo | Clima na tela inicial | Não feito; precisa escolher um |

## Pontos em aberto

- "Financeiro do meu marido" mostrará apenas o que ele compartilhar; o privado dele nunca aparece.
