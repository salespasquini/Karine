# LifeOS

Organização pessoal e da vida a dois, para iPhone. Duas contas, dados privados de cada um e um espaço comum.

**Situação:** Fases 1 a 5 concluídas (contas, Nosso Espaço, agenda, tarefas, financeiro, hábitos, metas, diário, anotações, casa e compras). Assistente, lembretes e Google Agenda ainda não existem; veja [docs/PLANO.md](docs/PLANO.md).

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
npm run stack:up          # Supabase local de verdade: Postgres, Auth, PostgREST, Realtime, Storage
npm run test:integracao   # RLS, convite, autoria, histórico, tempo real
npm run test:e2e          # telas, no navegador (precisa de Playwright)
npm run stack:down
```

Os testes apagam todas as contas da pilha local e se recusam a rodar em outro endereço.
