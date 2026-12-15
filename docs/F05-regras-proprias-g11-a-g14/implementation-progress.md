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
| 0 | `implement-feature`, step 2 | `downloadAttachment` em `web/src/api/tickets.ts`; a página deixa de importar `API_URL` e `getToken`. No navegador: o anexo `f05-anexo.txt` baixa com o mesmo nome e conteúdo; com o arquivo apagado da pasta de anexos, a tela mostra "Não foi possível baixar o anexo" e o chamado continua | step 2 |

### Desvios e premissas

- Step 1: `listPendingTriage` fica só na classe `PrismaTicketRepository`, fora da interface `TicketRepository`, porque o serviço de chamados não a usa e o repositório falso dos testes do serviço teria de implementá-la sem uso.
- Step 1: o teste de integração precisou do banco `balcao_test` na cópia, criado e migrado como o README manda (`CREATE DATABASE` no contêiner da própria cópia e `prisma migrate deploy`).
- Falha preexistente: `gates/test/export-use.test.mjs`, caso "acusa o `export *` sem uso na entrada, no teste, na configuração e de um pacote", falha (não acusa `web/src/pacote.ts` com `export * from 'axios'`). `gates/` está idêntico a `origin/main` neste ponto; fica registrada e não conta contra a F05. Os outros 157 testes dos gates passam.
- Caixa-preta da base: primeira rodada, com os testes dos gates rodando ao mesmo tempo, teve 3 casos por tempo esgotado (5 s); a segunda, sem carga, passou 51/51.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
| 1 | Step 1, prova do red | `git stash` de `ticket-repository.ts` com a cópia no ar: o `tsx watch` do worker recarregou a versão sem o método e não recarregou de novo no `stash pop`; o worker ficou em erro (`listPendingTriage is not a function`) até um `touch` no arquivo | O guia de implementação deveria dizer: não usar `git stash` em arquivo vigiado com a cópia no ar; para provar o red, rodar o teste numa cópia do arquivo ou conferir o log do processo depois | — |
| 2 | Step 2, download no navegador | `agent-browser click @ref` e `agent-browser download @ref` não dispararam o `onClick` do botão "Baixar" (nenhuma requisição saiu); um `wait --download` em paralelo no mesmo `--session` derrubou o navegador da sessão. O clique pelo DOM (`eval` com `button.click()`) disparou o código real | Registrar no guia de implementação que download por `blob:` se confere com clique pelo DOM e captura do `<a download>`, e que a sessão do `agent-browser` não aceita dois comandos ao mesmo tempo | — |
| 3 | Entre o step 2 e o commit | A sessão principal caiu e interrompeu esta execução (um `grep` saiu com 137). Na retomada, o Docker da WSL ficou fora do ar por alguns minutos (`docker: command not found`), a API respondia `db_unavailable` e a pasta de rascunho com a caixa-preta da base tinha sumido. Foi preciso um novo `npm run up` e recriar a caixa-preta da base a partir de um clone raso do upstream (`devfullcycle/...`, `e515681`) | Pôr a caixa-preta da base num lugar durável (fora do rascunho da sessão) e fazer a retomada conferir `docker ps` e `<API>/api/health` antes de seguir | — |
