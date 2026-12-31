# Mesa para Dois

App da cozinha para duas pessoas: estoque, "O que vamos comer hoje?", receitas, semana e lista de compras, com sincronização em tempo real. Independente dos outros apps desta pasta, publicado em `/mesa/`. Preact, Vite e Supabase.

## Privacidade

- O endereço do banco não está no código. Cada aparelho recebe o seu, por convite ou digitado.
- Estoque, lista, preferências e histórico ficam só no Supabase da casa, atrás de login e RLS.
- `public/livro.bin` traz receitas e gostos cifrados (AES-256-GCM, chave derivada do código com PBKDF2). O código não está no repositório. Digitado uma vez, a chave fica no banco e vale para os dois.
- Nada é enviado a serviços de terceiros. Não há IA nem API paga: sugestões e reposição são regras em `src/nucleo/`.

## Instalar

1. O projeto Supabase precisa ter o [LifeOS](../lifeos/README.md): a Mesa usa as mesmas contas e o mesmo Nosso Espaço.
2. No SQL Editor, cole `supabase/mesa.sql` inteiro e toque em Run. Só cria o que é da Mesa. O mesmo arquivo serve para atualizar: rodar de novo não apaga nem muda dados.
   Depois rode `supabase/editar-receitas.sql`, do mesmo jeito, para poder editar as receitas do livro.
3. No iPhone, abra `/mesa/` no Safari → Compartilhar → Adicionar à Tela de Início. Abra pelo ícone, conecte e entre.

## Como funciona

- **Quantidade** só muda por funções do banco, que somam no valor atual e registram quem mexeu. Quantidade vazia quer dizer "tem", sem número.
- **Orçamento** compara com o que falta comprar. O que é vendido fechado conta a embalagem inteira. Preços são estimativas em `src/nucleo/catalogo.js`, corrigíveis no app.
- **Cada alimento tem a própria chave** (`src/nucleo/catalogo.js`). "Outros nomes" são só sinônimos. O parecido fica em `TROCA`: aparece como sugestão e nunca conta como "tem". `ACEITA` é só para receita que pede o genérico ("queijo"), e `QUAL` lista os nomes que o app pergunta. O nome escrito tem de bater inteiro, fora corte, preparo e marca; na dúvida, não reconhece. A chave é refeita do nome a cada leitura, então separar um alimento não mexe no estoque guardado. As listas de referência estão em `tests/ingredientes.test.js` e `tests/ingredientes2.test.js`. Não mude a embalagem (`emb`) de uma chave antiga: o preço que a casa corrigiu se refere a ela.
- **Receitas de vocês** ficam no Supabase da casa (`mesa_receitas`, fotos em `mesa_fotos`), sem cifra própria. O app lê os ingredientes escritos à mão (`src/nucleo/receita.js`) e mostra o que entendeu. O que está fora do catálogo é comparado só pelo nome e não entra no custo. Apagar esconde a receita, mas o histórico guarda o nome.
- **Editar uma receita do livro** não muda o livro. Na primeira vez, o app copia as receitas para `mesa_livro`, com o mesmo identificador, e a edição fica ao lado da original (`edicao`); a foto trocada vai para `mesa_livro_fotos`. Na tela, a edição entra no lugar da original. "Restaurar original" apaga só a edição. Os ingredientes conferidos à mão continuam valendo nas linhas que não mudaram (`refazerUsos`). Ao mudar o conteúdo do livro, aumente `versao` em `livro.json`, para o banco receber a original nova.
- **Reposição** só fala depois de 3 dias de compra do mesmo item em pelo menos 14 dias. "Já tínhamos em casa", ajustes e movimentos desfeitos não contam.
- Sem internet o app abre a última cópia, só para consulta.

## Limites

- Plano gratuito do Supabase: com cerca de 7 dias de pouco uso o projeto pausa, sem apagar os dados, e volta pelo painel. Para evitar, o banco faz um pedido a si mesmo duas vezes por dia (`mesa-sinal`, com pg_cron e pg_net). O Supabase não garante que isso baste.
- O plano gratuito também não tem cópia de segurança. O app lembra todo mês de guardar uma e sabe restaurar: traz só o que falta, sem sobrescrever.
- Se as duas pessoas saírem do Nosso Espaço no LifeOS, a casa é apagada, e os dados da Mesa vão junto.
- A lista de compras do LifeOS é outra e não se mistura com esta.

## Desenvolvimento

```
npm run dev
npm test          # regras: frases, receitas, orçamento, reposição, cifra
npm run build     # gera ../docs/mesa
npm run pilha     # duas contas contra o Supabase local do LifeOS (npm run stack:up em ../lifeos, depois aplicar supabase/mesa.sql e supabase/editar-receitas.sql)
MESA_CODIGO=... node tests/pilha/fluxo.mjs          # fluxo no navegador, dois aparelhos
MESA_CODIGO=... node tests/pilha/receitas.mjs       # receita nova, com foto; não rodar junto com o fluxo
MESA_CODIGO=... node tests/pilha/ingredientes.mjs   # ingredientes parecidos não se misturam
MESA_CODIGO=... node tests/pilha/editar.mjs         # editar e restaurar receita do livro
MESA_CODIGO=... node scripts/livro.mjs <pasta>      # refaz livro.bin a partir de uma pasta fora do repositório (mantém a chave se o código for o mesmo)
```
