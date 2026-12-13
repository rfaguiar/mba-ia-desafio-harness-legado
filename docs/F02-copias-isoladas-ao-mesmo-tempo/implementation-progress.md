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

### Desvios e premissas (implementação)

- Aviso sobre `api/.env`: arquivo com os valores de isolamento iguais ao exemplo não avisa; se algum difere, lista todas as chaves cujo valor não é o da cópia. Atende a spec e o `CLI-ISOLATE-06`.
- Além da spec: API e front só contam como prontos quando o próprio log anuncia (`API rodando` e `Local:`), porque a resposta na porta podia ser da outra cópia. A F04 e a F05 não podem tirar essa linha de `api/src/main.ts`.
- Falha do Compose é reconhecida como porta tomada pela ocupação da porta, e não pelo texto do erro.
- `assertDatabaseUrl` (F01) removida: a `DATABASE_URL` de `api/.env` passou a ser ignorada, como manda a spec.
- Arquivos de teste fora da spec: `api/src/http/app.test.ts` e `scripts/lib/commands.test.mjs`.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Commit |
|---|---|---|---|---|
| 1 | Ciclo 0 | O agente clonou duas cópias com `npm ci` no scratchpad sem conferir o espaço. O `/tmp` compartilhado encheu e uma saída de comando se perdeu | Nenhuma | - |
| 2 | Ciclo 0 | No teste vermelho da derrubada, o `.env.example` de teste apontava `UPLOAD_DIR` para a pasta real `/tmp/balcao/uploads` com o código antigo ativo. A pasta não existia, e nada foi apagado | O código que apagava anexos fora da cópia foi removido; `--wipe` só apaga `.balcao/` | `3c37e6d` |
| 3 | Ciclo 0 | Roteiros de verificação com erro: chamado com texto curto demais e um `grep` de processos que casou com o próprio shell. Conferências refeitas | Nenhuma | - |
| 4 | Avaliações da F03, visto no ciclo 0 da F02 | Avaliadores deixaram 2,4 GB de clones no scratchpad em `/tmp` (tmpfs de 3,4 GB), o que ajudou a encher o disco no erro 1. O coordenador apagou as pastas | Nenhuma | - |
| 5 | Avaliação do ciclo 0 | O avaliador definiu uma função auxiliar só numa chamada de shell, dois itens receberam ID vazio, e um formulário foi preenchido antes de renderizar. Resultados descartados e refeitos | Nenhuma | - |
