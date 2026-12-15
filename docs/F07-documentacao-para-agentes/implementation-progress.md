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
| 0 | `implement-feature`, step 5 | Red: 4 testes do arquivo real com `ENOENT` em `AGENTS.md`. Primeira versão com 62 linhas: `npm test` código 1 com `AGENTS.md tem 62 linhas, e o limite é 60`; enxugada para 59 (`wc -l`). Verde 107/107. Mutações desfeitas depois de cada uma, todas com `npm test` código 1 e o trecho na saída: 5 linhas a mais (`AGENTS.md tem 64 linhas`), `docs/agent-guides/inexistente.md`, `npm run subir`, `npm run gates -- <REGRA>` (`<REGRA>`). Gates código 0 | `c901425` |
| 0 | `implement-feature`, step 5 (comandos do índice) | Com a cópia no ar, cada comando: `npm run up` 0 (linhas `API`, `Front`, `Banco`, `Anexos`; `/api/health` 200; login das três contas 200 com `token` e papéis `admin`, `agent`, `customer`); `npm run down` 0 ("preservados", health sem resposta), `npm run up` 0 e login 200; `npm run down -- --wipe` 0 ("apagados"), `npm run up` 0 e as três contas 200; `npm run gates` 0 (G1–G14); `npm run gates -- G1 G2` 0 (só G1, G2); `npm run gates:exemplos` 0 (G11–G14 barradas, `git status --porcelain` vazio); `npm test --prefix api` 0 (115/115); `npm test` 0 (107/107); suíte dos gates com `--test-concurrency=1`: 187/188, código 1 só pela falha preexistente de `export-use.test.mjs`; `API_URL=http://localhost:4000 npm test --prefix blackbox` código 127 (`vitest: not found`): a subida não instalava `blackbox/` | — |
| 0 | `implement-feature`, correção do step 5 | `npm run up` passa a instalar `blackbox/` pelo lockfile (`copy-config.mjs` ganha a parte `blackbox`; red `Cannot read properties of undefined (reading 'dir')`, verde 18/18). Depois da subida (`added 37 packages`): `API_URL=http://localhost:4000 npm test --prefix blackbox` 0, 51/51; caixa-preta da base (`e515681`, `npm ci` no scratchpad) 51/51. `npm test` 110/110; gates código 0 | `3e743a7` |
| 0 | `implement-feature`, step 6 | Red: `CLAUDE.md: falta a linha @AGENTS.md; traz npm run migrate; traz kill -9; traz api/src/controllers; traz api/tests/; traz 5173`. Novo `CLAUDE.md` com 5 linhas (título, frase, `@AGENTS.md`); só o título coincide com o antigo. `npm test` 110/110; `git grep` do `REPO-CLAUDE-01` e do `REPO-GUIDES-01` sem resultado (código 1). Mutação `CLI-CHECK-06` (linha `Sempre rode npm run migrate...`): `npm test` código 1 com `CLAUDE.md: traz npm run migrate`, desfeita. Sessão nova headless na raiz, sem ferramentas (`claude -p --tools "" -- "<pergunta>"`, código 0): responde "Segundo o `AGENTS.md`" com `npm run up`, `npm run down`, `npm run down -- --wipe`, `npm run gates`, `npm run gates -- G1 G2`, `npm run gates:exemplos` e a tabela com `admin@balcao.dev`, `agente@balcao.dev`, `cliente@balcao.dev` e senhas; sem `npm run migrate` nem `docker compose up -d`. A lista do `/memory` não é visível no modo headless (não verificado). Gates código 0 | `aaea9c5` |

### Desvios e premissas

- Step 4: os testes que leem o `AGENTS.md` real entram no step 5, junto com o arquivo, porque no step 4 ele ainda não existe e o commit tem de ficar verde. Eles são o red do step 5 (`ENOENT` em `AGENTS.md`, 4 falhas).
- Step 1: as regras de processo vão para `processo.md` como estão, inclusive a do PR com agente revisor que aprova e faz merge (PT-06: só mudam onde contrariam o PRD). Correções além da tabela de conflitos: a regra de Clean Architecture ganha "sem renomear nem mover as pastas fixas" (PRD, pastas fixas), e "este índice" na precedência vira `AGENTS.md`.
- Correção fora da lista de componentes da spec: `scripts/up.mjs` e `scripts/lib/copy-config.mjs` passam a instalar `blackbox/`. A spec manda citar `API_URL=<API> npm test --prefix blackbox` no índice e o `REPO-INDEX-05` espera `<API>` explicado; o `CLI-CITED-01` pede que todo comando citado termine com 0 sem instalação manual. Sem a correção, o comando falhava numa cópia recém-subida. São duas linhas de código produtivo, no mesmo padrão da parte `gates` (F03).
- `npm test --prefix gates` (o comando citado usa `--test-concurrency=2`) foi exercido com `--test-concurrency=1`, pela memória da máquina; a única falha é a preexistente de `gates/test/export-use.test.mjs`, que não é da F07 e deixa o comando com código 1.
- Seams dos testes: os da tabela de `Testing Strategy` da spec, sem confirmação à parte com o usuário (execução autônoma).

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
| 1 | Step 6, sessão nova | `claude -p --tools "" "<pergunta>"` terminou com código 1: o CLI leu a pergunta como valor de `--tools` ("was read as a value of --tools, not as a prompt"). Repetido com `--` antes da pergunta, funcionou | O prompt de coordenação e `docs/agent-guides/processo.md` deveriam dar o comando da sessão nova pronto, com `--` antes da pergunta: `claude -p --tools "" -- "<pergunta>"` | — |
| 2 | Step 5, comandos do índice | O índice citava `API_URL=<API> npm test --prefix blackbox` sem conferir que a subida instalava `blackbox/`; numa cópia recém-subida o comando deu `vitest: not found` (código 127). O teste do índice só confere que o script existe no `package.json` | A subida passou a instalar `blackbox/` pelo lockfile | `3e743a7` |
