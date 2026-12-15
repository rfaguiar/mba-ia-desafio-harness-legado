# Diário: F05 Regras próprias G11 a G14

## Execução 2026-12-15T00-16-13Z (wave 4)

**Paralelo ou serial:** paralelo com a F06. Nenhuma das duas depende da outra (seção 8 do PRD), nenhuma é Foundation, a F02 está `done` em `origin/main` e os `Component Overview` não têm arquivo em comum: a F05 muda `gates/`, `package.json` da raiz, `api/src/` e `web/src/`; a F06 cria `.githooks/` e muda `scripts/`. O `npm test` da raiz já roda `scripts/**/*.test.mjs`, então a F06 não precisa mexer no `package.json`.

**Base:** `origin/main` em `4e025ba`. Branch `feature/F05-regras-proprias-g11-a-g14`, em worktree própria.

**Conferido:** WSL2 com o repositório em `/home`; Node 24.24.0; Docker 29.7.2 em execução; Git 2.47.3; `gh` autenticado; push do `origin` apontando para o fork `rfaguiar/mba-ia-desafio-harness-legado`. F03 e F04 estão `done` em `origin/main`. Não havia branch, worktree nem PR da F05. Os três arquivos da spec não estavam em `origin/main`: entram no primeiro commit desta branch. PRD, progresso, rastreabilidade, prompts e guias já estão iguais em `origin/main`.

**Orçamento:** três ciclos de correção.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|
| 0 | `implement-feature`, step 1 | Worker usa `ticketRepository.listPendingTriage(10)` e `update`, sem conexão própria. Teste de integração novo (red: `listPendingTriage is not a function`; green 8/8 em `balcao_test`). Triagem real na cópia: `Esqueci a senha` → `done account/high`; `[falha-ia]` → `failed`; o seguinte é triado. Gates G1–G10 código 0; API 115/115; caixa-preta da base 51/51 | `35f3a16` |
| 0 | `implement-feature`, step 2 | `downloadAttachment` em `web/src/api/tickets.ts`; a página deixa de importar `API_URL` e `getToken`. No navegador: o anexo `f05-anexo.txt` baixa com o mesmo nome e conteúdo; com o arquivo apagado da pasta de anexos, a tela mostra "Não foi possível baixar o anexo" e o chamado continua | `f94a0e9` |
| 0 | `implement-feature`, step 3 | Endereços dos testes em `api/src/config/test-hosts.ts`; `test-server.ts` e os quatro testes de `http/` leem de lá. API 115/115; sem o import do banco dos testes, `responses.test.ts` cai em `ZodError`, então o import vale antes do app. Gates G1–G10 código 0; caixa-preta da base 51/51 | `73de03f` |
| 0 | `implement-feature`, step 4 | Log da API: `API rodando na porta 4000`. `npm run up` de novo: código 0, informa API, front, banco e anexos; `/api/health` 200. `git grep` de `localhost`, `127.0.0.1` e `/tmp` fora de `config/` não acha nada | `234cc62` |
| 0 | `implement-feature`, step 5 | G12, G13 e G14 na tabela, com texto e motivação; a G13 tem duas ferramentas (`lint` e `imports`) e o comando junta as linhas delas. Teste novo em `report.test.mjs` (red: "Regra desconhecida: G12, G13, G14"; green). Gates código 0 com G1–G10 e G12–G14; testes dos gates 158/159 (só a falha preexistente) | `0c77382` |
| 0 | `implement-feature`, step 6 | G12 e G14 no dependency-cruiser e em `references.mjs` (que passa a aceitar destino "tudo menos", `pathNot`), e no erro de sintaxe. Testes novos de G12 e G14 (red: lista vazia; green). `api/src/http/contagem-direta.ts` plantado sai em G4 e depois G12. Gates código 0; testes dos gates 163/164 (só a preexistente) | `84185fd` |
| 0 | `implement-feature`, step 7 | Regra de lint `no-network-outside-api` (símbolo declarado em biblioteca instalada, inclusive por `window`, `globalThis`, `self`, colchetes, constante e desestruturação) e `axios` no dependency-cruiser e em `references.mjs`. Testes novos em `lint.test.mjs`, `imports.test.mjs` e `report.test.mjs` (red: lista vazia; green). Gates código 0 com G1–G10 e G12–G14; testes dos gates 169/170 depois de ajustar a expectativa do módulo `literals.mjs` quebrado (a G13 tem também a linha do lint) | `8761a22` |
| 0 | `implement-feature`, step 8 | G11 em `gates/lib/addresses.mjs`: texto inteiro de todo arquivo de texto de `api/src/` e `web/src/` fora de `config/` (com comentários, CSS, JSON, HTML) e o texto montado com as constantes do arquivo; arquivo com erro de sintaxe sai como G11. `addresses.test.mjs` novo (red: "Regra desconhecida: G11"; green 6/6). Gates G1–G14 código 0; testes dos gates 175/176 (só a preexistente) | `a55939e` |
| 0 | `implement-feature`, fim do stage 4 | `bash kit-gates/verificar.sh . "npm run gates"`: linha de base passou; 19/19 `barrada`; código 0 | `a55939e` |
| 0 | `implement-feature`, step 9 | Um exemplo por regra em `gates/exemplos/` (manifesto e `.modelo`). Aplicado à mão, cada um sai só com a linha da regra dele e a G10 do arquivo novo; desfeito, gates código 0 | `f78a714` |
| 0 | `implement-feature`, step 10 | `gates/examples.mjs` e `npm run gates:exemplos`. `examples.test.mjs` 8/8; cada teste foi conferido por mutação (classificar sem a linha, não desfazer, não conferir o `git status`, não registrar a interrupção, sobrescrever o destino): toda mutação derruba ao menos um teste. Real: `npm run gates:exemplos` → linha de base passou, G11 a G14 `barrada`, código 0, `git status` limpo; `-- G13` só a G13; com arquivo não versionado, código 1 citando a pendência | `046e192` |
| 0 | `implement-feature`, step 11 | `gates/exemplos/README.md`: regra, motivação e ferramenta de cada uma, e como aplicar e desfazer cada exemplo. Os comandos `cp`/`rm` do README, rodados como estão escritos, dão a linha da regra (e a G10 do arquivo novo) e voltam o `git status` limpo | step 11 |

### Desvios e premissas

- Step 1: `listPendingTriage` fica só na classe `PrismaTicketRepository`, fora da interface `TicketRepository`, porque o serviço de chamados não a usa e o repositório falso dos testes do serviço teria de implementá-la sem uso.
- Step 1: o teste de integração precisou do banco `balcao_test` na cópia, criado e migrado como o README manda (`CREATE DATABASE` no contêiner da própria cópia e `prisma migrate deploy`).
- Falha preexistente: `gates/test/export-use.test.mjs`, caso "acusa o `export *` sem uso na entrada, no teste, na configuração e de um pacote", falha (não acusa `web/src/pacote.ts` com `export * from 'axios'`). `gates/` está idêntico a `origin/main` neste ponto; fica registrada e não conta contra a F05. Os outros 157 testes dos gates passam.
- Step 3 (desvio da PT-11): `await vi.hoisted(async () => import(...))` não compila na API, que usa `module: commonjs` (TS1378, G1). O `DATABASE_URL` dos testes passa a ser informado por dois módulos de teste importados antes do app, `api/src/http/test-database.ts` e `api/src/http/test-unreachable-database.ts`, que leem de `config/test-hosts.ts`. São dois arquivos fora do `Component Overview`. `responses.test.ts` mantém o `vi.hoisted` só para o `JWT_SECRET`.
- Step 5: a tabela ganha G12 a G14 antes das verificações (steps 6 e 7), como o plano ordena. Nesse commit, as três aparecem como verificadas sem nenhuma ferramenta que as acuse ainda.
- Step 7: com `gates/lib/literals.mjs` quebrado, a G13 sai duas vezes, uma por ferramenta (`gates/lib/literals.mjs` pelos imports e `gates/config/eslint.config.mjs` pelo lint, que também carrega `literals.mjs`). O teste do módulo quebrado ganhou essa linha esperada a mais; nenhuma expectativa foi retirada.
- Step 10: o rascunho de `gates/examples.mjs` foi escrito antes de `examples.test.mjs`, contra o TDD. Para compensar, cada teste foi conferido por mutação do código (ver a linha do step 10 nos Ciclos).
- Step 10: o comando recebe a raiz e o comando de gates pelas opções `--raiz` e `--gates`, que os testes usam com gates falsos; sem elas, valem a raiz do repositório e `npm run gates`.
- Caixa-preta da base: primeira rodada, com os testes dos gates rodando ao mesmo tempo, teve 3 casos por tempo esgotado (5 s); a segunda, sem carga, passou 51/51.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
| 1 | Step 1, prova do red | `git stash` de `ticket-repository.ts` com a cópia no ar: o `tsx watch` do worker recarregou a versão sem o método e não recarregou de novo no `stash pop`; o worker ficou em erro (`listPendingTriage is not a function`) até um `touch` no arquivo | O guia de implementação deveria dizer: não usar `git stash` em arquivo vigiado com a cópia no ar; para provar o red, rodar o teste numa cópia do arquivo ou conferir o log do processo depois | — |
| 2 | Step 2, download no navegador | `agent-browser click @ref` e `agent-browser download @ref` não dispararam o `onClick` do botão "Baixar" (nenhuma requisição saiu); um `wait --download` em paralelo no mesmo `--session` derrubou o navegador da sessão. O clique pelo DOM (`eval` com `button.click()`) disparou o código real | Registrar no guia de implementação que download por `blob:` se confere com clique pelo DOM e captura do `<a download>`, e que a sessão do `agent-browser` não aceita dois comandos ao mesmo tempo | — |
| 3 | Entre o step 2 e o commit | A sessão principal caiu e interrompeu esta execução (um `grep` saiu com 137). Na retomada, o Docker da WSL ficou fora do ar por alguns minutos (`docker: command not found`), a API respondia `db_unavailable` e a pasta de rascunho com a caixa-preta da base tinha sumido. Foi preciso um novo `npm run up` e recriar a caixa-preta da base a partir de um clone raso do upstream (`devfullcycle/...`, `e515681`) | Pôr a caixa-preta da base num lugar durável (fora do rascunho da sessão) e fazer a retomada conferir `docker ps` e `<API>/api/health` antes de seguir | — |
