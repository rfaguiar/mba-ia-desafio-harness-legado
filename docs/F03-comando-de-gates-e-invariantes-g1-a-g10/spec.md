# Spec: Comando de gates e invariantes G1 a G10

Complexidade: `complex`. A feature cria um comando, cinco ferramentas configuradas e as verificações próprias que fecham o que elas deixam passar. Ela não mexe na API HTTP nem no schema do banco, por isso as seções `API Contracts` e `Data Model` foram omitidas.

## Technical Overview

**What:** `npm run gates` verifica as dez invariantes, roda todas até o fim e termina com uma linha por violação, como `G4 api/src/http/routes/stats.ts`. Sai com código 0 só quando a lista está vazia.

**Why:** nenhum `package.json` de `api/` ou `web/` declara ferramenta de lint, e não há um comando que reúna as verificações. O agente não tem como saber o que violou nem onde.

**Scope**

**Entrada (F01):** dependências instaladas pela subida.

**Included:**
- Comando de gates, com lista final, código de saída e escolha de regras por argumento.
- Ferramentas e configuração de G1 a G10, na pasta nova `gates/`.
- Instalação dessas ferramentas pela subida.

**Saída:** o comando e a lista (F04, F05, F06, F07 e F09), as verificações de tipo e de lint (F06) e a tabela de regras e ferramentas (F07 e F09).

**Fica para outra feature:**

| O quê | Feature |
|---|---|
| Corrigir as violações do legado. Até lá, o comando completo sai com erro | F04 |
| Regras G11 a G14 e os exemplos de violação | F05 |
| Rodar os gates antes de cada commit | F06 |
| Citar o comando e as regras no `AGENTS.md` | F07 |
| Documentar regras e ferramentas no README | F09 |

**Pontos de encaixe, sem decidir pelas outras features:** a F05 acrescenta regras à mesma tabela e às mesmas configurações. A F06 chama o comando com as regras que quiser.

## Architecture Impact

Componentes afetados: pasta nova `gates/`, `package.json` da raiz e a etapa de dependências da subida. Nada muda em `api/` nem em `web/`.

```mermaid
graph TD
    N["npm run gates"] --> R["gates/run.mjs"]
    R --> T["TypeScript: G1"]
    R --> E["ESLint: G2 e G5"]
    R --> V["Vitest: G3"]
    R --> D["dependency-cruiser: G4, G6, G7, G8, G9"]
    R --> K["Knip: G10"]
    T --> L["Lista única: ID, arquivo e dependência"]
    E --> L
    V --> L
    D --> L
    K --> L
    L --> S["Detalhes, depois a lista, depois o código de saída"]
```

As ferramentas rodam ao mesmo tempo e não dependem umas das outras. Cada uma devolve violações no mesmo formato: ID da regra, arquivo a partir da raiz e, para dependência sem uso, o nome dela.

## Technical Decisions

### Decisões em aberto do PRD

| ID | Chosen Approach | Motivo | Alternative Considered | Trade-off |
|---|---|---|---|---|
| DA-09 | Ferramentas prontas, com verificações próprias onde elas deixam passar uma violação: três regras no ESLint, a leitura de vínculos que não são import e os complementos da G10. Ver as tabelas abaixo | As ferramentas acusam as formas comuns. O teste com formas diferentes mostrou exceções embutidas que nenhuma opção desliga | Acrescentar o madge para a G9, que o dependency-cruiser já cobre; verificador próprio para G4 a G10, com muito mais código a manter; aceitar as exceções, que deixariam violação sem linha | Código próprio para manter, e ajustes por dentro do Knip 6.55.0, que cada troca de versão obriga a conferir |
| DA-10 | `npm run gates`, um script Node que lê a saída estruturada de cada ferramenta. Aceita regras como argumento: `npm run gates -- G1 G2` | O nome é o do PRD e do kit, e a saída estruturada não depende do texto das mensagens | `npm run check`, nome genérico; ler o texto das ferramentas, que pode mudar e esconder uma violação | O TypeScript não tem saída em JSON, e o texto dele é lido |

**Regra e ferramenta:**

| Regra | Ferramenta | Alcance |
|---|---|---|
| G1 | Compilador TypeScript | Todo arquivo TypeScript ou JavaScript de `api/` e `web/`, inclusive os de configuração |
| G2 | ESLint com typescript-eslint | Idem |
| G3 | Vitest da própria API | `api/src/**/*.test.ts` |
| G4 | dependency-cruiser e leitura própria dos vínculos que não são import | `api/src/http/` |
| G5 | Regra própria no ESLint, com apoio dos tipos | `api/src/` fora de `config/`, e `web/src/` fora de `config/` |
| G6 | Idem à G4 | `api/src/services/`, inclusive testes |
| G7 | Idem à G4 | `api/` e `web/`, fora de `api/src/integrations/` |
| G8 | Idem à G4 | `web/` inteiro |
| G9 | dependency-cruiser | `api/src/` e `web/src/` |
| G10 | Knip, com ajustes e complementos próprios | `api/` e `web/` |

**Regras próprias no ESLint:** `no-env-outside-config` (G5), `no-indirect-require` (G2: `require` guardado ou chamado por outra via, que esconderia o módulo) e `no-jsdoc-any` (G2: `any` em JSDoc, no JavaScript).

**Ajustes internos do Knip 6.55.0.** O `gates/lib/knip.mjs` carrega cada um antes da ferramenta. Todos trocam um método ou um resultado interno dela, porque não há opção para o mesmo efeito:

| Ajuste | O que o Knip aceita sem ele |
|---|---|
| `knip-entry-exports.mjs` | Export sem uso em arquivo que um plugin registra como entrada, como teste e configuração |
| `knip-optional-peers.mjs` | Dependência que é só par opcional de um pacote em uso |
| `knip-own-file-uses.mjs` | Export citado só no próprio arquivo, como no tipo de outro export |
| `knip-module-reads.mjs` | Todos os exports de um módulo passado adiante inteiro (`import()`, `import * as`). Aqui o compilador TypeScript diz quais nomes são lidos |
| `knip-star-reexports.mjs` | `export * from` que não leva nenhum nome usado |

**Custo de manutenção:** os ajustes usam partes do Knip que não são públicas. Por isso a versão é exata e, se um método ou campo conferido por eles sumir, a G10 quebra com a mensagem "O Knip mudou por dentro", em vez de aprovar. Uma mudança de comportamento com os mesmos nomes só aparece nos testes. Para trocar a versão, rode `npm test --prefix gates` e o `kit-gates/`, e reveja a tabela acima.

### Decisão da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Lugar das ferramentas | Pasta própria `gates/`, com `package.json` e lockfile, instalada pela subida | Na raiz, onde `api/` e `web/` achariam esses pacotes sem declará-los; duplicadas em `api/` e `web/` | Um terceiro `node_modules` para instalar |

### Formas de violação que cada regra acusa

| Regra | Formas |
|---|---|
| G4, G6, G7, G8 | `import`; `import type`; `import { type X }`; `import` só por efeito; `export ... from`; `export * from`; `export type ... from`; `import()` com texto fixo; `require()`; `import x = require()`; tipo `import('...')` e `typeof import('...')`. Também subcaminho do pacote, como `openai/error`, e, na G8, `/// <reference path>` e import com sufixo do Vite, como `?raw`. Também o caminho emendado ou guardado em constante, o apelido de caminho do `tsconfig` e do Vite e, na G4, na G6 e na G7, o módulo real que o Vitest carrega (`importActual`, `importMock` e o `importOriginal` de `vi.mock`), com qualquer nome de `vi` e com a função escrita no lugar ou declarada no arquivo. Na G6, o tipo global `Express`. Na G8, `import.meta.glob`, `new URL()`, folha de estilo, HTML e JSON |
| G5 | `process.env`, `process['env']`, `process?.env`, desestruturação, com ou sem outro nome, `env` importado de `process` ou `node:process`, `globalThis.process.env`, apelido de `process` e conversão de tipo antes do acesso. As mesmas formas para `import.meta.env` no front |
| G2 | `any` em parâmetro, variável, retorno, genérico, array e `as any`. Variável, parâmetro, import e erro de `catch` sem uso. Só o parâmetro de nome iniciado por `_` é aceito, porque a assinatura pode exigi-lo; variável, import e erro de `catch` com `_` são acusados |
| G9 | Ciclo de dois ou mais arquivos, por qualquer forma de import da primeira linha, inclusive só de tipo |
| G10 | Arquivo nunca alcançado, inclusive CSS; folha de estilo que só um comentário ou um texto cita; export nomeado, padrão, de tipo, de interface e de enum sem uso; export usado só no próprio arquivo; export sem uso nos arquivos de entrada; `export *` que não leva nenhum nome usado; export sem uso de módulo carregado inteiro; export que nenhum `import.meta.glob` lê, pela opção `import`, pela consulta (`?raw`, `?url`) ou por ser de tipo; arquivo de `src/` que não é código e que ninguém cita, inclusive folha de estilo na API; dependência sem uso em qualquer seção do `package.json` |

## Component Overview

**Pasta `gates/`:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `gates/package.json` | New | Ferramentas dos gates | Versões exatas de ESLint, typescript-eslint, dependency-cruiser, Knip e TypeScript. Script `test` |
| `gates/package-lock.json` | New | Lockfile | Gerado pelo npm |
| `gates/run.mjs` | New | Comando | Ler as regras pedidas, conferir a instalação, rodar as ferramentas, imprimir detalhes e lista, definir o código de saída |
| `gates/lib/rules.mjs` | New | Tabela de regras | ID, texto e ferramenta de cada regra. Única lista de IDs válidos |
| `gates/lib/report.mjs` | New | Lista final | Juntar, ordenar, tirar repetição e formatar |
| `gates/lib/tool.mjs` | New | Execução | Rodar uma ferramenta, guardar a saída e reconhecer quando ela quebrou |
| `gates/lib/types.mjs` | New | G1 | Rodar o compilador em cada parte e ler os erros |
| `gates/lib/lint.mjs` | New | G2 e G5 | Rodar o ESLint uma vez e separar as duas regras |
| `gates/lib/unit-tests.mjs` | New | G3 | Conferir que todo arquivo de teste rodou e passou, com nova rodada para os que esperavam atrás de um teste preso |
| `gates/lib/vitest-run.mjs` | New | G3 | Uma rodada do Vitest, encerrada quando ele para de avançar |
| `gates/lib/imports.mjs` | New | G4, G6, G7, G8 e G9 | Rodar o dependency-cruiser e abrir cada ciclo em uma linha por arquivo |
| `gates/lib/unused.mjs` | New | G10 | Rodar o Knip em cada parte, descontar o uso por convenção e juntar os complementos abaixo |
| `gates/lib/sources.mjs` | New | Lista de arquivos | As partes, todo arquivo e todo código de uma pasta, o que é dependência instalada e o que é saída do build |
| `gates/lib/parse.mjs` | New | Leitura de código | AST, comentários e escopos de um arquivo |
| `gates/lib/literals.mjs` | New | Leitura de código | Percorrer a AST e ler os textos que podem ser um caminho, em código, folha de estilo, HTML e JSON |
| `gates/lib/styles.mjs` | New | G8 e G10 | Ler uma folha de estilo sem os comentários, e achar as folhas que ela carrega |
| `gates/lib/unparsed.mjs` | New | Erro de sintaxe | Reprovar o arquivo em cada regra que deixa de conferi-lo |
| `gates/lib/temporary.mjs` | New | Pasta temporária | Criar com o caminho real e apagar no fim ou na interrupção |
| `gates/lib/interrupt.mjs` | New | Interrupção | Desfazer o que está em andamento e encerrar pelo mesmo sinal |
| `gates/lib/vitest-progress.mjs` | New | G3 | Reporter do Vitest que grava cada arquivo que começa e termina, o problema dele e os erros de fora dos testes |
| `gates/lib/references.mjs` | New | G4, G6, G7 e G8 | Vínculos que não passam por um import |
| `gates/lib/vitest-loads.mjs` | New | G4, G6, G7 e G10 | Reconhecer as chamadas do Vitest que carregam o módulo real |
| `gates/lib/indirect-require.mjs` | New | G2, G4, G6 e G7 | Reconhecer o `require` usado fora de uma chamada direta |
| `gates/lib/aliases.mjs` | New | Apelidos de caminho | Ler os de cada `tsconfig` e os do Vite, dizer para onde um texto leva e separar os contextos em que ele leva a lugares diferentes |
| `gates/lib/vite-aliases.mjs` | New | Apelidos de caminho | Processo à parte em que o próprio Vite resolve a configuração |
| `gates/lib/tsconfig.mjs` | New | G10 | Opções do `tsconfig` de uma parte |
| `gates/lib/knip.mjs` | New | G10 | Carregar os ajustes e rodar o Knip |
| `gates/lib/conventions.mjs` | New | G10 | Exports lidos por convenção: configuração de ferramenta, `__mocks__` e `import.meta.glob` |
| `gates/lib/glob-reads.mjs` | New | G10 | Os arquivos que cada `import.meta.glob` carrega, e o export que ele lê |
| `gates/lib/vite-glob.mjs` | New | G8 e G10 | A gramática do padrão de `import.meta.glob`, como expressão regular |
| `gates/lib/named-files.mjs` | New | G10 | Arquivos que o Knip aceita só pelo nome |
| `gates/lib/assets.mjs` | New | G10 | Arquivo de `src/` que não é código e que ninguém cita. Folha de estilo só entra aqui na API, porque a do front é do Knip |
| `gates/lib/manifest.mjs` | New | G10 | Dependência sem uso nas seções que o Knip não confere, numa cópia temporária da parte, sem o `.env`; chave `knip` no `package.json` |
| `gates/lib/dependency-use.mjs` | New | G10 | Sinal de uso das dependências que o Knip credita só pelo nome |
| `gates/lib/module-reads.mjs` | New | G10 | Seguir um módulo entregue inteiro e dizer os nomes lidos |
| `gates/lib/module-demand.mjs` | New | G10 | O que o tipo de um destino pede do módulo |
| `gates/lib/module-exports.mjs` | New | G10 | Os nomes que um pacote exporta, pelos tipos dele |
| `gates/config/eslint.config.mjs` | New | Configuração | Regras de lint, sem comentários de supressão |
| `gates/config/no-env-outside-config.mjs` | New | Regra da G5 | Reconhecer o acesso pelo tipo do objeto, e não pelo nome escrito |
| `gates/config/no-indirect-require.mjs` | New | Regra da G2 | Acusar o `require` por via indireta |
| `gates/config/no-jsdoc-any.mjs` | New | Regra da G2 | Acusar `any` em JSDoc no JavaScript |
| `gates/config/eslint-suppressions.json` | New | Configuração | Vazio: impede que um arquivo de supressões da raiz esconda violação |
| `gates/config/dependency-cruiser.cjs` | New | Configuração | Regras de import e resolução de imports só de tipo |
| `gates/config/alias-resolve.mjs` | New | Configuração | Levar os apelidos de caminho ao dependency-cruiser |
| `gates/config/knip.api.mjs` | New | Configuração | Entradas e arquivos de `api/` |
| `gates/config/knip.web.mjs` | New | Configuração | Entradas e arquivos de `web/`, inclusive CSS |
| `gates/config/knip-compilers.mjs` | New | Texto lido pelo Knip | Tirar as marcações que escondem export, resolver apelidos e reescrever o que ele não entende |
| `gates/config/namespace-reexports.mjs` | New | Texto lido pelo Knip | Tornar conferível o `export * as nome` |
| `gates/config/knip-entry-exports.mjs` | New | Ajuste do Knip | Ver `Technical Decisions` |
| `gates/config/knip-optional-peers.mjs` | New | Ajuste do Knip | Idem |
| `gates/config/knip-own-file-uses.mjs` | New | Ajuste do Knip | Idem |
| `gates/config/knip-module-reads.mjs` | New | Ajuste do Knip | Idem |
| `gates/config/knip-star-reexports.mjs` | New | Ajuste do Knip | Idem |
| `gates/config/tsconfig.api.json` | New | Configuração | Opções de `api/`: estende `api/tsconfig.json` e confere JavaScript |
| `gates/config/tsconfig.api-tools.json` | New | Configuração | Opções de `api/vitest.config.mts` e `api/vitest.integration.config.mts` |
| `gates/config/tsconfig.web.json` | New | Configuração | Opções de `web/src/`: estende `web/tsconfig.json` e confere JavaScript |
| `gates/config/tsconfig.web-tools.json` | New | Configuração | Opções do que está em `web/` fora de `src/`, como `web/vite.config.ts` |
| `gates/test/project.mjs` | New | Apoio aos testes | Montar e apagar um repositório mínimo em pasta temporária |
| `gates/test/report.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/types.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/lint.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/unit-tests.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/unfinished-tests.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/imports.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/unused.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/coverage.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/dependency-use.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/export-use.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/module-reads.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/interrupt.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/temporary.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/install.test.mjs` | New | Testes | Ver `Testing Strategy` |

**Raiz e ambiente:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `package.json` | Modified | Porta de entrada | Script `gates`. Node mínimo passa a 22.13 |
| `scripts/up.mjs` | Modified | Subida | Instalar `gates/` com as demais partes. Node mínimo passa a 22.13 |
| `scripts/lib/copy-config.mjs` | Modified | Descrição da cópia | Acrescentar a pasta `gates/` às partes com dependências |

Nenhum arquivo é removido. `api/`, `web/`, os lockfiles deles e o `kit-gates/` não mudam.

### Detalhe dos componentes

**`run.mjs`**
- Sem argumento, verifica todas as regras. Com IDs, roda só as ferramentas necessárias e mostra só as regras pedidas. ID desconhecido é erro.
- Imprime primeiro o detalhe de cada ferramenta, com linha e mensagem, e por último a lista. Nada é impresso depois dela.
- Sem as dependências instaladas, para e manda rodar `npm run up`. Confere a pasta de cada parte e cada pacote de `gates/package.json`, antes de carregar qualquer módulo que precise deles.
- Um verificador que não carrega, como por erro de sintaxe numa configuração, não impede os outros. As regras dele saem na lista com o arquivo dos gates que falhou. Só os módulos de que o próprio comando depende (`report`, `rules`, `sources`, `tool`, `interrupt` e `temporary`) param tudo, com o arquivo e a linha no erro do Node.

**`tool.mjs`**
- Ferramenta que não termina, devolve saída ilegível ou sai com erro sem apontar violação conta como falha de cada regra dela. A linha traz o arquivo de configuração da ferramenta, e o detalhe traz a saída de erro.
- Cada ferramenta roda num grupo de processos próprio. No tempo limite, que é de 5 minutos no total, ou por falta de avanço no Vitest, e na interrupção do comando, o grupo inteiro é encerrado, e só ele.
- O código de saída de uma ferramenta não basta: o dependency-cruiser sai com 0 no modo JSON mesmo quando há violação.

**`types.mjs`**
- A lista de arquivos vem de `sources.mjs`, e não do `include` de um `tsconfig`, que ignora nome iniciado por ponto e o JavaScript de mesmo nome que um TypeScript. O comando grava a lista num `tsconfig` temporário, que estende o de `gates/config/`. Os de `gates/config/` só dão as opções do compilador.
- Os `.d.ts` do projeto são conferidos em `api/` e em `web/`, dentro e fora de `src/`. Os erros dos que vêm das dependências ficam fora da lista.

**`lint.mjs` e `eslint.config.mjs`**
- Aviso conta como violação.
- Comentário de supressão do ESLint não tem efeito e é acusado. `@ts-ignore`, `@ts-expect-error` e `@ts-nocheck` também são acusados na G2, porque esconderiam erros da G1.
- Um parâmetro sem uso só é aceito com nome iniciado por `_`.

**`unit-tests.mjs`**
- O resultado vem de um reporter próprio, que grava cada acontecimento na hora, numa pasta temporária. Ele roda no processo principal do Vitest, que continua livre quando um teste prende o processo dele. Um relatório gravado só no fim não existiria nesse caso.
- A espera é por falta de avanço, e não por tempo total: 60 segundos sem nenhum arquivo, teste ou preparo começar ou terminar. É seis vezes o maior tempo padrão do Vitest, o de preparo. Se um teste em andamento pede mais tempo, ou se o `hookTimeout` da configuração é maior, a espera vai ao dobro desse tempo, até 5 minutos.
- Arquivo que começou e não terminou é o que prendeu o Vitest. Os que ainda estavam na fila rodam de novo, sem ele, até que todos tenham tido a vez. Depois de 5 minutos nenhuma rodada nova começa, e os que faltam aparecem como não rodados, com a explicação no detalhe.
- As falhas e os erros já conhecidos quando o Vitest é encerrado continuam na lista.
- O `TMPDIR` do Vitest e dos testes fica dentro da pasta temporária do comando, porque o Vitest não apaga a dele quando é encerrado.
- Compara os arquivos do padrão fixo com os do relatório. Arquivo que não rodou, não tem teste ou tem teste pulado é violação: a G3 diz que os testes rodam e passam.
- Um erro fora dos testes, como uma promessa rejeitada, faz o Vitest sair com erro e marcar sucesso no arquivo. Esse caso também falha.
- Quando o Vitest quebra antes de rodar, como com erro na configuração, os arquivos aparecem como não rodados, e o detalhe traz o que ele escreveu.

**`imports.mjs`**
- Compara o caminho do módulo já resolvido, e não o texto do import. O texto só vale quando o módulo não existe no disco.
- O dependency-cruiser cita um só arquivo por ciclo. A lista traz todos os do ciclo.
- O que não é um import fica com `references.mjs`, que aplica as mesmas origens e os mesmos destinos proibidos.
- O mesmo apelido pode levar a arquivos diferentes, como no servidor e no build do Vite. O dependency-cruiser segue um só, então roda uma vez para cada contexto em que algum destino muda, e as violações se somam. Cada contexto tem só as configurações que valem juntas: a do Vite num comando, com o `tsconfig` de reserva, ou o `tsconfig` sozinho (sem `paths`, o compilador sem apelido nenhum). Servidor, build e Vitest são contextos separados, e cada arquivo de configuração tem os seus. Um ciclo só conta quando existe inteiro num deles.
- Num contexto, a primeira configuração que reconhece o texto responde, com um arquivo ou com um pacote, como as ferramentas fazem:
  - O Vite responde uma vez só: o destino de um apelido dele não passa por outro apelido dele, e vale mesmo que não exista.
  - O `tsconfig` é a reserva do nome que sobra sem ser de um pacote da parte. Com `resolve.tsconfigPaths`, ele vem antes do pacote. Entre os nomes de `paths`, vence o exato e, depois, o padrão de prefixo mais longo. Numa lista de destinos, vale o primeiro que existe.
- Um import fixo que chega por apelido a um pacote proibido é acusado mesmo que o pacote não esteja instalado.
- Na G8, um `import.meta.glob` é avaliado inteiro, com a opção `base` e descontado o que ele mesmo exclui com `!`. O padrão que começa por `**` só alcança a pasta do front, como no build: `!**/api/**` não tira do pacote um arquivo da API.
- O padrão é lido com a gramática do build do Vite: `*`, `**`, `?`, classe de caracteres, chaves aninhadas e escape, com as opções `exhaustive` e `caseSensitive`. Ele não lê extglob, então `!./@(a|b).ts` não exclui nada. Por isso `path.matchesGlob`, do Node, não serve.

**`unused.mjs`**
- O Knip sempre ignora exports marcados com `@public`, `@beta` ou `@alias`, sem opção para desligar isso. As marcações são tiradas do texto que ele lê, em `api/` e `web/`, então o export marcado é conferido como os outros e acusado como G10 quando não tem uso. A marcação num export em uso não é violação.
- Usa as opções para incluir exports dos arquivos de entrada e para analisar CSS. Não usa `ignore` nem `ignoreExportsUsedInFile`.
- Quando um módulo inteiro vai para um destino com tipo, só os nomes desse tipo contam como usados. Num destino que não diz os nomes, como `any` ou `Object.keys`, contam todos os exports de valor. Export de tipo não é usado assim.
- Com apelido que muda de destino, o Knip também roda uma vez por contexto, e sem uso é só o que nenhum deles usa.
- Numa folha de estilo valem `@import`, `@use`, `@forward`, `load-css()`, `composes` e `@value`, com extensão omitida, parcial (`_nome`) e índice de pasta. Comentário não conta, e texto e `url()` são lidos inteiros.
- `import.meta.glob` só dá uso ao export que ele lê. Com `import: 'default'`, só ao padrão. Export de tipo nunca é usado assim. O que o módulo carregado repassa de outro, com `export *`, `export { a } from` ou `export * as x from`, conta do mesmo jeito. O Knip lê os padrões com outra gramática, e por isso recebe a lista dos arquivos que cada chamada carrega.
- Benchmark, `server.js` e `__mocks__` valem com um script ou um módulo trocado, ou quando outro arquivo os carrega, pelo caminho, por apelido ou por `import.meta.glob`.
- Pacote importado sem estar declarado não é G10 e fica fora da lista.

## Business Rules

- Uma linha por regra e arquivo, sem repetição: `<ID> <arquivo>`. Dependência sem uso é `G10 <parte>/package.json <dependência>`.
- O caminho é sempre relativo à raiz, com `/`.
- A lista é ordenada pelo número da regra e depois pelo arquivo.
- Um arquivo que viola várias regras aparece uma vez em cada.
- Código 0 só sem nenhuma violação nas regras pedidas. Qualquer falha de ferramenta impede o código 0.
- O comando não altera nenhum arquivo do repositório e não precisa de API, worker, front nem banco no ar.
- Nenhuma configuração exclui arquivo de `api/src/` ou `web/src/`. As únicas exceções são as pastas que definem a própria regra: `config/` na G5 e `api/src/integrations/` na G7.

## UX Flows

1. O agente altera o código e roda `npm run gates`.
2. Todas as verificações rodam, e o detalhe de cada erro aparece.
3. A saída termina com a lista `ID arquivo`, ou com a informação de que não há violação.
4. O agente corrige e roda de novo, com todas as regras ou só com as que quiser.
5. Quem muda a configuração de uma ferramenta roda `bash kit-gates/verificar.sh . "npm run gates"`.

## Error Handling

O PRD não tem bloco de `Error Handling` para esta feature. Os casos abaixo decorrem das `Capabilities` ou são premissas técnicas:

| Caso | Comportamento |
|---|---|
| Uma verificação falha | As demais rodam até o fim |
| Um módulo dos gates não carrega | Linha com o ID das regras que dependem dele e o arquivo quebrado, as demais regras conferidas, e código diferente de zero |
| Uma ferramenta quebra | Linha com o ID das regras dela e o arquivo de configuração, e código diferente de zero |
| O Vitest quebra antes de rodar os testes | Linha G3 por arquivo de teste, com a causa no detalhe |
| Um teste, um preparo ou um módulo importado nunca termina | Encerrar o Vitest depois de 60 segundos sem avanço, com linha G3 no arquivo de teste, e rodar os que esperavam na fila |
| O Vitest para sem nenhum arquivo rodando, como num `globalSetup` que não termina | Linha G3 em `api/vitest.config.mts`, com os arquivos que não rodaram no detalhe |
| Outra ferramenta passa de 5 minutos | Encerrar o grupo de processos dela e tratar como ferramenta quebrada |
| Arquivo com erro de sintaxe | Linha em cada regra pedida que se aplica ao arquivo, e não só na G1 e na G2: nenhuma delas conseguiu conferi-lo |
| Comando interrompido (`SIGINT`, `SIGTERM` ou `SIGHUP`) | Encerrar as ferramentas, apagar as pastas temporárias e sair pelo mesmo sinal, sem lista |
| Dependências não instaladas, ou instalação de `gates/` incompleta | Parar, dizer a pasta ou o pacote que falta e indicar `npm run up` |
| Regra desconhecida no argumento | Parar e listar as regras válidas |

## Assumptions

- **PT-01** O lint usa os conjuntos recomendados do ESLint e do typescript-eslint, além do mínimo que a G2 cita. No legado, o único achado a mais foi um bloco vazio em `api/vitest.integration.config.mts`.
- **PT-02** O Node mínimo sobe de 22.12 para 22.13, porque o ESLint 10 exige. Isso ajusta a PT-01 da F01.
- **PT-03** As versões testadas são ESLint 10.17.0, typescript-eslint 8.75.0, dependency-cruiser 18.9.1, Knip 6.55.0 e TypeScript 5.9.3. A versão fica exata no `package.json`, porque uma atualização pode desligar uma regra sem aviso.
- **PT-04** Teste pulado conta como violação da G3. O legado não tem nenhum.
- **PT-05** Export usado só por teste conta como usado, como no próprio `kit-gates/`.
- **PT-06** Caminho que só se conhece em execução não é visto pelas ferramentas. Em `api/src/` e `web/src/`, `import()` e `require()` com caminho calculado, `createRequire` e `require` por via indireta são proibidos pelo lint e aparecem como G2. O caminho emendado, interpolado ou guardado em constante também é lido pela G4, pela G6, pela G7 e pela G8, com o valor das constantes do próprio arquivo, inclusive o de uma propriedade de objeto. O de `import.meta.glob` e `new URL()` é lido pela G8. Ficam como limite conhecido: o texto que vem de fora do arquivo, como uma constante importada, ou que uma função monta, como `join()`; o `vi.mock` sem função, que carrega o original para imitá-lo, ou com a função importada de outro arquivo; e, na G10, o export que sobra num módulo entregue inteiro a um destino sem tipo, num módulo com `export =` ou num pacote sem tipos. O que um plugin do Vite ou a opção `customResolver` de um apelido resolve por conta própria também não é visto: do `customResolver`, que o Vite já marcou para remoção, vale o `replacement`. Num `import.meta.glob`, também não é visto o que só o servidor de desenvolvimento lê no padrão: grupo entre parênteses, classe com nome (`[[:alpha:]]`) e intervalo em chaves (`{1..3}`).
- **PT-07** Arquivo sem uso de `api/src/` e `web/src/` que não é código, como JSON ou imagem, também é acusado pela G10, e na API a folha de estilo segue a mesma regra. Ele está em uso quando um código, uma folha de estilo ou um HTML da parte cita o caminho ou a pasta dele, ou quando é o snapshot de um teste que o compara.
- **PT-08** F02 e F03 mudam `scripts/up.mjs` e `scripts/lib/copy-config.mjs`. Nenhuma depende da outra, mas a segunda a entrar integra as duas mudanças.
- **PT-09** O Vitest não informa o tempo que um preparo pede no próprio código, como em `beforeAll(fn, 120000)`. O preparo que passa mais de 60 segundos sem avanço precisa de um `hookTimeout` maior em `api/vitest.config.mts`, senão aparece como preso.

**Verificado antes da implementação**, numa cópia temporária do código, com as versões da PT-03 e Node 24:
- G1: `api/`, `web/` e os arquivos de configuração deles não têm erro de tipo.
- G2: o legado tem `any` explícito e itens sem uso em `api/` e em `web/`. Comentário de supressão foi ignorado e acusado.
- G4, G6, G7 e G8: as formas da tabela foram acusadas em pelo menos uma dessas regras. G9: ciclo só de tipos e ciclo entre extensões diferentes foram acusados.
- G5: 17 formas foram acusadas, e um `env` importado de `config/` não foi.
- G10: arquivo, CSS, export de valor, padrão, de tipo, de interface e de enum, export em arquivo de entrada e dependência.
- `npm run` não imprime nada depois da saída do script que falha (npm 11).

**Não verificado:** o comportamento em Node 22.13 e em macOS. Do macOS, só a pasta temporária que é um atalho foi simulada, em Linux.

## Testing Strategy

Os testes usam `node --test` e rodam com `npm test --prefix gates`, depois da instalação. Cada um monta um repositório mínimo em pasta temporária, com pacotes falsos onde só o nome importa, e planta a violação nele. O repositório real não é tocado.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `gates/test/report.test.mjs` | Unit | Lista e código de saída | Todas as regras de formato |
| `gates/test/types.test.mjs` | Integration | G1 | As duas partes e as extensões |
| `gates/test/lint.test.mjs` | Integration | G2 e G5 | Todas as formas da tabela |
| `gates/test/unit-tests.test.mjs` | Integration | G3 | Todos os motivos de falha |
| `gates/test/unfinished-tests.test.mjs` | Integration | G3 | O que nunca termina, com a espera reduzida por parâmetro |
| `gates/test/imports.test.mjs` | Integration | G4, G6, G7, G8 e G9 | Todas as formas da tabela, em cada regra |
| `gates/test/unused.test.mjs` | Integration | G10 | Todos os tipos de achado |
| `gates/test/dependency-use.test.mjs` | Integration | G10 | Dependência creditada só pelo nome |
| `gates/test/export-use.test.mjs` | Integration | G10 | Export citado no próprio arquivo e `export *` |
| `gates/test/module-reads.test.mjs` | Integration | G10 | Módulo carregado inteiro, em cada forma |
| `gates/test/coverage.test.mjs` | Integration | Todas as regras | Pasta `node_modules` dentro de `src/` |
| `gates/test/interrupt.test.mjs` | Integration | Tempo limite e interrupção | Nenhum processo nem pasta para trás |
| `gates/test/temporary.test.mjs` | Integration | Pasta temporária | Atalho e `.env` fora da cópia |
| `gates/test/install.test.mjs` | Integration | Instalação | Pasta, pacote e dependência de pacote que faltam |

| Test Function | File | Assertions |
|---|---|---|
| `lista uma linha por regra e arquivo, em ordem` | `report.test.mjs` | Sem repetição, G10 depois de G9 |
| `cita a dependência sem uso` | `report.test.mjs` | Nome na mesma linha |
| `conta ferramenta quebrada como falha das regras dela` | `report.test.mjs` | Linha e código diferente de zero; as outras regras aparecem |
| `filtra pelas regras pedidas e recusa regra desconhecida` | `report.test.mjs` | Só as pedidas; erro com a lista válida |
| `acusa erro de tipo em api e em web` | `types.test.mjs` | Linha G1 em cada parte, em `.ts`, `.tsx` e `.mts` |
| `acusa any e itens sem uso em cada forma` | `lint.test.mjs` | Linha G2 |
| `não deixa comentário esconder violação` | `lint.test.mjs` | Linha G2 com supressão do ESLint e do TypeScript |
| `acusa leitura de ambiente em cada forma` | `lint.test.mjs` | Linha G5 |
| `aceita a leitura em config e o uso do valor fora dela` | `lint.test.mjs` | Nenhuma linha G5 |
| `acusa teste que falha, não carrega, é pulado ou não roda` | `unit-tests.test.mjs` | Linha G3 com o arquivo |
| `acusa erro fora dos testes` | `unit-tests.test.mjs` | Linha G3 |
| `não deixa arquivo no repositório` | `unit-tests.test.mjs` | Nenhum arquivo novo |
| `acusa import proibido em cada forma` | `imports.test.mjs` | Linha da regra, para G4, G6, G7 e G8 |
| `aceita import permitido` | `imports.test.mjs` | Nenhuma linha para `openai` em `integrations/` |
| `cita todos os arquivos do ciclo` | `imports.test.mjs` | Uma linha G9 por arquivo |
| `acusa arquivo, export e dependência sem uso` | `unused.test.mjs` | Linha G10 para cada tipo de achado |
| `não deixa marcação nem arquivo de supressões esconder export` | `unused.test.mjs` | Linha G10 com `@public`, `@beta` e `@alias` |
| `acusa arquivo sem uso que não é código nem folha de estilo` | `unused.test.mjs` | Linha G10 com o arquivo |
| `acusa o módulo real que o Vitest carrega, em cada forma de chegar a ele` | `imports.test.mjs` | Linha G4, G6 e G7 |
| `mostra por que o Vitest quebrou antes de rodar os testes` | `unit-tests.test.mjs` | Linha G3 e a causa no detalhe |
| `acusa cada arquivo que não termina, mesmo com mais deles do que processos` | `unfinished-tests.test.mjs` | Linha G3 por arquivo preso, e as falhas dos outros |
| `não perde a falha nem o erro solto de quem terminou antes do travamento` | `unfinished-tests.test.mjs` | Linha G3 por arquivo |
| `acusa o teste preso também quando os testes rodam em threads sem isolamento` | `unfinished-tests.test.mjs` | Só o arquivo preso |
| `para de tentar no tempo total` | `unfinished-tests.test.mjs` | Os da fila aparecem como não rodados |
| `aponta a configuração quando o que trava está fora dos testes` | `unfinished-tests.test.mjs` | Linha G3 na configuração |
| `espera o teste lento que avisa quanto tempo precisa e a suíte que avança` | `unfinished-tests.test.mjs` | Nenhuma linha |
| `a ferramenta usa uma pasta temporária que some com a dos gates` | `unfinished-tests.test.mjs` | Nenhuma sobra em `TMPDIR` |
| `conta o arquivo com erro de sintaxe em cada regra que deixa de conferi-lo, mesmo pedida sozinha` | `report.test.mjs` | Código 1 e a linha em cada regra |
| `segue o destino que o apelido só tem no build`, e o mesmo no servidor | `imports.test.mjs` | Linha G4, G6, G7 e G9 |
| `não junta num ciclo o destino do servidor com o do build` | `imports.test.mjs` | Nenhuma linha |
| `aceita o arquivo e o export que o apelido só alcança no servidor ou no build, e acusa o resto` | `unused.test.mjs` | Linha G10 só do que nenhum contexto usa |
| `segue a folha de estilo em cada forma de carregar outra` | `unused.test.mjs` | Linha G10 só das órfãs |
| `não conta como uso o que a folha de estilo só cita em comentário ou texto` | `unused.test.mjs` | Linha G10 |
| `acusa na API a folha de estilo que nada cita` | `unused.test.mjs` | Linha G10 |
| `só conta no import.meta.glob o export que ele lê, e nunca o de tipo` | `unused.test.mjs` | Linha G10 |
| `lê o import.meta.glob com a opção base, com ** e com exclusão por apelido` | `unused.test.mjs` | Linha G10 só do que ele não lê |
| `conta no import.meta.glob o que o barril carregado repassa, e só o que ele lê` | `unused.test.mjs` | Linha G10 só do que ele não lê |
| `não deixa arquivo de declaração do projeto fora da verificação` | `types.test.mjs` | Linha G1, dentro e fora de `src/` |
| `segue a constante do arquivo no caminho emendado ou interpolado` | `imports.test.mjs` | Linha G4, G6, G7 e G8 |
| `não segue a constante que não é a do caminho` | `imports.test.mjs` | Nenhuma linha |
| `não fecha ciclo com apelidos que não valem juntos` | `imports.test.mjs` | Nenhuma linha G9 |
| `fecha o ciclo com os apelidos que valem juntos` | `imports.test.mjs` | Linha G9 por arquivo |
| `acusa o pacote a que o Vite ou o Vitest leva, mesmo com o tsconfig levando a um arquivo` | `imports.test.mjs` | Linha G4, G6 e G7 |
| `acusa o apelido do pacote proibido`, e `não acusa` quando nenhuma ferramenta chega a ele | `imports.test.mjs` | Linha G7 |
| `conta o uso do pacote a que o Vite leva, mesmo com o tsconfig levando a um arquivo` | `unused.test.mjs` | Linha G10 só da dependência sem uso |
| `lê o padrão do import.meta.glob com a gramática do build do Vite`, nos dois arquivos | `imports.test.mjs` e `unused.test.mjs` | Linha G8 e G10 |
| `escolhe o apelido do tsconfig como o compilador` | `imports.test.mjs` | Linha G4 |
| `conta o uso por apelido e por import.meta.glob do arquivo que só vale com sinal de uso` | `unused.test.mjs` | Linha G10 só do que ninguém carrega |
| `aponta o módulo … nas regras dele e roda as outras` | `report.test.mjs` | Linha por regra com o arquivo quebrado |
| `aponta o módulo dos gates que falta, em vez de culpar a instalação` | `report.test.mjs` | Linha G4 com o arquivo |
| `desconta do import.meta.glob o que ele mesmo exclui` | `imports.test.mjs` | Linha G8 só do que ainda alcança a API |
| `não toma new.target por import.meta` | `lint.test.mjs` | Linha G5 só no `import.meta.env` |
| `com a instalação dos gates incompleta, diz o pacote que falta e como instalar` | `install.test.mjs` | Código 1 e o nome do pacote |
| `encerra as ferramentas quando o comando é interrompido` | `interrupt.test.mjs` | Saída pelo sinal, sem processo nem pasta |

**Cenários no ambiente real:** subir um clone limpo e rodar os gates sem instalar mais nada; rodar o `kit-gates/`; plantar, uma a uma, violações com nomes e formas diferentes das do kit.

## PRD Traceability

| PRD block | Destino |
|---|---|
| Consumes | `Scope` (Entrada) |
| Provides | `Scope` (Saída), `Technical Decisions` e `Business Rules` |
| Capabilities | `Technical Decisions`, `Component Overview` e `Business Rules` |
| Experience | `UX Flows` |
| DA-09 e DA-10 | `Technical Decisions` |
