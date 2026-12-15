# Regras e ferramentas dos gates

`npm run gates`, na raiz, verifica as regras G1 a G14 em `api/` e `web/`. A lista de regras que o comando usa é `gates/lib/rules.mjs`; o texto de cada regra abaixo é o mesmo de lá.

## Comando

```bash
npm run gates            # todas as regras
npm run gates -- G1 G2   # só as regras pedidas, pelo ID
```

Sem violação, a saída termina com `Nenhuma violação nas regras verificadas:` e os IDs verificados, e o código de saída é 0. Com violação, a saída termina com `Violações:` e uma linha por violação, no formato `<ID> <arquivo>`, em que `<ID>` é a regra e `<arquivo>` é o caminho a partir da raiz. Para dependência sem uso (G10), a linha traz também o nome dela. O código de saída é 1. Um ID que não existe é recusado, com a lista dos válidos. Se falta instalação, o comando pede `npm run up`.

O hook `.githooks/pre-commit`, ativado pelo `npm run up`, roda `npm run gates` antes de cada commit.

## Invariantes G1 a G10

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

## Regras próprias G11 a G14

As dez invariantes deixam passar quatro desvios. A motivação diz qual desvio cada regra barra e que lacuna ela cobre.

| ID | Regra | Motivação | Ferramenta |
|---|---|---|---|
| G11 | Em api/src/, localhost, 127.0.0.1 e caminhos em /tmp/ só aparecem em api/src/config/. Em web/src/, só aparecem em web/src/config/. | Endereço escrito à mão faz uma cópia falar com a outra ou gravar na pasta dela. A G5 barra a leitura da variável de ambiente, não o endereço escrito no código. | Verificação própria `gates/lib/addresses.mjs`, que lê o texto inteiro de cada arquivo |
| G12 | Em api/src/, @prisma/client só é importado em api/src/repositories/, inclusive imports só de tipo. | Acesso ao banco espalhado cria conexões com configurações diferentes. A G4 só olha api/src/http/. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs`, para o que não é import |
| G13 | Em web/src/, fetch, XMLHttpRequest e axios só são usados em web/src/api/. | Página que chama a rede sozinha repete endereço, token e tratamento de erro. Nenhuma das dez invariantes trata de rede no front. | ESLint, com a regra própria `gates/config/no-network-outside-api.mjs`; dependency-cruiser e `gates/lib/references.mjs` para o pacote `axios` |
| G14 | Nada em api/src/domain/ importa algo de fora de api/src/domain/, inclusive imports só de tipo. | Domínio ligado a banco, HTTP ou biblioteca arrasta esse vínculo para todas as camadas. G4 e G6 não olham domain/. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs` |

Os exemplos de violação de G11 a G14, e como aplicar e desfazer cada um, estão em [`gates/exemplos/README.md`](exemplos/README.md). `npm run gates:exemplos` aplica os quatro, confere que cada um é barrado e desfaz.
