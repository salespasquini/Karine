# Arquitetura

## Camadas

| Pasta | Papel |
|---|---|
| `src/app` | Telas e navegação (Expo Router) |
| `src/ui` | Design system: cores, tipografia, componentes |
| `src/domain` | Regras puras, sem rede nem React; testadas isoladamente |
| `src/services` | Única camada que fala com o Supabase |
| `src/lib` | Cliente Supabase e cofre da sessão (Keychain) |
| `supabase/migrations` | Banco, versionado |

## Decisões

- **Quem manda é o banco.** Permissão, autoria e datas são decididas no PostgreSQL. O app pode mandar `created_by` errado; ele é ignorado.
- **Duas contas, garantido no banco.** Um gatilho em `auth.users` aceita a primeira conta, exige convite na segunda e recusa a terceira, seja pelo app, pela API ou pelo painel.
- **Convite.** Código de 50 bits, vale 7 dias, só para o e-mail convidado e uma vez. O banco guarda apenas o hash. Criar a conta não basta: é preciso aceitar.
- **Estilo com tokens próprios, sem NativeWind.** Na data da escolha a versão 5 ainda era candidata a lançamento, e o conjunto de componentes é pequeno.
- **Assistente no servidor, sem IA paga.** É uma Edge Function com regras próprias e, se autorizado, o computador de casa. Ela usa o token de quem pediu, e não a chave de serviço. Assim a RLS vale para a IA.

## O padrão de um registro

Todas as tabelas dos módulos têm as mesmas colunas (`app_private.record_base`) e recebem as mesmas regras de `app_private.setup_record_table`.

| Coluna | Significado |
|---|---|
| `owner_id` | Quem controla. Quando privado, só esta pessoa vê |
| `created_by` | Autor original. Nunca é trocado; fica vazio só se a conta for excluída |
| `updated_by`, `completed_by`, `assigned_to` | Último editor, quem concluiu, responsável |
| `visibility` | `private`, `shared` ou `shared_assigned` |
| `household_id` | Preenchido pelo banco quando é compartilhado |

`owner_id` existe separado de `created_by` porque, quando alguém sai do espaço, o controle passa para quem fica e a autoria não muda.

- **Compartilhado:** os dois leem, editam, concluem e excluem. Só quem controla pode torná-lo privado.
- **Itens** (parcela, item de compra, etapa) herdam a visibilidade do registro principal e a acompanham.
- **Referências:** ninguém liga um registro a outro que não enxerga.
- **Conversas com a IA** não têm coluna de visibilidade: não há como compartilhá-las.
- **Histórico (`audit_logs`):** só do que é compartilhado, com antes e depois. Ao compartilhar algo antes privado, o passado não aparece.
- **Dinheiro:** `bigint` em centavos.

## Agenda e tarefas

- **Compromisso privado** não existe para o outro: nem título, nem horário, nem “ocupado”.
- **Nasce privado** por padrão. Só nasce compartilhado quando a tela mostra que a pessoa está no Nosso Espaço.
- **Repetição** é um texto no padrão iCalendar, com um subconjunto validado pelo banco. As datas são calculadas em `domain/recorrencia.ts`, nunca gravadas uma a uma.
- **Fuso:** cada compromisso guarda o seu; “toda segunda às 9h” continua às 9h no horário de verão. Dia inteiro é data, com fim exclusivo.
- **Mudar só um dia** (`detach_event`) tira a data da série e cria um avulso com o autor original.
- **Concluir tarefa que se repete** (`complete_task`) cria a próxima; um índice único impede duplicar.

## Financeiro

- **Dinheiro** é inteiro em centavos, do banco à tela. Totais, saldos, faturas e acertos são calculados no banco (`20270101000100_financeiro.sql`).
- **Lançamento sem vencimento** já aconteceu. Com vencimento, só conta depois da baixa (`settled`).
- **Faturas** nascem por gatilho a partir das compras; ninguém grava fatura direto. O pagamento é uma transferência, e o total pago é a soma delas.
- **A fatura leva o mês do vencimento.** Compra no dia do fechamento entra na seguinte, com ajuste por compra (`invoice_shift`).
- **Relatórios** contam cada parcela no mês dela. Transferência, pagamento de fatura e acerto não são gasto.
- **Três visões:** Meu (o que eu paguei), do par (só o que compartilhou e pagou) e Nosso (tudo que é compartilhado).
- **Divisão** é escolhida em cada despesa e guardada em centavos exatos. Sem escolha, a despesa fica fora do acerto; nada é presumido.
- **Privacidade:** conta ou cartão do casal não recebe lançamento privado, porque saldo e fatura revelariam o valor. Compra do casal em cartão particular mostra a compra, não o cartão.
- **Quem sai do espaço** deixa os lançamentos compartilhados com quem fica. Se depois eles forem alterados, o saldo da conta particular de quem saiu também muda.

## Assistente

`servidor/` é o código das Edge Functions; `npm run funcoes` junta cada uma em um arquivo em `supabase/functions/` (gerado, fora do git). Ela reaproveita `src/domain` e `src/dados`: datas, repetição e dinheiro seguem a mesma regra do app.

1. O app manda o texto com o acesso da pessoa. A função confere o acesso no Auth e usa **esse mesmo acesso** no banco. A chave de serviço não é usada, então a RLS limita a assistente como limita a pessoa.
2. O modelo recebe ferramentas com parâmetros estritos. Nome de tabela, coluna e dono nunca vêm dele; não existe ferramenta de SQL.
3. `servidor/base.ts` confere os parâmetros de novo, a ferramenta grava, e só então o resultado volta ao modelo. Os cartões da tela saem da resposta do banco, não do texto do modelo.
4. Ação sensível (`sensivel`) não executa: vira uma linha em `assistant_actions`, que o app confirma por botão. A linha não pode ser trocada depois de mostrada e guarda a versão do registro que a pessoa viu.
5. Dinheiro entra como texto e vira centavos em `centavosDe`; totais vêm das funções do banco.

Ferramenta nova: um item em `servidor/ferramentas/`, com `campos`, `executar` e, se for sensível, `sensivel`.

## Planejamento e relatórios

`domain/planejamento.ts` encaixa pendências em horários livres (puro, testado sem banco). `dados/planos.ts` lê a situação e monta a proposta; app e assistente usam o mesmo código. A proposta fica em `plans`, imutável, e só `apply_plan` grava, em uma transação e com as permissões da pessoa. `events.task_id` liga o bloco à tarefa.

`dados/relatorio.ts` soma tudo de um período. A assistente recebe os números prontos.

## Avisos

- **Lembretes com hora** (compromissos, contas, faturas, tarefas, hábitos, estudos, provas, pets, viagens): `domain/avisos.ts` calcula, `lib/avisos-do-aparelho.ts` agenda no iPhone. Funcionam sem internet. O iOS aceita 64 por app; ficam agendados os 60 mais próximos, até 14 dias, e tudo é refeito quando o app abre ou algo muda.
- **O que o par fez:** um gatilho no histórico cria a linha em `notifications` com quem fez, quem criou e quem é responsável; outro envia o push pelo serviço da Expo com `pg_net`, depois do commit. Como o histórico só registra o que é compartilhado, nada privado chega aqui. Se o envio falhar, a gravação não é afetada.
- **Na Tela de Início** (`lib/avisos-do-aparelho.web.ts`): o app deixa os próximos 14 dias em `reminders`; um agendamento do banco (`pg_cron`, a cada minuto) os envia na hora. Banco e função `avisar` se falam por um bilhete de uso único; a chave que assina nasce no servidor e nunca sai dele. Só endereços de serviços de push conhecidos são aceitos.
- Na versão web a Apple recebe o texto cifrado. Na nativa ele passa pela Expo e pela Apple.

## Google Agenda

`servidor/google-agenda.ts`. O navegador volta do Google para a função, que só repassa o código ao app; quem conclui é o app, já identificado (`state` por pessoa e PKCE). O acesso é guardado cifrado, com uma chave derivada do segredo do cliente, que o banco não conhece.

Cada sincronização lê a janela inteira (30 dias atrás, 180 à frente) e compara com `google_links`:
- nasceu no Google: entra privado, com `external_id` único por dono;
- nasceu aqui: vai com um id fixo derivado do nosso, então reenviar não duplica;
- anotado à mão nos dois lados, com mesmo título e hora: os dois são ligados;
- mudou dos dois lados: vale o lado em que nasceu;
- excluir aqui algo do Google só o tira daqui; excluir no Google algo que nasceu aqui não o recria lá.

Séries do Google entram como ocorrências separadas; as daqui vão como série, e mudanças feitas nelas pelo site do Google não voltam.

## Tempo real

O Supabase Realtime aplica a mesma RLS. Quando algo deixa de ser compartilhado, o par para de receber a linha; o aviso chega pelo evento `unshared` em `audit_logs`, e a tela deve se atualizar por ele.

No app há um canal único (`services/tempo-real.ts`). O aviso não traz dados: a tela relê o banco. Ao voltar para o app ou reconectar, tudo é relido.

**Edição simultânea:** uma gravação só vale se ninguém mexeu no registro desde a leitura (`updated_at`). Caso contrário o app avisa, em vez de sobrescrever o que o outro escreveu.

**Fotos:** bucket fechado, uma pasta por pessoa, links que expiram em 1 hora. São regravadas em 512 px, sem a localização da foto original.

## Sair e excluir

- **Sair do espaço:** o privado vai junto; o compartilhado fica com quem permanece. Se ninguém permanecer, tudo volta a ser privado de quem saiu por último.
- **Excluir conta:** exige senha digitada nos últimos 5 minutos, conferida no token. Apaga o privado e preserva o que é do casal.

- **Exportar:** `export_my_data` roda com as permissões de quem pede; a RLS decide o que entra. As fotos não vão no arquivo.

## Telas de cadastro

`ui/ficha.tsx` monta criar e editar a partir de uma lista de campos. Tela própria só quando o formulário tem regra que a lista não expressa (compromisso, tarefa, lançamento, anotação).

`day_items(de, até, fuso)` junta tudo o que tem data nos módulos. Agenda, tela inicial, avisos e assistente leem dela; módulo novo com data entra ali.

## Módulo novo

1. `create table public.x (like app_private.record_base including all, …)` em uma migration nova.
2. `select app_private.setup_record_table('x', 'pai_id:pais', array['ref_id:tabela'])`.
3. Exemplo em `tests/integracao/registros.test.ts`. Sem ele, o teste de cobertura falha.
4. `alter publication supabase_realtime add table public.x`.
