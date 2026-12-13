# Diário: F02 Cópias isoladas ao mesmo tempo

## Execução 2026-12-13T03-25-35Z (wave 2)

**Paralelo ou serial:** serial, depois da F03. A F03 é Foundation, e as duas alteram `scripts/up.mjs` e `scripts/lib/copy-config.mjs`. A F03 parou com o orçamento esgotado, sem PR; a F02 depende só da F01 e segue.

**Base:** `origin/main` em `a55462c`, sem os commits da F03. Branch `feature/F02-copias-isoladas-ao-mesmo-tempo`, em worktree própria.

**Conferido:** F01 `done` em `origin/main`; nenhum container no ar e portas 4000, 5173 e 5432 livres; não havia branch, worktree nem PR da F02.

**Orçamento:** três ciclos de correção.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|
| 0 | `implement-feature` | 4 de 4 fases; `npm test` 73/73, API 35/35; duas cópias no ar; caixa-preta do base 51/51 em cada | `71a138e` a `994fd28` |
| 0 | `evaluator` | `clean`: 24 de 24 itens, 11 de 11 critérios (10 AC e INT-01); caixa-preta do base 51/51 em cada cópia | `eval-report-2026-12-13T03-51-13Z.md`, sobre `bdc0aa0` |
| 0 | `code-review` | Standards: 1 violação menor de processo e 7 cheiros (1 importante). Spec: 4 menores. Nenhum bloqueante | Ver "Revisão do diff" |
| 1 | `fix-runner` | Quatro achados corrigidos; `npm test` 76/76, API 35/35 | `23a3e33` a `ec8cea4` |
| 1 | `evaluator` | `clean`: 24 de 24 itens, 11 de 11 critérios; `npm test` 76/76, API 35/35; caixa-preta do base 51/51 em cada cópia | `eval-report-2026-12-13T08-56-04Z.md`, sobre `fe95425` |
| 2 | Copilot, 1ª revisão (PR #4, sobre `8ff9ae9`) | 2 comentários, os 2 procedem | Ver "Revisão do Copilot" |
| 2 | `fix-runner` | Comentários corrigidos; `npm test` 77/77, API 35/35 | `12551b3` e `e01e4f9` |
| 2 | `evaluator` | `clean`: 24 de 24 itens, 11 de 11 critérios; `npm test` 77/77, API 35/35; caixa-preta do base 51/51 em cada cópia | `eval-report-2026-12-13T09-18-28Z.md`, sobre `ee04dad` |

### Desvios e premissas (implementação)

- Aviso sobre `api/.env`: arquivo com os valores de isolamento iguais ao exemplo não avisa; se algum difere, lista todas as chaves cujo valor não é o da cópia. Atende a spec e o `CLI-ISOLATE-06`.
- Além da spec: API e front só contam como prontos quando o próprio log anuncia (`API rodando` e `Local:`), porque a resposta na porta podia ser da outra cópia. A F04 e a F05 não podem tirar essa linha de `api/src/main.ts`.
- Falha do Compose é reconhecida como porta tomada pela ocupação da porta, e não pelo texto do erro.
- `assertDatabaseUrl` (F01) removida: a `DATABASE_URL` de `api/.env` passou a ser ignorada, como manda a spec.
- Arquivos de teste fora da spec: `api/src/http/app.test.ts` e `scripts/lib/commands.test.mjs`.

### Revisão do diff

| Achado | Decisão |
|---|---|
| `config` com portas antigas em uso depois da escolha, e nomes que escondem isso | Corrigido em `1ece7f3` |
| `lostPort` lia o log sem remover os códigos de cor | Corrigido em `a4e2916` |
| Falha passageira na consulta ao banco virava porta tomada e trocava o endereço | Corrigido em `23a3e33` |
| Sem aviso em `main.ts` de que a subida espera a linha `API rodando` | Corrigido em `ec8cea4` |
| Progresso e diário só commitados depois das fases, e sem a linha de typecheck | Mantido: nesta orquestração o coordenador commita o diário, e reescrever o histórico é proibido |
| Observador `tsx watch` vivo com a API morta conta como "no ar" e gasta uma tentativa | Mantido: a subida se recupera na tentativa seguinte |
| Prontidão depende do texto do log | Mantido: protege contra responder a API de outra cópia |
| Aviso de `api/.env` cita também chaves iguais ao exemplo | Mantido: é o que o `CLI-ISOLATE-06` pede (ver desvio acima) |
| Nome do serviço repetido; porta ora número, ora texto; Docker falso repetido em três testes | Mantido: julgamento de estilo, sem efeito no comportamento |

### Desvios e premissas (ciclo 1)

- Um programa que não seja Postgres e tome a porta do banco bem no meio da subida agora a faz parar (P1001), em vez de levar a outra porta. Nenhum banco é alterado. Outro Postgres continua levando a outra porta.

### Revisão do Copilot

| Revisão | Comentário | Decisão |
|---|---|---|
| 1ª | `readPorts` aceitava porta fora de 1–65535 e a subida quebrava com `ERR_SOCKET_BAD_PORT` | Corrigido em `12551b3` |
| 1ª | A busca podia escolher a 4045, que o `fetch` e os navegadores recusam | Corrigido em `e01e4f9`. A porta não é escolhida nem reaproveitada |

### Interrupção

A segunda avaliação parou no limite de uso da sessão e foi retomada no mesmo agente. Antes da interrupção ele só tinha lido arquivos.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Commit |
|---|---|---|---|---|
| 1 | Ciclo 0 | O agente clonou duas cópias com `npm ci` no scratchpad sem conferir o espaço. O `/tmp` compartilhado encheu e uma saída de comando se perdeu | Nenhuma | - |
| 2 | Ciclo 0 | No teste vermelho da derrubada, o `.env.example` de teste apontava `UPLOAD_DIR` para a pasta real `/tmp/balcao/uploads` com o código antigo ativo. A pasta não existia, e nada foi apagado | O código que apagava anexos fora da cópia foi removido; `--wipe` só apaga `.balcao/` | `3c37e6d` |
| 3 | Ciclo 0 | Roteiros de verificação com erro: chamado com texto curto demais e um `grep` de processos que casou com o próprio shell. Conferências refeitas | Nenhuma | - |
| 4 | Avaliações da F03, visto no ciclo 0 da F02 | Avaliadores deixaram 2,4 GB de clones no scratchpad em `/tmp` (tmpfs de 3,4 GB), o que ajudou a encher o disco no erro 1. O coordenador apagou as pastas | Nenhuma | - |
| 5 | Avaliação do ciclo 0 | O avaliador definiu uma função auxiliar só numa chamada de shell, dois itens receberam ID vazio, e um formulário foi preenchido antes de renderizar. Resultados descartados e refeitos | Nenhuma | - |
| 6 | Ciclo 0, achado na revisão | A implementação tratava qualquer falha da consulta ao banco como porta tomada, inclusive passageira, o que trocaria o endereço de uma cópia no ar | Teste em `scripts/lib/database-server.test.mjs` | `23a3e33` |
| 7 | Ciclo 1 | Uma espera por `pg_isready` encadeada com `&&` devolveu erro e a subida não rodou; percebido pelo log ausente e repetido | Nenhuma | - |
| 8 | Ciclo 1 | O `npm install` que o `CLAUDE.md` manda rodar reescreveu os dois lockfiles; restaurados antes do commit | Nenhuma aqui. Candidato para a F07: trocar a regra por `npm ci` ou deixar a instalação para a subida | - |
| 9 | Avaliação do ciclo 1 | O avaliador esperou por um texto que já existia na tela anterior e seguiu antes da navegação; percebido no retrato da página e refeito | Nenhuma | - |
| 10 | Ciclo 0, achado na revisão do Copilot | A implementação viu que a 4045 é bloqueada e só registrou como não verificado, sem tratar. Também aceitava porta fora do intervalo no `ports.json` | Testes em `scripts/lib/ports.test.mjs` | `12551b3`, `e01e4f9` |
| 11 | Avaliação do ciclo 2 | O avaliador rodou a passagem mecânica da linha de base visual só numa tela; nas demais, só inspecionou as capturas | Nenhuma | - |
