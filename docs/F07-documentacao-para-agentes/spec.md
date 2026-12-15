# Spec: Documentação para agentes

Complexidade: `simple`. A feature cria um índice para agentes, um documento de regras, um guia de processo e um teste que confere o índice. Ela também corrige os guias e troca o `CLAUDE.md`. Ela não mexe na API HTTP nem no schema do banco, por isso as seções `API Contracts` e `Data Model` foram omitidas.

## Technical Overview

**What:** um `AGENTS.md` na raiz, com no máximo 60 linhas, é o índice para os agentes. Ele traz os comandos de subir, derrubar, rodar os gates e testar, as contas da seed, as regras de camada por pasta e uma tabela que diz onde está cada detalhe. O `CLAUDE.md` passa a ter só uma frase e a importação `@AGENTS.md`. O detalhe fica em três lugares:
- um documento novo, `gates/README.md`, com G1 a G14 e a ferramenta de cada uma;
- os guias de `docs/agent-guides/`, corrigidos;
- um guia novo, `docs/agent-guides/processo.md`, com o que hoje está no fim do `CLAUDE.md`.

Um teste rodado por `npm test` confere o índice e o documento de regras.

**Why:** o `CLAUDE.md` de hoje ensina o que não existe ou não vale. Ele manda rodar `npm run migrate`, que não é script (`CLAUDE.md:39`), e põe rotas em `api/src/controllers/` e testes em `api/tests/` (`CLAUDE.md:51`, `:83`), pastas que não existem. Também manda `kill -9` na porta (`CLAUDE.md:42`), proíbe mudar portas (`CLAUDE.md:41`) e pede `any` (`CLAUDE.md:45`). O fim do arquivo (`CLAUDE.md:116-168`) guarda as regras de processo e aponta para guias que ainda citam `infra`, Next.js e `master` (`docs/agent-guides/implementation.md:37`, `:59`; `docs/agent-guides/parallelism.md:63`). O repositório não tem `AGENTS.md`.

**Scope**

**Entrada:**
- F01: `npm run up`, `npm run down` e `npm run down -- --wipe`, a saída da subida (`API`, `Front`, `Banco`, `Anexos`) e as contas da seed.
- F03: `npm run gates`, a escolha de regras por argumento (`npm run gates -- G1 G2`), a tabela de regras G1 a G10 e a ferramenta de cada uma (`gates/lib/rules.mjs`).
- F05: as regras G11 a G14, com motivação, ferramenta e exemplos (`gates/exemplos/README.md`, `npm run gates:exemplos`).

**Included:**
- `AGENTS.md` na raiz, com no máximo 60 linhas.
- `CLAUDE.md` reduzido a uma indicação do `AGENTS.md`.
- `gates/README.md`, com G1 a G14, o texto e a ferramenta de cada regra.
- `docs/agent-guides/processo.md`, com as fontes de verdade, a precedência, as regras de processo e as skills, corrigidas.
- Correção dos conflitos nos três guias de `docs/agent-guides/`.
- Teste que confere o limite de linhas, os caminhos e os comandos do `AGENTS.md`, o `CLAUDE.md` e a concordância entre `gates/README.md` e `gates/lib/rules.mjs`.

**Saída:**
- Os commits desta feature, que mudam a documentação para agentes, para a F08 citar no registro de incidentes. As mensagens seguem `docs(F07): ...` e `test(F07): ...`.
- A decisão de documentação (DA-16 e as decisões da entrevista abaixo), para a F09 descrever no README.

**Fica para outra feature:**

| O quê | Feature |
|---|---|
| Reescrever o `README.md`, que ainda descreve a subida manual, `kill -9` e a seed que falha. O `AGENTS.md` não cita o README até lá | F09 |
| Descrever no README a decisão de documentação e as regras com as ferramentas, a partir de `gates/README.md` | F09 |
| Registrar incidentes que apontam para os commits desta feature | F08 |

**Pontos de encaixe, sem decidir pelas outras features:** a F09 pode citar ou reaproveitar `gates/README.md`. A F08 pode acrescentar uma linha ao `AGENTS.md` com o caminho do registro de incidentes, se couber nas 60 linhas e o teste continuar passando.

## Architecture Impact

Componentes afetados: arquivos novos na raiz e em `gates/`, os guias de `docs/agent-guides/` e um módulo novo em `scripts/lib/`. Nada muda em `api/`, `web/`, `blackbox/`, `kit-gates/` nem no código de `gates/`.

```mermaid
graph TD
    S["Sessão nova do Claude Code"] --> C["CLAUDE.md: @AGENTS.md"]
    O["Outros agentes"] --> A["AGENTS.md (até 60 linhas)"]
    C --> A
    A --> G["gates/README.md: G1 a G14 e ferramentas"]
    A --> E["gates/exemplos/README.md: exemplos G11 a G14"]
    A --> P["docs/agent-guides/processo.md"]
    A --> I["docs/agent-guides/implementation.md"]
    A --> R["docs/agent-guides/git-review-evaluation.md"]
    A --> L["docs/agent-guides/parallelism.md"]
    A --> D["docs/PRD.md e docs/F<ID>-<nome>/"]
    T["npm test: scripts/lib/agent-docs.test.mjs"] --> A
    T --> C
    T --> G
    G -. "concorda com" .-> M["gates/lib/rules.mjs"]
```

## Technical Decisions

### Decisão em aberto do PRD

| ID | Chosen Approach | Motivo | Alternative Considered | Trade-off |
|---|---|---|---|---|
| DA-16 | Os três guias de `docs/agent-guides/` ficam e são corrigidos dos conflitos que contrariam o PRD. O índice de processo que hoje está em `CLAUDE.md:116-168` vira o guia novo `docs/agent-guides/processo.md`, também corrigido. A lista de regras com ferramenta vai para `gates/README.md`. O `AGENTS.md` aponta para cada um com o assunto dele | Escolha do responsável pelo projeto. As regras de commit, PR e revisão continuam escritas para F08 e F09, e o prompt de implementação continua encontrando os guias no mesmo caminho | Substituir por documentos novos, que obrigaria a ajustar o prompt que cita `docs/agent-guides/`; retirar os guias, que deixaria commit, PR e revisão sem regra escrita | Mais texto para manter fora do índice, sem conferência automática nos guias |

**Correções nos guias:**

| Conflito | Onde | Correção |
|---|---|---|
| CF-01 | `docs/agent-guides/implementation.md:33-41` (seção "Arquitetura backend", com `infra`) | A seção passa a dizer que as pastas fixas ficam onde estão e que as regras de camada estão no `AGENTS.md`. Ela guarda o que não está no índice, como a montagem em `api/src/composition/`, erros de negócio em `api/src/domain/` traduzidos em `api/src/http/errors.ts` e autenticação na fronteira. A palavra `infra` sai |
| CF-12 | `docs/agent-guides/implementation.md:59` ("Next.js") | Cita banco, HTTP, worker ou outro processo, sem Next.js |
| CF-02 | `docs/agent-guides/git-review-evaluation.md:206` e a regra de `CLAUDE.md:159` que vai para `processo.md` ("mock em produção") | A proibição continua, com a ressalva de que o modo fake da IA é comportamento do produto e fica |
| CF-14 | `docs/agent-guides/parallelism.md:63` (`master`) | `main` |
| CF-11 | `CLAUDE.md:119-121` ("O mapa está em `README.md`") | Não vai para `processo.md`. O índice é o `AGENTS.md` |
| CF-10 | `CLAUDE.md:116-168` | Vai para `processo.md`, sem a tabela de carregamento preguiçoso, que passa a ser a tabela de detalhe do `AGENTS.md` |
| Comandos | `docs/agent-guides/implementation.md:72-74` (seção "Comandos") | Aponta para a tabela de comandos do `AGENTS.md` |

### Decisões da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Forma do `CLAUDE.md` | Arquivo curto: título, uma frase que diz que as instruções estão no `AGENTS.md` e a linha `@AGENTS.md`, que o Claude Code importa ao abrir a sessão | Symlink para `AGENTS.md`, que mostraria o índice inteiro em vez de uma indicação; frase sem importação, que abriria a sessão sem o índice no contexto | Depende de o Claude Code seguir a importação. Isso se confere numa sessão nova |
| Regras no índice | Uma linha por pasta, com os IDs das regras que valem para ela. A tabela completa, com texto e ferramenta, fica em `gates/README.md` | Tabela de G1 a G14 no próprio índice, que gastaria cerca de 16 das 60 linhas; só os IDs e um ponteiro para `gates/lib/rules.mjs`, que deixaria o detalhe num arquivo de código | `gates/README.md` repete o texto de `rules.mjs`. O teste acusa quando os dois divergem |
| Conteúdo além do mínimo do PRD | A suíte caixa-preta (`API_URL=<API> npm test --prefix blackbox`), o hook de commit e os testes de cada parte (`npm test --prefix api`, `npm test`, `npm test --prefix gates`) | Ficar só no mínimo; acrescentar avisos contra as instruções do legado | Mais comandos para executar na verificação. O hook é da F06, que não é dependência da F07 no PRD, mas já está na `main` |
| Conferência automática | Teste em `scripts/lib/agent-docs.test.mjs`, rodado por `npm test` na raiz | Nenhuma conferência; uma regra nova dentro de `npm run gates`, que criaria uma regra fora de G1 a G14 e mudaria a saída do comando | O teste não roda no hook, que só chama os gates. Ele roda quando alguém roda `npm test` |

### Decisões locais

| Decision | Chosen Approach | Motivo |
|---|---|---|
| Lugar do documento de regras | `gates/README.md` | Ao lado da tabela que o comando usa (`gates/lib/rules.mjs`) e dos exemplos (`gates/exemplos/README.md`). Fora de `api/` e `web/`, então não entra no alcance dos gates |
| Texto das regras em `gates/README.md` | O `text` de cada regra em `gates/lib/rules.mjs`, igual, letra por letra, e a ferramenta por extenso, com o caminho da configuração ou do módulo | `rules.mjs` é a lista única de IDs desde a F03. Para G11 a G14, o texto já é o do PRD |
| Lugar do teste | `scripts/lib/agent-docs.mjs` e `scripts/lib/agent-docs.test.mjs` | `npm test` já roda `scripts/**/*.test.mjs` com `node --test`, sem dependências |
| O `AGENTS.md` não cita o `README.md` | O README só é reescrito na F09 | Hoje ele ensina a subida manual e `kill -9` (`README.md:16-52`, `:93`) |
| Commits identificáveis | `docs(F07): ...` para documentos e `test(F07): ...` para o teste | A F08 precisa achar os commits que mudam a documentação para agentes |

## Component Overview

**Raiz:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `AGENTS.md` | New | Índice para agentes | Comandos, contas, regras de camada e onde está o detalhe, em até 60 linhas |
| `CLAUDE.md` | Modified | Entrada do Claude Code | Uma frase e `@AGENTS.md`. Todo o conteúdo atual sai |

**Detalhe:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `gates/README.md` | New | Regras e ferramentas | G1 a G14, com o texto de `rules.mjs` e a ferramenta. Para G11 a G14, a motivação e o caminho de `gates/exemplos/README.md`. Também o comando, a escolha por argumento e o formato da lista (`<ID> <arquivo>`) |
| `docs/agent-guides/processo.md` | New | Processo | Fontes de verdade, precedência, regras sempre ativas e skills, vindas de `CLAUDE.md:123-168` e corrigidas. Inclui que só uma sessão nova lê a versão nova do arquivo de instruções |
| `docs/agent-guides/implementation.md` | Modified | Guia de implementação | Correções de CF-01 e CF-12, e a seção "Comandos" apontando para o `AGENTS.md` |
| `docs/agent-guides/git-review-evaluation.md` | Modified | Guia de Git | Correção de CF-02 |
| `docs/agent-guides/parallelism.md` | Modified | Guia de paralelismo | Correção de CF-14 |

**Conferência:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `scripts/lib/agent-docs.mjs` | New | Leitura do índice | Contar linhas e extrair caminhos, comandos e placeholders de um texto Markdown. Conferir cada um contra a raiz do repositório |
| `scripts/lib/agent-docs.test.mjs` | New | Testes | Ver `Testing Strategy` |

Nenhum arquivo é removido. O `CLAUDE.md` continua existindo.

### Detalhe dos componentes

**`AGENTS.md`**, nesta ordem e sem introdução longa:
1. Título e uma linha: é o índice para agentes de código. Os comandos rodam na raiz.
2. **Comandos**, numa tabela tarefa → comando:
   - `npm run up`, a subida, que pode ser repetida;
   - `npm run down`, que preserva banco e anexos;
   - `npm run down -- --wipe`, que também os apaga;
   - `npm run gates` e `npm run gates -- G1 G2`;
   - `npm run gates:exemplos`;
   - `npm test --prefix api`, `npm test` e `npm test --prefix gates`;
   - `API_URL=<API> npm test --prefix blackbox`.

   Depois da tabela, uma linha diz o que a subida informa (`API`, `Front`, `Banco`, `Anexos`) e que `<API>` é o valor da linha `API`. Outra diz que o hook `.githooks/pre-commit`, ativado pela subida, roda `npm run gates` antes de cada commit e que o commit não usa `--no-verify`.
3. **Contas da seed**: tabela com papel, e-mail e senha, igual à do PRD.
4. **Regras de camada**, uma linha por pasta, com os IDs:
   - `api/src/http/` não importa `@prisma/client` nem `api/src/repositories/` (G4);
   - `api/src/services/` não importa `express`, `multer` nem `api/src/http/`, nem só por tipo (G6);
   - `api/src/domain/` só importa de `api/src/domain/` (G14);
   - `@prisma/client` só em `api/src/repositories/` (G12);
   - `openai` só em `api/src/integrations/` (G7);
   - `process.env` e `import.meta.env`, `localhost`, `127.0.0.1` e `/tmp/` só em `api/src/config/` e `web/src/config/` (G5, G11);
   - `fetch`, `XMLHttpRequest` e `axios` só em `web/src/api/` (G13);
   - `web/` não importa de `api/` (G8);
   - nenhum ciclo (G9) nem código sem uso (G10);
   - tipos e lint limpos (G1, G2), sem comentário de supressão;
   - testes unitários em `api/src/**/*.test.ts`, passando (G3).
5. **Onde está o detalhe**, tabela assunto → caminho:
   - `docs/PRD.md`;
   - `docs/F<ID>-<nome>/`, com a explicação do placeholder: o ID e o nome da pasta da feature, como `docs/F07-documentacao-para-agentes/`;
   - `docs/prd_progress.json`;
   - `gates/README.md` e `gates/exemplos/README.md`;
   - `docs/agent-guides/processo.md`, `implementation.md`, `git-review-evaluation.md` e `parallelism.md`, cada um com o assunto que leva a ele.

Todo caminho é escrito a partir da raiz, entre crases ou como link relativo. Todo placeholder (`<API>`, `<ID>`, `<nome>`) é explicado numa frase do próprio arquivo, fora das crases.

**`CLAUDE.md`**
- Título, uma frase ("As instruções para agentes deste repositório estão no `AGENTS.md`.") e a linha `@AGENTS.md`.
- Nenhuma linha do arquivo atual permanece.

**`scripts/lib/agent-docs.mjs`**
- **Linhas:** o número de quebras de linha do arquivo, como `wc -l` conta.
- **Caminho:** trecho entre crases, ou destino de link Markdown relativo, que começa por uma entrada versionada da raiz do repositório (`api/`, `web/`, `docs/`, `gates/`, `scripts/`, `blackbox/`, `.githooks/`, `AGENTS.md` e as demais), sem o sufixo de linha `:N`. Um caminho com placeholder vale se pelo menos um caminho existente casa com ele, com cada `<...>` trocado por "qualquer trecho sem barra". Nome de pacote, como `@prisma/client`, não é caminho.
- **Comando:** trecho entre crases que começa por `npm`, depois de atribuições `NOME=valor` opcionais. `npm run <script>` e `npm test` valem se o script existe no `package.json` da raiz ou da pasta de `--prefix <pasta>`. Os argumentos depois de `--` não são conferidos aqui, e sim na verificação.
- **Placeholder:** todo `<...>` que aparece entre crases aparece também fora de crases, no mesmo arquivo.
- As funções recebem o texto e a raiz, para os testes usarem textos de exemplo.

## Business Rules

- O `AGENTS.md` tem no máximo 60 linhas e traz como subir, como derrubar, como rodar os gates, as contas da seed, as regras de camada e onde está o detalhe.
- Todo comando citado no `AGENTS.md` existe e funciona. Comando com placeholder vale se o próprio arquivo explica como preenchê-lo.
- Todo caminho citado no `AGENTS.md` existe.
- O `CLAUDE.md` não guarda nada do conteúdo atual e aponta para o `AGENTS.md`.
- Os comandos, as contas e as regras citados são os que existem: scripts de `package.json`, contas de `api/prisma/seed.ts` e IDs de `gates/lib/rules.mjs`.
- `gates/README.md` traz o mesmo texto de regra que `gates/lib/rules.mjs`.

## UX Flows

1. O agente abre a sessão e chega ao `AGENTS.md`. O Claude Code chega pelo `CLAUDE.md`, que o importa. Os demais agentes chegam direto.
2. Em até 60 linhas, ele encontra os comandos, as contas e as regras de camada.
3. Para aprofundar, ele segue o caminho da tabela de detalhe, que existe.
4. Depois de uma troca no `AGENTS.md` ou no `CLAUDE.md`, só uma sessão nova lê a versão nova. A sessão aberta e os subagentes dela continuam com a antiga. `docs/agent-guides/processo.md` registra isso.

## Error Handling

O PRD não tem bloco de `Error Handling` para esta feature. Os casos abaixo decorrem das `Capabilities` ou são premissas técnicas:

| Caso | Comportamento |
|---|---|
| `AGENTS.md` com mais de 60 linhas | `npm test` falha e cita o arquivo e a contagem |
| Caminho citado que não existe, como uma pasta renomeada | `npm test` falha e cita o caminho |
| `npm run <script>` citado que não existe no `package.json` correspondente | `npm test` falha e cita o comando |
| Placeholder sem explicação no arquivo | `npm test` falha e cita o placeholder |
| `CLAUDE.md` sem `@AGENTS.md` ou com instrução do legado (`npm run migrate`, `kill -9`, `api/src/controllers`, `api/tests/`) | `npm test` falha e cita o trecho |
| Regra nova ou texto mudado em `gates/lib/rules.mjs` sem o mesmo em `gates/README.md` | `npm test` falha e cita o ID |
| Sessão aberta antes da troca | Continua com as instruções antigas, até abrir uma sessão nova |

## Assumptions

- **PT-01** O Claude Code segue a importação `@AGENTS.md` do `CLAUDE.md` ao abrir a sessão. Isso se confere numa sessão nova.
- **PT-02** Outros agentes (Codex, Gemini CLI, Cursor) leem o `AGENTS.md` da raiz por convenção própria. A feature não cria arquivo específico para eles.
- **PT-03** As skills que leem o `CLAUDE.md` como documento do projeto, como `evaluator` e `fix-runner`, encontram nele a indicação do `AGENTS.md` e seguem por ela.
- **PT-04** A sessão que implementa esta feature continua com o `CLAUDE.md` antigo até o fim. As regras de processo valem para ela pelo texto antigo, e as features seguintes leem `docs/agent-guides/processo.md`.
- **PT-05** O guia de Git cita o CI da `main` (`docs/agent-guides/git-review-evaluation.md:179`). O CI existe em `.github/workflows/gates-main.yml`, embora o PRD deixe CI fora de escopo. O guia continua citando o CI, porque a afirmação é verdadeira, e nenhum critério desta feature depende dele.
- **PT-06** As regras de processo (branch, commit, PR, revisão, limite de linhas) não são requisito do PRD. Elas mudam de lugar e são corrigidas só onde contrariam o PRD.
- **PT-07** O prompt `docs/prompts/implementar-features.md` continua citando o `CLAUDE.md` e `docs/agent-guides/`. Os dois caminhos continuam existindo e levam ao mesmo conteúdo, então o prompt não muda.

**Observado:**
- O `CLAUDE.md` tem 168 linhas.
- Os scripts `up`, `down`, `test`, `gates` e `gates:exemplos` estão no `package.json` da raiz.
- `test` está em `api/package.json`, `gates/package.json` e `blackbox/package.json`, e a suíte caixa-preta lê `API_URL` (`blackbox/tests/helpers.ts:1`).
- A subida imprime `API`, `Front`, `Banco` e `Anexos` (`scripts/up.mjs:90-98`).
- A seed cria as três contas com os papéis `admin`, `agent` e `customer` (`api/prisma/seed.ts:27-43`).
- `gates/lib/rules.mjs` tem os IDs G1 a G14.
- `gates/exemplos/README.md` traz G11 a G14 com regra, motivação e ferramenta.
- A pasta `api/src/composition/` existe.

**Não verificado:**
- que `npm test`, `npm test --prefix api`, `npm test --prefix gates` e a suíte caixa-preta passam nesta revisão, o que exige executar com as dependências instaladas;
- a contagem final de linhas do `AGENTS.md`, que só existe depois de escrito. O esboço acima dá cerca de 55;
- a importação `@AGENTS.md` numa sessão nova.

## Testing Strategy

Os testes seguem o padrão de `scripts/`: `node --test`, rodados por `npm test` na raiz, sem dependências.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `scripts/lib/agent-docs.test.mjs` | Unit e conferência do repositório | Extração em textos de exemplo, e os arquivos reais `AGENTS.md`, `CLAUDE.md` e `gates/README.md` | Cada regra de extração e cada caso de `Error Handling` |

| Test Function | Assertions |
|---|---|
| `conta as linhas como o wc -l` | Texto com e sem quebra final |
| `extrai caminhos entre crases e de links` | Acha `docs/PRD.md` e `gates/README.md`; ignora `@prisma/client`; tira o `:N` |
| `extrai comandos npm com prefixo e variáveis` | `npm run gates -- G1 G2` dá o script `gates` na raiz; `API_URL=<API> npm test --prefix blackbox` dá `test` em `blackbox/` |
| `acusa placeholder sem explicação` | Um `<X>` só entre crases é acusado |
| `aceita caminho com placeholder que casa com uma pasta` | `docs/F<ID>-<nome>/` casa com uma pasta de feature |
| `AGENTS.md tem no máximo 60 linhas` | Arquivo real |
| `todo caminho do AGENTS.md existe` | Arquivo real |
| `todo comando do AGENTS.md é um script que existe` | Arquivo real |
| `todo placeholder do AGENTS.md é explicado` | Arquivo real |
| `CLAUDE.md aponta para o AGENTS.md e não traz o legado` | Contém `@AGENTS.md`; não contém `npm run migrate`, `kill -9`, `api/src/controllers` nem `api/tests/` |
| `gates/README.md traz cada regra de rules.mjs` | Para cada ID, uma linha com o ID e o `text` igual |

**Cenários no ambiente real:** com a cópia no ar, executar cada comando da tabela do `AGENTS.md`, abrir cada caminho e abrir uma sessão nova do Claude Code na raiz.

## PRD Traceability

| PRD block | Destino |
|---|---|
| Consumes | `Scope` (Entrada) |
| Provides | `Scope` (Saída) |
| Capabilities | `Technical Decisions`, `Component Overview` e `Business Rules` |
| Experience | `UX Flows` |
| DA-16 | `Technical Decisions` |
