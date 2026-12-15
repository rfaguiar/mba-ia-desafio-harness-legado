# Spec: README e entrega

Complexidade: `simple`. A feature reescreve o `README.md` e cria um teste que confere o README contra o repositório. Ela não mexe na API HTTP nem no schema do banco, por isso as seções `API Contracts` e `Data Model` foram omitidas. Publicar o fork é ação do responsável pelo projeto e fica fora do plano.

## Technical Overview

**What:** o `README.md` da raiz é reescrito para humanos e passa a ter as cinco partes do PRD:
1. **Como rodar:** pré-requisitos, comandos de subir, derrubar e gates, e o que a subida informa.
2. **Contas da seed.**
3. **Gates:** G1 a G14, a ferramenta de cada regra e como aplicar o exemplo de violação de G11 a G14.
4. **Decisões:** isolamento das cópias, correção das violações e documentação para agentes, seguidas de uma lista curta das demais decisões.
5. **Link para o registro de incidentes.**

Antes das partes vem uma introdução curta. Dentro de "Como rodar" ficam também o hook, o modo fake da IA e os comandos de teste. Um teste rodado por `npm test` confere o README contra o repositório:
- as cinco partes;
- o texto das regras;
- os comandos, os caminhos e os placeholders;
- as contas;
- os exemplos;
- o link do registro;
- a ausência das instruções do legado.

A entrega é o fork público do repositório base, com tudo na `main`.

**Why:** o README de hoje ensina o que o harness substituiu:
- a subida manual em seis passos e três terminais (`README.md:14-54`);
- portas fixas (`README.md:18`, `:36`, `:48`);
- `kill -9` em porta ocupada (`README.md:93-94`);
- a seed que falha na segunda vez (`README.md:96`);
- anexos em `/tmp/balcao/uploads` (`README.md:99`).

Ele também não cita gates, regras, decisões nem incidentes.

**Scope**

**Entrada:**
- F01: `npm run up`, `npm run down` e `npm run down -- --wipe`; as linhas `API`, `Front`, `Banco` e `Anexos` da saída (`scripts/up.mjs:90-99`); as contas da seed (`api/prisma/seed.ts`).
- F02: a decisão de isolamento (DA-06 a DA-08 e a pasta `.balcao/uploads`), em `docs/F02-copias-isoladas-ao-mesmo-tempo/spec.md`.
- F03: `npm run gates`, `npm run gates -- <IDs>`, a lista final `<ID> <arquivo>`, a tabela G1 a G10 e a ferramenta de cada regra (`gates/lib/rules.mjs`, `gates/README.md`).
- F04: a decisão de correção (DA-11, DA-12 e a tabela de correções), em `docs/F04-codigo-em-conformidade-com-comportamento-preservado/spec.md`.
- F05: G11 a G14, com a motivação, a ferramenta e os exemplos em `gates/exemplos/` (`gates/exemplos/README.md`, `npm run gates:exemplos`).
- F07: a decisão de documentação (DA-16 e as decisões da entrevista), em `docs/F07-documentacao-para-agentes/spec.md`.
- F08: o registro em `docs/incidentes.md`.

**Included:**
- `README.md` reescrito, com introdução, as cinco partes e os extras curtos de "Como rodar".
- Teste do README, rodado por `npm test` na raiz.
- A branch da feature, pronta para virar PR para a `main` do fork.

**Saída:** o README é a porta de entrada do avaliador. O fork público, com a `main` contendo esta feature, é a entrega do produto.

**Fica para outra etapa ou para o responsável:**

| O quê | Quem |
|---|---|
| Integrar a branch na `main` do fork e enviá-la ao GitHub | Responsável pelo projeto, depois da avaliação. O plano não publica nada |
| Pôr o caminho do README no `AGENTS.md` | Ninguém nesta feature. O `AGENTS.md` está no limite de 60 linhas (F07, F08) e fica como está |
| Instruções dos testes de integração | Nenhuma feature. O PRD só exige que eles continuem existindo, e as instruções atuais deixaram de valer (ver `Assumptions`) |

## Architecture Impact

Componentes afetados: o `README.md` e um módulo novo em `scripts/lib/`. Nada muda em `api/`, `web/`, `blackbox/`, `gates/`, `kit-gates/`, `.githooks/`, `AGENTS.md`, `CLAUDE.md` nem `docs/agent-guides/`.

```mermaid
graph TD
    H["Pessoa do time ou avaliador"] --> R["README.md"]
    R --> RUN["Como rodar: npm run up, down, gates, testes"]
    R --> ACC["Contas da seed"]
    R --> G["Gates: G1 a G14, ferramentas, exemplos"]
    R --> D["Decisões: F02, F04, F07 e demais"]
    R --> INC["docs/incidentes.md"]
    G -. "detalhe" .-> GR["gates/README.md"]
    G -. "arquivos .modelo" .-> EX["gates/exemplos/"]
    T["npm test: scripts/lib/readme.test.mjs"] --> R
    T --> RULES["gates/lib/rules.mjs"]
    T --> EX
    T --> SEED["api/prisma/seed.ts"]
    T --> AD["scripts/lib/agent-docs.mjs"]
```

## Technical Decisions

O PRD não deixa decisão em aberto para a F09. As decisões abaixo vieram da entrevista.

### Decisões da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Conteúdo além das cinco partes | Introdução curta: o que é o Balcão e as pastas `api/`, `web/`, `blackbox/`, `gates/` e `scripts/`. Em "Como rodar" também ficam o hook ativado pela subida, o modo fake da IA sem chave e os comandos de teste (`npm test --prefix api`, `npm test`, `npm test --prefix gates` e a suíte caixa-preta). Sai o que o harness substituiu: passos manuais, portas fixas, `kill -9`, a seed que falha e "Problemas comuns" | Só as cinco partes, sem apresentar o Balcão nem os testes; manter tudo, inclusive testes de integração e problemas comuns reescritos | Mais texto para manter. O teste confere comandos e caminhos, mas não a prosa |
| Conferência automática | Teste em `scripts/lib/readme.test.mjs`, com as funções novas em `scripts/lib/readme.mjs`. Ele reaproveita `scripts/lib/agent-docs.mjs` e roda em `npm test` | Nenhuma conferência, só a leitura na verificação | O hook roda só os gates, então o teste não bloqueia commit. Ele acusa quando alguém roda `npm test` |
| Como aplicar os exemplos | Um bloco por regra, de G11 a G14, com três comandos: `cp` do `.modelo` para o destino, `npm run gates` (com a linha esperada em comentário) e `rm` do destino. Depois, `npm run gates:exemplos` para os quatro de uma vez | Instrução geral com tabela de destinos; só o comando automático e um link | Repete `gates/exemplos/README.md`. O teste acusa quando o README e o `manifesto` de um exemplo divergem |
| Abrangência das decisões | Três subtítulos com as decisões que o PRD exige, cada uma com o motivo. Depois, "Outras decisões", com uma linha por feature: F01 (seed que cria só o que falta, `npm ci` só quando o lockfile muda, derrubada que preserva e `--wipe`), F03 (uma ferramenta por regra e a lista final), F05 (formato dos exemplos), F06 (`core.hooksPath` e todos os gates no hook) e F08 (formato da entrada e conferência em `npm test`) | Só as três decisões exigidas | A lista curta pode envelhecer. Cada linha cita o arquivo em que a decisão vive, e o teste confere que o caminho existe |
| Verificação de "tudo na `main`" (F09-AC06) | O item confere o fork no GitHub depois da integração. Antes dela, o pré-requisito "revisão na `main` do fork" não está atendido, e o item ainda não pode ser verificado | Dividir num item imediato e outro depois do merge; conferir só que o fork é público | A avaliação da branch não fecha esse item. Ele fecha numa reavaliação depois do merge |

### Decisões locais

| Decision | Chosen Approach | Motivo |
|---|---|---|
| Títulos das partes | `## Como rodar`, `## Contas da seed`, `## Gates`, `## Decisões` e `## Registro de incidentes`, nessa ordem, depois da introdução | Os nomes do PRD. O teste procura cada título |
| Texto das regras | Tabela `| ID | Regra | Ferramenta |` para G1 a G10 e `| ID | Regra | Motivação | Ferramenta |` para G11 a G14. O texto e a motivação são os de `gates/lib/rules.mjs`, iguais letra por letra | É a mesma fonte do `gates/README.md` (F07). `rulesMissingFrom` já confere esse formato |
| Ferramenta de cada regra | O nome da ferramenta e o arquivo de configuração ou módulo principal: TypeScript (`tsc`), ESLint com typescript-eslint, Vitest, dependency-cruiser, Knip e as verificações próprias. Um link para `gates/README.md` leva ao detalhe | Uma pessoa entende o nome. O detalhe de cada módulo fica no documento dos gates |
| O que a subida informa | Um bloco com a saída de exemplo da primeira cópia (`API`, `Front`, `Banco`, `Anexos` e a linha `Para encerrar`) e uma frase por rótulo. A frase diz que outra cópia recebe outras portas e outra pasta | É a saída real de `scripts/up.mjs:90-99`, com valores de exemplo |
| Pré-requisitos | Linux ou macOS (no Windows, dentro do WSL), Docker com `docker compose`, Git e Node.js 22.13 ou mais novo, uma versão LTS. Nada mais é instalado na máquina | O PRD pede "Linux ou macOS, Docker, Git e Node.js LTS". A versão mínima e a recusa do Windows vêm de `scripts/up.mjs:11` e `:18-20` |
| Placeholders | `<API>` e os demais aparecem entre crases e são explicados numa frase fora delas | Mesmo critério do `AGENTS.md` (F07). `unexplainedPlaceholders` já confere |
| Link do registro | Link Markdown relativo `[docs/incidentes.md](docs/incidentes.md)`, na parte `## Registro de incidentes` | Abre no GitHub e no clone |
| Commits identificáveis | `docs(F09): ...` para o README e `test(F09): ...` para o teste | Mesmo padrão de F07 e F08 |

## Component Overview

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `README.md` | Modified | README para humanos | Introdução, as cinco partes e os extras curtos. Todo o conteúdo atual sai, menos a tabela de contas, que se repete igual |
| `scripts/lib/readme.mjs` | New | Leitura do README | Achar as partes pelo título, os comandos de blocos de código, os blocos de exemplo, as linhas de conta e o link do registro. Conferir cada um contra a raiz |
| `scripts/lib/readme.test.mjs` | New | Testes | Ver `Testing Strategy` |

Nenhum arquivo é removido.

### Detalhe dos componentes

**`README.md`**, nesta ordem:

1. **Título e introdução.** O Balcão é a central de chamados. Este repositório traz o harness que deixa vários agentes trabalharem nele ao mesmo tempo. Uma lista curta apresenta `api/`, `web/`, `blackbox/`, `gates/` e `scripts/`, e uma frase aponta o `AGENTS.md` como índice para agentes de código.
2. **`## Como rodar`**
   - Pré-requisitos, como em `Decisões locais`.
   - Subir: `npm run up`, na raiz de um clone. Uma frase diz que o comando instala as dependências pelos lockfiles, sobe o Postgres da cópia em container, migra, semeia, sobe API, worker e front e ativa o hook. Outra diz que ele pode ser repetido com a cópia no ar.
   - O que a subida informa: o bloco de exemplo e a frase de cada rótulo. `<API>` é o valor da linha `API`.
   - Derrubar: `npm run down`, que encerra só o que a subida desta cópia iniciou e preserva banco e anexos. `npm run down -- --wipe` também apaga os dois.
   - Gates: `npm run gates` e `npm run gates -- G1 G2`, com o formato da lista final. O detalhe fica em `## Gates`.
   - Hook: `.githooks/pre-commit` roda `npm run gates` antes de cada commit.
   - IA: modo fake por padrão, sem chave.
   - Testes: `npm test --prefix api`, `npm test`, `npm test --prefix gates` e `API_URL=<API> npm test --prefix blackbox`, com a cópia no ar.
   - Mais de uma cópia: uma frase diz que uma worktree (`git worktree add ../copia-b`) sobe com `npm run up` e recebe portas, banco e anexos próprios. O detalhe fica em `## Decisões`.
3. **`## Contas da seed`**: tabela `| Papel | E-mail | Senha |` com as três contas do PRD. O papel do atendente mostra também o valor `agent` da API.
4. **`## Gates`**
   - Uma frase: `npm run gates` verifica G1 a G14 e termina com a lista `<ID> <arquivo>`.
   - Tabela G1 a G10 e tabela G11 a G14, como em `Decisões locais`.
   - Link para `gates/README.md`.
   - `### Aplicar os exemplos de violação`: comece com o `git status` limpo, na raiz. Um bloco de código por regra, `#### G11` a `#### G14`, com o `cp`, o `npm run gates` e a linha esperada em comentário, e o `rm`. Depois, `npm run gates:exemplos` e `npm run gates:exemplos -- G13`. Uma frase diz que a lista também traz uma linha G10 do arquivo do exemplo, porque ninguém o importa. Os comandos são os de `gates/exemplos/README.md`.
5. **`## Decisões`**
   - `### Isolamento das cópias`:
     - um Postgres por cópia, com container, volume e porta próprios;
     - portas livres buscadas a partir de 4000, 5173 e 5432 e guardadas em `.balcao/ports.json`;
     - anexos em `.balcao/uploads`, dentro da cópia;
     - `VITE_API_URL` lido em `web/src/config/` e `WEB_ORIGIN` lido em `api/src/config/`, definidos pela subida;
     - worker próprio, iniciado pela subida da cópia;
     - derrubada só do que a cópia iniciou.

     Cada ponto traz o motivo.
   - `### Correção das violações do legado`:
     - violações corrigidas, não escondidas, sem comentário de supressão nem arquivo fora da verificação;
     - montagem em `api/src/composition/`;
     - erro de negócio em `api/src/domain/errors.ts`, traduzido em status por `api/src/http/errors.ts`;
     - variáveis de ambiente em `api/src/config/env.ts`;
     - tipos próprios do front em `web/src/api/tickets.ts`;
     - texto de prompt do modo `openai` vindo da rota (DA-12);
     - código e dependências sem uso removidos;
     - o ciclo entre serviços desfeito.

     A suíte caixa-preta do repositório base é o contrato, e nenhuma resposta da API mudou.
   - `### Documentação para agentes`:
     - `AGENTS.md` como índice de até 60 linhas;
     - `CLAUDE.md` reduzido à importação `@AGENTS.md`;
     - `gates/README.md` com as regras;
     - `docs/agent-guides/processo.md` e os guias corrigidos;
     - conferência do índice em `npm test`;
     - só uma sessão nova lê a versão nova do arquivo de instruções.
   - `### Outras decisões`: uma linha para F01, F03, F05, F06 e F08, como em `Decisões da entrevista`, cada uma com o caminho em que a decisão vive.
6. **`## Registro de incidentes`**: uma frase sobre o que o registro guarda, o link `docs/incidentes.md` e como conferir uma entrada (`git show --stat <hash>`, com `<hash>` explicado).

O README não traz `kill -9`, `lsof`, `docker compose up -d`, `docker compose down -v`, `npx prisma migrate deploy` nem `/tmp/balcao`.

**`scripts/lib/readme.mjs`**
- **Partes:** os títulos `##` do texto. Falta é cada uma das cinco partes ausente, ou fora da ordem.
- **Comandos e caminhos:** reaproveita `citedPaths`, `missingPaths`, `missingScripts` e `unexplainedPlaceholders` de `agent-docs.mjs`. As linhas dos blocos de código entram como se fossem trechos entre crases, sem o comentário depois de `#`.
- **Regras:** reaproveita `rulesMissingFrom`, com `RULES` de `gates/lib/rules.mjs`. Para G11 a G14, confere também a motivação na mesma linha.
- **Exemplos:** para cada pasta de `gates/exemplos/` com `manifesto`, o README precisa ter três coisas:
  - um `cp` cujo origem é um `.modelo` versionado da pasta, com destino igual ao `cita=` do `manifesto`;
  - a linha esperada `<regra> <destino>`;
  - um `rm` do mesmo destino.
- **Contas:** as linhas de tabela com e-mail e senha. Confere que são as três contas do PRD, com e-mail e senha iguais aos de `api/prisma/seed.ts`.
- **Registro:** um link Markdown para `docs/incidentes.md` dentro de `## Registro de incidentes`.
- **Legado:** os trechos proibidos listados acima.
- As funções recebem o texto e a raiz, para os testes usarem textos de exemplo, como em `agent-docs.mjs`.

## Business Rules

- O README tem as cinco partes do PRD, nessa ordem, depois da introdução.
- Todo comando npm citado é um script que existe no `package.json` correspondente. Todo caminho citado existe e é versionado. Todo placeholder é explicado no próprio README.
- O texto de cada regra, e a motivação de G11 a G14, são os de `gates/lib/rules.mjs`. Cada regra tem a ferramenta.
- O exemplo de cada regra própria, aplicado como o README mostra, faz `npm run gates` falhar com a linha `<regra> <arquivo>`. Desfeito como o README mostra, o `git status` volta limpo.
- As contas são as da seed: papel, e-mail e senha.
- As decisões descritas são as que o código entregou, e cada uma cita o caminho em que vive.
- O link do registro abre `docs/incidentes.md`.
- O fork é público, tem o repositório base como origem, e a `main` dele contém esta feature.

## UX Flows

1. O avaliador abre o fork no GitHub e lê o README.
2. Ele clona o fork numa pasta vazia e copia de "Como rodar" o comando de subida.
3. A subida termina com as linhas `API`, `Front`, `Banco` e `Anexos`, como o README descreve. Ele entra no front com uma conta da tabela.
4. Ele segue o fluxo de avaliação só com o README e a saída dos comandos:
   - roda os gates;
   - aplica e desfaz cada exemplo de G11 a G14;
   - lê as decisões;
   - abre o registro pelo link.

## Error Handling

O PRD não tem bloco de `Error Handling` para esta feature. Os casos abaixo decorrem das `Capabilities` ou são premissas técnicas:

| Caso | Comportamento |
|---|---|
| Uma das cinco partes falta ou está fora da ordem | `npm test` falha e cita a parte |
| Regra nova ou texto mudado em `gates/lib/rules.mjs` sem o mesmo no README | `npm test` falha e cita o ID |
| Comando citado sem script, caminho inexistente ou placeholder sem explicação | `npm test` falha e cita o trecho |
| Exemplo novo, ou `manifesto` mudado, sem o bloco correspondente no README | `npm test` falha e cita a regra |
| Conta do README diferente da seed | `npm test` falha e cita o e-mail |
| Link do registro ausente ou para outro caminho | `npm test` falha e cita `docs/incidentes.md` |
| README volta a citar instrução do legado | `npm test` falha e cita o trecho |
| Revisão ainda não integrada na `main` do fork | O item de entrega não pode ser verificado até a integração |

## Assumptions

- **PT-01** O fork é `rfaguiar/mba-ia-desafio-harness-legado`, público, com origem em `devfullcycle/mba-ia-desafio-harness-legado` e `main` como branch padrão. Isso foi visto com `gh repo view`. Publicar e integrar é ação do responsável.
- **PT-02** As instruções dos testes de integração saem do README. Eles leem `DATABASE_URL_TEST` de `api/.env`, que aponta para `localhost:5432/balcao_test` (`api/.env.example:2`, `api/vitest.integration.config.mts`). A subida não cria esse banco, e a porta não é a da cópia. Os testes continuam existindo em `api/test/integration/`, e nenhum critério os cobra.
- **PT-03** O CI em `.github/workflows/gates-main.yml` não entra no README, porque o PRD deixa CI fora de escopo.
- **PT-04** O `AGENTS.md` não muda. Ele tem 60 linhas, o limite.
- **PT-05** A saída de exemplo no README usa os valores da primeira cópia numa máquina sem conflito de porta: `http://localhost:4000`, `http://localhost:5173`, `localhost:5432/balcao` e um caminho absoluto terminado em `.balcao/uploads`.
- **PT-06** O texto das regras G1 a G10 no README é o de `gates/lib/rules.mjs`, mais curto que o da tabela do PRD. O comando de gates usa esse texto desde a F03, e o `gates/README.md` também.

**Observado:**
- O README atual tem 99 linhas, com a subida manual (`README.md:14-54`) e "Problemas comuns" (`README.md:91-99`).
- `package.json` da raiz tem `up`, `down`, `test`, `gates` e `gates:exemplos`. `test` existe também em `api/`, `gates/` e `blackbox/`.
- A subida imprime `API`, `Front`, `Banco` e `Anexos` (`scripts/up.mjs:90-99`).
- `gates/lib/rules.mjs` tem G1 a G14, com motivação em G11 a G14.
- `gates/exemplos/` tem quatro pastas com `manifesto`, e `cita=` dá o destino.
- `scripts/lib/agent-docs.mjs` exporta `citedPaths`, `missingPaths`, `missingScripts`, `unexplainedPlaceholders` e `rulesMissingFrom`.
- Existem `docs/incidentes.md`, `api/src/composition/container.ts`, `api/src/domain/errors.ts`, `api/src/config/env.ts`, `web/src/config/api-url.ts`, `.githooks/pre-commit` e `docs/agent-guides/processo.md`.

**Não verificado:**
- que `npm test`, `npm run gates` e a suíte caixa-preta passam nesta revisão, o que exige executar com as dependências instaladas;
- a subida num clone novo do fork, que é verificada pelo contrato;
- a visibilidade do fork no momento da avaliação, que pode mudar.

## Testing Strategy

Os testes seguem o padrão de `scripts/`: `node --test`, rodados por `npm test` na raiz, sem dependências.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `scripts/lib/readme.test.mjs` | Unit e conferência do repositório | Funções de `readme.mjs` com textos de exemplo, e o `README.md` real | Cada regra de leitura e cada caso de `Error Handling` que o teste acusa |

| Test Function | Assertions |
|---|---|
| `acha as cinco partes na ordem` | Texto com as cinco dá nenhuma falta; sem `## Decisões` cita a parte; fora de ordem cita a parte |
| `extrai comandos e caminhos de blocos de código` | Linha `npm run gates    # falha` dá o script `gates`; `cp gates/exemplos/...modelo web/src/...` dá o caminho de origem |
| `acusa regra ou motivação diferente de rules.mjs` | Texto da G4 mudado cita `G4`; motivação da G12 ausente cita `G12` |
| `acusa exemplo sem bloco ou com destino diferente do manifesto` | Sem o bloco da G13 cita `G13`; destino trocado cita `G11` |
| `acusa conta diferente da seed` | Senha trocada cita o e-mail |
| `acusa registro sem link` | Sem link cita `docs/incidentes.md` |
| `acusa instrução do legado` | `kill -9` e `/tmp/balcao` são citados |
| `README tem as cinco partes` | Arquivo real |
| `todo caminho do README existe` | Arquivo real |
| `todo comando do README é um script que existe` | Arquivo real |
| `todo placeholder do README é explicado` | Arquivo real |
| `README traz cada regra de rules.mjs` | Arquivo real |
| `README traz o exemplo de cada regra própria` | Arquivo real, contra `gates/exemplos/*/manifesto` |
| `README traz as contas da seed` | Arquivo real, contra `api/prisma/seed.ts` |
| `README aponta para o registro de incidentes` | Arquivo real |
| `README não traz instrução do legado` | Arquivo real |

**Cenários no ambiente real:**
- num clone novo, em pasta vazia, seguir "Como rodar" e rodar cada comando citado;
- aplicar e desfazer cada exemplo como o README mostra;
- entrar no front com uma conta da tabela;
- abrir cada caminho e o link do registro.

## PRD Traceability

| PRD block | Destino |
|---|---|
| Consumes | `Scope` (Entrada) |
| Capabilities | `Technical Decisions`, `Component Overview` e `Business Rules` |
| Experience | `UX Flows` |
| F05 Experience, passo 1 (motivação no README) | `Component Overview`, parte `## Gates` |
