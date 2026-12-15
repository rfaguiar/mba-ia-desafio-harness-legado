# Diário: F05 Regras próprias G11 a G14

## Execução 2026-12-15T00-16-13Z (wave 4)

**Paralelo ou serial:** paralelo com a F06. Nenhuma das duas depende da outra (seção 8 do PRD), nenhuma é Foundation, a F02 está `done` em `origin/main` e os `Component Overview` não têm arquivo em comum: a F05 muda `gates/`, `package.json` da raiz, `api/src/` e `web/src/`; a F06 cria `.githooks/` e muda `scripts/`. O `npm test` da raiz já roda `scripts/**/*.test.mjs`, então a F06 não precisa mexer no `package.json`.

**Base:** `origin/main` em `4e025ba`. Branch `feature/F05-regras-proprias-g11-a-g14`, em worktree própria.

**Conferido:** WSL2 com o repositório em `/home`; Node 24.24.0; Docker 29.7.2 em execução; Git 2.47.3; `gh` autenticado; push do `origin` apontando para o fork `rfaguiar/mba-ia-desafio-harness-legado`. F03 e F04 estão `done` em `origin/main`. Não havia branch, worktree nem PR da F05. Os três arquivos da spec não estavam em `origin/main`: entram no primeiro commit desta branch. PRD, progresso, rastreabilidade, prompts e guias já estão iguais em `origin/main`.

**Orçamento:** três ciclos de correção.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|

### Desvios e premissas

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
