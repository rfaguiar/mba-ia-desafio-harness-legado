# Registro de incidentes

Cada entrada é um erro real de um agente, anotado no diário da feature quando aconteceu, com a mudança no harness que impede a repetição e o hash do commit dessa mudança. Para conferir uma entrada, rode `git show --stat <hash>`, em que \<hash\> é o valor do campo `Commit` dela. O comando mostra um commit do histórico e os arquivos do harness que ele muda.

## Como acrescentar uma entrada

1. Faça primeiro o commit da mudança no harness.
2. Escreva a entrada num commit posterior, sem reescrever o histórico. O commit da entrada nunca é o mesmo da mudança.
3. Numere a entrada com o próximo ID, `INC-NN`, e ponha no título um resumo em uma linha: `## INC-NN <resumo>`.
4. Preencha os seis campos, nesta ordem, cada um num item de lista `- **<campo>:** <valor>`:
   - `Agente e etapa`: o agente, o papel e a etapa do diário em que o erro aconteceu.
   - `Anotado em`: o caminho do diário, entre crases, e o número do erro na seção "Erros de agente". Mais de um diário vão separados por `;`.
   - `O que aconteceu`: o erro, só com o que o diário citado traz.
   - `Mudança no harness`: o que o commit mudou e como isso impede a repetição, conferido com `git show <hash>`.
   - `Parte do harness`: um dos quatro valores da tabela abaixo.
   - `Commit`: um único hash entre crases, de 7 a 40 caracteres hexadecimais. Não vale commit de merge: cite o commit que fez a mudança.

| `Parte do harness` | Caminhos |
|---|---|
| `script` | `scripts/`, `package.json` da raiz e `docker-compose.yml` |
| `gate` | `gates/` |
| `hook` | `.githooks/` e `scripts/lib/git-hooks.mjs` |
| `documentação` | `AGENTS.md`, `CLAUDE.md`, `docs/agent-guides/`, `gates/README.md` e `gates/exemplos/README.md` |

O commit precisa mexer em pelo menos um caminho da parte declarada. O `npm test` confere o formato das entradas e, no histórico completo do Git, que cada hash é de um commit de `HEAD` que mexe na parte declarada.

## INC-01 Arquivo de supressões do ESLint ignorado pelos gates de lint

- **Agente e etapa:** Claude Code, implementador (`implement-feature`), ciclo 0
- **Anotado em:** `docs/F03-comando-de-gates-e-invariantes-g1-a-g10/implementation-progress.md`, erro 2
- **O que aconteceu:** A G2 e a G5 foram entregues sem considerar que o ESLint aplica sozinho um arquivo de supressões.
- **Mudança no harness:** `gates/lib/lint.mjs` passa `--suppressions-location` ao ESLint, apontando para `gates/config/eslint-suppressions.json`, um arquivo vazio dos gates. Assim, um `eslint-suppressions.json` da pasta em que o ESLint roda não esconde violação da G2 nem da G5. `gates/test/lint.test.mjs` ganhou o teste que não aceita arquivo de supressões.
- **Parte do harness:** gate
- **Commit:** `acd1341`

## INC-02 CLAUDE.md legado com instruções que erravam

- **Agente e etapa:** Claude Code, corretor (`fix-runner`), ciclo 1; Claude Code, corretor, correção do `code-review`
- **Anotado em:** `docs/F02-copias-isoladas-ao-mesmo-tempo/implementation-progress.md`, erro 8; `docs/F04-codigo-em-conformidade-com-comportamento-preservado/implementation-progress.md`, erro 9
- **O que aconteceu:** Na F02, o `npm install` que o `CLAUDE.md` mandava rodar reescreveu os dois lockfiles, restaurados antes do commit. Na F04, o agente procurou `api/src/app.ts`, que não existe: o `CLAUDE.md` citava só `app.ts`, e o arquivo é `api/src/http/app.ts`.
- **Mudança no harness:** O `CLAUDE.md` perde todo o conteúdo do legado, inclusive "Sempre rode `npm install`" e "Sempre registre a rota nova no `app.ts`", e passa a ter só o título, uma frase e a importação `@AGENTS.md`. As instruções para agentes ficam no `AGENTS.md`, que dá os comandos oficiais e os caminhos completos.
- **Parte do harness:** documentação
- **Commit:** `aaea9c5`

## INC-03 Tipo exportado removido com o front ainda importando

- **Agente e etapa:** Claude Code, implementador (`implement-feature`), ciclo 0, fase 2
- **Anotado em:** `docs/F04-codigo-em-conformidade-com-comportamento-preservado/implementation-progress.md`, erro 3
- **O que aconteceu:** O agente deixou de exportar `TriageStatus` com o front ainda importando o tipo. A G1 acusou antes do commit.
- **Mudança no harness:** O hook versionado `.githooks/pre-commit` roda `npm run gates`, com a G1 (tipos) e a G2 (lint) entre as regras, antes de cada commit, e bloqueia o commit quando os gates falham. Antes dele, os gates só rodavam quando alguém chamava `npm run gates`; com o hook, a conferência deixa de depender de o agente lembrar de rodá-los.
- **Parte do harness:** hook
- **Commit:** `7dcd7f7`

## INC-04 Comando da caixa-preta no índice sem a instalação na subida

- **Agente e etapa:** Claude Code, implementador (`implement-feature`), step 5
- **Anotado em:** `docs/F07-documentacao-para-agentes/implementation-progress.md`, erro 2
- **O que aconteceu:** O índice citava `API_URL=<API> npm test --prefix blackbox` sem conferir que a subida instalava `blackbox/`. Numa cópia recém-subida, o comando deu `vitest: not found` (código 127). O teste do índice só conferia que o script existe no `package.json`.
- **Mudança no harness:** `scripts/lib/copy-config.mjs` ganha a parte `blackbox`, e `scripts/up.mjs` passa a instalar `blackbox/` pelo lockfile, junto com `api/`, `web/` e `gates/`. Numa cópia recém-subida, o comando da caixa-preta do índice encontra as dependências.
- **Parte do harness:** script
- **Commit:** `3e743a7`
