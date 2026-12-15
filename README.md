# Balcão

O Balcão é uma central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

Este repositório traz também o harness que deixa vários agentes de código trabalharem no Balcão ao mesmo tempo, cada um na própria cópia, com as mesmas regras conferidas antes de cada commit.

- `api/`: API em Express + Prisma e o worker de triagem.
- `web/`: front em React + Vite.
- `blackbox/`: testes caixa-preta da API.
- `gates/`: o comando de gates e as regras G1 a G14.
- `scripts/`: a subida e a derrubada de uma cópia.

Agentes de código começam pelo [`AGENTS.md`](AGENTS.md), o índice deles.

## Como rodar

### Pré-requisitos

- Linux ou macOS. No Windows, rode dentro do WSL.
- Docker com o comando `docker compose`, em execução.
- Git.
- Node.js 22.13 ou mais novo, numa versão LTS.

Nada mais é instalado na máquina: as dependências ficam dentro da cópia.

### Subir

Na raiz de um clone:

```bash
npm run up
```

O comando instala as dependências de cada parte pelos lockfiles, sobe o Postgres da cópia num container, aplica as migrations, carrega a seed, sobe a API, o worker de triagem e o front em segundo plano e ativa o hook de commit. Ele pode ser repetido com a cópia no ar: o que já está pronto continua como está, e a seed só cria o que falta.

### O que a subida informa

A subida termina com quatro linhas. Na primeira cópia de uma máquina sem conflito de porta, elas são assim:

```text
Cópia no ar:
  API:    http://localhost:4000
  Front:  http://localhost:5173
  Banco:  localhost:5432/balcao
  Anexos: /home/voce/balcao/.balcao/uploads

Para encerrar: npm run down
```

- `API`: o endereço da API. Nos comandos abaixo, \<API\> é este valor.
- `Front`: o endereço do front, para abrir no navegador.
- `Banco`: o servidor e o nome do banco Postgres da cópia.
- `Anexos`: a pasta, dentro da cópia, em que a API grava os anexos.

Outra cópia, subida ao mesmo tempo, recebe outras portas, outro banco e outra pasta de anexos.

### Derrubar

```bash
npm run down             # encerra só o que a subida desta cópia iniciou; banco e anexos ficam
npm run down -- --wipe   # também apaga o banco e os anexos da cópia
```

### Gates

```bash
npm run gates            # todas as regras, G1 a G14
npm run gates -- G1 G2   # só as regras pedidas, pelo ID
```

Sem violação, o código de saída é 0. Com violação, a saída termina com uma lista de linhas `<ID> <arquivo>`, em que \<ID\> é a regra e \<arquivo\> é o caminho a partir da raiz, e o código de saída é 1. As regras estão em [Gates](#gates).

### Hook de commit

A subida ativa o hook `.githooks/pre-commit`, que roda `npm run gates` antes de cada commit e bloqueia o commit quando algum gate falha.

### IA

A API usa o modo fake por padrão (`AI_MODE=fake`, de `api/.env.example`): a triagem classifica os chamados por palavras-chave e não precisa de chave nenhuma.

### Testes

```bash
npm test --prefix api                      # testes unitários da API
npm test                                   # testes dos scripts e da documentação
npm test --prefix gates                    # testes dos gates
API_URL=<API> npm test --prefix blackbox   # suíte caixa-preta, com a cópia no ar
```

### Mais de uma cópia

Uma worktree do Git (`git worktree add ../copia-b`) é outra cópia. Dentro dela, `npm run up` sobe o Balcão com portas, banco e pasta de anexos próprios, sem mexer na primeira. Como isso funciona está em [Decisões](#decisões).

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente (`agent`) | `agente@balcao.dev` | `Agente@123` |
| cliente (`customer`) | `cliente@balcao.dev` | `Cliente@123` |

## Gates

`npm run gates` verifica as regras G1 a G14 em `api/` e `web/` e termina com a lista `<ID> <arquivo>` das violações, ou com os IDs verificados quando não há nenhuma. O texto de cada regra é o de `gates/lib/rules.mjs`, a lista que o comando usa.

### Invariantes G1 a G10

| ID | Regra | Ferramenta |
|---|---|---|
| G1 | Zero erro de tipo em api/ e em web/. | TypeScript (`tsc --noEmit`), com as opções de `gates/config/tsconfig.api.json`, `gates/config/tsconfig.api-tools.json`, `gates/config/tsconfig.web.json` e `gates/config/tsconfig.web-tools.json`; módulo `gates/lib/types.mjs` |
| G2 | Lint sem erro e sem aviso em api/ e em web/. | ESLint com typescript-eslint, configurado em `gates/config/eslint.config.mjs`, sem arquivo de supressão (`gates/config/eslint-suppressions.json` fica vazio); módulo `gates/lib/lint.mjs` |
| G3 | Os testes unitários da API rodam e passam. | Vitest, com `api/vitest.config.mts`, em cada `api/src/**/*.test.ts`; módulo `gates/lib/unit-tests.mjs` |
| G4 | A camada HTTP não importa o Prisma nem os repositórios. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs`, para o que não é import; módulo `gates/lib/imports.mjs` |
| G5 | Variáveis de ambiente só são lidas em config/. | ESLint, com a regra própria `gates/config/no-env-outside-config.mjs`; módulo `gates/lib/lint.mjs` |
| G6 | Os serviços não importam express, multer nem a camada HTTP. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs`; módulo `gates/lib/imports.mjs` |
| G7 | O pacote openai só é importado em api/src/integrations/. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs`; módulo `gates/lib/imports.mjs` |
| G8 | O front não importa arquivos da API. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs`; módulo `gates/lib/imports.mjs` |
| G9 | Não há import circular. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`); módulo `gates/lib/imports.mjs` |
| G10 | Não há arquivo, export nem dependência sem uso. | Knip, com `gates/config/knip.api.mjs` e `gates/config/knip.web.mjs`; módulo `gates/lib/unused.mjs` |

### Regras próprias G11 a G14

As dez invariantes deixam passar quatro desvios. A motivação diz qual desvio cada regra barra e que lacuna ela cobre.

| ID | Regra | Motivação | Ferramenta |
|---|---|---|---|
| G11 | Em api/src/, localhost, 127.0.0.1 e caminhos em /tmp/ só aparecem em api/src/config/. Em web/src/, só aparecem em web/src/config/. | Endereço escrito à mão faz uma cópia falar com a outra ou gravar na pasta dela. A G5 barra a leitura da variável de ambiente, não o endereço escrito no código. | Verificação própria `gates/lib/addresses.mjs`, que lê o texto inteiro de cada arquivo |
| G12 | Em api/src/, @prisma/client só é importado em api/src/repositories/, inclusive imports só de tipo. | Acesso ao banco espalhado cria conexões com configurações diferentes. A G4 só olha api/src/http/. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs`, para o que não é import |
| G13 | Em web/src/, fetch, XMLHttpRequest e axios só são usados em web/src/api/. | Página que chama a rede sozinha repete endereço, token e tratamento de erro. Nenhuma das dez invariantes trata de rede no front. | ESLint, com a regra própria `gates/config/no-network-outside-api.mjs`; dependency-cruiser e `gates/lib/references.mjs` para o pacote `axios` |
| G14 | Nada em api/src/domain/ importa algo de fora de api/src/domain/, inclusive imports só de tipo. | Domínio ligado a banco, HTTP ou biblioteca arrasta esse vínculo para todas as camadas. G4 e G6 não olham domain/. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs` |

O detalhe de cada ferramenta e do formato da saída está em [`gates/README.md`](gates/README.md).

### Aplicar os exemplos de violação

Cada regra própria tem um exemplo em `gates/exemplos/`: um arquivo `.modelo` que, copiado para o destino sem o sufixo, faz os gates falharem com aquela regra. Comece com o `git status` limpo e rode os comandos na raiz do repositório. Cada bloco aplica o exemplo, roda os gates e desfaz.

#### G11

```bash
cp gates/exemplos/G11-endereco-no-front/arquivos/web/src/components/LinkDaApi.tsx.modelo web/src/components/LinkDaApi.tsx
npm run gates    # falha, e a lista traz: G11 web/src/components/LinkDaApi.tsx
rm web/src/components/LinkDaApi.tsx
```

#### G12

```bash
cp gates/exemplos/G12-prisma-no-servico/arquivos/api/src/services/resumo-de-usuarios.ts.modelo api/src/services/resumo-de-usuarios.ts
npm run gates    # falha, e a lista traz: G12 api/src/services/resumo-de-usuarios.ts
rm api/src/services/resumo-de-usuarios.ts
```

#### G13

```bash
cp gates/exemplos/G13-fetch-na-pagina/arquivos/web/src/pages/StatusDaApi.tsx.modelo web/src/pages/StatusDaApi.tsx
npm run gates    # falha, e a lista traz: G13 web/src/pages/StatusDaApi.tsx
rm web/src/pages/StatusDaApi.tsx
```

#### G14

```bash
cp gates/exemplos/G14-dominio-importa-repositorio/arquivos/api/src/domain/prazo-do-chamado.ts.modelo api/src/domain/prazo-do-chamado.ts
npm run gates    # falha, e a lista traz: G14 api/src/domain/prazo-do-chamado.ts
rm api/src/domain/prazo-do-chamado.ts
```

Cada exemplo cria um arquivo que ninguém importa, então a lista também traz uma linha G10 desse arquivo. A linha da regra é o motivo da falha. Depois do `rm`, o `git status` volta limpo e `npm run gates` volta a passar.

Para conferir os quatro de uma vez, ou só um deles:

```bash
npm run gates:exemplos           # aplica cada exemplo, confere a linha da regra e desfaz
npm run gates:exemplos -- G13    # só o da G13
```

O comando recusa rodar com o `git status` sujo e termina com código 0 quando os quatro saem `barrada` e o repositório volta limpo. O formato dos exemplos está em [`gates/exemplos/README.md`](gates/exemplos/README.md).

## Decisões

### Isolamento das cópias

Várias cópias do Balcão rodam na mesma máquina, uma por clone ou worktree, sem uma enxergar a outra. A decisão completa está em `docs/F02-copias-isoladas-ao-mesmo-tempo/spec.md`.

- **Um Postgres por cópia**, com container, volume, rede e porta próprios. O projeto do Compose leva um hash do caminho real da cópia (`scripts/lib/copy-config.mjs`), e `docker-compose.yml` recebe a porta da cópia. Motivo: nada é compartilhado, então derrubar ou apagar uma cópia não alcança a outra.
- **Portas livres buscadas a partir de 4000, 5173 e 5432** e guardadas em `.balcao/ports.json`, dentro da cópia (`scripts/lib/ports.mjs`). Motivo: a primeira cópia mantém os endereços de sempre, e a subida repetida reencontra os dela.
- **Anexos em `.balcao/uploads`**, dentro da cópia. Motivo: uma pasta temporária do sistema pode ser limpa enquanto o banco sobrevive, e duas cópias gravariam no mesmo lugar.
- **O front acha a API da própria cópia e a API aceita esse front.** A subida define `VITE_API_URL`, lido só em `web/src/config/api-url.ts`, e `WEB_ORIGIN`, lido só em `api/src/config/env.ts` e usado no CORS de `api/src/http/app.ts`. Motivo: nenhum endereço fica escrito no código, o que G5 e G11 conferem.
- **Worker próprio**, iniciado pela subida da cópia junto com a API e o front (`scripts/lib/services.mjs`), com o banco da cópia. Motivo: o worker de uma cópia só faz a triagem dos chamados dela.
- **A derrubada encerra só o que a cópia iniciou.** A subida registra cada processo em `.balcao/processes.json`, e `npm run down` encerra só os registrados (`scripts/lib/processes.mjs`, `scripts/down.mjs`). Motivo: nenhuma cópia derruba processo, container ou porta de outra.

### Correção das violações do legado

O código do legado violava G2 e G4 a G10. As violações foram corrigidas no código, e não escondidas: nenhum comentário de supressão, nenhum arquivo tirado da verificação e nenhuma regra afrouxada. A suíte caixa-preta do repositório base, em `blackbox/`, é o contrato da API, e nenhuma resposta mudou. A tabela de cada regra e arquivo está em `docs/F04-codigo-em-conformidade-com-comportamento-preservado/spec.md`.

- **Montagem num só lugar.** `api/src/composition/container.ts` monta repositórios e serviços uma vez. O app e cada arquivo de rota recebem os serviços prontos (`api/src/http/services.ts`), sem importar o Prisma nem os repositórios (G4). Motivo: rotas e serviços ficam testáveis sem banco.
- **Erro de negócio no domínio.** Os serviços lançam o erro de `api/src/domain/errors.ts`, com o código que a API já devolvia, e `api/src/http/errors.ts` traduz o código em status numa tabela única. Motivo: o serviço deixa de conhecer HTTP (G6).
- **Variáveis de ambiente em `api/src/config/env.ts`.** Motivo: G5.
- **Tipos próprios do front em `web/src/api/tickets.ts`.** Motivo: o front deixa de importar arquivos da API (G8), sem pasta compartilhada nem pacote novo.
- **Prompt do modo `openai` em `api/src/integrations/ai-client.ts`.** Ficou o texto que a rota usava, o único que rodava. Motivo: G7, sem mudar o que é enviado à IA.
- **Código e dependências sem uso removidos** (G10), e **o ciclo entre serviços desfeito** (G9): a referência do chamado foi para `api/src/domain/ticket.ts`, que os dois serviços usam.

### Documentação para agentes

Agentes de código leem um índice curto e só abrem o detalhe quando precisam. A decisão completa está em `docs/F07-documentacao-para-agentes/spec.md`.

- **`AGENTS.md` como índice**, com no máximo 60 linhas: comandos, contas, regras de camada por pasta e onde está cada detalhe.
- **`CLAUDE.md` aponta para o `AGENTS.md`.** Traz um título, uma frase que manda ao índice e a linha `@AGENTS.md`, que o importa. Motivo: um só índice para qualquer agente, sem duas versões que divergem.
- **As regras com texto e ferramenta em `gates/README.md`**, ao lado da lista que o comando usa.
- **Processo e guias em `docs/agent-guides/`.** O índice de processo foi para `docs/agent-guides/processo.md`, e os guias foram corrigidos onde contrariavam o PRD.
- **Conferência em `npm test`.** `scripts/lib/agent-docs.test.mjs` confere caminhos, comandos, placeholders e regras do índice contra o repositório.
- **Só uma sessão nova lê a versão nova do arquivo de instruções.** Uma sessão aberta continua com o índice que leu ao começar.

### Outras decisões

- **Subida (F01):** a seed cria só o que falta (`api/prisma/seed.ts`); as dependências são reinstaladas só quando falta a instalação, quando o lockfile muda ou quando muda o sistema ou a arquitetura da máquina (`scripts/lib/dependencies.mjs`); `npm run down` preserva banco e anexos, e `npm run down -- --wipe` apaga os dois (`scripts/down.mjs`).
- **Gates (F03):** uma ferramenta pronta por regra, com verificações próprias onde ela deixa passar uma violação, e uma lista final única `<ID> <arquivo>` (`gates/run.mjs`, `gates/lib/rules.mjs`).
- **Exemplos (F05):** o formato do `kit-gates/`, com `manifesto` e arquivos `.modelo`, aplicados e desfeitos por `npm run gates:exemplos` (`gates/examples.mjs`).
- **Hook (F06):** `core.hooksPath` aponta para `.githooks/` na configuração local do repositório (`scripts/lib/git-hooks.mjs`), e o hook roda todos os gates.
- **Registro (F08):** uma seção `## INC-NN` por entrada, com campos rotulados e o hash do commit da mudança no harness, conferidos em `npm test` (`scripts/lib/incidents.mjs`).

## Registro de incidentes

O registro guarda os erros reais de agentes durante a construção do harness e a mudança no harness que impede cada um de se repetir: [docs/incidentes.md](docs/incidentes.md).

Para conferir uma entrada, rode `git show --stat <hash>`, em que \<hash\> é o valor do campo `Commit` dela. O comando mostra o commit e os arquivos do harness que ele mudou.
