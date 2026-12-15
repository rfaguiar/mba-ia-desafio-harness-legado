# Diário: F07 Documentação para agentes

## Execução 2026-12-15T12-13-49Z (wave 5)

**Paralelo ou serial:** serial. A wave 5 tem só a F07, e uma feature sozinha é sempre serial.

**Base:** `origin/main` em `0d0219a`. Branch `feature/F07-documentacao-para-agentes`, em worktree própria (`.claude/worktrees/F07-documentacao-para-agentes`).

**Conferido:** WSL2 com o repositório em `/home`; Node 24.24.0; Docker 29.10.1 em execução; `gh` autenticado; push do `origin` apontando para o fork `rfaguiar/mba-ia-desafio-harness-legado` (upstream `devfullcycle/mba-ia-desafio-harness-legado`, onde nada é enviado). F01, F03 e F05 estão `done` em `origin/main`. Não havia branch, worktree nem PR da F07. Os três arquivos da spec não estavam em `origin/main`: entram no primeiro commit desta branch (`0d78680`). PRD, progresso, rastreabilidade, prompts e guias já estão em `origin/main`.

**Caixa-preta da base:** extraída de `e515681` (commit inicial, igual ao upstream) com `git archive`, sem clonar o upstream. Recriável a qualquer momento com `git archive e515681 blackbox | tar -x -C <pasta>`.

**Config compartilhada:** `core.hooksPath` não existia na config local do repositório antes desta execução. `npm run up` numa worktree grava essa chave na config compartilhada, o que ativa o hook também na pasta principal; a chave criada por esta execução sai no fim.

**Memória:** a máquina tem cerca de 6 GB. Suíte dos gates com `--test-concurrency=1` e um processo pesado por vez (erro 6 da F05).

**Orçamento:** três ciclos de correção.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|
| 0 | `implement-feature`, step 1 | `docs/agent-guides/processo.md` criado de `CLAUDE.md:116-168`: sem o mapa do README (CF-11) e sem a tabela de carregamento preguiçoso (CF-10); proibição de mock com a ressalva do modo fake da IA (CF-02); seção sobre só a sessão nova ler a versão nova. `npm test` 94/94; hook com `npm run gates` código 0 (G1–G14 sem violação) | `f7ed2c9` |
| 0 | `implement-feature`, step 2 | `implementation.md` (CF-01, CF-12, seção Comandos), `git-review-evaluation.md` (CF-02) e `parallelism.md` (CF-14). `git grep -n -E "master\|Next\.js\|\binfra\b" -- docs/agent-guides` não encontra nada (código 1). `npm test` 94/94; gates código 0 | `783cae4` |
| 0 | `implement-feature`, step 3 | `gates/README.md` com G1 a G14: texto igual ao de `gates/lib/rules.mjs` (conferido por script, 14/14), ferramenta e configuração de cada regra, motivação de G11 a G14, comando, escolha por argumento, formato `<ID> <arquivo>` e ponteiro para `gates/exemplos/README.md`. `npm test` 94/94; gates código 0 | `8594121` |
| 0 | `implement-feature`, step 4 | TDD em `scripts/lib/agent-docs.test.mjs`, uma fatia por vez: red `ERR_MODULE_NOT_FOUND` (linhas), depois red `does not provide an export named` para `citedPaths`, `citedCommands`, `unexplainedPlaceholders` e `rulesMissingFrom`, cada um verde em seguida. Com o texto da G12 trocado em `gates/README.md`, `npm test` código 1 com `gates/README.md não traz o texto de gates/lib/rules.mjs para: G12` (desfeito). `npm test` 103/103; gates código 0 | `f33306c` |

### Desvios e premissas

- Step 4: os testes que leem o `AGENTS.md` real entram no step 5, junto com o arquivo, porque no step 4 ele ainda não existe e o commit tem de ficar verde. Eles são o red do step 5 (`ENOENT` em `AGENTS.md`, 4 falhas).
- Step 1: as regras de processo vão para `processo.md` como estão, inclusive a do PR com agente revisor que aprova e faz merge (PT-06: só mudam onde contrariam o PRD). Correções além da tabela de conflitos: a regra de Clean Architecture ganha "sem renomear nem mover as pastas fixas" (PRD, pastas fixas), e "este índice" na precedência vira `AGENTS.md`.
- Seams dos testes: os da tabela de `Testing Strategy` da spec, sem confirmação à parte com o usuário (execução autônoma).

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
