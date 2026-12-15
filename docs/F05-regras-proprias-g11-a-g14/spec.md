# Spec: Regras próprias G11 a G14

Complexidade: `medium`. A feature acrescenta quatro regras ao comando de gates, corrige o que o código ainda viola nelas e entrega um exemplo de violação versionado por regra. Ela não mexe na API HTTP nem no schema do banco, por isso as seções `API Contracts` e `Data Model` foram omitidas.

## Technical Overview

**What:** `npm run gates` passa a verificar também G11 a G14, com a mesma lista final (`<ID> <arquivo>`) e o mesmo código de saída. O código do Balcão é corrigido para passar nas quatro. Cada regra ganha motivação documentada e um exemplo de violação em `gates/exemplos/`, no formato do `kit-gates/`, que só vira código quando é aplicado. `npm run gates:exemplos` aplica cada exemplo, roda os gates, confere a linha e desfaz.

**Why:** as dez invariantes deixam passar quatro desvios que o Balcão já teve ou pode ter: endereço e pasta escritos à mão (G5 olha só a leitura do ambiente), acesso ao Prisma fora de `repositories/` (G4 olha só `http/`), chamada de rede fora de `web/src/api/` (nenhuma regra trata da rede no front) e domínio que depende de outra camada (G4 e G6 não olham `domain/`).

**Scope**

**Entrada:**
- F03: `npm run gates`, a lista final e a escolha de regras por argumento (`npm run gates -- G11`).
- F04: código que passa em G1 a G10.

**Included:**
- Regras G11 a G14 no comando de gates, na mesma tabela de regras e na mesma lista.
- Correção das violações atuais de G11, G12 e G13, sem supressão e sem tirar arquivo da verificação.
- Motivação de cada regra em `gates/exemplos/README.md` e em `gates/lib/rules.mjs`.
- Um exemplo de violação versionado por regra e o comando `npm run gates:exemplos`.

**Saída:** as regras próprias, com texto, motivação, ferramenta e como aplicar o exemplo, em `gates/exemplos/README.md` (F07 e F09).

**Fica para outra feature:**

| O quê | Feature |
|---|---|
| Rodar os gates antes de cada commit | F06 |
| Citar as regras próprias no `AGENTS.md` | F07 |
| Levar regras, ferramentas e o modo de aplicar os exemplos ao README | F09 |

## Architecture Impact

Componentes afetados: `gates/` (tabela de regras, configurações, uma verificação nova, o comando dos exemplos e a pasta `gates/exemplos/`), `package.json` da raiz, e em `api/src/` e `web/src/` só os arquivos que violam G11, G12 ou G13 hoje.

```mermaid
graph TD
    N["npm run gates"] --> R["gates/run.mjs"]
    R --> E["ESLint: G2, G5 e G13 (fetch, XMLHttpRequest)"]
    R --> D["dependency-cruiser e references.mjs: G4, G6 a G9, G12, G13 (axios), G14"]
    R --> A["addresses.mjs: G11"]
    R --> O["Demais: G1, G3, G10"]
    E --> L["Lista única: ID e arquivo"]
    D --> L
    A --> L
    O --> L
    X["npm run gates:exemplos"] --> M["gates/examples.mjs"]
    M --> G["gates/exemplos/G11 a G14: manifesto e .modelo"]
    M --> N
```

**Ligações que deixam de existir:** `api/src/jobs/triage-worker.ts` com `@prisma/client`; `web/src/pages/TicketDetailPage.tsx` com `fetch`, `API_URL` e `getToken`.

## Technical Decisions

### Decisão em aberto do PRD

| ID | Chosen Approach | Motivo | Alternative Considered | Trade-off |
|---|---|---|---|---|
| DA-13 | Formato do `kit-gates/`, em `gates/exemplos/<ID>-<nome>/`: um `manifesto` (`regra=` e `cita=`) e os arquivos `.modelo` em `arquivos/`, com o caminho de destino espelhado. Aplicar é copiar o `.modelo` sem o sufixo; desfazer é apagar a cópia. `npm run gates:exemplos` faz isso por regra e confere a linha | O avaliador já conhece o formato, nenhuma ferramenta lê `.modelo`, e a conferência pode ser automática | Patch do Git, que deixa de aplicar quando o código em volta muda; arquivo comum fora de `src/`, que depende de nenhuma ferramenta passar a ler `gates/exemplos/` | Um comando a mais para manter. O `kit-gates/verificar.sh` não serve: ele só lê a própria pasta |

### Decisões da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| G11 no código de teste | Os endereços usados pelos testes ficam em `api/src/config/test-hosts.ts`. Testes e `api/src/http/test-server.ts` importam de lá | Testes sem endereço fixo, com host reservado que não resolve e o endereço devolvido pelo `listen()`, o que depende de DNS e de conectar em `::` no Linux e no macOS | `config/` ganha um arquivo que só os testes usam |
| Onde fica a motivação | `gates/exemplos/README.md`, com regra, motivação, ferramenta e como aplicar cada exemplo. A motivação curta também fica em `gates/lib/rules.mjs` | Seção no `README.md` agora, que a F09 reescreve; `docs/regras-proprias.md`, longe dos exemplos | A F09 copia o conteúdo para o README |
| Alcance da G11 | Qualquer ocorrência em qualquer arquivo de texto de `api/src/` e `web/src/` fora de `config/`, inclusive comentário, CSS, JSON e HTML, mais o texto montado no próprio arquivo | Só texto usado pelo código, sem comentário | Um comentário com `localhost` passa a ser violação |

### Regra e ferramenta

| Regra | Ferramenta | Origem | Destino proibido |
|---|---|---|---|
| G11 | Verificação própria `gates/lib/addresses.mjs` | Todo arquivo de `api/src/` fora de `api/src/config/` e de `web/src/` fora de `web/src/config/` | `localhost`, `127.0.0.1` e caminho em `/tmp` |
| G12 | dependency-cruiser e `references.mjs`, como a G4 | `api/src/` fora de `api/src/repositories/` | `@prisma/client` e `.prisma/client` |
| G13 | Regra própria no ESLint `no-network-outside-api`, com apoio dos tipos, para `fetch` e `XMLHttpRequest`; dependency-cruiser e `references.mjs` para `axios` | `web/src/` fora de `web/src/api/` | O `fetch` e o `XMLHttpRequest` globais; o pacote `axios` |
| G14 | dependency-cruiser e `references.mjs` | `api/src/domain/` | Tudo fora de `api/src/domain/`: arquivo do projeto, pacote e módulo do Node |

### Formas de violação que cada regra acusa

| Regra | Formas |
|---|---|
| G11 | O texto em qualquer lugar do arquivo: string, template, comentário, folha de estilo, JSON e HTML. `localhost` sem diferença de maiúsculas, inclusive dentro de outra palavra, como `isLocalhost`. `127.0.0.1` em qualquer posição, inclusive numa URL com porta. `/tmp` no início de um caminho absoluto, seguido de `/` ou do fim do texto, como `'/tmp'` e `'/tmp/balcao/x'`. Também o texto montado no próprio arquivo, por concatenação, template ou constante, como `'local' + 'host'` e `` `${'127.0.0'}.1` `` |
| G12 | As formas da G4 na F03, aplicadas a `@prisma/client`, a subcaminhos dele e a `.prisma/client`: `import`, `import type`, `import { type X }`, import só por efeito, `export ... from`, `export * from`, `import()`, `require()`, `import x = require()`, tipo `import('...')`, `typeof import('...')`, caminho emendado ou guardado em constante, apelido de caminho e o módulo real que o Vitest carrega (`importActual`, `importMock`, `importOriginal`). Vale também para testes |
| G13 | `fetch` e `XMLHttpRequest` globais por chamada direta, por `window`, `globalThis` e `self`, com acesso por colchetes, guardados em constante ou desestruturados (`const { fetch: buscar } = window`), e `new XMLHttpRequest()`. Para `axios`, as formas de import da linha da G12, inclusive só de tipo, mesmo sem o pacote instalado. Não é violação: função ou variável local chamada `fetch` ou `axios`, e funções de `web/src/api/` com nome parecido, como `fetchTickets` |
| G14 | As formas de import da linha da G12, para qualquer destino fora de `api/src/domain/`: arquivo de outra pasta de `api/src/`, pacote (como `zod`), módulo do Node (`node:crypto` ou `crypto`), `/// <reference path>` e `/// <reference types>`. Vale também para testes em `domain/`. Import entre arquivos de `domain/` é permitido |

## Component Overview

**Gates:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `gates/lib/rules.mjs` | Modified | Tabela de regras | Acrescentar G11 a G14, com texto, motivação e ferramenta. A ferramenta da G13 é uma lista: lint e imports |
| `gates/run.mjs` | Modified | Comando | Aceitar regra com mais de uma ferramenta e juntar as linhas dela |
| `gates/lib/addresses.mjs` | New | G11 | Listar os arquivos das duas partes fora de `config/`, ler o texto inteiro e o texto montado pelo código, e devolver uma violação por arquivo |
| `gates/lib/lint.mjs` | Modified | G2, G5 e G13 | Separar a regra nova como G13 e incluir G13 no arquivo que não foi lido por erro de sintaxe |
| `gates/config/eslint.config.mjs` | Modified | Configuração | Ligar `no-network-outside-api` em `web/src/`, fora de `web/src/api/` |
| `gates/config/no-network-outside-api.mjs` | New | Regra da G13 | Reconhecer `fetch` e `XMLHttpRequest` pelo símbolo declarado na biblioteca do DOM, e não pelo nome escrito |
| `gates/config/dependency-cruiser.cjs` | Modified | Configuração | Regras G12, G13 (`axios`) e G14 |
| `gates/lib/references.mjs` | Modified | Vínculos que não são import | Aplicar G12, G13 e G14; aceitar destino proibido escrito como "tudo menos", que a G14 usa |
| `gates/lib/imports.mjs` | Modified | Imports | Levar as linhas de G12, G13 e G14 à lista |
| `gates/lib/unparsed.mjs` | Modified | Erro de sintaxe | Reprovar o arquivo também em G11, G12, G13 e G14 quando elas deixam de conferi-lo |
| `gates/examples.mjs` | New | Comando dos exemplos | Ver o detalhe abaixo |
| `gates/exemplos/README.md` | New | Documentação | Ver o detalhe abaixo |
| `gates/exemplos/G11-endereco-no-front/manifesto` | New | Exemplo | `regra=G11`, `cita=web/src/components/LinkDaApi.tsx` |
| `gates/exemplos/G11-endereco-no-front/arquivos/web/src/components/LinkDaApi.tsx.modelo` | New | Exemplo | Componente com um link para `http://localhost:4000/api/health` |
| `gates/exemplos/G12-prisma-no-servico/manifesto` | New | Exemplo | `regra=G12`, `cita=api/src/services/resumo-de-usuarios.ts` |
| `gates/exemplos/G12-prisma-no-servico/arquivos/api/src/services/resumo-de-usuarios.ts.modelo` | New | Exemplo | Função que formata um usuário, com o tipo importado só como tipo de `@prisma/client` |
| `gates/exemplos/G13-fetch-na-pagina/manifesto` | New | Exemplo | `regra=G13`, `cita=web/src/pages/StatusDaApi.tsx` |
| `gates/exemplos/G13-fetch-na-pagina/arquivos/web/src/pages/StatusDaApi.tsx.modelo` | New | Exemplo | Página que chama `window.fetch` com o endereço de `web/src/config/` |
| `gates/exemplos/G14-dominio-importa-repositorio/manifesto` | New | Exemplo | `regra=G14`, `cita=api/src/domain/prazo-do-chamado.ts` |
| `gates/exemplos/G14-dominio-importa-repositorio/arquivos/api/src/domain/prazo-do-chamado.ts.modelo` | New | Exemplo | Função de prazo que recebe a interface do repositório, importada só como tipo de `../repositories/ticket-repository` |
| `gates/test/addresses.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/examples.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/imports.test.mjs` | Modified | Testes | Casos de G12, G13 (`axios`) e G14 |
| `gates/test/lint.test.mjs` | Modified | Testes | Casos de G13 (`fetch` e `XMLHttpRequest`) |
| `gates/test/report.test.mjs` | Modified | Testes | IDs G11 a G14 válidos e regra com duas ferramentas |

**Raiz:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `package.json` | Modified | Porta de entrada | Script `gates:exemplos`, que roda `node gates/examples.mjs` |

**API:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `api/src/config/test-hosts.ts` | New | Endereços dos testes | Host de loopback do servidor de teste, URL de banco dos testes, URL de banco que não responde e as origens do front que os testes conferem |
| `api/src/http/test-server.ts` | Modified | Servidor de teste | Montar a URL com o host de `config/test-hosts.ts` |
| `api/src/http/app.test.ts` | Modified | Testes | Usar os valores de `config/test-hosts.ts`. Os dois casos continuam |
| `api/src/http/errors.test.ts` | Modified | Testes | Idem |
| `api/src/http/responses.test.ts` | Modified | Testes | Idem, com a URL de banco que não responde |
| `api/src/http/routes.test.ts` | Modified | Testes | Idem |
| `api/src/main.ts` | Modified | Entrada | Mensagem `API rodando na porta <porta>`, sem endereço. A subida espera só o texto `API rodando` |
| `api/src/repositories/ticket-repository.ts` | Modified | Repositório | Consulta dos chamados com triagem pendente, na ordem e no limite que o worker usa hoje |
| `api/src/jobs/triage-worker.ts` | Modified | Worker | Usar o repositório de chamados, sem conexão própria. Mesma consulta, mesmas atualizações e mesmos logs |

**Front:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `web/src/api/tickets.ts` | Modified | Acesso à API | Função de download do anexo, com o token e o endereço que o front já usa, que devolve o conteúdo ou indica a falha |
| `web/src/pages/TicketDetailPage.tsx` | Modified | Página | Chamar a função nova. Os imports que sobram (`API_URL` e `getToken`) saem. Mensagem de erro e nome do arquivo baixado não mudam |

Nenhum arquivo é removido. `kit-gates/` não muda.

### Detalhe dos componentes

**`addresses.mjs` (G11)**
- A lista de arquivos vem de `sources.mjs`, como nas outras regras, e cobre código, folha de estilo, JSON, HTML e qualquer outro arquivo de texto de `api/src/` e `web/src/`. Ficam de fora só `api/src/config/` e `web/src/config/`, as pastas que definem a regra.
- Cada arquivo é lido inteiro, com comentários. Em código, também conta o texto que `literals.mjs` monta com as constantes do próprio arquivo.
- Uma linha por arquivo, mesmo com várias ocorrências. O detalhe traz linha e texto de cada ocorrência.
- Código com erro de sintaxe ainda tem o texto lido, mas a montagem fica sem conferir: o arquivo sai como G11, como `unparsed.mjs` faz nas outras regras.

**`no-network-outside-api.mjs` (G13)**
- Usa o programa TypeScript da parte, como a regra da G5. Uma referência é violação quando o símbolo dela é a declaração global de `fetch` ou de `XMLHttpRequest`, seja pelo nome solto, seja como propriedade de `window`, `globalThis` ou `self`.
- Um nome declarado no próprio arquivo ou importado de outro módulo não é o global e não é acusado.

**`dependency-cruiser.cjs`**
- G12: origem `^api/src/`, exceto `^api/src/repositories/`; destino os mesmos pacotes da G4.
- G13: origem `^web/src/`, exceto `^web/src/api/`; destino o pacote `axios`.
- G14: origem `^api/src/domain/`; destino tudo que não está em `^api/src/domain/`, inclusive módulo do Node e pacote não instalado.

**`examples.mjs`**
- Sem argumento, roda os quatro exemplos. Com IDs, só os das regras pedidas. ID fora de G11 a G14 é erro, com a lista válida.
- Recusa rodar com `git status` sujo e não muda nada.
- Primeiro roda `npm run gates` sem exemplo aplicado: a linha de base. Se ela falhar, o resultado final é falha, e os exemplos rodam mesmo assim para mostrar o restante.
- Para cada exemplo: se o destino de um `.modelo` já existe, o exemplo sai como pulado e conta como falha. Senão, copia os `.modelo` sem o sufixo, roda os gates, guarda a saída numa pasta temporária, desfaz a cópia e as pastas que criou, e classifica. `barrada` exige código diferente de zero e, na lista final, a linha exata `<regra> <cita>`.
- Na interrupção (`SIGINT`, `SIGTERM` ou `SIGHUP`), desfaz o exemplo em andamento e sai pelo mesmo sinal.
- Termina com uma linha por exemplo, o caminho dos logs e código 0 só com a linha de base passando, todos `barrada` e o `git status` limpo.
- Recebe a raiz e o comando de gates como parâmetros, para os testes usarem um comando falso.

**`gates/exemplos/README.md`**
- Uma tabela com as quatro regras: ID, texto da regra, motivação e ferramenta. O texto e a motivação são os do PRD.
- Como aplicar à mão cada exemplo: o comando que copia o `.modelo`, `npm run gates`, a linha esperada e o comando que desfaz.
- Como conferir todos: `npm run gates:exemplos` e `npm run gates:exemplos -- G13`.
- Aviso de que cada exemplo cria um arquivo que ninguém importa, então a lista também traz uma linha G10 desse arquivo.

**Exemplos**
- Cada `.modelo` é código válido: sem erro de tipo e sem erro de lint além da própria regra. Assim, a linha da regra é o motivo da falha. A G10 do arquivo novo é inevitável, como no `kit-gates/`.
- Nenhum exemplo fica dentro de `api/src/` ou `web/src/`. O sufixo `.modelo` impede que qualquer ferramenta os leia.

## Business Rules

- G11 a G14 entram na mesma lista, no formato `<ID> <arquivo>`, ordenadas depois da G10.
- `npm run gates -- G11 G12 G13 G14` roda só as regras próprias.
- Código 0 só sem nenhuma violação de G1 a G14.
- Nenhuma configuração exclui arquivo de `api/src/` ou `web/src/`, além das pastas que definem cada regra: `config/` na G11, `repositories/` na G12, `web/src/api/` na G13 e `domain/` como único destino permitido na G14.
- Os exemplos só existem como `.modelo` em `gates/exemplos/`. Com nenhum aplicado, `npm run gates` passa.

## UX Flows

1. Quem lê `gates/exemplos/README.md` encontra cada regra própria, a motivação, a ferramenta e o modo de aplicar o exemplo.
2. O avaliador copia o `.modelo` de uma regra e roda `npm run gates`.
3. O comando falha, e a lista final traz a linha com o ID da regra e o arquivo copiado.
4. O avaliador apaga o arquivo copiado, e os gates voltam a passar.
5. Quem muda a configuração das regras próprias roda `npm run gates:exemplos` para conferir as quatro de uma vez.

## Error Handling

O PRD não tem bloco de `Error Handling` para esta feature. Os casos abaixo decorrem das `Capabilities`, da DA-13 ou são premissas técnicas:

| Caso | Comportamento |
|---|---|
| Exemplo aplicado e não desfeito | `npm run gates` falha com a linha da regra até o arquivo ser apagado |
| `npm run gates:exemplos` com `git status` sujo | Recusa, lista as pendências e não aplica nada |
| Destino de um exemplo já existe | O exemplo sai como pulado, nada é sobrescrito, e o comando termina com erro |
| Linha de base falha | Os exemplos rodam, e o comando termina com erro dizendo que o resultado não vale |
| Regra desconhecida no argumento | Parar e listar as regras válidas, nos dois comandos |
| Comando dos exemplos interrompido | Desfazer o exemplo em andamento e sair pelo mesmo sinal |
| Arquivo com erro de sintaxe | Linha também em cada regra própria que deixa de conferi-lo |

## Assumptions

- **PT-01** Teste em `api/src/domain/` também está sujeito à G14. Um teste ali que importa `vitest` é violação. Hoje não há nenhum.
- **PT-02** Na G11, `localhost` é procurado sem diferença de maiúsculas, também dentro de outra palavra. `/tmp` conta no início de um caminho absoluto, seguido de `/` ou do fim do texto. Um arquivo binário não é lido.
- **PT-03** A G12 trata `.prisma/client`, o cliente gerado, como `@prisma/client`, do mesmo jeito que a G4 da F03.
- **PT-04** Na G13, qualquer import de `axios` conta como uso, inclusive só de tipo, como as regras de import da F03.
- **PT-05** Na G14, módulo do Node e pacote estão fora de `domain/` e contam como violação.
- **PT-06** A mensagem do log da API muda para `API rodando na porta <porta>`. Ela não faz parte da API HTTP, e a subida espera só `API rodando` (`scripts/lib/services.mjs:23`).
- **PT-07** O worker passa a usar o cliente de `api/src/repositories/prisma.ts`, com a mesma configuração de log da API. A consulta, as atualizações e as mensagens do worker não mudam.
- **PT-08** Valem para G11 a G14 os limites da PT-06 da F03: o texto que vem de fora do arquivo ou que uma função monta, como `join()`, não é visto.
- **PT-09** Cada exemplo cria um arquivo que ninguém importa, então a lista também traz uma linha G10 dele, como no `kit-gates/`.
- **PT-10** `api/src/config/test-hosts.ts` é usado só por testes e por `api/src/http/test-server.ts`. A G10 conta o uso por teste, como na PT-05 da F03.
- **PT-11** Os valores que um teste usa dentro de `vi.hoisted` não podem vir de import estático, que ainda não foi avaliado. Nesse bloco, o módulo `config/test-hosts.ts` é carregado com `import()`.

**Observado no código (`main` em `91bea23`):**
- G11: `api/src/main.ts:7`, `api/src/http/test-server.ts:16`, `api/src/http/app.test.ts:8`, `:33-35`, `:39` e `:41`, `api/src/http/errors.test.ts:9`, `api/src/http/responses.test.ts:13` e `api/src/http/routes.test.ts:12`. As outras linhas da tabela do PRD já foram para `config/` na F04.
- G12: `api/src/jobs/triage-worker.ts:1`, com a conexão própria na linha 5.
- G13: `web/src/pages/TicketDetailPage.tsx:90`.
- G14: `api/src/domain/errors.ts` e `api/src/domain/ticket.ts` não têm imports.
- O `kit-gates/verificar.sh` lê as violações só da pasta dele (`$AQUI/violacoes`).

**Não verificado:**
- `npm run gates` na `main` atual. As dependências de `web/` e `gates/` não estavam instaladas nesta cópia. A avaliação da F04 registrou código 0 e lista vazia na branch, com a mesma árvore da `main`.
- Se o símbolo de `window.fetch`, `globalThis.fetch` e `self.fetch` leva, no TypeScript 5.9.3, à mesma declaração global de `fetch`.
- O comportamento das regras novas, que ainda não existem.

## Testing Strategy

Os testes dos gates usam `node --test` e o repositório mínimo de `gates/test/project.mjs`, como na F03. Os testes da API continuam no Vitest e rodam na G3.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `gates/test/addresses.test.mjs` | Integration | G11 | Todas as formas da tabela e as pastas permitidas |
| `gates/test/imports.test.mjs` | Integration | G12, G13 (`axios`) e G14 | Todas as formas da tabela, em cada regra |
| `gates/test/lint.test.mjs` | Integration | G13 (`fetch` e `XMLHttpRequest`) | Todas as formas da tabela e os nomes locais |
| `gates/test/report.test.mjs` | Unit | Lista e argumentos | IDs novos e regra com duas ferramentas |
| `gates/test/examples.test.mjs` | Integration | `examples.mjs` | Classificação, desfazer, recusa e interrupção |
| `api/src/http/*.test.ts` | Unit | Testes existentes | Continuam passando com os valores de `config/test-hosts.ts` |

| Test Function | File | Assertions |
|---|---|---|
| `acusa endereço e pasta em cada forma de escrever` | `addresses.test.mjs` | Linha G11 por arquivo, em `api/src/` e `web/src/` |
| `acusa o endereço em comentário, folha de estilo, JSON e HTML` | `addresses.test.mjs` | Linha G11 |
| `acusa o texto montado no próprio arquivo` | `addresses.test.mjs` | Linha G11 com concatenação, template e constante |
| `aceita o endereço em config/ e o uso de os.tmpdir()` | `addresses.test.mjs` | Nenhuma linha G11 |
| `acusa o arquivo de teste` | `addresses.test.mjs` | Linha G11 em `*.test.ts` |
| `acusa o Prisma fora de repositories/ em cada forma` | `imports.test.mjs` | Linha G12, inclusive só de tipo e em teste |
| `aceita o Prisma em repositories/ e o cliente compartilhado fora dela` | `imports.test.mjs` | Nenhuma linha G12 |
| `acusa axios fora de web/src/api/, mesmo sem o pacote instalado` | `imports.test.mjs` | Linha G13 |
| `acusa import de domain/ para fora em cada forma` | `imports.test.mjs` | Linha G14 para arquivo, pacote, módulo do Node e referência |
| `aceita import entre arquivos de domain/` | `imports.test.mjs` | Nenhuma linha G14 |
| `acusa fetch e XMLHttpRequest globais em cada forma` | `lint.test.mjs` | Linha G13 |
| `não confunde nome local ou função da API com o global` | `lint.test.mjs` | Nenhuma linha G13 |
| `aceita a rede em web/src/api/` | `lint.test.mjs` | Nenhuma linha G13 |
| `aceita G11 a G14 como argumento e recusa o resto` | `report.test.mjs` | Só as pedidas; erro com a lista válida |
| `junta numa só regra as linhas de duas ferramentas` | `report.test.mjs` | Linhas G13 do lint e dos imports, sem repetição |
| `classifica como barrada só com a linha exata e código de erro` | `examples.test.mjs` | Resultado por exemplo e código final |
| `desfaz o exemplo e as pastas que criou` | `examples.test.mjs` | `git status` limpo |
| `recusa rodar com o repositório sujo` | `examples.test.mjs` | Código de erro, nada aplicado |
| `não sobrescreve arquivo que já existe` | `examples.test.mjs` | Exemplo pulado, arquivo intacto |
| `desfaz o exemplo em andamento na interrupção` | `examples.test.mjs` | Saída pelo sinal, `git status` limpo |

**Cenários no ambiente real:** rodar `npm run gates` com nada aplicado; aplicar cada exemplo à mão e desfazer; rodar `npm run gates:exemplos`; rodar o `kit-gates/`; subir a cópia e conferir a triagem e o download do anexo.

## PRD Traceability

| PRD block | Destino |
|---|---|
| Consumes | `Scope` (Entrada) |
| Provides | `Scope` (Saída) e `gates/exemplos/README.md` em `Component Overview` |
| Capabilities | `Technical Decisions`, `Component Overview` e `Business Rules` |
| Experience | `UX Flows` |
| DA-13 | `Technical Decisions` |
