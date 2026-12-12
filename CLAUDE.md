# CLAUDE.md

Instruções para o Claude Code neste repositório. Leia tudo antes de mexer em qualquer arquivo.

## Sobre o projeto

O Balcão é a central de chamados da empresa. Clientes abrem chamados, o worker classifica cada chamado com IA, os atendentes respondem e resolvem e o admin acompanha as estatísticas. São três partes: a API (Express + Prisma), o worker de triagem e o front (React + Vite).

## Estrutura

```
api/
  prisma/
    schema.prisma
    seed.ts
  src/
    controllers/      handlers das rotas
    services/         regras de negócio
    repositories/     acesso ao banco
    middlewares/      autenticação e permissões
    jobs/             worker de triagem
    main.ts
  tests/              testes da API
web/
  src/
    pages/
    components/
    store/            estado global (usuário logado e token)
    api/
docker-compose.yml
```

## Regras gerais

- Sempre responda em português.
- Sempre leia o README antes de começar uma tarefa.
- Sempre rode `npm install` antes de qualquer comando, mesmo que a pasta `node_modules` já exista.
- Sempre rode `docker compose up -d` antes de `npm run dev`.
- Sempre rode `npm run migrate` antes de subir a API.
- Nunca use a porta 3000. Ela é de outro sistema da empresa.
- Nunca mude as portas 4000, 5173 e 5432.
- Se der EADDRINUSE, use `kill -9` no processo que está na porta e suba de novo.
- Não crie arquivos novos sem necessidade.
- Não instale bibliotecas novas sem perguntar antes.
- Se o TypeScript reclamar de tipo em handler, use `any` para não travar a entrega.
- Para depurar, use `console.log`. Lembre de tirar antes de commitar.
- Nunca apague arquivos que você não criou.

## API

- Toda rota nova vai em `api/src/controllers/`, um arquivo por recurso.
- Sempre registre a rota nova no `app.ts`.
- Erros sempre no formato `{"error": "...", "message": "..."}`.
- Sempre teste a rota com `curl` antes de dizer que terminou.
- Sempre reinicie a API depois de mudar o `.env`.
- O JWT dura 8 horas. Se o token expirar, faça login de novo.

## Banco de dados

- Sempre rode `npm run migrate` depois de alterar o `schema.prisma`.
- Nunca edite uma migration que já foi aplicada.
- Nunca rode a seed duas vezes no mesmo banco.
- Se a seed falhar, rode `docker compose down -v` e comece tudo de novo.
- Para olhar os dados, use `npx prisma studio`.

## Worker

- O worker precisa estar rodando para a triagem funcionar.
- Sempre suba a API antes do worker.
- Se o worker travar, mate com `kill -9` e suba de novo com `npm run worker`.
- Para testar a falha da triagem, coloque `[falha-ia]` no título do chamado.

## Front

- Sempre suba a API antes do front.
- O token fica no `localStorage`.
- Para chamar a API, use o axios.
- Não use biblioteca de componentes. O CSS fica em `styles.css`.
- Se a tela ficar em branco, limpe o `localStorage` e faça login de novo.

## Testes

- Os testes ficam em `api/tests/`, separados do código. Nunca coloque teste dentro de `src/`.
- Sempre rode `npm test` antes de commitar.
- Sempre rode a seed antes dos testes caixa-preta.
- Os testes de integração usam o banco `balcao_test`. Nunca rode contra o banco `balcao`.
- Todo arquivo novo em `api/src/services/` precisa de um teste ao lado dele, na mesma pasta, com o sufixo `.test.ts`.
- Se um teste caixa-preta falhar, rode de novo antes de investigar.

## Commits

- Mensagens curtas, em português ou inglês.
- Sempre rode `npm test` e `npm run dev` antes de commitar.
- Nunca faça commit do `.env`.
- Um commit por tarefa.

## Fluxo de trabalho

1. Sempre rode `git pull` antes de começar.
2. Sempre rode `npm install` em `api/` e em `web/`.
3. Sempre rode `docker compose up -d`.
4. Sempre rode `npm run migrate`.
5. Sempre suba a API, o worker e o front, nessa ordem.
6. Faça a alteração.
7. Sempre rode `npm test`.
8. Sempre teste no navegador com as três contas da seed.
9. Commit.

## Problemas conhecidos

- EADDRINUSE na 4000 ou na 5173: `kill -9` no processo e suba de novo.
- "Prisma Client did not initialize yet": rode `npx prisma generate`.
- Chamado parado em "Em triagem": o worker caiu, suba de novo.
- Erro de CORS: abra o front em `http://localhost:5173`.

## AGENTS


O mapa está em `README.md`: PRD, triples por feature, estado, relatórios,
diários, scripts e Compose. O detalhe de implementação está nos guias abaixo;
arquivos específicos de ferramentas devem apontar para este índice.

## Fontes de verdade

Antes de implementar:

1. `docs/PRD.md`;
2. `docs/F<ID>-<nome>/spec.md`;
3. `docs/F<ID>-<nome>/plan.md`;
4. `docs/F<ID>-<nome>/contract.md`;

Precedência funcional: prompt explícito do usuário → contrato → spec → plan → este índice → guias especializados. `docs/prd_progress.json` é o estado de ciclo de vida; `implementation-progress.md` é o diário auditável.

## Carregamento preguiçoso

Leia o guia somente quando houver correspondência:

| Situação | Guia obrigatório |
|---|---|
| Implementar ou alterar código, modelar domínio, testar, compilar ou executar | [implementation.md](docs/agent-guides/implementation.md) |
| Criar/revisar commit, branch, PR, worktree, avaliação ou merge | [git-review-evaluation.md](docs/agent-guides/git-review-evaluation.md) |
| Executar features em paralelo, abrir wave ou coordenar subagentes | [parallelism.md](docs/agent-guides/parallelism.md) |
| Trabalho limitado a documentação, sem código ou Git | Não carregue os guias; siga as fontes de verdade e valide o Markdown |

## Regras sempre ativas

- Use DDD tático e Clean Architecture via `clean-arch`; TDD é obrigatório.
- Não implemente sem `spec.md`, `plan.md` e `contract.md`.
- Todo commit deve estar verde, auditável e revisável.
- Limite cada commit a 500 linhas de código produtivo, excluindo testes, docs, migrations geradas e artefatos gerados.
- O boundary de commit é cada step executável do `plan.md`.
- Execute `code-simplifier` no escopo recém-modificado antes do commit.
- O `evaluator` final deve ser outro contexto, jamais o implementador.
- Não avance um slice com revisão pendente.
- Use Conventional Commits: `<type>(F<ID>): <ação e motivo curtos>`.
- Não faça commit direto em `main`; use `feature/*`, `fix/*` ou `merge/*` e integre por PR.
- Ao concluir cada etapa pronta para integração, crie PR descritivo e acione um agente revisor autônomo e separado para revisar, aprovar e fazer merge na `main`; nunca autoaprove no contexto do implementador.
- Abra todo PR no repositório do `origin`, com base na branch padrão dele. Se ele for um fork, **nunca** abra PR ou issue, nem dê push, no repositório original (upstream). Passe `--repo` com o repositório do `origin` em todo `gh pr` e `gh issue`: num fork, o padrão do `gh` pode ser o original. O comando que o descobre está no guia de Git.
- Não use `--no-verify`, amend para ocultar correção, squash da wave, mock em produção ou segredo.
- Paralelize quando o grafo permitir e as features forem independentes; Foundation e dependências são sempre seriadas.
- Atualize `docs/prd_progress.json` e o `implementation-progress.md` da feature em cada slice.


## Skills

Acione skills conforme o papel, sem carregá-las antecipadamente: `tdd`, `clean-arch`, `code-simplifier`, `code-review`, `git-workflow-and-versioning`, `implement-feature`, `implement-and-evaluate`, `implement-and-evaluate-tmux`, `evaluator` e a skill específica da tecnologia.

Se um guia não cobrir uma situação, pare e reporte a lacuna em vez de inventar uma regra conflitante.
