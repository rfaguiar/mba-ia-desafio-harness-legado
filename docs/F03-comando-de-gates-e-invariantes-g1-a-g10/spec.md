# Spec: Comando de gates e invariantes G1 a G10

Complexidade: `complex`. A feature cria um comando, seis ferramentas configuradas e uma regra própria. Ela não mexe na API HTTP nem no schema do banco, por isso as seções `API Contracts` e `Data Model` foram omitidas.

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
| DA-09 | Ferramentas prontas, com uma regra própria só na G5. Ver a tabela abaixo | No teste feito para esta spec, elas acusaram as formas de violação que a regra precisa reconhecer, com pouco código nosso | Acrescentar o madge para a G9, que o dependency-cruiser já cobre; verificador próprio para G4 a G9, com muito mais código a manter | Cada ferramenta tem exceções embutidas que a configuração precisa fechar |
| DA-10 | `npm run gates`, um script Node que lê a saída estruturada de cada ferramenta. Aceita regras como argumento: `npm run gates -- G1 G2` | O nome é o do PRD e do kit, e a saída estruturada não depende do texto das mensagens | `npm run check`, nome genérico; ler o texto das ferramentas, que pode mudar e esconder uma violação | O TypeScript não tem saída em JSON, e o texto dele é lido |

**Regra e ferramenta:**

| Regra | Ferramenta | Alcance |
|---|---|---|
| G1 | Compilador TypeScript | Todo arquivo TypeScript ou JavaScript de `api/` e `web/`, inclusive os de configuração |
| G2 | ESLint com typescript-eslint | Idem |
| G3 | Vitest da própria API | `api/src/**/*.test.ts` |
| G4 | dependency-cruiser | `api/src/http/` |
| G5 | Regra própria no ESLint, com apoio dos tipos | `api/src/` fora de `config/`, e `web/src/` fora de `config/` |
| G6 | dependency-cruiser | `api/src/services/`, inclusive testes |
| G7 | dependency-cruiser | `api/` e `web/`, fora de `api/src/integrations/` |
| G8 | dependency-cruiser | `web/` inteiro |
| G9 | dependency-cruiser | `api/src/` e `web/src/` |
| G10 | Knip | `api/` e `web/` |

### Decisão da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Lugar das ferramentas | Pasta própria `gates/`, com `package.json` e lockfile, instalada pela subida | Na raiz, onde `api/` e `web/` achariam esses pacotes sem declará-los; duplicadas em `api/` e `web/` | Um terceiro `node_modules` para instalar |

### Formas de violação que cada regra acusa

| Regra | Formas |
|---|---|
| G4, G6, G7, G8 | `import`; `import type`; `import { type X }`; `import` só por efeito; `export ... from`; `export * from`; `export type ... from`; `import()` com texto fixo; `require()`; `import x = require()`; tipo `import('...')` e `typeof import('...')`. Também subcaminho do pacote, como `openai/error`, e, na G8, `/// <reference path>` e import com sufixo do Vite, como `?raw` |
| G5 | `process.env`, `process['env']`, `process?.env`, desestruturação, com ou sem outro nome, `env` importado de `process` ou `node:process`, `globalThis.process.env`, apelido de `process` e conversão de tipo antes do acesso. As mesmas formas para `import.meta.env` no front |
| G2 | `any` em parâmetro, variável, retorno, genérico, array e `as any`. Variável, parâmetro, import e erro de `catch` sem uso |
| G9 | Ciclo de dois ou mais arquivos, por qualquer forma de import da primeira linha, inclusive só de tipo |
| G10 | Arquivo nunca alcançado, inclusive CSS; export nomeado, padrão, de tipo, de interface e de enum sem uso; export usado só no próprio arquivo; export sem uso nos arquivos de entrada; dependência sem uso em `dependencies` e `devDependencies` |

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
| `gates/lib/unit-tests.mjs` | New | G3 | Rodar o Vitest e conferir que todo arquivo de teste rodou |
| `gates/lib/imports.mjs` | New | G4, G6, G7, G8 e G9 | Rodar o dependency-cruiser e abrir cada ciclo em uma linha por arquivo |
| `gates/lib/unused.mjs` | New | G10 | Rodar o Knip em cada parte e procurar as marcações que ele aceita como exceção |
| `gates/config/eslint.config.mjs` | New | Configuração | Regras de lint, sem comentários de supressão |
| `gates/config/no-env-outside-config.mjs` | New | Regra da G5 | Reconhecer o acesso pelo tipo do objeto, e não pelo nome escrito |
| `gates/config/dependency-cruiser.cjs` | New | Configuração | Regras de import e resolução de imports só de tipo |
| `gates/config/knip.api.mjs` | New | Configuração | Entradas e arquivos de `api/` |
| `gates/config/knip.web.mjs` | New | Configuração | Entradas e arquivos de `web/`, inclusive CSS |
| `gates/config/tsconfig.api.json` | New | Configuração | Estende `api/tsconfig.json` e inclui JavaScript |
| `gates/config/tsconfig.api-tools.json` | New | Configuração | `api/vitest.config.mts` e `api/vitest.integration.config.mts` |
| `gates/config/tsconfig.web.json` | New | Configuração | Estende `web/tsconfig.json` e inclui JavaScript |
| `gates/config/tsconfig.web-tools.json` | New | Configuração | `web/vite.config.ts` |
| `gates/test/project.mjs` | New | Apoio aos testes | Montar e apagar um repositório mínimo em pasta temporária |
| `gates/test/report.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/types.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/lint.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/unit-tests.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/imports.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `gates/test/unused.test.mjs` | New | Testes | Ver `Testing Strategy` |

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
- Sem as dependências instaladas, para e manda rodar `npm run up`.

**`tool.mjs`**
- Ferramenta que não termina, devolve saída ilegível ou sai com erro sem apontar violação conta como falha de cada regra dela. A linha traz o arquivo de configuração da ferramenta, e o detalhe traz a saída de erro.
- O código de saída de uma ferramenta não basta: o dependency-cruiser sai com 0 no modo JSON mesmo quando há violação.

**`lint.mjs` e `eslint.config.mjs`**
- Aviso conta como violação.
- Comentário de supressão do ESLint não tem efeito e é acusado. `@ts-ignore`, `@ts-expect-error` e `@ts-nocheck` também são acusados na G2, porque esconderiam erros da G1.

**`unit-tests.mjs`**
- O relatório do Vitest vai para uma pasta temporária. Sem isso, ele cria `api/.vitest/` no repositório.
- Compara os arquivos do padrão fixo com os do relatório. Arquivo que não rodou, não tem teste ou tem teste pulado é violação: a G3 diz que os testes rodam e passam.
- Um erro fora dos testes, como uma promessa rejeitada, faz o Vitest sair com erro e marcar sucesso no relatório. Esse caso também falha.

**`imports.mjs`**
- Compara o caminho do módulo já resolvido, e não o texto do import. O texto só vale quando o módulo não existe no disco.
- O dependency-cruiser cita um só arquivo por ciclo. A lista traz todos os do ciclo.

**`unused.mjs`**
- O Knip sempre ignora exports marcados com `@public`, `@beta` ou `@alias`, sem opção para desligar isso. Essas marcações em `api/src/` e `web/src/` são acusadas como G10.
- Usa as opções para incluir exports dos arquivos de entrada e para analisar CSS. Não usa `ignore` nem `ignoreExportsUsedInFile`.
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
| Uma ferramenta quebra | Linha com o ID das regras dela e o arquivo de configuração, e código diferente de zero |
| Dependências não instaladas | Parar, dizer o que falta e indicar `npm run up` |
| Regra desconhecida no argumento | Parar e listar as regras válidas |

## Assumptions

- **PT-01** O lint usa os conjuntos recomendados do ESLint e do typescript-eslint, além do mínimo que a G2 cita. No legado, o único achado a mais foi um bloco vazio em `api/vitest.integration.config.mts`.
- **PT-02** O Node mínimo sobe de 22.12 para 22.13, porque o ESLint 10 exige. Isso ajusta a PT-01 da F01.
- **PT-03** As versões testadas são ESLint 10.17.0, typescript-eslint 8.75.0, dependency-cruiser 18.9.1, Knip 6.55.0 e TypeScript 5.9.3. A versão fica exata no `package.json`, porque uma atualização pode desligar uma regra sem aviso.
- **PT-04** Teste pulado conta como violação da G3. O legado não tem nenhum.
- **PT-05** Export usado só por teste conta como usado, como no próprio `kit-gates/`.
- **PT-06** As ferramentas não veem caminho calculado: `import()` com concatenação, `createRequire`, `require.resolve`, `import.meta.glob` e `new URL()`. `import()` e `require()` com caminho calculado e `createRequire` são proibidos pelo lint, em `api/src/` e `web/src/`, e aparecem como G2. As demais formas ficam como limite conhecido.
- **PT-07** Arquivo sem uso que não é código nem CSS, como JSON, não é acusado pela G10.
- **PT-08** F02 e F03 mudam `scripts/up.mjs` e `scripts/lib/copy-config.mjs`. Nenhuma depende da outra, mas a segunda a entrar integra as duas mudanças.

**Verificado** numa cópia temporária do código, com as versões da PT-03 e Node 24:
- G1: `api/`, `web/` e os arquivos de configuração deles não têm erro de tipo.
- G2: o legado tem `any` explícito e itens sem uso em `api/` e em `web/`. Comentário de supressão foi ignorado e acusado.
- G4, G6, G7 e G8: as formas da tabela foram acusadas em pelo menos uma dessas regras. G9: ciclo só de tipos e ciclo entre extensões diferentes foram acusados.
- G5: 17 formas foram acusadas, e um `env` importado de `config/` não foi.
- G10: arquivo, CSS, export de valor, padrão, de tipo, de interface e de enum, export em arquivo de entrada e dependência.
- `npm run` não imprime nada depois da saída do script que falha (npm 11).

**Não verificado:** as ferramentas reunidas num só comando, o `kit-gates/` contra ele, a checagem de tipos em arquivo JavaScript, o comportamento em Node 22.13 e em macOS.

## Testing Strategy

Os testes usam `node --test` e rodam com `npm test --prefix gates`, depois da instalação. Cada um monta um repositório mínimo em pasta temporária, com pacotes falsos onde só o nome importa, e planta a violação nele. O repositório real não é tocado.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `gates/test/report.test.mjs` | Unit | Lista e código de saída | Todas as regras de formato |
| `gates/test/types.test.mjs` | Integration | G1 | As duas partes e as extensões |
| `gates/test/lint.test.mjs` | Integration | G2 e G5 | Todas as formas da tabela |
| `gates/test/unit-tests.test.mjs` | Integration | G3 | Todos os motivos de falha |
| `gates/test/imports.test.mjs` | Integration | G4, G6, G7, G8 e G9 | Todas as formas da tabela, em cada regra |
| `gates/test/unused.test.mjs` | Integration | G10 | Todos os tipos de achado |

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
| `não deixa marcação esconder export` | `unused.test.mjs` | Linha G10 com `@public`, `@beta` e `@alias` |

**Cenários no ambiente real:** subir um clone limpo e rodar os gates sem instalar mais nada; rodar o `kit-gates/`; plantar, uma a uma, violações com nomes e formas diferentes das do kit.

## PRD Traceability

| PRD block | Destino |
|---|---|
| Consumes | `Scope` (Entrada) |
| Provides | `Scope` (Saída), `Technical Decisions` e `Business Rules` |
| Capabilities | `Technical Decisions`, `Component Overview` e `Business Rules` |
| Experience | `UX Flows` |
| DA-09 e DA-10 | `Technical Decisions` |
