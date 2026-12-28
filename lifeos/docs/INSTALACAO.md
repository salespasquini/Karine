# Colocar no ar

## 1. Supabase (uns 10 minutos, pelo navegador)

1. Crie um projeto **novo** em [supabase.com/dashboard](https://supabase.com/dashboard), região São Paulo. Não use o do Alinho: ele tem outra regra de contas.
2. Em *SQL Editor*, rode **em ordem** o conteúdo de cada arquivo de [`supabase/migrations`](../supabase/migrations).
3. Em *Authentication → Sign In / Providers → Email*:
   - deixe *Allow new users to sign up* **ligado** (o banco barra quem não tem convite);
   - **desligue** *Confirm email* (o código do convite já faz esse papel);
   - senha mínima: 10.
4. Em *Authentication → URL Configuration → Redirect URLs*, adicione `lifeos://**`.
5. Copie a URL do projeto e a chave **publishable**. Nunca use a chave secreta no app.

Crie a sua conta logo depois: a primeira que entrar é a que abre o app. Para trazer a segunda pessoa, vá em *Perfil → Nosso Espaço*, crie o espaço, gere o convite e envie o código.

**Recuperação de senha:** o e-mail padrão do Supabase só envia para membros da sua organização no painel. Para o segundo usuário receber, convide-o em *Organization → Team* ou configure um SMTP próprio.

**Backup:** o plano gratuito não faz backup automático e pausa projetos parados.

## 2. Assistente (OpenAI)

A chave fica só no Supabase. Ela nunca entra no app nem neste repositório.

1. Crie uma chave em [platform.openai.com](https://platform.openai.com/api-keys) e, em *Limits*, defina um teto mensal de gasto. A API é cobrada à parte de uma assinatura do ChatGPT.
2. No painel do Supabase, em *Edge Functions → Secrets*, adicione `OPENAI_API_KEY`.
3. No terminal, dentro de `lifeos/`:

```
npx supabase login
npx supabase link --project-ref SEU-PROJETO
npm run funcoes:publicar
```

Repita o último comando sempre que `servidor/` mudar. Segredos opcionais:

| Segredo | Padrão | Para quê |
|---|---|---|
| `OPENAI_MODEL` | `gpt-6.1-terra` | Trocar por um modelo mais barato ou mais capaz |
| `OPENAI_EFFORT` | `low` | Esforço de raciocínio; deixe vazio se o modelo não aceitar |
| `ASSISTANT_DAILY_LIMIT` | `200` | Mensagens por pessoa em 24 horas |

## 3. Google Agenda (opcional)

1. Em [console.cloud.google.com](https://console.cloud.google.com), crie um projeto e ative a *Google Calendar API*.
2. Na tela de consentimento OAuth, escolha *Externo* e inclua o escopo `https://www.googleapis.com/auth/calendar.events`.
3. Mude a situação de *Testing* para *In production*. Em *Testing*, o acesso [vence a cada 7 dias](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview). O Google pode mostrar um aviso de app não verificado na hora de ligar; confira ali o que ele exige para uso pessoal.
4. Crie uma credencial *OAuth client ID* do tipo *Web application*, com este endereço de retorno: `https://SEU-PROJETO.supabase.co/functions/v1/google`.
5. No Supabase, em *Edge Functions → Secrets*, adicione `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`, e rode `npm run funcoes:publicar`.

Trocar o `GOOGLE_CLIENT_SECRET` depois obriga cada pessoa a ligar a conta de novo.

## 4. iPhone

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
