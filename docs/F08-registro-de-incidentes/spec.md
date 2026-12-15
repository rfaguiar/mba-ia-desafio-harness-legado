# Spec: Registro de incidentes

Complexidade: `simple`. A feature cria um documento, um módulo de conferência com teste e uma linha no índice para agentes. Ela não mexe na API HTTP nem no schema do banco, por isso as seções `API Contracts` e `Data Model` foram omitidas.

## Technical Overview

**What:** o arquivo `docs/incidentes.md` registra erros reais de agentes cometidos durante o trabalho nas features F01 a F07. Cada entrada diz o que aconteceu, qual mudança no harness impede a repetição e o hash do commit dessa mudança. O registro sai com quatro entradas, tiradas dos diários das features, e o formato fica pronto para receber outras. Um teste rodado por `npm test` confere o formato e o histórico: pelo menos três entradas, os campos preenchidos, um hash que é commit do histórico e um commit que mexe na parte do harness que a entrada declara. O `AGENTS.md` ganha uma linha com o caminho do registro.

**Why:** o repositório não tem registro de incidentes, então um erro corrigido pode voltar na sessão seguinte sem deixar rastro (PRD, seção 2, "O erro do agente não deixa lição"). Os erros já foram anotados: cada `docs/F<ID>-<nome>/implementation-progress.md` das F01 a F07 tem uma tabela "Erros de agente", com a coluna "Mudança no harness" e o hash, quando há. Falta reunir num lugar só os erros cuja mudança está no histórico e conferir esses hashes.

**Scope**

**Entrada:**
- F06: os commits que criam e mudam `.githooks/pre-commit` e `scripts/lib/git-hooks.mjs` (`docs/F06-hook-de-commit/spec.md:23`). A entrada INC-03 cita `7dcd7f7`.
- F07: os commits que mudam a documentação para agentes, com mensagens `docs(F07): ...` e `test(F07): ...` (`docs/F07-documentacao-para-agentes/spec.md:32`). A entrada INC-02 cita `aaea9c5`.
- Os commits de scripts (F01, F02, F07) e de gates (F03, F05), que já estão na `main`. As entradas INC-01 e INC-04 citam `acd1341` e `3e743a7`.
- A seção "Erros de agente" dos diários das F01 a F07, que é a anotação de cada erro quando ele aconteceu.

**Included:**
- `docs/incidentes.md`, com a explicação do formato e quatro entradas.
- Módulo e teste em `scripts/lib/` que conferem o registro e o histórico do Git, rodados por `npm test`.
- Uma linha na tabela "Onde está o detalhe" do `AGENTS.md`, com o caminho do registro.

**Saída:**
- O registro de incidentes e o caminho dele, `docs/incidentes.md`, para a F09 pôr o link no README.

**Fica para outra feature:**

| O quê | Feature |
|---|---|
| O link para `docs/incidentes.md` no README | F09 |

**Fora desta feature, por decisão da entrevista:** a F08 não faz mudança nova no harness. Os erros que se repetiram sem mudança, como encerrar processo pelo nome (F01, erros 3 e 8; F02, erro 3; F05, erro 4), continuam só nos diários. Quem fizer essa mudança depois acrescenta uma entrada no mesmo formato.

## Architecture Impact

Componentes afetados: um documento novo em `docs/`, um módulo novo em `scripts/lib/` com o seu teste, e o `AGENTS.md`. Nada muda em `api/`, `web/`, `gates/`, `blackbox/`, `kit-gates/`, `.githooks/` nem nos diários das features.

```mermaid
graph TD
    D["docs/F*/implementation-progress.md: Erros de agente"] -->|"erro anotado"| R["docs/incidentes.md"]
    R -->|"Commit"| H["Histórico do Git"]
    A["AGENTS.md: Onde está o detalhe"] --> R
    T["npm test: scripts/lib/incidents.test.mjs"] --> R
    T -->|"git rev-parse, merge-base, diff-tree"| H
    F09["F09: README"] -. "link" .-> R
```

## Technical Decisions

### Decisão em aberto do PRD

| ID | Chosen Approach | Motivo | Alternative Considered | Trade-off |
|---|---|---|---|---|
| DA-17 | `docs/incidentes.md`, com uma seção por entrada. O título é `## INC-NN <resumo>`, seguido de uma lista com campos rotulados. Os campos do PRD são `O que aconteceu`, `Mudança no harness` e `Commit`. O formato acrescenta `Agente e etapa`, `Anotado em` e `Parte do harness` | Escolha do responsável pelo projeto. É o caminho que o enunciado dá como exemplo. A seção lê bem com texto longo, e o rótulo permite conferir por script | Tabela com uma linha por entrada, igual à dos diários, que fica difícil de ler quando o texto é longo; outro caminho, como `docs/agent-guides/incidentes.md`, que foge do exemplo do enunciado | O arquivo fica mais longo que uma tabela |

### Decisões da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Entradas | Quatro erros dos diários, cujo commit de mudança no harness já está na `main`. Cada um cobre uma parte do harness: gate, documentação, hook e script (tabela em "Entradas do registro") | Só três, o mínimo do PRD; outros erros com commit, como F02 erro 2 (`3c37e6d`) ou F01 erro 5 (`3e4736e`) | As quatro partes ficam representadas, e a INT-09 tem um caso de hook e um de documentação |
| Mudança nova no harness | Nenhuma. A F08 só registra | Fazer a regra de não encerrar processo pelo nome, ou todas as regras para erros repetidos, e registrar cada uma | Os erros repetidos sem mudança continuam sem lição registrada até alguém mudar o harness |
| Conferência | Módulo `scripts/lib/incidents.mjs` e teste `scripts/lib/incidents.test.mjs`, rodados por `npm test`. Cada entrada declara a `Parte do harness`, e o teste exige que o commit mexa em pelo menos um caminho dessa parte | Só conferência manual com `git show --stat`; teste sem o campo `Parte do harness` | O teste lê o histórico do Git, então falha em clone raso. O hook não roda `npm test` |
| Índice | Uma linha na tabela "Onde está o detalhe" do `AGENTS.md`, que passa de 59 para 60 linhas | Não mexer no `AGENTS.md`, deixando o registro acessível só pelo README da F09 | O índice fica no limite exato de 60 linhas. A próxima linha exige tirar outra |

### Decisões locais

| Decision | Chosen Approach | Motivo |
|---|---|---|
| Caminhos de cada parte do harness | `script`: `scripts/`, `package.json` da raiz e `docker-compose.yml`. `gate`: `gates/`. `hook`: `.githooks/` e `scripts/lib/git-hooks.mjs`. `documentação`: `AGENTS.md`, `CLAUDE.md`, `docs/agent-guides/`, `gates/README.md` e `gates/exemplos/README.md`. O harness é a união dos quatro conjuntos | O PRD lista "scripts, configuração de gates, hooks ou documentação para agentes" (F08-AC03). Os caminhos de hook vêm da spec da F06 (`docs/F06-hook-de-commit/spec.md:23`). Os de documentação vêm do que a F05 e a F07 criaram. `docs/F*/`, `docs/PRD.md`, `docs/prd_progress.json`, `api/`, `web/`, `blackbox/` e `.github/` não são harness |
| Hash | Abreviado, com 7 a 40 caracteres hexadecimais, entre crases, um por entrada | É a forma dos diários e da saída de `git log --oneline`. `git show --stat` aceita o hash abreviado. O teste exige que ele resolva para um único commit |
| "Existe no histórico" | O hash resolve para um commit (`git rev-parse --verify --quiet <hash>^{commit}`), e esse commit é ancestral de `HEAD` (`git merge-base --is-ancestor`) | Um commit de outra branch ou perdido num rebase existe no banco de objetos, mas não no histórico da revisão verificada |
| Arquivos do commit | `git diff-tree --no-commit-id --name-only -r <hash>`, com caminho completo | `git show --stat` encurta caminho longo com `...`. O teste precisa do caminho inteiro para saber a parte |
| Commit de merge | Recusado como hash de entrada | O `diff-tree` sem opção não lista arquivos de merge. A mudança é o commit que a fez, e não o merge que a trouxe |
| Ordem das entradas | Pela data do primeiro erro relatado, numeradas `INC-01`, `INC-02` e assim por diante | O registro conta o que o harness aprendeu, na ordem em que aprendeu |
| Mensagens de commit | `test(F08): ...` para o módulo e o teste, `docs(F08): ...` para o registro e o índice | Segue o padrão das F06 e F07, que permite achar os commits de cada feature |

## Component Overview

**Documentação:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `docs/incidentes.md` | New | Registro de incidentes | Explicar o formato e como acrescentar uma entrada. Guardar as quatro entradas |
| `AGENTS.md` | Modified | Índice para agentes | Uma linha nova na tabela "Onde está o detalhe": assunto "Erros de agente e a mudança que impede a repetição", caminho `docs/incidentes.md` |

**Conferência:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `scripts/lib/incidents.mjs` | New | Leitura e conferência do registro | Separar as entradas de um texto Markdown. Apontar campo ausente ou vazio, parte desconhecida e hash fora do formato. Conferir cada hash contra um repositório Git |
| `scripts/lib/incidents.test.mjs` | New | Testes | Ver `Testing Strategy` |

Nenhum arquivo é removido. Os diários das features não mudam.

### Detalhe dos componentes

**`docs/incidentes.md`**, nesta ordem:
1. Título `# Registro de incidentes`.
2. Um parágrafo curto: cada entrada é um erro real de um agente, anotado no diário da feature quando aconteceu, com a mudança no harness que impede a repetição e o hash do commit dela. Para conferir, rode `git show --stat <hash>`, em que \<hash\> é o valor do campo `Commit`.
3. Como acrescentar uma entrada: primeiro o commit da mudança no harness, depois a entrada num commit posterior, sem reescrever o histórico. Os campos e os valores de `Parte do harness` (`script`, `gate`, `hook`, `documentação`), com os caminhos de cada parte.
4. As entradas, cada uma assim:

```markdown
## INC-01 <resumo em uma linha>

- **Agente e etapa:** Claude Code, <papel>, <coluna "Quando" do diário>
- **Anotado em:** `docs/F<ID>-<nome>/implementation-progress.md`, erro <n>
- **O que aconteceu:** <texto>
- **Mudança no harness:** <texto>
- **Parte do harness:** <script | gate | hook | documentação>
- **Commit:** `<hash>`
```

`Anotado em` pode citar mais de um diário, separados por `;`. O texto de `O que aconteceu` parte da coluna "O que aconteceu" do diário, sem acrescentar fato que não esteja nele. O texto de `Mudança no harness` descreve o que o commit mudou, conferido no próprio commit.

**Entradas do registro**, escolhidas na entrevista:

| ID | Erro anotado | Parte | Commit | O que o commit mexe |
|---|---|---|---|---|
| INC-01 | F03, erro 2 (ciclo 0): a G2 foi entregue sem considerar que o ESLint aplica sozinho um arquivo de supressões, que esconderia violação de lint | `gate` | `acd1341` | `gates/config/eslint-suppressions.json`, `gates/lib/lint.mjs`, `gates/test/lint.test.mjs`: os gates apontam `--suppressions-location` para um arquivo vazio próprio, com teste |
| INC-02 | F02, erro 8 (ciclo 1): o `npm install` que o `CLAUDE.md` mandava rodar reescreveu os dois lockfiles. F04, erro 9 (correção do `code-review`): o agente procurou `api/src/app.ts`, que não existe, porque o `CLAUDE.md` citava só `app.ts` | `documentação` | `aaea9c5` | `CLAUDE.md`: todo o conteúdo antigo, inclusive "Sempre rode `npm install`" e "registre a rota nova no `app.ts`", sai, e o arquivo passa a indicar o `AGENTS.md` |
| INC-03 | F04, erro 3 (ciclo 0, fase 2): o agente deixou de exportar `TriageStatus` com o front ainda importando o tipo. Só foi barrado porque ele rodou os gates à mão antes do commit | `hook` | `7dcd7f7` | `.githooks/pre-commit`: roda `npm run gates` antes de cada commit e bloqueia a falha, sem depender de o agente lembrar |
| INC-04 | F07, erro 2 (step 5): o índice citava `API_URL=<API> npm test --prefix blackbox` sem conferir que a subida instalava `blackbox/`. Numa cópia recém-subida, deu `vitest: not found` | `script` | `3e743a7` | `scripts/up.mjs`, `scripts/lib/copy-config.mjs`: a subida passou a instalar `blackbox/` pelo lockfile |

Todos os quatro hashes são ancestrais da `main` em `125efa2`. Cada commit é posterior ao erro que a entrada relata.

**`scripts/lib/incidents.mjs`**
- **Entradas:** cada seção cujo título começa por `## INC-`. Os campos são os itens de lista `- **<rótulo>:** <valor>` até o próximo título `##`.
- **Problemas de formato:** campo obrigatório ausente ou vazio (os seis rótulos); `Parte do harness` fora dos quatro valores; `Commit` sem exatamente um hash entre crases, com 7 a 40 caracteres hexadecimais; ID repetido; menos de três entradas; caminho de `Anotado em` que não existe no repositório.
- **Problemas de histórico:** repositório raso; hash que não resolve para um único commit; commit que não é ancestral de `HEAD`; commit de merge; commit que não mexe em nenhum caminho da parte declarada.
- **Partes do harness:** a tabela de caminhos de "Decisões locais", exportada como constante.
- As funções recebem o texto e a raiz do repositório, para os testes usarem textos e repositórios de exemplo. Cada problema vira uma linha que começa pelo ID da entrada, ou por `registro` quando é do arquivo inteiro.

## Business Rules

- O registro tem pelo menos três entradas, cada uma sobre um erro real de um agente usado no trabalho, anotado no diário de uma feature.
- Cada entrada diz o que aconteceu, qual mudança no harness impede a repetição e o hash do commit dessa mudança.
- O hash é de um commit que existe no histórico de `HEAD` e mexe no harness: scripts, configuração de gates, hooks ou documentação para agentes.
- Uma entrada de `hook` aponta para um commit que mexe no hook. Uma entrada de `documentação` aponta para um commit que mexe na documentação para agentes.
- A entrada é escrita num commit posterior ao da mudança, e nenhum commit é reescrito.
- A entrada não inventa erro: o que ela relata está no diário citado em `Anotado em`.

## UX Flows

1. Um agente erra durante o trabalho, e o erro é anotado na tabela "Erros de agente" do diário da feature.
2. A pessoa ou o agente muda o harness para que o erro não se repita e faz o commit dessa mudança.
3. A entrada é escrita em `docs/incidentes.md`, num commit posterior, com o que aconteceu, a mudança e o hash.
4. O avaliador roda `git show --stat <hash>` e vê um commit que mexe no harness.
5. Um agente que abre o `AGENTS.md` encontra o caminho do registro na tabela de detalhe.

## Error Handling

O PRD não tem bloco de `Error Handling` para esta feature. Os casos abaixo decorrem das `Capabilities` e das decisões da entrevista:

| Caso | Comportamento |
|---|---|
| Registro com menos de três entradas | `npm test` falha e cita a contagem |
| Entrada sem um dos campos, ou com campo vazio | `npm test` falha e cita o ID e o rótulo |
| `Parte do harness` fora de `script`, `gate`, `hook` e `documentação` | `npm test` falha e cita o ID e o valor |
| `Commit` sem hash entre crases, com mais de um hash ou com hash fora do formato | `npm test` falha e cita o ID |
| Hash que não resolve para um único commit | `npm test` falha e cita o ID e o hash |
| Commit que não é ancestral de `HEAD` | `npm test` falha e cita o ID e o hash |
| Commit de merge | `npm test` falha e cita o ID e o hash |
| Commit que não mexe em nenhum caminho da parte declarada, como uma entrada de `hook` que aponta para um commit só de `gates/` | `npm test` falha, cita o ID e a parte e lista os arquivos do commit |
| `Anotado em` com caminho que não existe | `npm test` falha e cita o ID e o caminho |
| Clone raso, sem o histórico | `npm test` falha e diz que a conferência do registro precisa do histórico completo do Git |

## Assumptions

- **PT-01** Os PRs entram na `main` por merge commit, e não por squash nem rebase. Assim, o hash de um commit feito numa branch de feature continua no histórico da `main`. Conferido nos merges `#1` a `#10`.
- **PT-02** Os agentes usados no trabalho são sessões do Claude Code nos papéis de implementador (`implement-feature`), corretor (`fix-runner`), avaliador (`evaluator`) e coordenador. O campo `Agente e etapa` cita o papel e a coluna "Quando" do diário. Quando o diário não diz o papel, vale a regra das skills: ciclo 0 é o implementador, ciclo 1 em diante é o corretor, e "Avaliação" é o avaliador.
- **PT-03** A INC-03 registra um erro que não chegou ao histórico, porque o agente rodou os gates à mão. O hook impede a repetição ao tirar a dependência de o agente lembrar. O texto da entrada diz isso.
- **PT-04** Os diários das features não mudam. As colunas "Mudança no harness" que dizem "Nenhuma ainda" (F02, erro 8; F04, erros 3 e 9) continuam como estão, e o registro é que liga o erro à mudança feita depois.
- **PT-05** O CI (`.github/workflows/gates-main.yml`) faz checkout raso e não roda `npm test`, então o teste do registro não roda lá. O PRD deixa CI fora do escopo.
- **PT-06** O teste roda o Git com o auxiliar `scripts/lib/test-git.mjs`, sem as variáveis `GIT_*` nem a configuração global, como os testes da F06.

**Observado:**
- `AGENTS.md` tem 59 linhas, e a tabela "Onde está o detalhe" tem nove linhas de conteúdo.
- `npm test` na raiz roda `node --test "scripts/**/*.test.mjs"` (`package.json`).
- `git show --stat` de `acd1341`, `aaea9c5`, `7dcd7f7` e `3e743a7` lista arquivos em `gates/`, `CLAUDE.md`, `.githooks/` e `scripts/`, nessa ordem.
- O `CLAUDE.md` anterior a `aaea9c5` tem "Sempre rode `npm install`" (linhas 37 e 100) e "registre a rota nova no `app.ts`" (linha 52).
- Os quatro hashes são ancestrais de `main` (`git merge-base --is-ancestor`).
- O repositório local não é raso (`git rev-parse --is-shallow-repository` dá `false`).

**Não verificado:**
- que `npm test` e `npm run gates` passam nesta revisão, o que exige executar com as dependências instaladas;
- que a linha nova deixa o `AGENTS.md` com 60 linhas, o que só se confere depois de escrita.

## Testing Strategy

Os testes seguem o padrão de `scripts/`: `node --test`, rodados por `npm test` na raiz, sem dependências. Os casos de histórico usam repositórios temporários criados com `scripts/lib/test-git.mjs`.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `scripts/lib/incidents.test.mjs` | Unit e conferência do repositório | Leitura de textos de exemplo, histórico de repositórios temporários e o arquivo real `docs/incidentes.md` com o histórico real | Cada regra de leitura e cada caso de `Error Handling` |

| Test Function | Assertions |
|---|---|
| `separa as entradas pelo título INC` | Um texto com três seções `## INC-` e uma seção comum dá três entradas, com os seis campos de cada uma |
| `acusa campo ausente ou vazio` | Entrada sem `Commit` e entrada com `O que aconteceu` vazio, cada uma citada com o ID e o rótulo |
| `acusa parte desconhecida` | `Parte do harness: banco` é acusada |
| `acusa hash fora do formato` | Sem crases, com seis caracteres, com dois hashes e com letra fora de hexadecimal |
| `acusa registro com menos de três entradas` | Duas entradas dão o problema `registro` |
| `acusa ID repetido` | Duas seções `INC-01` |
| `acusa caminho de Anotado em que não existe` | Um caminho inventado é acusado; o caminho de um diário real, não |
| `aceita o commit que mexe na parte declarada` | Repositório temporário com um commit em `.githooks/` e entrada `hook`: nenhum problema |
| `acusa o commit que não mexe na parte declarada` | Commit só em `gates/`, com entrada `hook`: acusa e lista `gates/...` |
| `acusa hash que não existe e commit fora do histórico` | Hash inventado; commit de outra branch que não é ancestral de `HEAD` |
| `acusa commit de merge` | Merge sem fast-forward, citado como hash |
| `acusa clone raso` | Clone com `--depth 1` de um repositório temporário: a mensagem diz que precisa do histórico completo |
| `o registro real tem pelo menos três entradas válidas` | `docs/incidentes.md` sem problema de formato |
| `cada hash do registro real mexe na parte declarada` | Histórico real, sem problema de histórico |

**Cenários no ambiente real:** rodar `git show --stat <hash>` para cada entrada, abrir o diário citado em `Anotado em` e conferir o erro relatado, e conferir no `AGENTS.md` a linha do registro e a contagem de linhas.

## PRD Traceability

| PRD block | Destino |
|---|---|
| Consumes | `Scope` (Entrada) |
| Provides | `Scope` (Saída) |
| Capabilities | `Technical Decisions`, `Component Overview` e `Business Rules` |
| Experience | `UX Flows` |
| DA-17 | `Technical Decisions` |
