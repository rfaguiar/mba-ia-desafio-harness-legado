# Diário: F03 Comando de gates e invariantes G1 a G10

## Execução 2026-12-12T23-58-29Z (wave 2)

**Paralelo ou serial:** serial, F03 antes da F02. A F03 é Foundation (seção 8 do PRD), e as duas features alteram `scripts/up.mjs` e `scripts/lib/copy-config.mjs` (PT-08 da spec). A F02 só começa com o PR da F03 revisado e a cópia dela derrubada.

**Base:** `origin/main` em `a55462c`. Branch `feature/F03-comando-de-gates-e-invariantes-g1-a-g10`, em worktree própria.

**Conferido:** WSL2 com o repositório em `/home`; Node 24.24.0; Docker 29.7.2 em execução; `gh` autenticado; push do `origin` apontando para o fork. A F01 está `done` em `origin/main`. Não havia branch, worktree nem PR da F03.

**Orçamento:** três ciclos de correção.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|
| 0 | `implement-feature` | 5 de 5 fases; `npm test` 51/51, API 33/33, gates 31/31, kit 19/19 `barrada`, 27 itens plantados | `79f253a` a `561e4f4` |
| 0 | `evaluator` | `fail`: 30 de 30 itens do contrato; 8 plantios próprios do avaliador escaparam (F03-AC06 e AC08). 8 de 10 critérios | `eval-report-2026-12-13T00-31-31Z.md`, sobre `31bb2e8` |
| 1 | `fix-runner` | Os 8 achados corrigidos; gates 47/47, kit 19/19 `barrada`; as 53 linhas do legado não mudaram | `4e048d6` a `3a5c1e5` |
| 1 | `evaluator` | `fail`: 30 de 30 itens do contrato e os 8 casos anteriores; 2 plantios novos escaparam (apelido de caminho do front na G8 e na G9). 8 de 10 critérios | `eval-report-2026-12-13T01-06-23Z.md`, sobre `079c0c0` |
| 2 | `fix-runner` | Os 2 achados e 2 falsos positivos corrigidos; gates 54/54, kit 19/19 `barrada`; as 53 linhas do legado não mudaram | `cf807cf` e `05f9422` |
| 2 | `evaluator` | `fail`: 30 de 30 itens do contrato e os 10 casos anteriores; 2 plantios novos na G10 falharam (snapshot acusado; export sem uso em arquivo de entrada passa). 8 de 10 critérios | `eval-report-2026-12-13T02-04-14Z.md`, sobre `18244dc` |
| 3 | `fix-runner` | Os 2 achados e uma varredura das formas irmãs; gates 61/61, kit 19/19 `barrada`; as 53 linhas do legado não mudaram | `0c66a37` a `0baa305` |
| 3 | `evaluator` | `fail`: 30 de 30 itens do contrato e os 12 casos anteriores; 1 plantio novo falhou (`EVAL-AC06-13`). 9 de 10 critérios | `eval-report-2026-12-13T03-23-00Z.md`, sobre `1d9a14c` |
| - | Merge de `origin/main` (F02) | Um conflito, em `scripts/lib/copy-config.mjs`; a lista do legado foi de 53 para 50 linhas, porque a F02 tirou três leituras de ambiente do front | `820aede` |
| 4 | `fix-runner` (autorizado) | `EVAL-AC06-13` corrigido; gates 66/66, kit 19/19 `barrada`; 34 dependências plantadas, todas acusadas | `3569884` e `36366dc` |
| 4 | `evaluator` | `fail`: 30 de 30 itens do contrato e os 13 casos anteriores; 1 plantio novo falhou (`EVAL-AC06-14`). 9 de 10 critérios | `eval-report-2026-12-13T10-09-32Z.md`, sobre `a677d77` |
| 5 | `fix-runner` (autorizado) | `EVAL-AC06-14` e caminho emendado corrigidos; gates 68/68, kit 19/19 `barrada` | `3d1e3b8` e `4d8a7fd` |
| 5 | `evaluator` | `fail`: 30 de 30 itens do contrato e os 14 casos anteriores; 1 plantio novo falhou (`EVAL-AC06-15`). 8 de 10 critérios | `eval-report-2026-12-14T00-48-03Z.md`, sobre `57a4d04` |
| 6 | `fix-runner` (autorizado) | `EVAL-AC06-15`, demais tolerâncias do Knip e `export *` sem uso corrigidos; gates 78/78, kit 19/19 `barrada` | `4c32360`, `f30cee7` e `fd8bcdd` |
| 6 | `evaluator` | `fail`: 30 de 30 itens do contrato e os 15 casos anteriores; 1 plantio novo falhou (`EVAL-AC06-16`). 8 de 10 critérios. Com o legado corrigido num clone, `npm run gates` sai com 0 | `eval-report-2026-12-14T01-36-45Z.md`, sobre `8887017` |
| 7 | `fix-runner` (autorizado) | `EVAL-AC06-16` corrigido: o TypeScript diz quais nomes de um módulo são lidos; gates 91/91, kit 19/19 `barrada` | `b4410b9` |
| 7 | `evaluator` | `clean`: 30 de 30 itens, 10 de 10 critérios, os 16 casos anteriores, 162 plantios novos acusados e 51 casos legítimos aceitos. Com o legado corrigido num clone, `npm run gates` sai com 0 | `eval-report-2026-12-14T03-16-17Z.md`, sobre `af64837` |
| Revisão | `code-review` e correção | 6 bugs corrigidos e spec atualizada; gates 100/100, kit 19/19 `barrada`, 52 linhas no legado | `dfc614e` a `ffe0432` |
| Revisão | `evaluator` | `fail`: 30 de 30 itens, os 16 casos anteriores e os 6 achados do `code-review`; 1 plantio novo falhou (`EVAL-AC06-17`, teste que nunca termina não aparece com o arquivo). 9 de 10 critérios | `eval-report-2026-12-14T12-26-37Z.md`, sobre `e926125` |
| 8 | `fix-runner` (autorizado) | `EVAL-AC06-17` corrigido; gates 107/107, kit 19/19 `barrada`; teste travado acusado em cerca de 63 s, antes 301 s | `6c72294` e `a2982e2` |
| 8 | `evaluator` | `clean`: 30 de 30 itens, 10 de 10 critérios, os 17 casos anteriores e os 6 achados do `code-review`. Com o legado corrigido num clone, `npm run gates` sai com 0 | `eval-report-2026-12-14T12-54-13Z.md`, sobre `965be12` |
| PR #5 | 1ª revisão do Copilot e correção | 6 comentários, todos procedentes e corrigidos, mais o limite da G4 com a pasta em constante; gates 118/118, kit 19/19 `barrada`, 52 linhas no legado | `3fdf61c` a `c463594` |
| PR #5 | `evaluator` | `clean`: 30 de 30 itens, 10 de 10 critérios, os 17 casos anteriores, os 6 achados do `code-review` e os 6 do Copilot. Observações sem reprovação no relatório | `eval-report-2026-12-14T15-28-36Z.md`, sobre `0313895` |
| PR #5 | 2ª revisão do Copilot e correção | 4 comentários, todos procedentes e corrigidos, mais o glob com crase; kit 19/19 `barrada`, 52 linhas no legado | `8d188e8` a `cbe9aeb` |
| PR #5 | `evaluator` | `fail`: 30 de 30 itens e todos os casos anteriores; 1 plantio novo falhou (`EVAL-AC06-18`, apelido do Vite para um pacote proibido, com o `tsconfig` apontando para um arquivo). 9 de 10 critérios. Não é regressão: `0313895` dava o mesmo | `eval-report-2026-12-14T16-52-29Z.md`, sobre `910faea` |
| 9 | `fix-runner` (autorizado) | `EVAL-AC06-18` corrigido; sondagem de 256 combinações de apelido por regra e alvo; gates 146/146, kit 19/19 `barrada` | `0a39ff2`, `d283a54` e `8efc695` |
| 9 | `evaluator` | `clean`: 30 de 30 itens, 10 de 10 critérios, os 18 casos anteriores, os achados do `code-review` e das duas revisões do Copilot. Com o legado corrigido num clone, `npm run gates` sai com 0 | `eval-report-2026-12-14T18-17-00Z.md`, sobre `b0b5498` |
| PR #5 | 3ª e última revisão do Copilot e correção | 5 comentários, todos procedentes e corrigidos; gates 158/158, kit 19/19 `barrada`, 52 linhas no legado | `bd7f1f8` a `3b9f043` |
| PR #5 | `evaluator` | `clean`: 30 de 30 itens, 10 de 10 critérios, todos os casos anteriores e 185 plantios novos. Fica uma observação: um `extends` inexistente em `gates/config/tsconfig.api-tools.json` não é acusado pela G1 | `eval-report-2026-12-14T19-12-28Z.md`, sobre `832adea` |

### Desvios e premissas (implementação)

- Dois arquivos fora do `Component Overview`: `gates/lib/sources.mjs` e `gates/config/eslint-suppressions.json` (vazio, para um arquivo de supressões na raiz não esconder violação).
- Os `tsconfig` de `gates/config` guardam só as opções do compilador. A lista de arquivos vai num `tsconfig` temporário, fora do repositório, porque o `include` ignora nomes com ponto e o `.js` de mesmo nome que um `.ts`.
- `@eslint/js` 10.0.1, com versão exata, além das versões da PT-03.
- G2: parâmetro começado por `_` não é acusado.
- G6 cobre também `express-serve-static-core`, e a G4, `.prisma/client`.
- G3 usa os reporters `default` e `json`.

### Desvios e premissas (ciclo 1)

- Os limites PT-06 e PT-07 da spec foram fechados sem editar a spec, porque o PRD cobre os dois: `import.meta.glob`, `new URL` e `require` indireto geram a linha da regra de import, e arquivo sem referência que não é código, em `api/src` e `web/src`, é G10. Um `README.md` ou `.gitkeep` dentro de `src` seria acusado; só `.DS_Store` é exceção.
- G5 ficou mais estrita: entregar `process` ou `import.meta` inteiro é violação, mesmo sem ler `env`.
- Limites que restam: caminho montado por pedaços; `eval` e `new Function`; `onUnhandledError` no `vitest.config`; arquivo sem uso em `web/public` ou fora de `src` que não é código.

### Desvios e premissas (ciclo 2)

- A spec diz que as marcações `@public`, `@beta` e `@alias` são acusadas como G10. Agora elas são apagadas do que o Knip lê, e quem gera a linha é o export sem uso que escondiam. Marcação que não esconde nada deixa de gerar linha, o que evita acusar um e-mail como `x@beta.com` num comentário. A redação da spec fica desatualizada e não foi editada.
- Os gates executam os `vite*.config.*` e `vitest*.config.*` das duas partes, pelo `resolveConfig` do Vite, em processo separado, para conhecer os apelidos.
- Apelidos não seguidos: configuração com outro nome passada por `--config`, `customResolver` e plugin com `resolveId`.

### Desvios e premissas (ciclo 3)

- A G3 roda o Vitest com `--update=none`: um `toMatchSnapshot()` sem o `.snap` commitado reprova no gate, embora `npm test --prefix api` grave o arquivo e passe.
- `gates/config/knip-entry-exports.mjs` altera um método interno do Knip 6.55.0 para os plugins não esconderem export sem uso em arquivos de entrada. Falha com erro se o método sumir numa atualização.
- São descontados por convenção o export padrão de configuração, os ganchos de arquivo citado por configuração, `__mocks__` e os arquivos de `import.meta.glob`.
- `vi.mock` com fábrica para camada proibida não é acusado, porque não carrega o módulo real.
- Limites: nome de arquivo montado por concatenação é acusado; a regra de nome interpolado pode aceitar um órfão que case o padrão.

## Retomada (wave 2, depois do merge da F02)

**Autorização:** o humano fez o merge do PR #4 (`1b1df06`) e autorizou um ciclo de correção a mais (o quarto) para `EVAL-AC06-13`, como recomendado no relatório final.

**Decisões:**
- Integrar `origin/main` antes da correção, para o conflito com a F02 e o ciclo 4 passarem por uma só avaliação.
- O ciclo autorizado vale para o item reprovado. Achados do `code-review` e do Copilot seguem os limites próprios do prompt (passos 4.4 e 7).
- Se a avaliação do ciclo 4 reprovar, a feature para de novo.

### Desvios e premissas (ciclo 4)

- Só o `peer` **exigido** de um pacote em uso conta como uso. Plugins que o Knip credita sem sinal de uso agora exigem um.
- A tabela de drivers exigidos por opção é finita (schema do Prisma, `pg`, `mysql2`, `tedious`, `sqlite`, `reactCompilerPreset`, `ui: true`, `devtools`). Um driver implícito fora dela e sem citação seria acusado.
- Um `peer` opcional vale como usado se um texto do código for igual ao nome dele.
- `gates/package.json` passa a rodar no máximo dois arquivos de teste em paralelo.

## Segunda retomada: ciclos autorizados até a aprovação

Em 2026-12-13, depois da segunda parada, o usuário autorizou todos os ciclos necessários para concluir a F03 e pediu que o `ENUNCIADO.md` guiasse a solução. O limite de três ciclos do prompt deixa de valer para esta feature. Continuam valendo os demais limites: nenhum teste, gate ou contrato enfraquecido, e o merge é de um humano. Se dois ciclos seguidos reprovarem os mesmos itens sem avanço, a execução para de novo.

### Ciclo 5

- `3d1e3b8`: o resultado do Knip e o dos apelidos passam por arquivo temporário, e não pela saída padrão. Corrige `EVAL-AC06-14`. Os demais leitores não são atingidos (conferido com plantio). Arquivo novo fora do Component Overview da spec: `gates/lib/knip.mjs`.
- `4d8a7fd`: caminho emendado, constante e `require` entre parênteses passam a ser seguidos.
- Validação: raiz 78/78, API 35/35, gates 68/68, kit 19/19 `barrada`, `npm run gates` com as mesmas 50 linhas do legado.
- Limites: configuração do Vite que lança erro vira a linha da configuração do gate (previsto na spec); `process.chdir()` na configuração derruba a G10 da parte.

### Ciclo 6

- `4c32360`: export que nenhum outro arquivo usa é acusado, mesmo citado na assinatura de outro export. A lista do legado passa de 50 para 52 linhas, com `web/src/api/auth.ts` e `web/src/api/tickets.ts`, achados verdadeiros.
- `f30cee7`: arquivo que o Knip aceitava só pelo nome (`server.js`, `*.bench.ts`, `__mocks__`) e `process.chdir()` na configuração.
- `fd8bcdd`: `export *` que não leva nenhum nome usado acusa o arquivo em que está.
- Arquivos fora do Component Overview da spec: `gates/config/knip-own-file-uses.mjs`, `gates/config/knip-star-reexports.mjs`, `gates/lib/named-files.mjs`, `gates/lib/module-exports.mjs`, `gates/lib/tsconfig.mjs`.
- Limites: `*` de pacote sem tipos instalados não é acusado; um módulo cujo único uso é `{ ...m }`, `typeof m`, `import m = require()` ou `vi.importActual` tem os exports acusados mesmo em uso; as regras dependem de partes internas do Knip 6.55.0, e os gates param com erro se elas mudarem.

### Ciclo 7

- `b4410b9`: onde o Knip supunha uso (módulo devolvido por função, guardado em variável, entregue inteiro), o TypeScript segue o módulo até a leitura de cada nome. Também deixa de acusar o `import * as repo` entregue inteiro a uma função e o `vi.importActual` como único uso.
- Teste alterado: dois casos de `export-use.test.mjs` aceitavam uma `interface` sem uso porque o módulo ia inteiro para `Object.keys` ou `console.log`. Agora ela é acusada, e os casos usam exports de valor. O coordenador conferiu o diff: a regra ficou mais estrita.
- Arquivos fora do Component Overview da spec: `gates/lib/module-reads.mjs`, `gates/lib/module-demand.mjs`, `gates/config/knip-module-reads.mjs`.
- Custo: de cerca de 6,5 s e 1,5 GB para 7,7 s e 1,65 GB por execução.
- Limites: se o módulo vai inteiro para um destino sem tipo (`any`, `console.log`, genérico de pacote), todos os exports de valor contam como usados, para não gerar falso positivo. `vi.mock` não conta como uso.

### `code-review` contra `origin/main` (sobre `a239b37`)

**Standards:** 2 bugs bloqueantes (`vitest.importActual` escapa das regras de import; G10 falsa com `TMPDIR` em symlink) e 3 menores (causa da falha da configuração do Vitest descartada; worker órfão depois do tempo limite; temporários que sobram no Ctrl+C). Desvios de processo, sem reescrever o histórico: commits que juntam passos do plano (`79f253a`, `b5e65bd`, `2901812`), um commit sem verde comprovado (`0c66a37`), implementação antes do teste nos ciclos 3 e 6, `code-simplifier` sem registro em todos os commits. Cinco smells, por julgamento.

**Spec:** nenhum bloqueante. 1 defeito menor: `npm run gates -- G5` sai com 0 se o arquivo que viola a regra tem erro de sintaxe. A spec está desatualizada em relação ao código.

Os bugs e a spec são corrigidos numa rodada própria, com nova avaliação.

Resultado: os seis bugs foram corrigidos com teste (`dfc614e`, `846144e`, `0da6146`, `e25ab70`, `5fd99fb`, `9393903`), a duplicação barata foi reunida (`549e635`) e a spec passou a descrever o que existe (`ffe0432`). A spec agora declara que um parâmetro sem uso com nome iniciado por `_` é aceito na G2; o enunciado exige variável ou import. Ficam sem mudança, por julgamento: `module-reads.mjs` e `knip-compilers.mjs` concentram muita lógica, e os ajustes internos do Knip pedem revisão a cada troca de versão.

### Ciclo 8

- `a2982e2`: os gates registram cada arquivo de teste que começa e termina. Sem avanço por 60 s, o Vitest é encerrado, a G3 acusa o arquivo que travou e os que estavam na fila rodam de novo sem ele. As pastas temporárias do Vitest ficam dentro da pasta dos gates.
- `6c72294`: a fábrica de `vi.mock` passada por nome também é lida pela G4, G6 e G7.
- Arquivos novos: `gates/lib/vitest-progress.mjs` (no lugar de `unhandled-errors.mjs`) e `gates/lib/vitest-run.mjs`.
- Limites: preparo de teste com mais de 60 s precisa de `hookTimeout` maior na configuração; `vi.mock` com fábrica importada de outro arquivo não é visto.

### 1ª revisão do Copilot no PR #5 (sobre `3e5e7ca`)

| Comentário | Correção |
|---|---|
| Só o primeiro destino do apelido chegava ao grafo | `3fdf61c`: uma análise por contexto de resolução |
| `@use` e `@forward` ignorados | `e8feff1` |
| `@import` em comentário contava como uso | `49e1741` |
| Folha de estilo da API sem verificação | `03b446a` |
| `web/tipos.d.ts` sem verificação semântica | `934ee03` |
| `import.meta.glob` com `import` dispensava todos os exports | `feef951` |

Também `c463594`, que não veio do Copilot: a constante do próprio arquivo entra no caminho montado, e a pasta em constante passa a sair como G4, G6, G7 ou G8, e não só como G2. Arquivos novos: `gates/lib/styles.mjs` e `gates/lib/glob-reads.mjs`.

### 2ª revisão do Copilot no PR #5 (sobre `87d5525`)

| Comentário | Correção |
|---|---|
| `new.target.env` recebia G5 | `8d188e8` |
| Apelidos de outro comando completavam o contexto e criavam ciclo falso | `992d37a` |
| A G8 ignorava a exclusão de um `import.meta.glob` | `40a36f4` |
| Sem `gates/node_modules`, o comando quebrava sem orientar | `cbe9aeb` |

Também `9f59fb6`, do avaliador: glob com crase. A observação sobre `web/global.d.ts` não procede: o `include` do `web/tsconfig.json` só cobre `src`, e o `tsc` do projeto dá o mesmo erro.

Limite novo conhecido: se um `import.meta.glob` carrega um barril com `export * from`, os exports da origem saem como sem uso na G10.

### Ciclo 9

- `0a39ff2`: cada configuração de apelido responde na ordem em que a ferramenta a lê, com arquivo ou pacote. O `tsconfig` só responde pelo que o Vite não resolve.
- `d283a54`: a opção `base` do `import.meta.glob` é lida. Antes, um glob com `base` também escapava da G8.
- `8efc695`: o barril carregado por glob dá uso aos exports da origem. O limite declarado na 2ª revisão deixa de existir.
- A observação do avaliador sobre `!**/api/**` não procede: no `vite build`, essa exclusão não alcança a API, e o arquivo dela entra no bundle.
- Limite: `customResolver` e plugin do Vite com `resolveId` não são executados pelos gates.

### 3ª revisão do Copilot no PR #5 (sobre `1185e0f`)

| Comentário | Correção |
|---|---|
| Erro ao carregar uma ferramenta derrubava o comando antes de qualquer regra | `bd7f1f8` |
| Chave exata de `paths` perdia para padrão com curinga | `df02327` |
| O curinga `?` era cortado no glob com apelido | `4ec6ea2` |
| Classe de caracteres no glob virava texto | `1aa4b75`: gramática do Vite em `gates/lib/vite-glob.mjs` |
| Arquivo especial importado por apelido não contava como uso | `3b9f043` |

Pendência conhecida, não corrigida: se o `extends` de `gates/config/tsconfig.api-tools.json` apontar para um arquivo que não existe, o `tsc` falha sem citar arquivo, a G1 não acusa nada e o comando pode sair com 0. Contraria a spec ("qualquer falha de ferramenta impede o código 0"), mas só ocorre editando a configuração dos gates, e nenhuma violação em `src/` escapa.

É a terceira revisão, o limite do prompt. Os commits a partir de `bd7f1f8` não passam por outra revisão do Copilot.

## Segunda parada: o ciclo autorizado terminou reprovado

**Estado:** `fail`. Sem push, sem PR e sem `code-review`. Nenhum quinto ciclo foi iniciado.

**Causa:** `EVAL-AC06-14` (F03-AC06). Se `vite.config` ou `vitest.config` escrever qualquer texto na saída (um `console.log`, o `config()` do dotenv 17), o `JSON.parse` de `runKnip` em `gates/lib/unused.mjs` falha. Todas as linhas G10 da parte somem e sobra `G10 gates/config/knip.<parte>.mjs`. O código de saída continua diferente de zero.

**Correção provável:** separar a resposta do Knip por uma marca na linha, como `gates/lib/aliases.mjs` já faz.

**Para retomar:** um humano autoriza outro ciclo. Depois dele faltam: avaliação, `code-review`, PR e revisão do Copilot. A `main` já está integrada (`820aede`).

## Parada: orçamento de correção esgotado

**Estado:** `fail`. Sem push e sem PR. Branch e worktree preservadas. `code-review` não foi rodado, porque o contrato não chegou a ser aprovado.

**Causa:** os três ciclos terminaram com item reprovado. Resta `EVAL-AC06-13` (F03-AC06): uma dependência sem uso que é `peerDependency` de um pacote instalado não é acusada na G10. Exemplos: `ws` e `jsdom` em `api/`; `sass`, `less` e `esbuild` em `web/`. O Knip conta todo `peer` como usado, e `gates/lib/manifest.mjs` não cobre o caso.

**O que passa:** os 30 itens do contrato em todas as quatro avaliações, o kit com 19 de 19 `barrada` e 9 dos 10 critérios.

**Para retomar:** um humano autoriza um ciclo a mais. O ponto de partida é `gates/lib/manifest.mjs` e o relatório `eval-report-2026-12-13T03-23-00Z.md`. Depois dele faltam: avaliação, `code-review`, integração com `origin/main`, PR e revisão do Copilot.

**Achado fora do critério, a tratar na retomada:** `npm test --prefix gates` com a concorrência padrão esgota a memória numa máquina de 6 GB (load acima de 100). Com `--test-concurrency=1`, passa 61/61.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Commit |
|---|---|---|---|---|
| 1 | Ciclo 0 | A primeira versão da G1 e da G5 confiava no `include` do TypeScript: arquivos ocultos e `.js` gêmeo ficavam fora das duas regras | Testes em `gates/test/types.test.mjs` e `lint.test.mjs` com arquivo oculto, pasta oculta e `.js` gêmeo | `561e4f4` |
| 2 | Ciclo 0 | A G2 e a G5 foram entregues sem considerar que o ESLint aplica sozinho um arquivo de supressões | Teste "não aceita arquivo de supressões" e `--suppressions-location` apontando para um arquivo vazio dos gates | `acd1341` |
| 3 | Ciclo 0 | Um rascunho de `report.test.mjs` tinha um teste sem nenhuma asserção. Foi trocado antes de rodar e de commitar | Nenhuma | - |
| 4 | Ciclo 0 | Três diretórios `/tmp/balcao-gates-*` ficaram para trás na primeira rodada vermelha e foram apagados à mão | Nenhuma | - |
| 5 | Ciclo 0 | Uma edição automática deixou duas opções na mesma linha de `tsconfig.api.json`, e o commit saiu assim (`79f253a`) | Nenhuma. Formatação corrigida em `561e4f4` | - |
| 6 | Ciclo 0 | O agente só leu o guia de implementação depois dos commits e não leu o README antes de começar | Nenhuma | - |
| 7 | Avaliação do ciclo 0 | O avaliador apagou com `rm -rf` a pasta de logs `/tmp/kit-gates.*` criada pela própria execução do kit, fora do que a skill permite | Nenhuma | - |
| 8 | Ciclo 0, achado na avaliação | A implementação deixava escapar formas que o PRD cobre (marcação em qualquer comentário, `export * as`, dependência opcional e `peer`, `require` indireto, leitura de ambiente por outra via, erro fora dos testes sem o arquivo, pasta `node_modules` em `src`) | Regras e testes novos em `gates/` | `4e048d6` a `0aca0d7` |
| 9 | Ciclo 1 | As primeiras versões commitadas não filtravam `api/dist` na conferência de referências, e um comentário com `;` contornava o pré-filtro de `export * as`. Sem teste que pegasse | Nenhuma (correção sem teste novo) | `3a5c1e5` |
| 10 | Ciclo 1 | Um comando encadeado passou de 180 s com `docs/prd_progress.json` revertido; o arquivo ficou alguns minutos sem a mudança e foi devolvido | Nenhuma | - |
| 11 | Ciclo 1, achado na avaliação | O `fix-runner` seguiu os apelidos do `tsconfig` da API, mas não os do front na G9 nem em todas as formas da G8, e deu o item EVAL-AC06-03 ("apelido") como fechado | Correção e testes no ciclo 2 | `cf807cf` |
| 12 | Avaliação do ciclo 1 | O script do avaliador cortava o primeiro caractere da primeira linha da lista e produziu falhas falsas; os itens foram rodados de novo. Alguns plantios dele também tinham erro próprio | Nenhuma | - |
| 13 | Ciclo 2 | O resolvedor novo aceitava um glob vindo do `baseUrl` sem conferir se casava com algum arquivo. Pego pelo teste antes do commit | Testes com `baseUrl` junto de `resolve.alias`, caso positivo e negativo | `05f9422` |
| 14 | Ciclo 2 | Com `baseUrl`, um texto interpolado gerava G8 falso e um nome de pacote podia virar caminho inexistente. Os testes escritos não cobriam; achado na releitura | Testes negativos com texto interpolado e `baseUrl` fora da parte | `cf807cf`, `05f9422` |
| 15 | Ciclo 2 | Um experimento sobre as marcações do Knip rodou sem caso de controle e dizia que tudo era honrado. Refeito com controle antes de decidir | Nenhuma | - |
| 16 | Ciclo 2, achado na avaliação | As correções dos ciclos anteriores não cobriram as entradas que os plugins do Knip registram (export ignorado em `main.tsx` e em testes) nem os snapshots do Vitest | Correção e testes no ciclo 3 | `0c66a37`, `f3e7e64` |
| 17 | Avaliação do ciclo 2 | Um `mkdir` de pasta existente interrompeu a cadeia e o CLI-GATES-07 rodou na worktree sem o `up`; o resultado foi descartado e refeito. Logs com nomes genéricos gravados na raiz do scratchpad | Nenhuma | - |
| 18 | Ciclo 3 | Um comando `suíte \| grep \| head && git commit` devolveu 0 com 6 testes falhando, e `0c66a37` entrou sem suíte verde comprovada. As falhas eram de carga (sondagens em paralelo); a repetição passou 57/57 | Nenhuma ainda. A F06 (hook de commit) pode cobrir | - |
| 19 | Ciclo 3 | Na correção do snapshot, a implementação foi escrita antes de ver os testes falharem. Retirada, confirmado o vermelho e reaplicada | Nenhuma | - |
| 20 | Avaliação do ciclo 3 | O avaliador rodou a suíte dos gates e o kit ao mesmo tempo, contra a instrução, e saturou a máquina; o resultado foi descartado | Nenhuma. Limitar a concorrência do script de teste de `gates/` é o candidato | - |
| 21 | Avaliação do ciclo 3 | O avaliador usou `down -- --wipe` no clone, onde o contrato pedia só `down`, sem conferir antes a pasta de anexos compartilhada. A limpeza só apaga arquivo com o nome que a API grava | Nenhuma. A F02 dá uma pasta de anexos por cópia | - |
| 22 | Ciclo 4, achado na avaliação | A G10 lia a saída do Knip inteira como JSON, e um texto escrito por um arquivo de configuração apagava todos os achados da parte | O resultado passa por arquivo, com testes (ciclo 5) | `3d1e3b8` |
| 23 | Avaliação do ciclo 4 | Um plantio em lote incluiu um `console.log` em `web/vite.config.ts` e misturou os resultados da rodada; isso levou ao achado, confirmado depois isolado. Também um `tail` com opção inválida e linhas de plantio sem efeito | Nenhuma | - |
| 24 | Avaliação do ciclo 4 | O avaliador deixou o clone de 700 MB no scratchpad em `/tmp`. O coordenador apagou | Nenhuma | - |
| 25 | Ciclo 0, achado no ciclo 5 | Módulo carregado por caminho emendado, constante ou `(require)(...)` escapava de G4, G6, G7 e, em parte, G8 | Regra e testes novos em `gates/` | `4d8a7fd` |
| 26 | Ciclo 5 | Uma sondagem com recurso aberto travou e foi encerrada; sobraram 5 pastas temporárias, apagadas à mão. Isso revelou que o Knip não terminava com recurso aberto na configuração | `gates/lib/knip.mjs` e teste | `3d1e3b8` |
| 27 | Ciclo 0, achado na avaliação do ciclo 5 | A G10 confiava no Knip, que dá como usado um export citado só na assinatura de outro export do mesmo arquivo. Já ocorre em `web/src/api/auth.ts` e `tickets.ts` | Regra própria sobre o Knip e `gates/test/export-use.test.mjs` | `4c32360` |
| 28 | Avaliação do ciclo 5 | O avaliador chamou o kit com outro script ainda rodando (o kit recusou sem alterar nada), deixou um plantio ignorado pelo Git por algumas rodadas e refez dois plantios malfeitos | Nenhuma | - |
| 29 | Ciclo 6 | O teste novo tinha uma configuração sem script que a usasse, então o vermelho inicial misturava duas causas; e a correção do `chdir` foi escrita antes do teste da suíte | Nenhuma | - |
| 30 | Ciclo 0, achado na avaliação do ciclo 6 | O Knip dá todos os exports como usados quando o `import()` sai de uma função ou vai para variável já declarada, e os gates não compensavam | Regra própria e `gates/test/module-reads.test.mjs` | `b4410b9` |
| 31 | Ciclos 0 a 7, achado no `code-review` | O reconhecimento de `importActual` foi escrito em dois lugares que divergiram: `vitest.importActual` escapava de G4, G6 e G7. Sete avaliações não viram | Um só reconhecedor, em `gates/lib/vitest-loads.mjs`, com testes | `dfc614e` |
| 32 | Ciclo 0, achado no `code-review` | Uma pasta temporária sem caminho real gerava G10 falsa quando o `TMPDIR` é symlink, como no macOS | Um só auxiliar de pasta temporária, em `gates/lib/temporary.mjs`, com teste | `846144e` |
| 33 | Correção do `code-review` | Um comando errado criou um arquivo vazio em `.claude/worktrees/`, fora da worktree da feature, e travou. O agente encerrou o comando e apagou o arquivo | Nenhuma | - |
| 34 | Ciclo 7 e correção do `code-review` | Cinco pastas temporárias de um ensaio interrompido ficaram em `/tmp`, e o `code-simplifier` só rodou depois do sexto commit | Pastas: limpeza na interrupção do comando. `code-simplifier`: nenhuma | `5fd99fb` |
| 35 | Ciclo 0, achado na avaliação da revisão | No tempo limite, a G3 apontava só a configuração do Vitest, e não o teste que travou. Três avaliações listaram o laço infinito como não verificado, e ninguém o testou antes | Registro do andamento do Vitest, com testes | `a2982e2` |
| 36 | Ciclo 8 | O primeiro dos dois commits entrou sem a suíte rodada só nele. O coordenador rodou depois num clone de `6c72294`: 100/100 | Nenhuma | - |
| 37 | Avaliação do ciclo 8 | O avaliador iniciou um roteiro com outro ainda rodando no mesmo clone; descartou e refez o novo. Dois casos lentos terminaram durante a sobreposição e não foram repetidos | Nenhuma | - |
| 38 | Ciclos 0 a 8, achado pelo Copilot | Seis lacunas que nenhuma avaliação viu: destino de apelido só do build, `@use`/`@forward`, `@import` em comentário, folha de estilo na API, `.d.ts` do front fora de `src/` e `import.meta.glob` com a opção `import` | Correções com teste | `3fdf61c` a `feef951` |
| 39 | Correção da 1ª revisão do Copilot | O agente parou no limite de uso antes do relatório final. O coordenador leu o diff e rodou de novo as suítes e o kit | Nenhuma | - |
| 40 | Coordenador | Um comando sem `cd` rodou o kit na pasta principal. O kit recusou a pasta com pendências e não alterou nada | Nenhuma | - |
| 41 | Correção da 1ª revisão do Copilot | A separação dos apelidos por contexto ainda completava um contexto com os apelidos de outro, o que criava ciclo falso na G9. Achado pelo Copilot na 2ª revisão | Contextos completos por si, com testes | `992d37a` |
| 42 | Correção da 1ª revisão do Copilot | O agente rodou testes e o comando de gates junto da suíte completa, contra a regra de um processo pesado por vez | Nenhuma | - |
| 43 | Ciclo 2, achado na avaliação da 2ª revisão | A leitura de apelidos preferia um arquivo existente ao pacote que o Vite de fato carrega, e `openai` chegava ao build do front sem G7 | Cada configuração responde na sua ordem, com testes | `0a39ff2` |
| 44 | Ciclo 9 | A primeira versão dos testes juntava o import fixo e o `import()` no mesmo arquivo, e um escondia a falha do outro. Separados antes da correção | Nenhuma | - |
| 45 | Correção da 2ª revisão do Copilot, achado na 3ª | O carregamento tardio das ferramentas (`cbe9aeb`) juntou todas num só passo, e um erro na configuração de uma impedia as outras de rodar | Falha isolada por ferramenta, com testes | `bd7f1f8` |
