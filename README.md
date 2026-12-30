# Viço

Diário de skincare e haircare para iPhone, em português. Funciona sem internet, sem conta e sem servidor: os dados ficam no aparelho.

- **Início**: progresso dos dois módulos, próximos cuidados, tratamentos, lembretes e calendário geral
- **Skincare**: perfil, produtos, rotina de manhã e noite, calendário, diário, relatórios e combinações
- **Haircare**: perfil, produtos, rotina capilar, cronograma, calendário, diário, relatórios e guia das ondas
- Os dois módulos usam tabelas separadas (`src/hair/` e tabelas `hair*`) e só se encontram na tela inicial e no calendário geral
- **Assistente**: respostas por regras, a partir dos dados do próprio app. Não é um modelo de linguagem.

As orientações são gerais e não substituem dermatologista.

## Instalar no iPhone

1. Em *Settings → Pages*, escolha *Deploy from a branch*, a branch e a pasta `/docs`.
2. Abra o endereço publicado no Safari.
3. Compartilhar → *Adicionar à Tela de Início*.
4. Abra pelo ícone e digite o código de acesso, ou comece vazio.

## Versão nativa (Xcode)

O projeto em `ios/` usa Capacitor e envia notificações do próprio iOS. Precisa de um Mac com Xcode e Node 24.

```
npm ci
npm run ios
open ios/App/App.xcodeproj
```

Em *Signing & Capabilities*, escolha sua equipe, troque o identificador do app se necessário e execute no iPhone.

## Alinho (closet)

A pasta `closet/` é outro app, independente, publicado em `/closet/`. Veja [closet/README.md](closet/README.md).

## LifeOS

A pasta `lifeos/` é outro app, independente, de organização pessoal e do casal. Veja [lifeos/README.md](lifeos/README.md).

## Mesa para Dois

A pasta `mesa/` é outro app, independente, com estoque, receitas e compras da casa, publicado em `/mesa/`. Veja [mesa/README.md](mesa/README.md).

## Desenvolvimento

```
npm run dev     # desenvolvimento
npm test        # testes do motor
npm run build   # gera docs/
```

## Privacidade

- `public/base.bin` é uma coleção inicial cifrada (AES-256-GCM, chave derivada do código com PBKDF2). O código não está no repositório.
- O app acessa a internet para baixar a coleção cifrada e para buscar um código de barras no Open Beauty Facts, enviando apenas o número.
- A cópia de segurança exportada não é cifrada. Guarde em local privado.
