# Plano

| Fase | Conteúdo | Situação |
|---|---|---|
| 1 | Projeto, design system, contas, banco multiusuário | Concluída |
| 2 | Convite e aceite nas telas, Nosso Espaço, foto, sair, exportar e excluir conta | A fazer (banco pronto, exceto fotos e exportação) |
| 3 | Dashboard, agenda, tarefas | A fazer |
| 4 | Financeiro | A fazer |
| 5 | Hábitos, metas, diário, casa, compras | A fazer |
| 6 | Trabalho, estudos, treinos, sono, viagens, pets | A fazer |
| 7 | Assistente | A fazer |
| 8 | Planejamento e relatórios | A fazer |
| 9 | Google Agenda, notificações, testes finais | A fazer |

## Fase 1: o que foi testado

- **Banco** contra Supabase local real: contas, convite, isolamento em todas as tabelas, autoria, histórico, saída, exclusão e tempo real.
- **Telas** no navegador em tamanho de iPhone, contra o mesmo banco: cadastro, entrada, perfil, tema, troca e recuperação de senha, falta de conexão.

**Ainda não testado:** app em um iPhone físico e em um projeto Supabase na nuvem. Dependem das contas da Apple e do Supabase.

## Dependências externas

| O quê | Para quê | Quando |
|---|---|---|
| Projeto Supabase | Usar o app | Agora |
| Apple Developer Program e conta Expo | Instalar nos iPhones | Agora |
| Chave da OpenAI | Assistente | Fase 7 |
| Credencial OAuth do Google | Google Agenda | Fase 9 |

## Pontos em aberto

- As tabelas dos módulos foram criadas a partir da especificação e devem ganhar colunas por migrations novas em cada fase.
- "Financeiro do meu marido" mostrará apenas o que ele compartilhar; o privado dele nunca aparece.
