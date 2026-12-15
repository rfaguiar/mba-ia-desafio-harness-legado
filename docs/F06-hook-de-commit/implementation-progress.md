# Diário: F06 Hook de commit

## Execução 2026-12-15T00-16-13Z (wave 4)

**Paralelo ou serial:** paralelo com a F05. Nenhuma das duas depende da outra (seção 8 do PRD), nenhuma é Foundation, a F02 está `done` em `origin/main` e os `Component Overview` não têm arquivo em comum: a F06 cria `.githooks/` e muda `scripts/`; a F05 muda `gates/`, `package.json` da raiz, `api/src/` e `web/src/`. O `npm test` da raiz já roda `scripts/**/*.test.mjs`, então a F06 não precisa mexer no `package.json`.

**Base:** `origin/main` em `4e025ba`. Branch `feature/F06-hook-de-commit`, em worktree própria.

**Conferido:** WSL2 com o repositório em `/home`; Node 24.24.0; Docker 29.7.2 em execução; Git 2.47.3; `gh` autenticado; push do `origin` apontando para o fork `rfaguiar/mba-ia-desafio-harness-legado`. F01, F03 e F04 estão `done` em `origin/main`. Não havia branch, worktree nem PR da F06. Os três arquivos da spec não estavam em `origin/main`: entram no primeiro commit desta branch. PRD, progresso, rastreabilidade, prompts e guias já estão iguais em `origin/main`.

**Orçamento:** três ciclos de correção.

**Atenção:** a ativação do hook grava `core.hooksPath` na configuração local do repositório, que é comum ao clone principal e a todas as worktrees. Depois que esta branch rodar `npm run up` (ou os testes de ativação no repositório real), os commits de qualquer worktree passam a procurar `.githooks/pre-commit` na própria revisão; as que ainda não têm o arquivo (como a da F05) seguem sem hook (PT-03 da spec). Os testes usam repositórios temporários.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|
| 1 | implementador, fase 1 (hook) | `.githooks/pre-commit` (100755) e `scripts/lib/pre-commit.test.mjs` com 6 testes em repositório temporário; `npm test` 90/90 e `npm run gates` sem violação em G1 a G10 | commit da fase 1 |
| 1 | implementador, fase 2, passo 2 (ativação) | `scripts/lib/git-hooks.mjs` e `scripts/lib/git-hooks.test.mjs` com 6 testes em repositório temporário; `npm test` 90/90 e `npm run gates` sem violação | commit do passo 2 |
| 1 | implementador, fase 2, passo 3 (etapa da subida) | `scripts/up.mjs` com a etapa "Ativando o hook de commit" logo depois de "Preparando a configuração"; `npm test` 90/90 e `npm run gates` sem violação | commit do passo 3 |

### Desvios e premissas

- As dependências de `api/`, `web/` e `gates/` foram instaladas na worktree com `npm ci`, sem `npm run up`, para não gravar `core.hooksPath` na configuração local, comum às worktrees.
- Os testes do hook isolam o Git de quem os roda: removem as variáveis `GIT_*` e usam `GIT_CONFIG_GLOBAL=/dev/null` e `GIT_CONFIG_NOSYSTEM=1`.
- Além dos testes da spec, `avisa sobre arquivo não versionado` cobre o segundo caso do aviso, e `diz que roda tipo e lint entre todos os gates` lê o hook (REPO-HOOK-01).
- A ativação confere que a cópia é a raiz do repositório (`git rev-parse --show-toplevel`), e não só que está dentro de um: uma cópia baixada sem Git dentro de outro repositório não ativa o hook dele. O teste `não ativa o hook de um repositório que contém a cópia sem Git` cobre o caso.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
