# Diário: F09 README e entrega

## Execução 2026-12-15T17-00-39Z (wave 7)

**Paralelo ou serial:** serial. A wave 7 tem só a F09, e uma feature sozinha é sempre serial.

**Base:** `origin/main` em `72d1652`. Branch `feature/F09-readme-e-entrega`, em worktree própria (`.claude/worktrees/F09-readme-e-entrega`). O `git worktree add` pôs `origin/main` como upstream; a coordenação o tirou (`git branch --unset-upstream`), para nenhum push ir à `main`.

**Conferido:** WSL2 com o repositório em `/home`; Node 24.24.0 (a spec pede 22.13 ou mais novo); Docker 29.10.1 em execução; `gh` autenticado; `REPO=rfaguiar/mba-ia-desafio-harness-legado` e push do `origin` para ele. F01, F02, F03, F04, F05, F07 e F08 estão `done` em `origin/main`. Não havia branch, worktree nem PR da F09. Os três arquivos da spec não estavam em `origin/main`: entraram no primeiro commit, `99e6862`. PRD, progresso, rastreabilidade, prompts e guias já estão em `origin/main`.

**Cópia:** `npm run up` na worktree (API `http://localhost:4000`, front `http://localhost:5173`, banco `localhost:5432/balcao`, anexos na `.balcao/uploads` da worktree), para o hook rodar os gates em cada commit. Um container `catraca-f01-postgres-1`, de outro projeto, já estava no ar e não é desta execução: não é tocado.

**Config compartilhada:** `core.hooksPath` não existia na config local antes desta execução; a subida na worktree a criou. A chave sai no fim.

**Caixa-preta da base:** `git archive e515681 blackbox`, como na F07 e na F08 (cuidado "F04 em diante").

**Memória:** a máquina tem cerca de 6 GB. Um processo pesado por vez.

**Orçamento:** três ciclos de correção.

### Observações

- O primeiro `git commit` (spec, plano e contrato), logo depois da subida, foi bloqueado pelo hook com `G3 api/src/http/responses.test.ts`: o caso "banco fora do ar" passou dos 5000 ms do Vitest. Isolado, o mesmo caso leva 86 ms; `npm run gates` rodado três vezes em seguida passou nas três (10 a 12 s). O mesmo commit, repetido sem mudança, passou. É a falha intermitente sem diagnóstico do erro 1 da F08, agora com a causa visível porque a saída inteira foi guardada: tempo do teste sob carga, logo depois da subida. Não é erro de agente, e nada no harness mudou por isso.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|
| 0 | `implement-feature`, stages 1 a 3 | README com introdução e as cinco partes, na ordem; `scripts/lib/readme.mjs` e `readme.test.mjs`. Red: teste escrito contra funções vazias, 7 de 16 falhando na asserção (problema esperado ausente); os 9 do arquivo real tiveram o red pelas mutações CLI-CHECK-02 a 09, cada uma com `npm test` código 1 e o trecho pedido. `npm test` 158/158; `api` 115/115; `gates` 188/188; caixa-preta 51/51; gates código 0; hook verde nos três commits. Comandos do README rodados como escritos: subida repetida, os quatro blocos de exemplo, `gates:exemplos`, `down`, `down -- --wipe`; login das três contas e do cliente no navegador | `76cfd8c`, `21dd4e2`, `8e60979` |
| 0 | `evaluator` | `fail`: 31 aprovados, 1 reprovado, 1 bloqueado; 7 de 9 critérios. Clone novo do branch numa pasta vazia, subida copiada do README, `copia-b` por `git worktree add`. Reprovado: E2E-README-01 (INT-10), a pasta da linha `Anexos` (`<clone>/.balcao/uploads`) não existe depois da subida, da subida repetida nem do login: `npm run up` informa o caminho e não cria a pasta, que só nasce no primeiro upload (`api/src/services/attachment-service.ts:44`). Confirmado pela coordenação na worktree (`.balcao/` só com `logs`, `ports.json`, `processes.json`). Bloqueado: REPO-DELIVERY-01, pré-requisito externo (a revisão não está na `main` do fork); fork público, filho do repositório base, `main` padrão. Gate código 0; caixa-preta da base (`e515681`) 51/51 | `eval-report-2026-12-15T17-22-00Z.md`, sobre `8e60979` |
| 1 | `fix-runner` | Causa: `scripts/up.mjs` imprime `Anexos` (de `loadCopyConfig`) e não cria a pasta; só a API a cria no primeiro upload. Correção: `ensureUploadDir` em `scripts/lib/copy-config.mjs`, chamada pela subida antes de imprimir a cópia; `api/` não muda; `down -- --wipe` continua apagando `.balcao/`. Red: teste novo em `copy-config.test.mjs` falhou com `does not provide an export named 'ensureUploadDir'`. `npm test` 159/159; gates código 0; na prática `down -- --wipe`, `up` e `ls -ld` da pasta de `Anexos`: diretório existe | `2929ddc` |
| 1 | `evaluator` | `pending`: 32 aprovados, 0 reprovados, 1 bloqueado; 8 de 9 critérios. E2E-README-01 passa: `.balcao/uploads` existe na `copia-a` logo depois da subida, depois da subida repetida e do login (também na `copia-b`). Bloqueado só REPO-DELIVERY-01 (F09-AC06), pré-requisito externo: a `main` do fork está em `72d1652`; fork público, filho do repositório base, `main` padrão. `2929ddc` só acrescenta (159 testes, antes 158); mutações CLI-CHECK-02 a 09 barradas; gate código 0; caixa-preta da base (`e515681`) 51/51 | `eval-report-2026-12-15T17-38-39Z.md`, sobre `2929ddc` |
| Revisão | `code-review` contra `origin/main` | Standards: nenhuma violação dura. Bugs reproduzidos com `node` em `readme.mjs`, cada um deixando a conferência passar ou falhar errado: bloco sem cerca de fechamento some; todo argumento de `rm` isento da conferência de caminhos; linha com crase descartada; cercas `~~~` ignoradas; `#` colado ao comando não tirado; cercas aninhadas alternam errado; título do registro com espaço no fim. Juízos: `git` com `GIT_*` herdadas (padrão de `incidents.mjs`), duplicação de `LEGACY`, `PARTS` e `ls-files`, nome `EXAMPLES` com dois sentidos, `ensureUploadDir` depois de subir os serviços, ordem TDD do README, `missingParts` por subsequência. Spec: sem lacuna além de REPO-DELIVERY-01; `2929ddc` fora do `Component Overview` mas exigido pelo contrato; `.balcao/*` citado e não versionado contra REPO-PATHS-01; duas frases imprecisas (reinstalação também quando muda a plataforma, `dependencies.mjs:15`; `CLAUDE.md` tem título e frase além de `@AGENTS.md`) | - |
| Revisão | `fix-runner` | Doze achados aceitos, cada bug com red antes do green: bloco aberto no fim do texto conferido; só o destino de `cp` que bate com um `cita=` de manifesto fica isento (um `rm` qualquer é conferido); linha com crase não é descartada; cercas `~~~`; `#` de comentário só no início de palavra e fora de aspas, como no shell (`npm run x#y` continua com `#y`, como o shell faz); cercas pela marca e pelo comprimento (CommonMark); `partTitles` e `partText` pelo mesmo `sectionsOf`; `runGit` movido para `commands.mjs`, `versionedFiles` exportado de `agent-docs.mjs` e usado por `readme.mjs` e `incidents.mjs` (red: com `GIT_INDEX_FILE` falso, os quatro exemplos acusados); `snippetsIn` compartilhado; `PARTS` exportado; `EXAMPLES_BY_RULE`; `ensureUploadDir` antes de `startServices`; as duas frases do README. `npm test` 166/166; gates código 0 nos cinco commits; mutações CLI-CHECK-02 a 09 com código 1 e o trecho pedido; `up` com a pasta de anexos recriada | `68b0dd8`, `e34cbf8`, `9563a03`, `5c072bf`, `6f7829c` |
| Revisão | `evaluator` | `pending`: 32 aprovados, 0 reprovados, 1 bloqueado (REPO-DELIVERY-01, pendente de merge); 8 de 9 critérios. Os cinco commits não enfraquecem nada: só acrescentam testes (159 para 166), a isenção de caminhos encolheu e CLI-CHECK-06 passa a acusar o exemplo e o caminho; `agent-docs.test.mjs` e `incidents.test.mjs` iguais à `main`. Gate código 0; caixa-preta da base (`e515681`) 51/51 | `eval-report-2026-12-15T18-00-59Z.md`, sobre `6f7829c` |
| PR #12 | 1ª revisão do Copilot | Dois comentários, ambos confirmados na leitura de `scripts/lib/readme.mjs`: (1) `appliesExample` aceita os comandos em qualquer ordem (`cp → rm → npm run gates` e `rm → cp → npm run gates` passam); (2) em `accountProblems`, uma linha certa mascara outra do mesmo e-mail com senha ou papel errados (`| cliente | cliente@balcao.dev | Cliente@999 |` a mais dava `[]`) | - |
| PR #12 | `fix-runner` | (1) `appliesExample` percorre o bloco em ordem: `cp` válido, `npm run gates` com o anúncio, `rm` do destino; `rm` antes dos gates ou `cp` depois do último `rm` acusam a regra. Red: `cp → rm → gates` dava `[]` contra `['G14']`. (2) toda linha de conta precisa bater em papel, e-mail e senha com uma conta da seed. Red: a linha `Cliente@999` a mais dava `[]` contra `['cliente@balcao.dev']`. `npm test` 168/168; gates código 0 nos dois commits; mutações CLI-CHECK-02 a 09 com código 1 e o trecho pedido | `d83b63d`, `3959fc0` |
| PR #12 | `evaluator` | `pending`: 32 aprovados, 0 reprovados, 1 bloqueado (REPO-DELIVERY-01, pendente de merge); 8 de 9 critérios. Os commits só deixam a conferência mais rigorosa; sondagens com `rm` antes dos gates e com linha de conta errada acusadas. Gate código 0; caixa-preta da base (`e515681`) 51/51 | `eval-report-2026-12-15T18-24-05Z.md`, sobre `3959fc0` |

### Desvios e premissas

- Implementador: `ruleProblems` confere também a coluna de ferramenta contra a célula do mesmo ID em `gates/README.md` (REPO-GATES-01 pede a mesma ferramenta). Vai além da spec, sem contrariá-la.
- Implementador: nos blocos de código, o destino que o próprio README planta e desfaz (último argumento do `cp`, argumentos do `rm`) não entra na conferência de caminhos, porque não é versionado; a conferência dos exemplos o compara com o `cita=` do `manifesto`.
- Implementador: a coluna de papel aceita o primeiro termo `admin`/`atendente`/`cliente`, para manter "atendente (`agent`)" como no `AGENTS.md`; e-mail da tabela que a seed não cria também é acusado.
- Implementador: na linha da F01 em "Outras decisões", `npm ci` ficou em prosa, sem crases, porque `missingScripts` trata todo `npm ...` entre crases como script.
- Implementador: `api/.env`, `.balcao/ports.json` e `.balcao/processes.json` não são versionados e aparecem sem crases; o caminho citado é `api/.env.example`.
- Ciclo 1: a correção toca `scripts/up.mjs` e `scripts/lib/copy-config.mjs`, fora do `Component Overview` da spec (só README e o módulo novo). A spec não proíbe `scripts/` (a lista "Nada muda em" não o inclui), e o PRD exige que a subida informe a pasta de anexos da cópia (F01); o contrato pede que ela exista. A skill `fix-runner` não acrescenta testes por padrão; a coordenação pediu um, por TDD.
- REPO-DELIVERY-01 (F09-AC06) só é verificável depois do merge na `main` do fork, como dizem spec e contrato.
- Os comandos `gates:exemplos` exigem árvore limpa: o implementador pôs de lado `docs/prd_progress.json` e este diário num stash com tag, devolveu pelo SHA e removeu a entrada. Diário conferido intacto depois.

- Integração: `git merge origin/main` em `72d1652`: "Already up to date".
- Estado em `docs/prd_progress.json`: a F09 fica `implemented`, e não `done`. `done` significa avaliado e integrado, e REPO-DELIVERY-01 (F09-AC06) só pode ser verificado depois do merge na `main` do fork, como dizem spec e contrato. O `evaluator`, pela regra de `pending`, manteve `fail` e o motivo da avaliação de 17-22, que já não valia; a coordenação trocou só `status`, `failure_reason` e `updated_at` dessa entrada. Depois do merge, uma reavaliação na `main` fecha o item e põe a F09 em `done`.

#### Achados da revisão não aplicados

- Ordem TDD de `76cfd8c` e `21dd4e2` (README antes do teste que o confere): os commits já existem e o histórico não é reescrito. O red dos testes do arquivo real veio das mutações CLI-CHECK-02 a 09.
- `missingParts` por subsequência crescente mais longa: dá mensagem mais precisa que uma conferência mais simples, e a spec pede acusar parte ausente ou fora de ordem.
- `.balcao/ports.json`, `.balcao/uploads` e `.balcao/processes.json` citados no README sem serem versionados, contra a letra de REPO-PATHS-01 ("cada caminho é versionado"): a spec manda citar `.balcao/ports.json` e `.balcao/uploads` na decisão de isolamento, e são estado de execução da cópia, ignorado pelo Git, e não arquivos do repositório. As duas avaliações os excluíram de "caminho citado" pela definição do contrato ("arquivo ou pasta do repositório"). Não muda o resultado; fica no PR para o humano decidir se a spec ou o contrato devem ser ajustados pela `spec-writer`.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
| 1 | Ciclo 0, `evaluator` | Criou a pasta das capturas com o horário local rotulado como UTC (`14-30-00Z`) e a renomeou para o run-id em UTC antes de escrever o relatório | Nenhuma | — |
| 2 | Revisão, `fix-runner` | O teste novo de `GIT_*` (`e34cbf8`) lia o `README.md` real: falhava junto com qualquer mutação do README (um teste a mais nas mutações CLI-CHECK-04 e 06). Corrigido num commit seguinte, com texto montado no próprio teste | Nenhuma no harness; a correção é do teste | `6f7829c` |
