# Viço

Diário de skincare para iPhone, em português. Funciona sem internet, sem conta e sem servidor: os dados ficam no aparelho.

- **Hoje**: rotina de manhã e noite, progresso, próximo cuidado e pendências
- **Calendário**: semana e mês, noites de tratamento, eventos e pausas de recuperação
- **Coleção**: produtos, ingredientes, validade, código de barras e combinações
- **Pele**: diário, fotos comparadas, evolução e relatórios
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
