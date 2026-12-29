# Alinho

Closet inteligente pessoal. Você fotografa as roupas; o app recorta, reconhece e monta looks só com o que você tem. Sem rede social, sem manequins e sem roupa inventada.

## Usar

1. Abra o endereço do app no Safari: Compartilhar → *Adicionar à Tela de Início*.
2. Abra pelo ícone novo e toque em *Começar meu closet*. Não há conta nem senha: quem protege o closet é o bloqueio do aparelho.
3. Adicione fotos no Wi-Fi. Na primeira leitura o celular baixa cerca de 170 MB de modelos e os guarda.
4. Faça backup em *Ajustes* e guarde o arquivo fora do celular. O app lembra quando estiver na hora.

Custo obrigatório: R$ 0,00. A lista completa de tecnologias, limites e licenças está em [CUSTOS.md](CUSTOS.md).

## Melhorar fotos

Em *Meu closet → Melhorar fotos* (várias de uma vez), na página da peça ou na revisão das fotos novas. O app endireita, vira peças deitadas, nivela a luz, suaviza vincos, limpa o contorno e centraliza. Você compara, aprova, mantém como estava ou tenta de novo. Nada muda sem aprovação, a foto original nunca é apagada e dá para desfazer depois.

É processamento dos pixels da própria foto, sem modelo gerador. Por isso não inventa nada, e por isso também **não consegue**:

- eliminar vincos: a sombra diminui, o amassado continua lá;
- desdobrar uma manga, mostrar uma parte escondida ou recuperar uma área estourada de luz;
- aumentar a resolução de uma foto pequena;
- saber sozinho se a perspectiva está errada ou se a peça é assim mesmo: o ajuste é manual;
- distinguir sempre foto escura de peça escura. Só clareia sozinho com fundo neutro como referência; senão, avisa.

## Limites conhecidos

- **O closet só existe no aparelho.** Sem backup, perder ou trocar de celular é perder o closet. Para levar a outro aparelho, use *Já tenho um backup*.
- O reconhecimento erra. Quando tem dúvida, o app pergunta; confira sempre a tela de revisão.
- Peça de cabeça para baixo nem sempre é percebida. Use *Girar* em *Ajustar à mão*.
- Transparências, franjas e pelos podem pedir ajuste manual em *Ajustar recorte*.
- O processamento para quando o app é fechado e continua ao abrir de novo.
- A stylist segue regras de styling e o seu histórico; não é um modelo de linguagem.

## Supabase (opcional)

Só faz sentido para usar o mesmo closet em mais de um aparelho. O plano gratuito tem 1 GB de fotos e pausa sem uso; ao passar do limite ele bloqueia, não cobra. Não cadastre cartão.

1. Crie um projeto em [supabase.com](https://supabase.com/dashboard), na região São Paulo.
2. Em *SQL Editor*, rode [`supabase/migrations/0001_closet.sql`](supabase/migrations/0001_closet.sql).
3. Em *Authentication → Users → Add user*, crie seu acesso com *Auto Confirm User* marcado. Depois, em *Sign In / Providers*, desligue *Allow new users to sign up*.
4. No app, toque em *Usar meu próprio Supabase* e cole a URL e a chave **pública**. O app recusa a chave secreta.

Se você já usava o Supabase, rode de novo o SQL do passo 2 para poder guardar fotos melhoradas. Nada é apagado.

Para voltar: *Ajustes → Trazer tudo para este aparelho*. Para levar um closet do aparelho ao Supabase, use backup e restauração.

## Desenvolvimento

```
npm ci
npm run dev
npm test                    # motor, visão e banco (migração real em Postgres)
node tests/servidor.mjs     # Supabase de teste em http://localhost:54399
npm run build               # gera ../docs/closet
```

`src/fontes` tem os dois lugares onde o closet pode morar (aparelho e Supabase), `src/nucleo` as regras, `src/visao` os modelos, `src/ui` as telas. `scripts/vocabulario.mjs` recria `vetores.json` quando o vocabulário muda e precisa de `@huggingface/transformers`.
