# Alinho

Closet inteligente pessoal. Você fotografa as roupas; o app recorta, reconhece e monta looks só com o que você tem. Sem rede social, sem manequins e sem roupa inventada.

## Colocar no ar (uma vez, cerca de 10 minutos)

1. **Supabase**: crie uma conta em [supabase.com](https://supabase.com/dashboard) e um projeto na região São Paulo.
2. **Banco**: em *SQL Editor*, cole todo o conteúdo de [`supabase/migrations/0001_closet.sql`](supabase/migrations/0001_closet.sql) e clique em *Run*. O app também tem um botão que copia esse texto.
3. **Seu acesso**: em *Authentication → Users → Add user*, informe e-mail e senha e deixe *Auto Confirm User* marcado. Depois da primeira conta, o banco recusa qualquer outra.
4. **Cadastros**: em *Authentication → Sign In / Providers*, desligue *Allow new users to sign up*.
5. **Chaves**: copie a URL do projeto e a chave **pública** (publishable). Nunca use a chave secreta; o app a recusa.
6. **App**: o GitHub Pages publica a pasta `docs/`, e o closet fica em `/closet/` no mesmo endereço. Abra no Safari, cole a URL e a chave, e entre.
7. **iPhone**: Compartilhar → *Adicionar à Tela de Início*. Abra pelo ícone e entre de novo, porque o iOS separa os dados do Safari e do app instalado.

## O que roda onde

| Parte | Onde | Custo |
|---|---|---|
| Recorte, cores e reconhecimento | No aparelho | Grátis |
| Stylist, look do dia, mala, versatilidade | No aparelho, por regras de styling e pelo seu histórico | Grátis |
| Banco, login e fotos | Seu projeto Supabase | Plano gratuito, com limite de espaço |
| Previsão do tempo | Open-Meteo, que recebe só as coordenadas da cidade | Grátis para uso pessoal |
| IA avançada | Função `ia` no Supabase | Paga e desligada por padrão |

Na primeira leitura o celular baixa cerca de 170 MB de modelos do Hugging Face e os guarda. Prefira Wi-Fi.

## Limites conhecidos

- O reconhecimento erra. Quando tem dúvida, o app pergunta; confira sempre a tela de revisão.
- Transparências, franjas e pelos podem pedir ajuste manual em *Ajustar recorte*.
- O processamento para quando o app é fechado e continua ao abrir de novo.
- No plano gratuito, o Supabase pausa projetos sem uso por alguns dias. Reative pelo painel. Faça backup em *Ajustes*.
- Sem internet dá para consultar, mas não salvar.

## IA avançada (opcional)

A stylist padrão segue regras; não é um modelo de linguagem. Para usar um modelo pago da Anthropic:

1. Em *Edge Functions*, crie a função `ia` com o conteúdo de [`supabase/functions/ia/index.ts`](supabase/functions/ia/index.ts). Desligue *Verify JWT*: a própria função confere o login.
2. Em *Secrets*, crie `ANTHROPIC_API_KEY` com a chave e `MODELO_IA` com o nome do modelo.
3. No app, ligue *IA avançada* em *Ajustes*. A foto recortada e as fichas das peças passam a ser enviadas à Anthropic.

A função foi testada contra uma API simulada, não contra a real.

## Desenvolvimento

```
npm ci
npm run dev
npm test                    # motor, visão e banco (migração real em Postgres)
node tests/servidor.mjs     # Supabase de teste em http://localhost:54399
npm run build               # gera ../docs/closet
```

`src/nucleo` tem as regras, `src/visao` os modelos, `src/ui` as telas. `scripts/vocabulario.mjs` recria `vetores.json` quando o vocabulário muda e precisa de `@huggingface/transformers`.
