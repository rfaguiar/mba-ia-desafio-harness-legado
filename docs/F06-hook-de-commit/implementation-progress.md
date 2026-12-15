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
| 1 | implementador, conferência num clone temporário | Clone local de `880fb70` em pasta temporária, só `npm run up`: CLI-ACTIVE-01, CLI-ACTIVE-02, CLI-BLOCK-01 (G1 e G10), CLI-BLOCK-02 (G2 e G10), CLI-BLOCK-03 (G4 e G10), CLI-WARN-01, CLI-ACTIVE-03 e REPO-HOOK-01 conforme o contrato; CLI-PASS-01 passou na segunda tentativa (ver Desvios). Depois, `npm run down` no clone e `npm run up` na `copia-b` (worktree do clone): `core.hooksPath` = `.githooks`; CLI-WORKTREE-01 bloqueou com `G1 api/src/services/total-geral.ts` na segunda tentativa (ver Desvios) e CLI-WORKTREE-02 seguiu. No fim, `npm run down -- --wipe` nas duas cópias, worktree e clone removidos; a configuração Git compartilhada não foi tocada | sem commit (clone apagado no fim) |
| 1 | implementador, verificação final | A sessão caiu (máquina reiniciada) durante o `npm run gates` final; na retomada, conferido que o clone temporário, a `copia-b`, os containers e os volumes `balcao-e1e3d9d0bd01_pgdata` e `balcao-2c7452a53f9f_pgdata` criados na conferência não existem mais e que o `core.hooksPath` do repositório real segue sem valor. `npm test` 90/90 e `npm run gates` com código 0, sem violação em G1 a G10. Todos os arquivos do `Component Overview` presentes; os Prerequisites de `Configuration` são do ambiente e não pedem artefato no repositório. Estado `implemented` | commit deste diário |
| 0 | `evaluator` | `clean`: 11 de 11 itens, 6 de 6 critérios, gate `npm run gates` com código 0. Clone novo e `copia-b` temporários, fora da configuração Git compartilhada. Suíte caixa-preta do repositório base (`e515681`) 51/51 contra a API do clone novo. Nenhuma intermitência, com carga entre 2,6 e 16 | `eval-report-2026-12-15T00-45-26Z.md`, sobre `5a5d54a` |
| Revisão | `code-review` contra `origin/main` | Spec: nenhuma lacuna; pediu confirmar CLI-PASS-01 e CLI-WORKTREE-01 sem carga, o que a avaliação acima já fez. Standards: 0 violações duras; 3 questões de julgamento, 2 smells e 4 riscos de shell. Aplicados seis; dois recusados (ver Desvios) e dois fora do escopo: hooks antigos em `.git/hooks` desativados sem aviso e o `cd` redundante | - |
| Revisão | Correção | Seis achados do code-review aplicados: (1) `não grava nada quando o hook já está ativo` registra as chamadas ao Git (só a leitura `config --get-all`) e compara o conteúdo do `.git/config`, no lugar do `mtimeMs`; (2) helper compartilhado `scripts/lib/test-git.mjs` (Git isolado, repositório inicial e pastas temporárias) usado pelos dois testes; (3) `git-hooks.mjs` lê com `--get-all`: status 1 é ausente, qualquer outra falha (inclusive erro de spawn) vira erro claro, e vários valores locais são trocados com `--replace-all`, com todos no aviso; (4) o hook confere `command -v npm` e, sem ele, bloqueia dizendo que o npm não foi encontrado no PATH; (5) o teste de bloqueio usa `nota-bloqueada.md` e diz que quem decide é o gate falso; (6) o aviso diz "não é a raiz de um repositório Git". Novos testes: vários valores, erro de leitura, erro de spawn e npm fora do PATH. `npm test` 94/94 e `npm run gates` com código 0, sem violação em G1 a G10 | `0db367a` (correção) e o commit deste diário |
| Revisão | `evaluator` | `clean`: 11 de 11 itens, 6 de 6 critérios, gate com código 0, `npm test` 94/94, suíte base 51/51, tudo na primeira tentativa. Conferiu também as correções: dois valores locais de `core.hooksPath` viram um `.githooks` com aviso, e o hook sem npm no PATH bloqueia com a mensagem própria | `eval-report-2026-12-15T00-58-29Z.md`, sobre `f107dfb` |

### Desvios e premissas

- **Coordenação:** a sessão principal caiu com a máquina reiniciada durante a implementação. Os dois implementadores foram retomados pelo histórico salvo; o da F06 só precisou conferir a limpeza e registrar o diário. O reinício apagou parte do scratchpad, e o avaliador recriou a suíte caixa-preta do repositório base a partir de `e515681`.
- **Ciclos de correção do contrato:** 0. A única correção veio da revisão de código, não de item reprovado.

- As dependências de `api/`, `web/` e `gates/` foram instaladas na worktree com `npm ci`, sem `npm run up`, para não gravar `core.hooksPath` na configuração local, comum às worktrees.
- Os testes do hook isolam o Git de quem os roda: removem as variáveis `GIT_*` e usam `GIT_CONFIG_GLOBAL=/dev/null` e `GIT_CONFIG_NOSYSTEM=1`.
- Além dos testes da spec, `avisa sobre arquivo não versionado` cobre o segundo caso do aviso, e `diz que roda tipo e lint entre todos os gates` lê o hook (REPO-HOOK-01).
- A ativação confere que a cópia é a raiz do repositório (`git rev-parse --show-toplevel`), e não só que está dentro de um: uma cópia baixada sem Git dentro de outro repositório não ativa o hook dele. O teste `não ativa o hook de um repositório que contém a cópia sem Git` cobre o caso.
- Na primeira tentativa de CLI-PASS-01 no clone temporário, o hook bloqueou o commit por G3: o primeiro teste de `api/src/http/routes.test.ts` (`banco no ar`) passou do limite de 5 s do Vitest com a máquina em carga média de 12 a 117 (a F05 roda em paralelo). `npm run gates -- G3` passou três vezes seguidas e o commit seguiu na segunda tentativa. O teste não é da F06 e não foi alterado. Com a máquina carregada, o hook pode bloquear um commit limpo por tempo; a lacuna fica registrada para quem cuida de G3.
- Na primeira tentativa de CLI-WORKTREE-01, com carga média perto de 117, o `tsc` de G1 foi encerrado por SIGKILL e a lista trouxe `G1 gates/config/tsconfig.api.json` e três G3 por tempo, além de `G10 api/src/services/total-geral.ts`. O commit foi bloqueado como o item pede, mas sem a linha `G1 api/src/services/total-geral.ts`. Na segunda tentativa, com a carga em queda, a lista trouxe `G1 api/src/services/total-geral.ts` e `G10 api/src/services/total-geral.ts`. Mesma causa do item anterior: a máquina compartilhada com a F05.

- Achados da revisão não aplicados: (a) trocar o teste `diz que roda tipo e lint entre todos os gates`, que lê G1 e G2 no texto do hook, porque ele é o REPO-HOOK-01 do contrato; (b) deixar de lançar exceção quando a gravação do `git config` falha, porque sem a gravação o hook não fica ativo e a subida não deve seguir como se estivesse.
- Os testes da revisão não rodam `npm run up` nem gravam `core.hooksPath` no repositório real, cuja configuração local é comum às worktrees (a F05 está em implementação): só repositórios temporários.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|

Nenhum erro do implementador identificado nesta execução. Os bloqueios por tempo em G1 e G3 no clone temporário vieram da carga da máquina e estão em Desvios e premissas.
