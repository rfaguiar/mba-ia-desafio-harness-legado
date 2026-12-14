# Diário: F04 Código em conformidade com comportamento preservado

## Execução 2026-12-14T21-12-39Z (wave 3)

**Paralelo ou serial:** serial. A wave 3 tem só a F04.

**Base:** `origin/main` em `5192577`. Branch `feature/F04-codigo-em-conformidade-com-comportamento-preservado`, em worktree própria.

**Conferido:** WSL2 com o repositório em `/home`; Node 24.24.0; Docker 29.7.2 em execução; `gh` autenticado; push do `origin` apontando para o fork. F01 e F03 estão `done` em `origin/main`, e a F02 também. Não havia branch, worktree nem PR da F04.

**Suíte caixa-preta:** clone de `devfullcycle/mba-ia-desafio-harness-legado` em `e515681`, fora deste repositório. O `blackbox/` do fork é idêntico.

**Orçamento:** três ciclos de correção.

### Ciclos

| Ciclo | Papel | Resultado | Commit ou relatório |
|---|---|---|---|
| 0 | `implement-feature` | 5 de 5 fases. Linhas nos gates por fase: 52, 31, 24, 16 e 0. Suíte do repositório base 51/51 ao fim de cada uma, 145 respostas reais iguais às de antes, kit 19/19 `barrada` | `3bdc309` a `5c24ed9` |
| 0 | `evaluator` | `clean`: 39 de 39 itens, 10 de 10 critérios. 185 respostas iguais às de `5192577`; 4 de 4 instalações frias passaram nos gates | `eval-report-2026-12-14T22-19-30Z.md`, sobre `7d24464` |
| Revisão | `code-review` contra `origin/main` | Standards: 0 violações duras, 7 observações de julgamento. Spec: 0 achados relevantes, 2 observações baixas | - |
| Revisão | Correção | Teste da ordem 403 antes do 409, middleware de autenticação pela tabela única de erros e nome do teste da sugestão; API 115/115, gates 0, kit 19/19 `barrada`, suíte base 51/51 | `b78c64f` e `80d9861` |
| Revisão | `evaluator` | `clean`: 39 de 39 itens, 10 de 10 critérios. 646 casos de 401 e 403 contra `5192577`: 645 iguais, e o diferente é o cliente perdendo a resposta durante um envio grande, o que ocorre nas duas revisões | `eval-report-2026-12-14T22-36-12Z.md`, sobre `f77e491` |
| PR #6 | 1ª revisão do Copilot | 1 comentário, sobre os documentos, e nenhum sobre código. Procede: o F04-AC01 vale na `main` e só pode ser confirmado depois do merge. As duas avaliações acima o contaram como verificado. A contagem certa é 9 de 10 critérios, com o AC01 aprovado na branch e pendente na `main` | `4d5f5fb` |
| PR #6 | `evaluator` | 39 de 39 itens; 9 de 10 critérios, com o F04-AC01 pendente na `main` até o merge. Substitui os dois relatórios anteriores | `eval-report-2026-12-14T22-56-37Z.md`, sobre `4d5f5fb` |

### Desvios e premissas

- Dois arquivos fora do `Component Overview`: `api/src/http/services.ts` (tipo do que as rotas recebem; dentro de `app.ts` criaria um ciclo na G9) e `api/src/http/test-server.ts` (apoio dos testes HTTP).
- A linha G10 de `ai-client.ts` saiu na fase 3, e não na última: a função sem uso virou método, que o gate não acusa. Ela passou a ser usada em `e863e1b`.
- O `AttachmentService` recebe um tipo mínimo, só com `getById`, e não a classe `TicketService`.
- Detalhe que some entre duas consultas continua 500, agora por erro explícito. Só o texto do log mudou.
- PT-02 vai um pouco além da spec: o worker também falha ao iniciar com `NODE_ENV` fora da lista de `config/env.ts`. A subida remove essa variável.
- PT-04 se confirmou: o npm 11 remarca campos `peer`. Só as entradas das dependências retiradas saíram dos lockfiles.
- O worker com `NODE_ENV` fora da lista foi a única diferença de comportamento que o avaliador achou. Aceita: nenhuma resposta da API muda, e a API já falhava assim.
- `web/src/utils/error-message.ts` mostra "Erro inesperado" para um valor que não é `Error`. Nenhum caminho atual chega ali.
- O último relatório traz `clean` por orientação do coordenador, porque todos os itens passaram. Pela regra da skill `evaluator`, um critério indeterminado daria `pending`. A única pendência é rodar os gates na `main`.

### Achados da revisão não aplicados

- `safeParse` com o mesmo tratamento em quatro lugares, objetos de criação repetidos em dois repositórios e o tipo do papel em `user-repository.ts`: já existiam, e a spec não pede a mudança.
- `suggestion` do front não aceita `null` (`web/src/api/tickets.ts`): anterior à feature e só alcançável no modo `openai`.
- Teste do prompt e do formato da classificação no modo `openai`: o texto não mudou, e o modo real está fora do escopo.

### Erros de agente

| # | Quando | O que aconteceu | Mudança no harness | Hash |
|---|---|---|---|---|
| 1 | Ciclo 0, fases 1, 3 e 5 | Testes novos carregavam o app dentro do tempo limite do teste ou do preparo. Com disco frio, logo após instalar, a G3 falhava de vez em quando (1 de 3), o que quebraria a INT-02 | Os testes carregam as dependências no topo do arquivo. A regra ainda não está no guia de testes: candidata para a F07 | `5c24ed9` (correção, não é mudança no harness) |
| 2 | Ciclo 0, fase 2 | A primeira falha dessa G3 foi deixada para trás: o script do agente sobrescreveu o log antes da leitura, e as repetições passaram. A causa só foi investigada no fim | Nenhuma. Candidata: o comando de gates guardar o log da execução com falha | - |
| 3 | Ciclo 0, fase 2 | O agente deixou de exportar `TriageStatus` com o front ainda importando o tipo. A G1 acusou antes do commit | Nenhuma: o gate da F03 já barra | - |
| 4 | Ciclo 0 | Erro de tipo em `ticket-service.test.ts`, acusado pela G1 antes do commit | Nenhuma: o gate da F03 já barra | - |
| 5 | Ciclo 0 | Várias rodadas perdidas no navegador até medir que o clique do `agent-browser` não chegava à página. Dois cliques foram feitos por `element.click()` | Nenhuma. Candidata: registrar o contorno no guia | - |
| 6 | Avaliação do ciclo 0 | O avaliador tentou apagar volumes do Docker pelo padrão `^balcao-`, o que apagaria também o volume de outra cópia. O controle de permissões negou antes de rodar. Cinco volumes do avaliador ficaram na máquina | Nenhuma. Candidata: um guia que mande apagar volume só pelo nome da própria cópia | - |
| 7 | Avaliação do ciclo 0 | A porta 4190, usada no servidor que imita a IA, é bloqueada pelo `fetch` do Node, e as duas versões deram 500. Refeito com outra porta | Nenhuma | - |
| 8 | Avaliação do ciclo 0 | O roteiro do navegador supôs que o clique de login tinha chegado, e uma rodada do E2E foi perdida. É o mesmo problema do item 5 | Nenhuma. Mesma candidata do item 5 | - |
| 9 | Correção do `code-review` | O agente procurou `api/src/app.ts`, que não existe: o `CLAUDE.md` cita só `app.ts`, e o arquivo é `api/src/http/app.ts`. Sem efeito no código | Nenhuma ainda. A F07 troca o `CLAUDE.md` | - |
| 10 | Correção do `code-review` | Três arquivos auxiliares foram gravados na raiz do scratchpad, e não na subpasta indicada | Nenhuma | - |
| 11 | Avaliação da revisão | O kit passou do limite de tempo, foi para segundo plano e rodou junto com a suíte e um plantio na mesma cópia, contra a regra de um processo pesado por vez. Tudo descartado e refeito em série | Nenhuma. Candidata: os gates recusarem rodar quando outra execução está ativa na mesma cópia | - |
| 12 | Avaliação da revisão | A espera pela volta do banco não esperava de fato, e o script de comparação tinha um erro nos argumentos. Corrigidos e refeitos | Nenhuma | - |
| 13 | Avaliação da revisão | O relatório gerado dizia "646 casos iguais", e o avaliador corrigiu à mão para 645 antes de entregar | Nenhuma | - |
| 14 | Avaliações do ciclo 0 e da revisão, achado pelo Copilot | Os dois relatórios marcaram o F04-AC01, que vale na `main`, como verificado, e registraram mais adiante que a `main` não foi conferida. O coordenador repetiu "10 de 10" no diário e no PR | Avaliação substituta. Nenhuma mudança no harness ainda. Candidata: o guia de avaliação dizer que critério que só vale na `main` fica pendente até o merge | - |
| 15 | Coordenador, avaliação substituta | O coordenador mandou o avaliador usar `clean` com um critério indeterminado, contra a regra da skill, sem conferi-la antes. O avaliador apontou | Nenhuma | - |
