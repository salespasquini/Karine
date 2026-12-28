# LifeOS

Organização pessoal e da vida a dois, para iPhone. Duas contas, dados privados de cada um e um espaço comum.

**Situação:** as 9 fases do plano estão escritas e testadas em uma pilha Supabase local. Não usa serviço pago ([custos](docs/CUSTOS.md)). O que depende de contas externas (Google e Supabase na nuvem) ou de um iPhone e de um notebook reais e, por isso, não foi testado de verdade está em [docs/PLANO.md](docs/PLANO.md#testes-finais).

- [Colocar no ar e instalar no iPhone](docs/INSTALACAO.md)
- [Arquitetura e regras de privacidade](docs/ARQUITETURA.md)

## Desenvolvimento

Requer Node 22 ou mais novo e, para os testes de banco, Docker.

```
npm ci
cp .env.example .env      # preencha com o seu Supabase
npm start

npm run typecheck
npm test                  # regras puras
npm run stack:up          # Supabase local de verdade: Postgres, Auth, PostgREST, Realtime, Storage, Functions
npm run test:integracao   # RLS, autoria, dinheiro, assistente, planos, avisos, Google (Google e serviço de push simulados)
npm run test:e2e          # telas, no navegador (precisa de Playwright)
npm run stack:down
```

Os testes apagam todas as contas da pilha local e se recusam a rodar em outro endereço.
