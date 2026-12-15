# Spec: Hook de commit

Complexidade: `simple`. A feature cria um hook versionado, uma etapa da subida que o ativa e os testes dos dois. Ela não mexe na API HTTP, no schema do banco nem em `api/` ou `web/`, por isso as seções `API Contracts` e `Data Model` foram omitidas.

## Technical Overview

**What:** um hook `pre-commit` versionado em `.githooks/pre-commit` roda `npm run gates` antes de cada commit e bloqueia o commit quando os gates falham. `npm run up` ativa o hook com `git config core.hooksPath .githooks`, então num clone novo ele está ativo depois da subida, sem nenhum passo extra. O mesmo vale em cada worktree, que roda o hook da própria revisão.

**Why:** hoje nada impede que um commit entre no histórico com erro de tipo, de lint ou de camada. Os gates só rodam quando alguém lembra, e o CI da `main` só acusa depois do merge.

**Scope**

**Entrada:**
- F01: `npm run up`, que passa a ativar o hook.
- F03: `npm run gates`, com as verificações de tipo (G1) e de lint (G2) e a lista final.
- F04: código que passa em G1 a G10, sem o qual todo commit seria bloqueado.

**Included:**
- O hook versionado e o que ele imprime quando bloqueia ou avisa.
- A ativação pela subida, em clone e em worktree.
- Testes do hook e da ativação.

**Saída:** os commits que criam e mudam `.githooks/pre-commit` e `scripts/lib/git-hooks.mjs`, que a F08 pode citar no registro de incidentes.

**Fica para outra feature:**

| O quê | Feature |
|---|---|
| Regras G11 a G14. O hook passa a cobri-las sem mudança, porque roda o comando inteiro | F05 |
| Citar o hook no `AGENTS.md` | F07 |
| Registrar incidentes que apontam para commits do hook | F08 |
| Descrever o hook no README | F09 |

## Architecture Impact

Componentes afetados: pasta nova `.githooks/`, `scripts/up.mjs` e um módulo novo em `scripts/lib/`. Nada muda em `api/`, `web/` nem `gates/`.

```mermaid
graph TD
    U["npm run up"] --> H["scripts/lib/git-hooks.mjs"]
    H --> C["git config core.hooksPath .githooks"]
    C --> K["Config local, comum a clone e worktrees"]
    G["git commit"] --> P[".githooks/pre-commit da worktree"]
    P --> A["Aviso de mudança fora do stage"]
    P --> N["npm run gates"]
    N -->|"código 0"| OK["Commit segue"]
    N -->|"código diferente de zero"| B["Commit bloqueado"]
```

O `core.hooksPath` relativo é lido a partir da raiz da worktree em que o commit acontece. Como a configuração local é a mesma para o clone e as worktrees dele, cada worktree roda o hook da própria revisão.

## Technical Decisions

### Decisões em aberto do PRD

| ID | Chosen Approach | Motivo | Alternative Considered | Trade-off |
|---|---|---|---|---|
| DA-14 | Hook versionado em `.githooks/pre-commit`, ativado pela subida com `git config core.hooksPath .githooks` na configuração local do repositório | Nenhuma dependência nova. A configuração local vale para clone e worktrees, e o caminho relativo leva cada worktree ao hook da própria revisão | husky, que acrescenta uma dependência e faz o `npm ci` de uma parte mexer na configuração do Git; lefthook, binário por plataforma que instala em `.git/hooks`, a mesma pasta para todas as worktrees | Um `core.hooksPath` local que já exista é substituído. A subida avisa quando isso acontece |
| DA-15 | O hook roda `npm run gates`, com todas as regras | A rodada completa levou cerca de 10 segundos na avaliação da F04 (`eval-report-2026-12-14T22-56-37Z.md`, linha de base do `kit-gates/`). O commit barra o mesmo que o CI da `main` barra | Só `npm run gates -- G1 G2`, mais rápido, que deixa passar violação de camada, teste e código sem uso | Cada commit espera a rodada completa, inclusive o de documentação |

### Decisão da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| O que o hook confere | A worktree como está, sem mexer em nada. O hook avisa quando há mudança fora do stage ou arquivo não versionado | Guardar o que está fora do stage antes dos gates e devolver depois, como o lint-staged | Um arquivo não versionado com erro bloqueia o commit, e um erro que só existe na versão do stage, já corrigido na worktree, passa |

### Decisões locais

| Decision | Chosen Approach | Motivo |
|---|---|---|
| Pasta do hook | `.githooks/` na raiz | Fora de `api/`, `web/` e `gates/`, que os gates e a subida tratam como partes com dependências |
| Linguagem do hook | Shell POSIX (`#!/bin/sh`) | O Git roda o hook direto. Ele só aciona `npm run gates`, que já é Node |
| Momento da ativação | Logo depois de "Preparando a configuração", antes das dependências | Se a subida parar no meio, o hook já está ativo, e o commit é bloqueado com a indicação de rodar `npm run up` |
| Como a configuração mostra tipo e lint | O hook diz, em comentário e na mensagem que imprime, que roda todos os gates, inclusive G1 (tipos) e G2 (lint). A saída dos gates lista as regras verificadas | O PRD pede que a configuração mostre isso, e o comando sem argumento cobre as duas |

## Component Overview

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `.githooks/pre-commit` | New | Hook | Ir à raiz da worktree, avisar sobre mudança fora do stage, rodar `npm run gates` e sair com o código dele. Versionado como executável (modo `100755`) |
| `scripts/lib/git-hooks.mjs` | New | Ativação | Conferir se a cópia é um repositório Git, ler o `core.hooksPath` local, gravar `.githooks` quando for diferente e devolver o aviso que a subida imprime |
| `scripts/up.mjs` | Modified | Subida | Etapa "Ativando o hook de commit", depois de "Preparando a configuração" |
| `scripts/lib/git-hooks.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `scripts/lib/pre-commit.test.mjs` | New | Testes | Ver `Testing Strategy` |

Nenhum arquivo é removido. `scripts/down.mjs` não muda: a derrubada não desativa o hook.

### Detalhe dos componentes

**`.githooks/pre-commit`**
- Começa com um comentário que diz que o hook roda todos os gates, inclusive a verificação de tipos (G1) e o lint (G2).
- Vai à raiz com `git rev-parse --show-toplevel`, para funcionar de qualquer pasta.
- Quando `git diff --quiet` falha, ou quando há arquivo não versionado e não ignorado, imprime antes dos gates um aviso de que eles conferem a worktree inteira, e não só o stage.
- Roda `npm run gates`. A saída dos gates aparece no terminal do commit.
- Com código diferente de zero, imprime "Commit bloqueado: os gates falharam. Corrija o que a lista aponta e tente de novo." e sai com 1. Com código 0, sai com 0.
- Não muda nenhum arquivo, nem o stage.

**`scripts/lib/git-hooks.mjs`**
- Fora de um repositório Git, como numa cópia baixada sem histórico, não faz nada e devolve um aviso de que o hook não foi ativado.
- Lê só a configuração local (`git config --local`). Um valor global ou de sistema não é alterado: o local tem precedência.
- Com o valor local igual a `.githooks`, não grava nada. Com outro valor, grava `.githooks` e devolve um aviso com o valor substituído.
- Recebe a raiz da cópia e a função que roda comandos, para os testes usarem um repositório temporário.

## Business Rules

- O hook bloqueia o commit sempre que `npm run gates` termina com código diferente de zero, inclusive quando o comando não consegue rodar, como sem dependências instaladas.
- O commit bloqueado não entra no histórico, e o stage fica como estava.
- A subida pode ser repetida: a ativação não grava nada quando o hook já está ativo.
- Cada worktree roda o `.githooks/pre-commit` da própria revisão.

## UX Flows

1. O agente prepara a alteração e roda `git commit`.
2. O hook avisa, se houver, que há mudança fora do stage, e roda os gates.
3. Se algum gate falha, a saída termina com a lista e a mensagem de bloqueio, e o commit não existe.
4. Se os gates passam, o commit segue.

## Error Handling

O PRD não tem bloco de `Error Handling` para esta feature. Os casos abaixo decorrem das `Capabilities` ou são premissas técnicas:

| Caso | Comportamento |
|---|---|
| Gates falham | Commit bloqueado, com a lista e a mensagem de bloqueio |
| Dependências não instaladas, como numa worktree antes da subida | Os gates param pedindo `npm run up`, e o commit é bloqueado |
| `npm` não está no `PATH` do processo que faz o commit | O hook não consegue rodar os gates e bloqueia o commit |
| Mudança fora do stage ou arquivo não versionado | Aviso antes dos gates. O resultado vale para a worktree inteira |
| Outro `core.hooksPath` local configurado | A subida grava `.githooks` e avisa o valor substituído |
| Cópia sem repositório Git | A subida segue e avisa que o hook não foi ativado |

## Assumptions

- **PT-01** Git a partir da 2.9, que lê `core.hooksPath`. A máquina de desenvolvimento usa a 2.47.3.
- **PT-02** O hook não impede `git commit --no-verify`. Desligar o hook é escolha de quem faz o commit, e as regras dos agentes já proíbem.
- **PT-03** Uma worktree de uma revisão anterior à F06 não tem `.githooks/pre-commit`, e nela o Git não roda hook nenhum.
- **PT-04** O hook roda só em `git commit`. Merge, rebase e cherry-pick seguem a configuração padrão do Git para hooks.
- **PT-05** Com a F05 integrada, o hook passa a cobrir G11 a G14 sem mudança, porque roda o comando inteiro.

**Observado:** nenhum `core.hooksPath` está configurado e `.git/hooks/` só tem os exemplos do Git. Os gates não chamam o Git, então as variáveis que o Git define durante o hook não os afetam. A subida já tem as etapas "Conferindo a máquina", "Preparando a configuração" e "Conferindo as dependências" (`scripts/up.mjs`).

**Não verificado:** o tempo dos gates nesta cópia, que não tem as dependências instaladas, e o comportamento no macOS.

## Testing Strategy

Os testes seguem o padrão de `scripts/`: `node --test`, rodados por `npm test`, cada um com um repositório Git em pasta temporária.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `scripts/lib/git-hooks.test.mjs` | Integration | Ativação | Repositório, worktree, valor anterior e cópia sem Git |
| `scripts/lib/pre-commit.test.mjs` | Integration | Hook | Bloqueio, passagem e aviso, com um comando de gates falso no `package.json` do repositório temporário |

| Test Function | File | Assertions |
|---|---|---|
| `ativa o hook num repositório sem configuração` | `git-hooks.test.mjs` | `core.hooksPath` local igual a `.githooks` |
| `não grava nada quando o hook já está ativo` | `git-hooks.test.mjs` | Nenhum aviso |
| `substitui outro valor e avisa` | `git-hooks.test.mjs` | Valor novo e aviso com o antigo |
| `vale para a worktree criada depois` | `git-hooks.test.mjs` | O Git da worktree aponta para o hook dela |
| `segue sem Git e avisa` | `git-hooks.test.mjs` | Nenhum erro e o aviso |
| `bloqueia o commit quando os gates falham` | `pre-commit.test.mjs` | `git commit` falha, o histórico não muda, o stage continua |
| `deixa o commit seguir quando os gates passam` | `pre-commit.test.mjs` | Commit novo no histórico |
| `avisa sobre mudança fora do stage` | `pre-commit.test.mjs` | Aviso na saída |
| `roda a partir de uma subpasta` | `pre-commit.test.mjs` | Os gates rodam na raiz |

**Cenários no ambiente real:** num clone novo, rodar só `npm run up` e tentar os commits do contrato; repetir numa worktree depois da subida nela.

## PRD Traceability

| PRD block | Destino |
|---|---|
| Consumes | `Scope` (Entrada) |
| Provides | `Scope` (Saída) |
| Capabilities | `Technical Decisions`, `Component Overview` e `Business Rules` |
| Experience | `UX Flows` |
| DA-14 e DA-15 | `Technical Decisions` |
