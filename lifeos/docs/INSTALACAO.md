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

## 2. iPhone

Exige o [Apple Developer Program](https://developer.apple.com/programs/) (pago, anual) e uma conta [Expo](https://expo.dev). Não precisa de Mac: a compilação é na nuvem.

```
npm ci
npx eas-cli login
npx eas-cli init
npx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value "https://SEU-PROJETO.supabase.co" --visibility plaintext
npx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "SUA-CHAVE-PUBLICA" --visibility plaintext
npx eas-cli device:create                       # abra o link nos dois iPhones
npx eas-cli build --platform ios --profile casal
```

O final traz um link: abra-o em cada iPhone e instale. É distribuição privada, só para os aparelhos cadastrados, sem passar pela App Store.

- Como `app.config.ts` é dinâmico, o `eas init` pode pedir que você cole o `projectId` em `extra.eas.projectId`.
- Se a Apple disser que o identificador já existe, defina `LIFEOS_BUNDLE_ID` (no ambiente do EAS também).
- O perfil `testflight` é a alternativa pelo TestFlight; repita as variáveis com `--environment production`.

Com um Mac e Xcode, `npx expo run:ios --device` instala direto pelo cabo.
