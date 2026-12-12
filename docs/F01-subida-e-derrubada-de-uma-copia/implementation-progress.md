# Diário: F01 Subida e derrubada de uma cópia

## Execução de 2026-12-12 (wave 1)

**Estado:** parada no passo 1 (conferência), antes de criar worktree ou branch. Nenhum código foi escrito, nenhum subagente foi aberto e nenhum ciclo de correção foi gasto.

**Decisão entre paralelo e serial:** serial. A wave 1 tem só a F01, que também é Foundation.

**Base conferida:** `origin/main` em `0907732`. Os três arquivos de spec existem, a F01 não tem dependências, está `pending`, e não há branch de implementação, worktree nem PR aberto dela.

### Causa da parada

Falta na máquina o que a spec e o contrato exigem (Linux ou macOS; no Windows, WSL com o repositório no sistema de arquivos do Linux).

| Requisito | Encontrado |
|---|---|
| Node.js 22.12 ou mais novo no Linux | Ausente no WSL (Debian 13). O `npm` que aparece no PATH é o do Windows |
| Repositório no sistema de arquivos do Linux | Está em `C:\`; não há clone no WSL |
| `gh` no Linux | Ausente no WSL; instalado e autenticado só no Windows |
| Push por SSH a partir do WSL | O GitHub recusa a chave do WSL (`Permission denied (publickey)`) |
| Autor dos commits no WSL | `user.name` e `user.email` não configurados |
| `agent-browser` e navegador no Linux | Ausentes no WSL; necessários para os itens `UI` e `E2E` |

Conferido e em ordem: Docker 29.7.2 e Docker Compose respondem no WSL, e as portas 4000, 5173 e 5432 estão livres.

**Por que não contornar:** instalar programas na máquina não está entre as ações que o prompt autoriza, e a seção "Quando parar" manda parar neste caso. Implementar no Windows também não serve: a própria feature recusa Windows fora do WSL, então nenhum item do contrato poderia ser avaliado.

### Erros de agente

Nenhum até aqui.

### Como retomar

Preparar o WSL, clonar o fork dentro dele e rodar o mesmo prompt com `wave 1` a partir desse clone.

## Preparação para retomar (2026-12-12)

**Estado:** pré-requisitos atendidos. A F01 continua `pending` e pode começar pelo passo 1 do prompt. Ainda não há código, branch, worktree nem PR dela.

**Base conferida:** `main` local igual a `origin/main`, em `025e2ee`.

| Requisito | Conferido agora |
|---|---|
| Node.js 22.12 ou mais novo no Linux | v24.24.0, npm 11.21.3 |
| Repositório no sistema de arquivos do Linux | ext4, em `/home` |
| `gh` no Linux | 2.107.0, autenticado, com permissão de push no fork |
| Push por SSH a partir do WSL | `git push --dry-run` aceito |
| Autor dos commits | Nome e e-mail configurados |
| `agent-browser` e navegador | 0.45.0, com Chrome 159; abriu e fechou uma página |
| Docker e imagem do banco | Docker 29.7.2, Compose 5.5.1, `postgres:16` baixada |
| Portas 4000, 5173 e 5432 | Livres |
| Chave de IA no terminal | Ausente |

**Não conferido:** se a revisão do Copilot está disponível no fork. Só dá para saber ao pedi-la no PR (passo 7).


## Execução 2026-12-12T18-21-01Z (wave 1, retomada)

**Paralelo ou serial:** serial. A wave 1 tem só a F01, que é Foundation.

**Base:** `origin/main` em `025e2ee`. Branch `feature/F01-subida-e-derrubada-de-uma-copia`, em worktree própria.

**Orçamento:** três ciclos de correção.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|
| 0 | `implement-feature` | 4 de 4 fases; `npm test` 31/31, API 33/33, blackbox 51/51 | `7dbfa73` a `ae9dbb7` |
| 0 | `evaluator` | `clean`: 23 de 23 itens, 9 de 9 critérios | `eval-report-2026-12-12T18-43-53Z.md`, sobre `ae9dbb7` |
| 0 | `code-review` | Standards: 1 importante e 10 menores. Spec: 1 importante e 2 menores. Nenhum bloqueante | Ver "Revisão do diff" |
| 1 | `fix-runner` | Achados da revisão corrigidos; `npm test` 42/42, API 33/33 | `38004b7` a `05b1b86` |
| 1 | `code-review` das correções | 1 importante e 2 menores | Ver "Revisão das correções" |
| 1 | `evaluator` | `clean`: 23 de 23 itens, 9 de 9 critérios; blackbox 51/51 | `eval-report-2026-12-12T19-10-53Z.md`, sobre `05b1b86` |
| 1 | Correção da limpeza dos testes | `npm test` 42/42, também no Node 22.12 em container. Só arquivos de teste mudaram desde `05b1b86`; por isso o relatório continua valendo | `3e4736e` |
| 2 | Copilot, 1ª revisão (PR #3, sobre `17d3ca3`) | 3 comentários, os 3 procedem | Ver "Revisão do Copilot" |
| 2 | `fix-runner` | Comentários corrigidos; `npm test` 47/47, API 33/33 | `3698c8a` e `ece0dbf` |
| 2 | `evaluator` | `clean`: 23 de 23 itens, 9 de 9 critérios; blackbox 51/51 | `eval-report-2026-12-12T19-34-20Z.md`, sobre `ece0dbf` |
| 3 | Copilot, 2ª revisão (sobre `3494bf1`) | 1 comentário, procede | Ver "Revisão do Copilot" |
| 3 | `fix-runner` | Comentário corrigido; `npm test` 50/50, API 33/33 | `50dcf8f` |
| 3 | `evaluator` | `clean`: 23 de 23 itens, 9 de 9 critérios; blackbox 51/51 | `eval-report-2026-12-12T20-01-15Z.md`, sobre `50dcf8f` |

### Decisões e desvios

- O diário da F01 foi copiado da pasta principal para a worktree e continua aqui.
- O `--wipe` só apaga banco, anexos e `.balcao` quando todos os processos da cópia encerraram.
- Antes de migrar, toda subida confirma que o servidor de `DATABASE_URL` é o do container da cópia, pelo `system_identifier` do Postgres (`scripts/lib/database-server.mjs` e o teste dele). Outra base no mesmo servidor continua aceita.
- Sete arquivos além do `Component Overview`: `scripts/lib/commands.mjs`, `services.mjs`, `attachments.mjs`, `attachments.test.mjs`, `readiness.test.mjs`, `services.test.mjs` e `scripts/down.test.mjs`.
- O reconhecimento de processo exige `<raiz>/api/node_modules/` ou `<raiz>/web/node_modules/` na linha de comando. A pasta principal é prefixo das worktrees em `.claude/worktrees/`, e só a raiz confundiria as duas.
- API e worker só contam como prontos com o observador do `tsx` e o script filho vivos.
- Chave vazia em `api/.env` também usa o valor de `api/.env.example`. Um `UPLOAD_DIR` vazio apontaria o `--wipe` para `api/`.
- `NODE_ENV` do terminal não chega aos processos da cópia, e `COMPOSE_PROJECT_NAME` não chega ao Docker Compose.
- Os passos 6 e 7 do plano saíram num commit só (`d086222`), porque a saída da subida cita `npm run down`.
- A `code-simplifier` foi carregada uma vez, no início. Não houve uma passada separada antes de cada commit, como o guia pede.

### Revisão do diff

| Achado | Decisão |
|---|---|
| Porta 5432 ocupada por outro Postgres: a subida pode migrar e semear um banco alheio (visto pelo avaliador no Docker Desktop com WSL) | Corrigir. O passo 10 do plano pede cobrir porta ocupada, sem limitar a porta |
| `ps` que sai com erro é lido como "nada vivo" | Corrigir |
| Processo que morre ao iniciar só é relatado após 60 s | Corrigir |
| Porta 80 vira texto vazio na conferência | Corrigir |
| Um processo que não encerra impede derrubar os demais | Corrigir |
| Nomes dos serviços repetidos em `down.mjs` | Corrigir |
| Testes: espera sem conferência, prazo curto após o SIGKILL, marca conferida só de forma indireta, `isUpToDate` e `assertPortFree` sem teste | Corrigir |
| Progresso e relatório fora dos commits | Corrigido no commit deste registro |
| Passos 6 e 7 num commit só | Mantido: separar exigiria reescrever o histórico |
| Mínimo do Node em `up.mjs` e em `engines` | Recusado: ler o `package.json` em tempo de execução custa mais do que a repetição de um número |
| Dois clones em pastas de mesmo nome dividem o projeto do Compose e o volume; `--wipe` em um apaga o banco do outro | Fica para a F02, que define o banco por cópia. Até lá, só uma cópia fica no ar por vez |

### Revisão das correções

| Achado | Decisão |
|---|---|
| API ou worker que quebra ao iniciar ainda espera 60 s, porque o observador do `tsx watch` continua vivo. No front, a falha aparece em segundos | Mantido. É o limite da spec (PT-03), e o observador vivo é o que faz a recarga funcionar quando o código é corrigido. A subida sai com código 1 e mostra o log |
| O `afterEach` de `down.test.mjs` e `services.test.mjs` depende de `stopProcess`, como no erro de agente 1 | Corrigido em `3e4736e` |
| Diário sem o ciclo 1 | Corrigido no commit deste registro |

### Revisão do Copilot

| Revisão | Comentário | Decisão |
|---|---|---|
| 1ª | `stopProcess` apagava o registro quando o processo identificável saía antes de um filho que ignora o SIGTERM | Corrigido em `3698c8a` |
| 1ª | Com o container no ar, a subida repetida podia migrar um banco alheio na 5432 | Corrigido em `ece0dbf` |
| 1ª | `DATABASE_URL` para outro servidor era aceito | Corrigido em `ece0dbf` |
| 2ª | `DATABASE_URL` inválida impedia a derrubada | Corrigido em `50dcf8f`. A subida também a recusa, sem mostrar o valor |

**Limite que fica:** se todos os processos que trazem o caminho da cópia morrerem por fora antes da derrubada, um filho restante sem esse caminho não é reconhecido. Segue a regra da spec, e nada do Balcão deixa um processo assim.

**Não tratados, por exigirem mexer em arquivo versionado ou não terem sido pedidos:** a derrubada falha sem `api/.env.example`; `PORT` inválida não é validada na subida; trocar `UPLOAD_DIR` com a cópia no ar faz o `--wipe` olhar só a pasta nova.

### Navegador nas avaliações

Nos ciclos 2 e 3, o login como `cliente@balcao.dev` fez o Chrome automatizado parar de receber mouse e teclado. O avaliador isolou a causa na checagem de senha vazada do Chrome, e não no Balcão. Contorno, só no navegador de teste: `AGENT_BROWSER_ARGS='--host-resolver-rules=MAP passwordsleakcheck-pa.googleapis.com 127.0.0.1'`.

### Não verificado

macOS; Docker Engine nativo, sem Docker Desktop; Node abaixo do mínimo real (só simulado); máquina sem cache do npm; subida real com `PORT=80`; `npm run test:integration` da API.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Commit |
|---|---|---|---|---|
| 1 | Ciclo 0 | O `afterEach` de `processes.test.mjs` dependia de `stopProcess`, a função sob teste. Com ela quebrada, 7 processos de teste ficaram vivos e foram encerrados à mão | O `afterEach` encerra direto os grupos que o teste iniciou | `4c13f48` |
| 2 | Ciclo 0 | `readiness.test.mjs` conferia o resultado antes de fechar o servidor. Na fase vermelha a porta ficou aberta e `npm test` travou por 120 s | O teste fecha o servidor antes das conferências | `ae9dbb7` |
| 3 | Ciclo 0 | O agente montou um comando que mataria o worker pelo nome (`pgrep -f triage-worker`), o que poderia atingir outra cópia. As permissões negaram, e nada foi encerrado | Nenhuma até aqui | - |
| 4 | Ciclo 1 | O corpo do commit `b4d354f` afirma uma causa falsa (porta aleatória). A sonda e o commit foram encadeados, e a saída não foi lida antes. O certo era `ERR_SOCKET_BAD_PORT` | Nenhuma. A errata está no corpo de `888ea4d` | - |
| 5 | Ciclo 1 | O erro 1 se repetiu em `down.test.mjs` e `services.test.mjs`: a limpeza voltou a depender de `stopProcess` | Um auxiliar único, `scripts/lib/test-processes.mjs`, observa todo `spawn` do teste e encerra os grupos sem passar por `stopProcess`. Os três arquivos de teste o usam | `3e4736e` |
| 6 | Avaliação do ciclo 1 | O avaliador removeu um container de teste sem `-v` e deixou um volume anônimo. Achou pela lista inicial e apagou | Nenhuma | - |
| 7 | Avaliação do ciclo 2 | O script do avaliador descartou a saída dos cliques e seguiu sem a navegação ter acontecido. A execução foi invalidada e refeita em clone novo | Nenhuma | - |
| 8 | Avaliação do ciclo 3 | O filtro de processos do avaliador casou com o próprio shell, e o `kill` recebeu palavras que não eram PID. O `kill` as rejeitou, e nada de fora foi atingido | Nenhuma | - |
