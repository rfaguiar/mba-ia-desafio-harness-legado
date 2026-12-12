# Rastreabilidade do PRD do harness do Balcão

Este arquivo liga o [ENUNCIADO.md](../ENUNCIADO.md) ao [PRD.md](PRD.md). O enunciado é a única fonte de requisitos. As respostas da entrevista são a única outra origem aceita.

## 1. Matriz

O trecho é literal. Em "Onde está no PRD", `Fxx-ACnn` e `INT-nn` são critérios da seção 9 do PRD, e `Fxx` sozinho indica as `Capabilities` da feature.

| REQ | Seção do enunciado | Trecho literal | Onde está no PRD |
|---|---|---|---|
| REQ-001 | Abertura | "é para que qualquer agente consiga subir o ambiente, mexer no código e provar que não quebrou nada, sem ninguém do lado" | Seções 1 e 4 |
| REQ-002 | Abertura | "Não é para reescrever o sistema do zero nem criar feature" | Seções 1 e 7, F04-AC03 |
| REQ-003 | Abertura | "fazer o código passar a respeitá-las é parte do trabalho" | F04, F04-AC01 |
| REQ-004 | Objetivo | "Entregar, num fork público do repositório base" | F09, F09-AC06 |
| REQ-005 | Objetivo | "um comando que sobe o Balcão inteiro a partir de um clone limpo, e outro que derruba" | F01, F01-AC01, F01-AC05 |
| REQ-006 | Objetivo | "duas cópias do projeto (worktrees) rodando ao mesmo tempo, sem dividir porta, banco, anexos nem worker" | F02, F02-AC01, F02-AC02, F02-AC06, F02-AC07 |
| REQ-007 | Objetivo | "um comando de gates que barra as dez invariantes deste enunciado e pelo menos duas regras suas, com o código passando em todas" | F03-AC01, F04-AC01, F05-AC01, F05-AC02, F05-AC03, F05-AC04, INT-04, INT-05 |
| REQ-008 | Objetivo | "um hook do Git que roda gates antes de cada commit" | F06, F06-AC02, F06-AC03 |
| REQ-009 | Objetivo | "um `AGENTS.md` enxuto, como porta de entrada dos agentes" | F07, F07-AC01, F07-AC02 |
| REQ-010 | Objetivo | "um registro de incidentes que mostra o harness aprendendo com os erros do agente" | F08, F08-AC01, F08-AC02 |
| REQ-011 | Objetivo | "a API funcionando exatamente como antes" | F04, F04-AC03 |
| REQ-012 | O Balcão hoje | "A seed cria três contas, que a suíte caixa-preta usa" | F01, F01-AC06 |
| REQ-013 | O Balcão hoje | "A IA roda em modo fake por padrão" | F01, F01-AC07 |
| REQ-014 | Sobre o foco do desafio | "nenhuma feature nova, nenhuma resposta diferente" | Seção 7, F04-AC03 |
| REQ-015 | Sobre o foco do desafio | "Procure endereço fixo dos dois lados, API e front, e não só nas portas." | F02, F02-AC03, F05-AC01 |
| REQ-016 | Requisitos 1 | "um comando, a partir de um clone limpo, deixa API, worker e front no ar, com o banco migrado e a seed carregada, sem nenhum outro passo" | F01, F01-AC01, INT-02, INT-10 |
| REQ-017 | Requisitos 1 | "esse comando informa os endereços da API e do front, o banco e a pasta de anexos daquela cópia" | F01, F01-AC02, INT-10 |
| REQ-018 | Requisitos 1 | "rodar a subida de novo, sem derrubar antes, funciona, sem quebrar nem duplicar a seed" | F01, F01-AC03, F01-AC04 |
| REQ-019 | Requisitos 1 | "outro comando derruba tudo que a subida daquela cópia iniciou, sem afetar outras cópias" | F01-AC05, F02-AC08 |
| REQ-020 | Requisitos 1 | "cada uma com as suas portas, o seu banco (outra base no mesmo Postgres ou outro Postgres, como preferir), a sua pasta de anexos e o seu worker" | F02, F02-AC02, F02-AC06, F02-AC07 |
| REQ-021 | Requisitos 1 | "cada front conversa com a API da sua cópia" | F02, F02-AC03 |
| REQ-022 | Requisitos 1 | "a IA continua em modo fake por padrão" | F01, F01-AC07 |
| REQ-023 | Requisitos 2 | "Um único comando roda todas as verificações, sem parar na primeira falha, e termina com a lista das violações encontradas" | F03, F03-AC01, F03-AC02, F03-AC03 |
| REQ-024 | Requisitos 2 | "uma linha por violação, com o ID da regra e o arquivo" | F03, F03-AC03 |
| REQ-025 | Requisitos 2 | "para dependência sem uso, a linha traz também o nome da dependência" | F03, F03-AC04 |
| REQ-026 | Requisitos 2 | "Ele sai com código diferente de zero se qualquer regra falhar." | F03, F03-AC05 |
| REQ-027 | Requisitos 2 | "As invariantes abaixo são obrigatórias; as ferramentas são escolha sua." | F03, F03-AC01, DA-09 |
| REQ-028 | Requisitos 2, G1 | "Zero erro de tipo em `api/` e em `web/`." | F03 (G1), F03-AC06 |
| REQ-029 | Requisitos 2, G2 | "Lint sem erro e sem warning em `api/` e em `web/`, acusando pelo menos variável ou import sem uso e `any` explícito." | F03 (G2), F03-AC06, F03-AC09 |
| REQ-030 | Requisitos 2, G3 | "Os testes unitários da API (`api/src/**/*.test.ts`) rodam e passam." | F03 (G3), F03-AC06 |
| REQ-031 | Requisitos 2, G4 | "Nada em `api/src/http/` importa `@prisma/client` nem qualquer módulo de `api/src/repositories/`." | F03 (G4), F03-AC06 |
| REQ-032 | Requisitos 2, G5 | "Em `api/src/`, `process.env` só aparece em `api/src/config/`. Em `web/src/`, `import.meta.env` só aparece em `web/src/config/`." | F03 (G5), F03-AC06 |
| REQ-033 | Requisitos 2, G6 | "Nada em `api/src/services/` importa `express`, `multer` ou qualquer módulo de `api/src/http/`, inclusive imports só de tipo." | F03 (G6), F03-AC06, F03-AC08 |
| REQ-034 | Requisitos 2, G7 | "O pacote `openai` só é importado em `api/src/integrations/`." | F03 (G7), F03-AC06 |
| REQ-035 | Requisitos 2, G8 | "Nada em `web/` importa arquivos de `api/`, inclusive imports só de tipo." | F03 (G8), F03-AC06, F03-AC08 |
| REQ-036 | Requisitos 2, G9 | "Nenhum import circular em `api/src/` nem em `web/src/`." | F03 (G9), F03-AC06 |
| REQ-037 | Requisitos 2, G10 | "Nenhum arquivo sem uso, export sem uso (inclusive de tipo) ou dependência declarada sem uso em `api/` e em `web/`." | F03 (G10), F03-AC04, F03-AC06, F03-AC08 |
| REQ-038 | Requisitos 2 | "os gates passam na `main` porque as violações foram corrigidas, não escondidas: comentário de supressão ou arquivo excluído da verificação não vale" | F04, F04-AC01, F04-AC02, F03-AC10 |
| REQ-039 | Requisitos 2 | "A única exceção aceita é a que define a própria regra, como `api/src/config/` na G5." | F03, F03-AC10 |
| REQ-040 | Requisitos 2 | "Rode com `bash kit-gates/verificar.sh . "<seu comando de gates>"` quantas vezes quiser" | F03, F03-AC07 |
| REQ-041 | Requisitos 2 | "gate que só reconhece as violações do kit não passa" | F03, F03-AC06 |
| REQ-042 | Requisitos 2 | "você define pelo menos duas regras suas: algo que descobriu no Balcão e que vale proteger" | F05 (G11 a G14), F05-AC01, F05-AC02, F05-AC03, F05-AC04 |
| REQ-043 | Requisitos 2 | "Cada uma tem a motivação documentada e um exemplo de violação versionado que, aplicado, faz os gates falharem" | F05, F05-AC05, F05-AC06, INT-05 |
| REQ-044 | Requisitos 2 | "aplicado só na hora do teste" | F05, F05-AC06 |
| REQ-045 | Requisitos 2 | "um hook do Git roda gates antes de cada commit e bloqueia o commit quando eles falham, no mínimo os de tipo e de lint" | F06, F06-AC02, F06-AC03, F06-AC04, INT-07 |
| REQ-046 | Requisitos 2 | "Num clone novo, o hook fica ativo depois do comando de subida, sem nenhum passo extra." | F06, F06-AC01, INT-06 |
| REQ-047 | Requisitos 3 | "um `AGENTS.md` na raiz, com no máximo 60 linhas, funciona como índice: como subir, derrubar e rodar os gates, as contas da seed, as regras de camada e onde está o detalhe" | F07, F07-AC01, F07-AC02, INT-08 |
| REQ-048 | Requisitos 3 | "o `CLAUDE.md` atual sai de cena e passa a apontar para o `AGENTS.md`" | F07, F07-AC03 |
| REQ-049 | Requisitos 3 | "todo comando e todo caminho citados no `AGENTS.md` existem e funcionam (comando com placeholder vale, se o próprio `AGENTS.md` explica como preenchê-lo)" | F07, F07-AC04, F07-AC05, INT-08 |
| REQ-050 | Requisitos 3 | "o README é reescrito para humanos, com as seções descritas em Entregável" | F09, F09-AC01, F09-AC02, F09-AC03, F09-AC04, F09-AC05 |
| REQ-051 | Requisitos 4 | "registra pelo menos três erros reais, de qualquer agente que você usou" | F08, F08-AC01 |
| REQ-052 | Requisitos 4 | "Cada entrada diz o que aconteceu, qual mudança no harness (gate, hook, script ou documento) impede a repetição e o hash do commit dessa mudança." | F08, F08-AC02, INT-09 |
| REQ-053 | O que não pode mudar | "A API HTTP: rotas, corpos, status e códigos de erro." | F04, F04-AC03, seção 7 |
| REQ-054 | O que não pode mudar | "o avaliador roda a cópia dela que está no repositório base, não a do seu fork" | F04, F04-AC03, F02-AC10, INT-03 |
| REQ-055 | O que não pode mudar | "As contas da seed." | F01-AC06, seção 7 |
| REQ-056 | O que não pode mudar | "A IA em modo fake por padrão, sem chave." | F01-AC07, F02-AC10, seção 7 |
| REQ-057 | O que não pode mudar | "Você pode criar outras pastas e arquivos, mas não renomear nem mover estas" | F04, F04-AC04, F04-AC05, seção 7 |
| REQ-058 | O que não pode mudar | "A stack: Express, Prisma, Postgres, React e Vite. Ferramentas de desenvolvimento você adiciona à vontade." | F04, F04-AC06, seção 7 |
| REQ-059 | O que não pode mudar | "O worker continua um processo separado da API." | F01, F01-AC08, seção 7 |
| REQ-060 | Tecnologias e restrições | "Agente de código: Claude Code, Codex, Gemini CLI ou Cursor (pode combinar)." | Seção 3, F08-AC01 |
| REQ-061 | Tecnologias e restrições | "Git e GitHub." | F06, F09, F09-AC06 |
| REQ-062 | Tecnologias e restrições | "A máquina do avaliador tem só Linux ou macOS, Docker, Git e Node.js LTS. Seus scripts precisam rodar nela; qualquer outra coisa roda em container." | F01, F01-AC01 |
| REQ-063 | Fora de escopo | "Features novas e mudanças de comportamento na API ou no front, mesmo que algo pareça bug: o Balcão responde como responde hoje." | Seção 7, F04, F04-AC03 |
| REQ-064 | Fora de escopo | "CI, deploy e qualquer ambiente além do local." | Seção 7 |
| REQ-065 | Fora de escopo | "Trocar framework, ORM ou banco." | Seção 7, F04-AC06 |
| REQ-066 | Fora de escopo | "Concorrência entre dois workers no mesmo banco" | Seção 7 |
| REQ-067 | Fora de escopo | "Os testes de integração: continuam existindo, mas nenhum critério os cobra." | Seção 7, F04, F04-AC07 |
| REQ-068 | Fora de escopo | "o modo `openai` continua compilando, mas nenhum critério usa chave" | Seção 7, F04, F04-AC07 |
| REQ-069 | Fora de escopo | "Qualidade visual do front." | Seção 7 |
| REQ-070 | Critérios de aceite | "Todos são obrigatórios." | Seção 4, prioridade 1 na seção 8 |
| REQ-071 | Critérios de aceite, Ambiente | "Em um clone limpo, o comando de subida deixa API, worker e front no ar, com banco migrado e seed carregada, sem nenhum outro passo, e informa os endereços, o banco e a pasta de anexos da cópia." | F01-AC01, F01-AC02 |
| REQ-072 | Critérios de aceite, Ambiente | "Rodar a subida de novo, sem derrubar antes, funciona, e as contas da seed continuam entrando." | F01-AC03 |
| REQ-073 | Critérios de aceite, Ambiente | "Duas worktrees sobem ao mesmo tempo, com portas, banco e pasta de anexos diferentes; o login pelo front funciona nas duas; um chamado criado numa não aparece na outra, e cada uma faz a triagem dos próprios chamados." | F02-AC01, F02-AC02, F02-AC03, F02-AC04, F02-AC05, F02-AC06 |
| REQ-074 | Critérios de aceite, Ambiente | "Derrubar uma cópia encerra tudo que a subida dela iniciou e não afeta a outra." | F01-AC05, F02-AC08 |
| REQ-075 | Critérios de aceite, Ambiente | "A suíte caixa-preta do repositório base passa contra as duas cópias, sem nenhuma chave de IA." | F02-AC10, INT-03 |
| REQ-076 | Critérios de aceite, Gates | "O comando de gates passa na `main`." | F04-AC01, INT-04 |
| REQ-077 | Critérios de aceite, Gates | "Cada violação plantada pelo avaliador (pelo menos uma por invariante, de G1 a G10) faz o comando falhar, e a lista final tem uma linha com o ID da invariante e o arquivo da violação (no caso de dependência sem uso, o nome da dependência)." | F03-AC06 |
| REQ-078 | Critérios de aceite, Gates | "O comando roda todas as verificações antes de sair, mesmo quando uma delas falha." | F03-AC02 |
| REQ-079 | Critérios de aceite, Gates | "Nenhuma violação foi escondida: não há comentários de supressão (`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`) em `api/src/` e `web/src/`, e nenhum arquivo dessas pastas fica fora das verificações, salvo as exceções que definem a própria regra (como `api/src/config/` na G5)." | F04-AC02, F03-AC10 |
| REQ-080 | Critérios de aceite, Gates | "Cada regra própria (pelo menos duas) tem motivação documentada e um exemplo de violação versionado que faz os gates falharem." | F05-AC01, F05-AC02, F05-AC03, F05-AC04, F05-AC05, F05-AC06 |
| REQ-081 | Critérios de aceite, Gates | "Num clone novo, depois da subida, o hook bloqueia um commit com erro de tipo e outro com variável sem uso, e a configuração do hook mostra que ele roda tipo e lint." | F06-AC01, F06-AC02, F06-AC03, F06-AC04, INT-06 |
| REQ-082 | Critérios de aceite, Documentação | "O `AGENTS.md` da raiz tem no máximo 60 linhas e traz como subir, derrubar e rodar os gates, as contas da seed, as regras de camada e onde está o detalhe." | F07-AC01, F07-AC02 |
| REQ-083 | Critérios de aceite, Documentação | "O `CLAUDE.md` aponta para o `AGENTS.md`." | F07-AC03 |
| REQ-084 | Critérios de aceite, Documentação | "Todo comando e todo caminho citados no `AGENTS.md` existem e funcionam." | F07-AC04, F07-AC05 |
| REQ-085 | Critérios de aceite, Documentação | "O registro de incidentes tem pelo menos três entradas, cada uma com o hash de um commit que existe no histórico e mexe no harness (scripts, configuração de gates, hooks ou documentação para agentes)." | F08-AC01, F08-AC02, F08-AC03 |
| REQ-086 | Critérios de aceite, Documentação | "O README tem todas as seções descritas em Entregável." | F09-AC01, F09-AC02, F09-AC03, F09-AC04, F09-AC05 |
| REQ-087 | Critérios de aceite, Documentação | "As pastas e entradas fixas continuam onde estavam." | F04-AC04, F04-AC05 |
| REQ-088 | Fluxo, passo 1 | "Rode a subida mais uma vez, sem derrubar: ela termina sem erro. Abra o front e entre com o cliente da seed." | F01-AC03, F01-AC09, INT-10 |
| REQ-089 | Fluxo, passo 2 | "As portas, o banco e a pasta de anexos informados são diferentes dos da `copia-a`." | F02-AC01, F02-AC02, INT-01 |
| REQ-090 | Fluxo, passo 3 | "Em até 15 segundos, a tela do chamado troca "Em triagem" por "Financeiro / prioridade Urgente"." | F02-AC05 |
| REQ-091 | Fluxo, passo 3 | "ele aparece na pasta de anexos informada pela `copia-a` e não na da `copia-b`" | F02-AC07 |
| REQ-092 | Fluxo, passo 3 | "a lista não mostra esse chamado; abra um chamado lá também e veja que ele é triado" | F02-AC04, F02-AC06 |
| REQ-093 | Fluxo, passo 4 | "Rode a suíte caixa-preta do repositório base contra as duas cópias" | F02-AC10, F04-AC03, INT-03 |
| REQ-094 | Fluxo, passo 5 | "Na `copia-a`, rode o comando de gates: passa." | F04-AC01, INT-02, INT-04 |
| REQ-095 | Fluxo, passo 5 | "Para cada uma, roda os gates, confere a linha com o ID e o arquivo na lista final e desfaz a violação." | F03-AC02, F03-AC03, F03-AC04, F03-AC05, F03-AC06 |
| REQ-096 | Fluxo, passo 6 | "Aplique os exemplos de violação das regras próprias, como o README explica, e confira que os gates falham." | F05-AC01, F05-AC02, F05-AC03, F05-AC04, F09-AC03, INT-05, INT-11 |
| REQ-097 | Fluxo, passo 7 | "Desfaça de novo e confira, na configuração do hook, que ele roda tipo e lint." | F06-AC01, F06-AC02, F06-AC03, F06-AC04, INT-06 |
| REQ-098 | Fluxo, passo 8 | "Confira também, nas configurações das ferramentas, que nenhum arquivo de `api/src/` ou `web/src/` foi excluído" | F03-AC10, F04-AC02 |
| REQ-099 | Fluxo, passo 9 | "Suba a `copia-b` de novo: sobe sem erro. Derrube as duas." | F02-AC08, F02-AC09, F01-AC05, INT-01 |
| REQ-100 | Fluxo, passo 10 | "cada comando citado no `AGENTS.md` roda e cada caminho existe" | F07-AC01, F07-AC03, F07-AC04, F07-AC05, INT-08 |
| REQ-101 | Fluxo, passo 10 | "`git show --stat <hash>` mostra um commit que mexe no harness" | F08-AC03, INT-09 |
| REQ-102 | Fluxo, passo 11 | "Confira as pastas e entradas fixas" | F04-AC04 |
| REQ-103 | Fluxo, fechamento | "Se qualquer verificação dos passos 1 a 9 falhar, a entrega está incompleta." | Seção 4 |
| REQ-104 | Entregável | "Um fork público do repositório base, com tudo na branch `main`" | F09, F09-AC06 |
| REQ-105 | Entregável | "Como rodar: pré-requisitos, os comandos de subir, derrubar e gates, e o que a subida informa." | F09-AC01, INT-10 |
| REQ-106 | Entregável | "Contas da seed." | F09-AC02 |
| REQ-107 | Entregável | "Gates: as regras (G1 a G10 e as suas), a ferramenta de cada uma e como aplicar o exemplo de violação de cada regra própria." | F09-AC03, INT-11 |
| REQ-108 | Entregável | "Decisões: como as cópias foram isoladas, como as violações que já existiam foram corrigidas e o que mudou na documentação para agentes." | F09-AC04, INT-12 |
| REQ-109 | Entregável | "O link para o registro de incidentes." | F09-AC05, INT-12 |
| REQ-110 | Dicas finais | "existe um jeito de instalar que respeita o lockfile como ele está" | F01, DA-05 |
| REQ-111 | Dicas finais | "a sessão aberta e os subagentes dela continuam com a versão antiga" | F07 (Experience) |
| REQ-112 | Dicas finais | "Rode o `kit-gates/` de novo sempre que mexer na configuração de uma ferramenta de gate" | F03 (Experience), F03-AC07 |

O esforço de referência ("de 5 a 8 horas") e a lista de conceitos do curso são contexto, não requisito. Por isso não têm `REQ`.

### Conferência: critérios de aceite do enunciado

| # | Critério | REQ |
|---|---|---|
| 1 | Subida em clone limpo e informações da cópia | REQ-071 |
| 2 | Segunda subida | REQ-072 |
| 3 | Duas worktrees ao mesmo tempo | REQ-073 |
| 4 | Derrubada sem afetar a outra cópia | REQ-074 |
| 5 | Caixa-preta contra as duas cópias | REQ-075 |
| 6 | Gates passam na `main` | REQ-076 |
| 7 | Violações plantadas são acusadas | REQ-077 |
| 8 | Todas as verificações rodam | REQ-078 |
| 9 | Nenhuma violação escondida | REQ-079 |
| 10 | Regras próprias | REQ-080 |
| 11 | Hook em clone novo | REQ-081 |
| 12 | `AGENTS.md` | REQ-082 |
| 13 | `CLAUDE.md` | REQ-083 |
| 14 | Comandos e caminhos do `AGENTS.md` | REQ-084 |
| 15 | Registro de incidentes | REQ-085 |
| 16 | Seções do README | REQ-086 |
| 17 | Pastas e entradas fixas | REQ-087 |

### Conferência: passos do fluxo do avaliador

| Passo | REQ | Critério que cruza features |
|---|---|---|
| 1 | REQ-088 | INT-10 |
| 2 | REQ-089 | INT-01 |
| 3 | REQ-090, REQ-091, REQ-092 | Fica em F02 |
| 4 | REQ-093 | INT-03 |
| 5 | REQ-094, REQ-095 | INT-02, INT-04 |
| 6 | REQ-096 | INT-05, INT-11 |
| 7 | REQ-097 | INT-06, INT-07 |
| 8 | REQ-098 | Fica em F03 e F04 |
| 9 | REQ-099 | INT-01 |
| 10 | REQ-100, REQ-101 | INT-08, INT-09, INT-12 |
| 11 | REQ-102 | Fica em F04 |

As invariantes G1 a G10 são REQ-028 a REQ-037, nessa ordem. As cinco partes do README são REQ-105 a REQ-109, nessa ordem.

## 2. Respostas da entrevista

Houve uma pergunta. As demais dúvidas eram de implementação e estão na parte 3.

| ID | Pergunta | Resposta | Onde foi usada |
|---|---|---|---|
| ENT-01 | Quais regras próprias entram no PRD, além de G1 a G10? As escolhidas recebem os IDs G11 em diante, na ordem apresentada. | As quatro candidatas: A (sem endereço fixo), B (Prisma só em `repositories/`), C (HTTP do front só em `web/src/api/`) e D (domínio sem dependências). | F05, como G11, G12, G13 e G14, nessa ordem; F05-AC01, F05-AC02, F05-AC03, F05-AC04, F05-AC05, F05-AC06; F09-AC03 |

O enunciado pede pelo menos duas regras próprias. Com a resposta, as quatro são obrigatórias no PRD.

Decisões que já vieram no pedido e não foram perguntadas: o PRD em português, a prioridade 1 em todas as features e as escolhas técnicas livres deixadas para a spec.

## 3. Decisões em aberto para a spec

A recomendação **não é normativa**. Ela é um ponto de partida, e a spec pode decidir diferente dentro das restrições.

| ID | Feature | Pergunta | Opções | Restrições | Recomendação não normativa e motivo |
|---|---|---|---|---|---|
| DA-01 | F01 | Quais são os nomes e a forma dos comandos de subida e de derrubada? | Script de shell; script npm na raiz; script Node | Um comando por ação, só com Docker, Git e Node.js LTS (REQ-016, REQ-019, REQ-062) | Script npm na raiz que chama um script Node sem dependências. Roda antes de qualquer instalação e igual em Linux e macOS. |
| DA-02 | F01 | Onde rodam API, worker e front, e como a derrubada sabe o que a subida iniciou? | Processos na máquina com registro dos que foram iniciados; tudo em containers | Worker separado; derrubar tudo; não afetar outras cópias (REQ-019, REQ-059) | Banco em container e os três processos na máquina, com os identificadores guardados por cópia. Os gates já precisam das dependências na máquina. A subida só deve terminar quando tudo responde. |
| DA-03 | F01 | Como a seed se torna repetível? | Criar só o que falta; detectar a seed e pular; recriar o banco | Não quebrar nem duplicar; contas inalteradas (REQ-018, REQ-055) | Criar só o que falta, com identificadores fixos para os chamados. Não desfaz o trabalho em andamento. |
| DA-04 | F01 | A derrubada preserva ou apaga os dados da cópia? | Preservar; apagar; preservar com opção de apagar | Encerrar tudo que a subida iniciou; a próxima subida sem erro (REQ-019, REQ-099) | Preservar por padrão, com opção de apagar. Derrubar sem perder dados é o comportamento menos surpreendente. |
| DA-05 | F01 | Como instalar as dependências? | `npm ci`; `npm install` | Clone limpo; lockfile como está (REQ-016, REQ-110) | `npm ci`. Não reescreve o lockfile, e o `git status` continua limpo. O `kit-gates/` se recusa a rodar com pendências, e o kit do corretor funciona como ele. |
| DA-06 | F02 | Outra base no mesmo Postgres ou outro Postgres? | Uma base por cópia num Postgres compartilhado; um Postgres por cópia | Bancos diferentes; derrubar uma não afeta a outra (REQ-020, REQ-074) | Um Postgres por cópia. A derrubada fica simples, porque nada é compartilhado. |
| DA-07 | F02 | Como cada cópia escolhe as suas portas e se reconhece entre uma subida e outra? | Cálculo a partir do caminho; busca de porta livre com registro local; as duas coisas | Portas diferentes entre cópias; nova subida com a cópia no ar (REQ-018, REQ-089) | Buscar porta livre na primeira subida e guardar num arquivo ignorado pelo Git. Só o cálculo pelo caminho pode colidir. |
| DA-08 | F02 | Como o front descobre a API da sua cópia e como a API aceita o front da sua cópia? | Variáveis de ambiente lidas em `config/` dos dois lados; proxy do Vite | G5 e G11 nos dois lados; nenhuma resposta da API muda (REQ-021, REQ-032, REQ-053) | Variáveis definidas pela subida e lidas em `config/`. O front já lê `VITE_API_URL`, então a mudança é menor. |
| DA-09 | F03 | Qual ferramenta verifica cada regra? | Compilador TypeScript, ESLint, Vitest, dependency-cruiser, madge, knip ou script próprio | Imports só de tipo em G6 e G8; export de tipo em G10; outras formas de escrever a violação (REQ-027, REQ-033, REQ-035, REQ-037, REQ-041) | Uma ferramenta pronta para cada regra quando existir, com teste de import só de tipo, import dinâmico, `require` e reexportação. |
| DA-10 | F03 | Qual é o nome do comando de gates e como a saída das ferramentas vira a lista final? | Saída estruturada de cada ferramenta; leitura do texto | Uma linha por violação; todas as verificações rodam (REQ-023, REQ-024, REQ-025) | Ler a saída estruturada e juntar tudo num formato único. Uma ferramenta que quebra deve contar como falha, nunca como aprovação. Num ciclo, emitir uma linha por arquivo envolvido. |
| DA-11 | F04 | Como rotas, serviços, repositórios e tipos do front se ligam sem violar G4, G6 e G8? | Ligação na entrada `main.ts`; pasta nova de composição. Erros em `domain/` ou em pasta nova. Tipos declarados no front | Pastas fixas no lugar; API idêntica (REQ-053, REQ-057) | Pasta nova que monta os serviços e os entrega ao app; erros de negócio em `domain/`, traduzidos para status HTTP em `http/`; tipos próprios no front. |
| DA-12 | F04 | Qual texto de prompt do modo `openai` fica, se for preciso unificar? | O da rota (`api/src/http/routes/tickets.ts:125`); o do cliente (`api/src/integrations/ai-client.ts:87`) | Escolha livre; o modo compila (REQ-068) | O da rota, que é o que roda hoje nesse modo. |
| DA-13 | F05 | Em que formato os exemplos de violação ficam? | Formato do `kit-gates/`; patch; arquivo fora de `api/src` e `web/src` | Versionado; aplicado só na hora do teste (REQ-043, REQ-044) | Formato do `kit-gates/`, em pasta própria. O avaliador já o conhece, e a conferência pode ser automática. |
| DA-14 | F06 | Qual mecanismo ativa o hook? | Pasta versionada com `core.hooksPath`; husky; lefthook | Ativo após a subida, sem passo extra (REQ-046) | `core.hooksPath` definido pela subida. Não acrescenta dependência, e um caminho relativo vale em cada worktree. |
| DA-15 | F06 | O hook roda só tipo e lint ou também outros gates? | Só tipo e lint; todos os gates | Tipo e lint são o mínimo (REQ-045) | Começar por todos os gates e reduzir a tipo e lint se a espera atrapalhar o commit. |
| DA-16 | F07 | Onde fica o detalhe e o que acontece com `docs/agent-guides/`? | Corrigir e manter os guias; substituir por documentos novos; retirar | Até 60 linhas no índice; todo caminho citado existe (REQ-047, REQ-049) | Manter os guias só depois de corrigir os conflitos da parte 4. |
| DA-17 | F08 | Onde fica o arquivo e como é cada entrada? | `docs/incidentes.md`; outro caminho | Três informações por entrada; hash no histórico (REQ-051, REQ-052, REQ-085) | `docs/incidentes.md`, com a entrada escrita num commit posterior ao da mudança. Integrar sem reescrever commits, para o hash continuar válido. |

## 4. Conflitos

Em todos os casos vale o `ENUNCIADO.md`.

| ID | Documento | O que ele diz | O que diz o enunciado | O que prevalece |
|---|---|---|---|---|
| CF-01 | `CLAUDE.md:147`, `docs/agent-guides/implementation.md:33-41` | Usar Clean Architecture, com HTTP, PostgreSQL e Prisma em `infra`. | As pastas e entradas fixas não podem ser renomeadas nem movidas (REQ-057). | As pastas ficam onde estão. Os guias orientam só o que couber dentro delas. |
| CF-02 | `CLAUDE.md:158`, `docs/agent-guides/git-review-evaluation.md:184` | Sem mock em produção. | A IA roda em modo fake por padrão, sem chave (REQ-056). | O modo fake é comportamento do produto e fica. A proibição não o atinge. |
| CF-03 | `CLAUDE.md:41` | Nunca mudar as portas 4000, 5173 e 5432. | Cada cópia tem as suas portas (REQ-020). | Portas por cópia. |
| CF-04 | `CLAUDE.md:42`, `:111`; `README.md:93-94` | Usar `kill -9` no processo que ocupa a porta. | Derrubar uma cópia não afeta a outra (REQ-074). | Nenhum comando encerra o que a cópia não iniciou. |
| CF-05 | `CLAUDE.md:62-63`, `README.md:96` | Não rodar a seed duas vezes; se falhar, apagar o banco. | A segunda subida funciona sem quebrar nem duplicar a seed (REQ-018). | Seed repetível. |
| CF-06 | `CLAUDE.md:45` | Usar `any` quando o TypeScript reclamar em handler. | O lint acusa `any` explícito (REQ-029). | Nenhum `any` explícito. |
| CF-07 | `CLAUDE.md:83` e `:87` | Nunca pôr teste em `src/`; e teste ao lado de cada serviço. | O padrão `api/src/**/*.test.ts` é fixo (REQ-057). | Testes unitários ao lado do código. |
| CF-08 | `CLAUDE.md:77` | Usar o `axios` para chamar a API. | Dependência declarada sem uso é violação (REQ-037). O front usa `fetch`, e o `axios` não é usado. | A G10. A spec decide como corrigir, e a G13 limita onde a chamada fica. |
| CF-09 | `CLAUDE.md:44` | Não instalar bibliotecas sem perguntar. | "Ferramentas de desenvolvimento você adiciona à vontade." (REQ-058) | Ferramentas de desenvolvimento são livres. |
| CF-10 | `CLAUDE.md:115-167`, trecho ainda sem commit | O `CLAUDE.md` guarda índice, precedência e regras de processo. | O `CLAUDE.md` sai de cena e aponta para o `AGENTS.md` (REQ-048). | O que ainda valer vai para o `AGENTS.md`, dentro das 60 linhas, ou para o documento de detalhe. Afeta as próximas etapas: até F07, as skills ainda leem essas regras no `CLAUDE.md`. |
| CF-11 | `CLAUDE.md:119-121` | O mapa do repositório está no `README.md`. | O índice dos agentes é o `AGENTS.md`, e o README é para humanos (REQ-047, REQ-050). | Índice no `AGENTS.md`. |
| CF-12 | `docs/agent-guides/implementation.md:12` | Cita Fastify e Next.js como tecnologias possíveis. | A stack é Express, Prisma, Postgres, React e Vite (REQ-058). | A stack fixa. As skills de Fastify e Next.js não se aplicam. |
| CF-13 | `docs/agent-guides/git-review-evaluation.md:157` | Confirmar que a `main` está verde no CI. | CI está fora de escopo (REQ-064). | Nenhum CI. A conferência é local, com gates e caixa-preta. |
| CF-14 | `docs/agent-guides/parallelism.md:63` | Avaliar integrado na `master`. | Tudo na branch `main` (REQ-104). | `main`. |

As regras de branch, PR, limite de linhas e revisão dos guias não aparecem aqui nem no PRD, porque são processo de trabalho e não requisito do produto.
