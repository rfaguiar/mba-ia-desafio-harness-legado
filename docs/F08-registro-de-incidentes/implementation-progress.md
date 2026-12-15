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
| 0 | `implement-feature`, stages 1 a 3 | Stage 1: red `ERR_MODULE_NOT_FOUND` para `./incidents.mjs`, depois 12/12 nos exemplos (`scripts/lib/incidents.mjs`, `incidents.test.mjs`). Stage 2: `docs/incidentes.md` com INC-01 `acd1341` gate, INC-02 `aaea9c5` documentação, INC-03 `7dcd7f7` hook, INC-04 `3e743a7` script, texto de `O que aconteceu` tirado dos diários; red do arquivo real com `ENOENT` (registro escondido de propósito). Stage 3: linha no `AGENTS.md`, `wc -l` 60. Mutações CLI-CHECK-02 a 07 plantadas e desfeitas, todas `npm test` código 1 com o ID e a mensagem certa. `npm test` 132/132; gates código 0; hook verde nos quatro commits | `1322448`, `e70a728`, `e20737f`, `083a3fe` |
| 0 | `evaluator` | `clean`: 17 de 17 itens, 4 de 4 critérios; gate `npm run gates` código 0 (G1–G14); `npm test` 132/132; mutações CLI-CHECK-02 a 07 com código 1 e a mensagem certa, desfeitas com `git status` limpo; caixa-preta da base (`e515681`) 51/51. Observou que a F04 (erro 3) diz "Nenhuma: o gate da F03 já barra", e a INC-03 atribui a prevenção ao hook, que roda a G1 sempre antes do commit: coerente | `eval-report-2026-12-15T16-09-40Z.md`, sobre `6113e29` |
| Revisão | `code-review` contra `origin/main` | Standards: nenhuma violação dura; juízos (tipo `test` de `1322448` com código produtivo, `git` padrão sem uso que herdava `GIT_*`, duplicação em `historyProblems`, "três" escrito à mão) e bugs: título `## INC-` malformado derrubava `parseEntries` (`TypeError`, reproduzido), qualquer texto entre crases em `Anotado em` virava caminho, sem defesa contra `../`. Spec: sem desvio bloqueante; INC-02 sem papel na parte da F04 (PT-02), hash maiúsculo recusado, `Anotado em` sem crases não conferido; confirmou que seguir o diário em INC-01 e INC-03 está certo. Recusados em "Achados da revisão não aplicados" | - |
| Revisão | `fix-runner` | Sete achados, cada um com red antes do green (6 testes novos): título malformado vira problema `registro`; `Anotado em` sem caminho entre crases, fora do repositório (`../`, absoluto) ou não versionado (padrão de `agent-docs.mjs`: no índice e no disco) é acusado; hash aceita maiúsculas (`git rev-parse` resolve `ACD1341`); mensagem do mínimo deriva de `MINIMUM_ENTRIES` ("menos de 3"); `historyProblems` sem duplicação; `runGit` sem `GIT_*` herdadas; INC-02 com o papel corretor. `incidents.test.mjs` 20/20; `npm test` 138/138; mutações CLI-CHECK-02 a 07 com código 1 e a mensagem certa; gates código 0; `AGENTS.md` 60 linhas | `93c3571` |
| Revisão | `evaluator` | `clean`: 17 de 17 itens, 4 de 4 critérios; gate código 0 (G1–G14); `npm test` 138/138; CLI-CHECK-02 a 07 com código 1 e a mensagem certa ("menos de 3" aceito como "menos de três entradas"), `git status` limpo depois de cada item; caixa-preta da base 51/51. Conferiu que `93c3571` só acrescenta testes e não enfraquece caso do contrato | `eval-report-2026-12-15T16-17-22Z.md`, sobre `583f848` |
| PR #11 | 1ª revisão do Copilot | Dois comentários, ambos confirmados por reprodução: (1) `part in HARNESS_PARTS` aceita nomes herdados; `Parte do harness: constructor` não era acusada e `historyProblems` lançava `TypeError: HARNESS_PARTS[part].some is not a function`; (2) `INC-\S+` aceitava `## INC-abc resumo` e `## INC-02` sem resumo como entradas válidas | - |
| PR #11 | `fix-runner` | (1) `Object.hasOwn` nas consultas de parte: `constructor` vira "Parte do harness desconhecida", histórico sem exceção; `fields[label]` com `__proto__` conferido, sem efeito. (2) Título exige `## INC-<dígitos> <resumo>`; fora disso, problema `registro` que cita o título, fora da contagem e do histórico. Red: 0 problemas contra 3 esperados e `parseEntries` devolvendo `INC-abc`, `INC-04`...; green 22/22 no arquivo. `npm test` 140/140; mutações CLI-CHECK-02 a 07 com código 1 e a mensagem certa; gates código 0. `cycles` não muda: conta ciclos do contrato | `a46870a` |
| PR #11 | `evaluator` | `clean`: 17 de 17 itens, 4 de 4 critérios; gate código 0; `npm test` 140/140; sondagens `constructor` e `## INC-abc x` com código 1 e mensagem, sem `TypeError`; `a46870a` só acrescenta testes; caixa-preta da base 51/51 | `eval-report-2026-12-15T16-28-38Z.md`, sobre `a46870a` |
| PR #11 | 2ª revisão do Copilot | Dois comentários, confirmados na leitura do código: (1) rótulo repetido sobrescrevia o anterior em `parseEntries`; `Commit` `0000000` seguido de um hash válido passava, e só o segundo era conferido; (2) `diff-tree` sem `-z`: com `core.quotePath`, caminho não ASCII vinha entre aspas e com escapes e o commit era recusado como fora do harness | - |
| PR #11 | `fix-runner` | (1) `fields` sem protótipo, guarda o primeiro valor e lista os rótulos repetidos; `formatProblems` acusa `<ID>: campo "<rótulo>" repetido`, e a entrada fica fora do histórico (não se sabe qual valor conferir). (2) `diff-tree -z`, separado por `\0`; `ls-files` já usava `-z`. Red: 0 contra 2 problemas; 3 problemas contra `[]` com `scripts/correção.mjs` em repositório temporário. `npm test` 142/142; mutações CLI-CHECK-02 a 07 com código 1 e a mensagem certa; gates código 0 | `be55a15` |
| PR #11 | `evaluator` | `clean`: 17 de 17 itens, 4 de 4 critérios; gate código 0; `npm test` 142/142; sondagem com segundo `Commit` `0000000`: código 1 e `INC-02: campo "Commit" repetido`; `be55a15` só acrescenta testes; caixa-preta da base 51/51 | `eval-report-2026-12-15T16-38-58Z.md`, sobre `be55a15` |
| PR #11 | 3ª revisão do Copilot | Sobre `b928b59`: "No actionable issues", nenhuma conversa aberta; as quatro conversas anteriores foram respondidas com o hash e resolvidas. Fim das revisões. Este registro é o único commit depois dela, só no diário | - |

### Desvios e premissas

- INC-01 e INC-03, `O que aconteceu`: o implementador seguiu o diário, e não a paráfrase da tabela da spec. INC-01 cita "a G2 e a G5" (F03, erro 2); INC-03 diz "A G1 acusou antes do commit" (F04, erro 3), sem o "rodou os gates à mão" da PT-03. A spec manda partir do diário "sem acrescentar fato que não esteja nele", e essa regra prevalece sobre a paráfrase. A ideia de não depender de o agente lembrar ficou em `Mudança no harness`, que descreve o hook de `7dcd7f7`.
- INC-02, `Agente e etapa`: o erro 9 da F04 aconteceu na "Correção do `code-review`", e o diário não diz o papel. Ficou como "correção do `code-review`", sem inventar uma skill.
- O stage 2 virou dois commits (`docs(F08)` do registro e `test(F08)` dos testes do arquivo real), pela convenção de mensagens da spec. Os testes do arquivo real foram escritos depois do registro; o red foi mostrado escondendo o registro e com as mutações CLI.
- `docs/prd_progress.json` (`implemented`) foi escrito pelo implementador sem commit; a coordenação faz o commit junto com o diário.
- Integração: `origin/main` em `125efa2`, sem mudança desde a criação da branch (`git merge origin/main`: "Already up to date").
- Encerramento: a cópia da worktree é derrubada com `npm run down` (banco e anexos preservados), e a chave `core.hooksPath`, criada por esta execução, sai da config compartilhada. A worktree fica até o merge.

#### Achados da revisão não aplicados

- Tipo `test(F08)` de `1322448`, que traz o módulo: o histórico não é reescrito.
- Entrada como objeto normalizado (Data Clumps): juízo, sem ganho verificável.
- Valor de campo em mais de uma linha: o formato da spec é um item de lista por campo.
- Falha em clone raso: decisão da spec ("o teste lê o histórico do Git, então falha em clone raso"); o PRD deixa CI fora do escopo.
- Conferência automática de que a entrada é posterior ao commit: a spec não a pede no Error Handling; o contrato a cobre como item de repositório (REPO-COMMIT-03).

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
| 1 | Coordenação, antes do ciclo 0 | O hook bloqueou o commit do diário ("os gates falharam"), e a coordenação tinha cortado a saída com `tail -1`: a lista de violações se perdeu. `npm run gates` rodado em seguida passou (G1 a G14), e o mesmo commit repetido passou. A falha intermitente ficou sem diagnóstico | Nenhuma ainda. Candidata: o guia de implementação mandar guardar a saída inteira do commit num arquivo quando o hook roda | — |
| 2 | Ciclo 0, leitura da spec | O implementador juntou spec, plan e contrato num só `cat`, que passou do limite de saída da ferramenta; um `tail` do arquivo salvo também passou. Releu os três um a um | Nenhuma | — |
| 3 | Revisão, `fix-runner` | Filtrou a saída do `node --test` por `^ok\|^not ok` (formato TAP), mas o reporter padrão usa ✔/✖; a saída veio vazia e o teste foi rodado de novo salvando em arquivo | Nenhuma | — |
| 4 | Reavaliação de `583f848` | O primeiro `grep` nos logs de `npm test` usou o padrão errado e não pegou as mensagens; repetido sobre os logs salvos, sem refazer item | Nenhuma | — |
| 5 | Reavaliação de `a46870a` | Procurou nos diários um título `## ... Erros de agente` e itens de lista; a seção é `### Erros de agente` e é tabela. As leituras vieram vazias e foram refeitas com `sed` | Nenhuma | — |
| 6 | Reavaliação de `a46870a` | Filtrou a saída de `npm test` pelo resumo TAP (`# tests`), mas o reporter mostra `ℹ tests`; repetiu o `grep`. É o mesmo engano do erro 3, em outro agente | Nenhuma ainda. Candidata: o guia de implementação dizer o formato da saída de `node --test` (reporter `spec`, ✔/✖ e `ℹ tests`) | — |
