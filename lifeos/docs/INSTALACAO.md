# Colocar no ar

Custo obrigatório: **R$ 0,00**. Nenhum passo pede cartão. A tabela completa está em [CUSTOS.md](CUSTOS.md).

## 1. Supabase (uns 10 minutos, pelo navegador)

1. Crie um projeto **novo** em [supabase.com/dashboard](https://supabase.com/dashboard), região São Paulo. Não use o do Alinho: ele tem outra regra de contas.
2. Crie as tabelas e publique as funções. No terminal, dentro de `lifeos/`:

   ```
   npm ci
   npx supabase login
   npx supabase link --project-ref SEU-PROJETO
   npx supabase db push
   npm run funcoes:publicar
   ```

   Quando `supabase/migrations` ou `servidor/` mudar, repita os dois últimos.
3. Em *Authentication → Sign In / Providers → Email*:
   - deixe *Allow new users to sign up* **ligado** (o banco barra quem não tem convite);
   - **desligue** *Confirm email* (o código do convite já faz esse papel);
   - senha mínima: 10.
4. Em *Authentication → URL Configuration → Redirect URLs*, adicione `https://salespasquini.github.io/Karine/lifeos/**` (e `lifeos://**`, se um dia usar a versão da App Store).
5. Copie a URL do projeto e a chave **publishable**. Nunca use a chave secreta no app.

Crie a sua conta logo depois: a primeira que entrar é a que abre o app. Para trazer a segunda pessoa, vá em *Perfil → Nosso Espaço*, crie o espaço, gere o convite e envie o código.

**Recuperação de senha:** o e-mail padrão do Supabase só envia para membros da sua organização no painel. Para o segundo usuário receber, convide-o em *Organization → Team* ou configure um SMTP próprio.

**Backup:** o plano gratuito não faz backup automático e pausa projetos parados.

## 2. iPhone: Tela de Início

Não precisa de App Store, de conta da Apple nem de Mac. O app é publicado pelo GitHub Pages em `https://salespasquini.github.io/Karine/lifeos/` assim que esta versão entra no ramo principal.

1. No **Safari** do iPhone, abra o endereço, toque em *Compartilhar* e em *Adicionar à Tela de Início*.
2. Abra o LifeOS **pela Tela de Início** e informe a URL e a chave publishable do Supabase. É só na primeira vez; elas ficam no aparelho e não são publicadas.
3. Crie a conta. Em *Perfil → Avisos*, toque em *Ligar avisos*. Exige iOS 16.4 ou mais novo.
4. Para o par: em *Nosso Espaço*, *Enviar convite*. A pessoa adiciona o app do mesmo jeito e cola a mensagem inteira no primeiro campo.

Depois de mudar o código, `npm run web:gerar` atualiza `docs/lifeos`.

**O que muda em relação a um app da App Store:** a pessoa precisa instalar pelo Safari; se ela apagar o ícone, entra de novo. O link de recuperação de senha é colado no app em vez de aberto. O texto dos avisos passa pela Apple cifrado.

## 3. Assistente e computador de casa

A assistente funciona sem inteligência artificial externa: regras próprias entendem pedidos diretos ("dentista amanhã às 10h", "gastei 45 no mercado"). Não há chave a configurar.

Opcional: um notebook com Windows e placa NVIDIA pode rodar um modelo aberto para as frases livres. `npm run computador` gera `dist-computador/lifeos-ia.zip`; as instruções estão no `LEIA-ME.txt` dele. No app: *Assistente → Memória → Computador de casa*. `ASSISTANT_DAILY_LIMIT` (padrão 200) limita as mensagens por pessoa em 24 horas.

## 4. Google Agenda (opcional)

1. Em [console.cloud.google.com](https://console.cloud.google.com), crie um projeto e ative a *Google Calendar API*.
2. Na tela de consentimento OAuth, escolha *Externo* e inclua o escopo `https://www.googleapis.com/auth/calendar.events`.
3. Mude a situação de *Testing* para *In production*. Em *Testing*, o acesso [vence a cada 7 dias](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview). O Google pode mostrar um aviso de app não verificado na hora de ligar; confira ali o que ele exige para uso pessoal.
4. Crie uma credencial *OAuth client ID* do tipo *Web application*, com este endereço de retorno: `https://SEU-PROJETO.supabase.co/functions/v1/google`.
5. No Supabase, em *Edge Functions → Secrets*, adicione `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`, e rode `npm run funcoes:publicar`.
   - Opcional, para uma agenda do Google que os dois usam: `GOOGLE_AGENDA_CASAL` com o *ID da agenda* (Google Agenda → configurações da agenda → *Integrar agenda*). Os compromissos dela aparecem para os dois, e mudanças vão e voltam. Os feriados do Brasil vêm sozinhos, só para consulta.

Trocar o `GOOGLE_CLIENT_SECRET` depois obriga cada pessoa a ligar a conta de novo.

## 5. Versão nativa (não é necessária; tem custo)

Exige o [Apple Developer Program](https://developer.apple.com/programs/) (pago, anual) e uma conta [Expo](https://expo.dev). Não precisa de Mac: a compilação é na nuvem.

```
npm ci
npx eas-cli login
npx eas-cli init
npx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value "https://SEU-PROJETO.supabase.co" --visibility plaintext
npx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "SUA-CHAVE-PUBLICA" --visibility plaintext
npx eas-cli env:create --environment preview --name EAS_PROJECT_ID --value "NUMERO-QUE-O-INIT-MOSTRA" --visibility plaintext
npx eas-cli device:create                       # abra o link nos dois iPhones
npx eas-cli build --platform ios --profile casal
```

O final traz um link: abra-o em cada iPhone e instale. É distribuição privada, só para os aparelhos cadastrados, sem passar pela App Store.

- Como `app.config.ts` é dinâmico, o `eas init` mostra o número do projeto em vez de gravá-lo. Exporte `EAS_PROJECT_ID=numero` no terminal e no EAS, como acima. Sem ele não chega o push do que seu par fez; os lembretes funcionam.
- Quando a compilação perguntar sobre *Push Notifications*, aceite: a Expo cria a chave da Apple.
- Na primeira vez, abra *Perfil → Avisos* e toque em *Ligar avisos* em cada iPhone.
- Se a Apple disser que o identificador já existe, defina `LIFEOS_BUNDLE_ID` (no ambiente do EAS também).
- O perfil `testflight` é a alternativa pelo TestFlight; repita as variáveis com `--environment production`.

Com um Mac e Xcode, `npx expo run:ios --device` instala direto pelo cabo.
