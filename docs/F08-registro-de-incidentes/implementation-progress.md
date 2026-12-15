# Diário: F08 Registro de incidentes

## Execução 2026-12-15T15-59-11Z (wave 6)

**Paralelo ou serial:** serial. A wave 6 tem só a F08, e uma feature sozinha é sempre serial.

**Base:** `origin/main` em `125efa2`. Branch `feature/F08-registro-de-incidentes`, em worktree própria (`.claude/worktrees/F08-registro-de-incidentes`), sem upstream até o push da própria branch.

**Conferido:** WSL2 com o repositório em `/home`; Node 24.24.0; Docker 29.10.1 em execução; `gh` autenticado; push do `origin` apontando para o fork `rfaguiar/mba-ia-desafio-harness-legado`. F06 e F07 estão `done` em `origin/main`. Não havia branch, worktree nem PR da F08. Os três arquivos da spec não estavam em `origin/main`: entram no primeiro commit desta branch. PRD, progresso, rastreabilidade, prompts e guias já estão em `origin/main`. Clone não raso; `acd1341`, `aaea9c5`, `7dcd7f7`, `3e743a7` e `4d5f5fb` são ancestrais de `origin/main`.

**Cópia:** `npm run up` na worktree (API `http://localhost:4000`, front `http://localhost:5173`, banco `localhost:5432/balcao`, anexos na `.balcao/uploads` da worktree), para o hook rodar os gates em cada commit.

**Config compartilhada:** `core.hooksPath` não existia na config local antes desta execução; a subida na worktree a criou. A chave sai no fim.

**Caixa-preta da base:** `git archive e515681 blackbox`, como na F07 (cuidado "F04 em diante").

**Memória:** a máquina tem cerca de 6 GB. Um processo pesado por vez; suíte dos gates com `--test-concurrency=1`.

**Orçamento:** três ciclos de correção.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|

### Desvios e premissas

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
