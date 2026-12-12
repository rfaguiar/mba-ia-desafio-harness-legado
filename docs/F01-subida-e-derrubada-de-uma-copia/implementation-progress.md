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

### Decisões e desvios

- O diário da F01 foi copiado da pasta principal para a worktree e continua aqui.

### Erros de agente

Nenhum até aqui.
