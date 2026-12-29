# Custos e dependências

Custo obrigatório de uso: **R$ 0,00 por mês**. Conferido em 28/12/2026. Nenhuma peça do app pede cartão ou sabe cobrar.

## Necessárias para usar

| Tecnologia | Finalidade | Open source | Gratuita permanentemente | Cadastro | Cartão | Limitação | Internet | Pode gerar custo? |
|---|---|---|---|---|---|---|---|---|
| Armazenamento do aparelho (IndexedDB) | Peças, fotos, looks, viagens | Faz parte do navegador | Sim | Não | Não | Espaço livre do aparelho | Não | Não |
| Preact, Dexie, fflate, supabase-js | Telas, banco local, backup, conexão opcional | Sim (MIT e Apache 2.0) | Sim, já estão no app | Não | Não | Não | Não | Não |
| ONNX Runtime Web | Roda os modelos de visão no aparelho | Sim (MIT) | Sim, já está no app | Não | Não | Memória do aparelho | Só na primeira vez de cada versão | Não |
| ISNet e U²-Net (leve) | Recorte do fundo | Sim (ISNet: AGPL 3.0) | Sim | Não | Não | Transparência e franjas podem pedir ajuste | ISNet: só para baixar. Leve: vem no app | Não |
| Marqo fashionSigLIP | Reconhece categoria, tecido, estampa e estilo | Sim (Apache 2.0) | Sim | Não | Não | Erra às vezes; pergunta quando tem dúvida | Só para baixar | Não |
| SegFormer clothes | Separa a roupa da pessoa | Código e pesos abertos, licença da NVIDIA só para uso não comercial | Sim, sem uso comercial | Não | Não | Não serve para vender o app | Só para baixar | Não |
| Melhoria de fotos | Endireita, ajusta luz, suaviza vincos e limpa o contorno, em `src/visao/melhorar.js` | Código deste repositório | Sim | Não | Não | Suaviza vincos, não elimina; não recria partes escondidas | Não, depois que os modelos de cima foram baixados | Não |
| Stylist, cores, mala, versatilidade | Regras próprias, em `src/nucleo` | Código deste repositório | Sim | Não | Não | Segue regras; não é um modelo de linguagem | Não | Não |
| Bodoni Moda e Hanken Grotesk | Fontes | Sim (OFL) | Sim, já estão no app | Não | Não | Não | Não | Não |

## Serviços externos

| Serviço | Finalidade | Open source | Gratuito permanentemente | Cadastro | Cartão | Limitação | Internet | Pode gerar custo? | Se deixar de ser gratuito |
|---|---|---|---|---|---|---|---|---|---|
| GitHub Pages | Entrega o app | Não | Sim hoje, em repositório público | Conta que já existe | Não | 100 GB por mês (limite flexível) | Para instalar e atualizar | Não cobra por excesso | O app instalado continua abrindo; a pasta `docs/closet` funciona em qualquer hospedagem |
| GitHub Actions | Testes automáticos | Não | Sim, em repositório público | A mesma conta | Não | O repositório precisa continuar público | Só no desenvolvimento | Não, enquanto público | Dá para apagar; o app não depende disso |
| Hugging Face | Baixa os modelos uma vez | Não (os modelos são abertos) | Sim hoje | Não | Não | Limite de downloads por hora, longe do uso pessoal | Só no primeiro uso | Não | Modelos já baixados seguem no aparelho; o recorte leve vem no app |
| Open-Meteo | Previsão do tempo | Sim | Sim hoje, para uso não comercial | Não | Não | 10 mil consultas por dia | Sim | Não: sem conta, não há a quem cobrar | O app monta looks sem clima, ou com a temperatura informada na viagem |
| Supabase, **opcional e desligado** | Mesmo closet em mais de um aparelho | Sim | Plano gratuito com limites | Sim | Não cadastre | 1 GB de fotos; pausa após uma semana sem uso | Sim | Só se você contratar um plano; no gratuito ele bloqueia | Ajustes → *Trazer tudo para este aparelho* |

## Removido

- **IA paga da Anthropic**: a função de servidor, a tela e o código foram apagados. Um teste automático falha se um serviço de IA paga ou um endereço novo entrar no app.

## Avaliado e não usado na melhoria de fotos

- **IA generativa para passar a roupa ou refazer a peça**: redesenha a imagem, então pode mudar tecido, estampa e detalhes. Os modelos abertos também não cabem na memória do navegador do iPhone.
- **IA de aumento de resolução**: inventa textura e pode deformar letras e logos.
- **Serviços pagos de edição de fotos**: descartados pela regra de custo zero.

## Para o custo continuar zero

1. Mantenha o repositório público. Em repositório privado, o GitHub Pages exige plano pago.
2. Não cadastre cartão no GitHub nem no Supabase.
3. Guarde backups em um espaço que você já tem.
