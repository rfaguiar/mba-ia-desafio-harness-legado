# Regras próprias G11 a G14

As dez invariantes do enunciado (G1 a G10) deixam passar quatro desvios que o Balcão já teve ou pode ter. As regras abaixo cobrem essas lacunas. `npm run gates` verifica as quatro junto com as outras, com a mesma lista final (`<ID> <arquivo>`) e o mesmo código de saída.

| ID | Regra | Motivação | Ferramenta |
|---|---|---|---|
| G11 | Em `api/src/`, `localhost`, `127.0.0.1` e caminhos em `/tmp/` só aparecem em `api/src/config/`. Em `web/src/`, só aparecem em `web/src/config/`. | Endereço escrito à mão faz uma cópia falar com a outra ou gravar na pasta dela. A G5 barra a leitura da variável de ambiente, não o endereço escrito no código. | Verificação própria `gates/lib/addresses.mjs`, que lê o texto inteiro de cada arquivo (inclusive comentário, CSS, JSON e HTML) e o texto que o código monta com as constantes do próprio arquivo |
| G12 | Em `api/src/`, `@prisma/client` só é importado em `api/src/repositories/`, inclusive imports só de tipo. | Acesso ao banco espalhado cria conexões com configurações diferentes. A G4 só olha `api/src/http/`. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs`, para o que não é import |
| G13 | Em `web/src/`, `fetch`, `XMLHttpRequest` e `axios` só são usados em `web/src/api/`. | Página que chama a rede sozinha repete endereço, token e tratamento de erro. Nenhuma das dez invariantes trata de rede no front. | ESLint, com a regra própria `gates/config/no-network-outside-api.mjs`, que reconhece `fetch` e `XMLHttpRequest` globais pelo tipo; dependency-cruiser e `gates/lib/references.mjs` para o pacote `axios` |
| G14 | Nada em `api/src/domain/` importa algo de fora de `api/src/domain/`, inclusive imports só de tipo. | Domínio ligado a banco, HTTP ou biblioteca arrasta esse vínculo para todas as camadas. G4 e G6 não olham `domain/`. | dependency-cruiser (`gates/config/dependency-cruiser.cjs`) e `gates/lib/references.mjs` |

## Exemplos de violação

Cada pasta tem um `manifesto` (`regra=` e `cita=`) e o arquivo do exemplo em `arquivos/`, com o caminho de destino espelhado e o sufixo `.modelo`. Nenhuma ferramenta lê `.modelo`, então os gates passam enquanto o exemplo não é aplicado. Aplicar é copiar o `.modelo` para o destino, sem o sufixo; desfazer é apagar a cópia.

Comece com o `git status` limpo e rode os comandos na raiz do repositório.

| Regra | Pasta | Arquivo criado |
|---|---|---|
| G11 | `G11-endereco-no-front` | `web/src/components/LinkDaApi.tsx`, um link para `http://localhost:4000/api/health` |
| G12 | `G12-prisma-no-servico` | `api/src/services/resumo-de-usuarios.ts`, que importa o tipo `User` de `@prisma/client` |
| G13 | `G13-fetch-na-pagina` | `web/src/pages/StatusDaApi.tsx`, uma página que chama `window.fetch` |
| G14 | `G14-dominio-importa-repositorio` | `api/src/domain/prazo-do-chamado.ts`, que importa o tipo do repositório de chamados |

### G11

```bash
cp gates/exemplos/G11-endereco-no-front/arquivos/web/src/components/LinkDaApi.tsx.modelo web/src/components/LinkDaApi.tsx
npm run gates    # falha, e a lista traz: G11 web/src/components/LinkDaApi.tsx
rm web/src/components/LinkDaApi.tsx
```

### G12

```bash
cp gates/exemplos/G12-prisma-no-servico/arquivos/api/src/services/resumo-de-usuarios.ts.modelo api/src/services/resumo-de-usuarios.ts
npm run gates    # falha, e a lista traz: G12 api/src/services/resumo-de-usuarios.ts
rm api/src/services/resumo-de-usuarios.ts
```

### G13

```bash
cp gates/exemplos/G13-fetch-na-pagina/arquivos/web/src/pages/StatusDaApi.tsx.modelo web/src/pages/StatusDaApi.tsx
npm run gates    # falha, e a lista traz: G13 web/src/pages/StatusDaApi.tsx
rm web/src/pages/StatusDaApi.tsx
```

### G14

```bash
cp gates/exemplos/G14-dominio-importa-repositorio/arquivos/api/src/domain/prazo-do-chamado.ts.modelo api/src/domain/prazo-do-chamado.ts
npm run gates    # falha, e a lista traz: G14 api/src/domain/prazo-do-chamado.ts
rm api/src/domain/prazo-do-chamado.ts
```

Cada exemplo cria um arquivo que ninguém importa, então a lista também traz uma linha G10 desse arquivo, como nas violações do `kit-gates/`. O resto do exemplo é código válido: a linha da regra é o motivo da falha. Depois do `rm`, `git status` volta limpo e `npm run gates` volta a passar.

## Conferir todos de uma vez

```bash
npm run gates:exemplos           # os quatro
npm run gates:exemplos -- G13    # só o da G13
```

O comando recusa rodar com o `git status` sujo e não muda nada nesse caso. Ele roda os gates sem exemplo (a linha de base), depois aplica cada exemplo, roda os gates, confere na lista final a linha exata `<regra> <arquivo>` e desfaz. Se o destino de um exemplo já existe, o exemplo sai como pulado e nada é sobrescrito. Na interrupção (Ctrl+C), desfaz o exemplo em andamento. Termina com uma linha por exemplo, a pasta dos logs e código 0 só quando a linha de base passa, todos saem `barrada` e o repositório volta limpo.
