# Balcão: domando um legado para agentes

## 1. Executive Summary

Este produto é o harness do Balcão: um ambiente que sobe sozinho, gates que barram desvios, um hook do Git, documentação para agentes e um registro de incidentes. O Balcão é a central de chamados da empresa e é o legado em que o harness será instalado. Ele já funciona e não ganha nenhuma feature aqui.

O harness serve ao time que quer pôr vários agentes de código para trabalhar ao mesmo tempo, cada um na sua worktree, e a esses agentes. Com ele, qualquer agente consegue subir o ambiente, mexer no código e provar que não quebrou nada, sem ninguém do lado.

Um comando sobe uma cópia inteira do Balcão a partir de um clone limpo e outro a derruba. Duas cópias rodam juntas sem dividir porta, banco, anexos nem worker. Um comando de gates verifica dez invariantes do enunciado (G1 a G10) e quatro regras próprias (G11 a G14), e termina com uma lista de violações que guia a correção. Um hook roda gates antes de cada commit. Um `AGENTS.md` de no máximo 60 linhas mostra o caminho, e o registro de incidentes guarda o que cada erro de agente mudou no harness. O código de hoje passa a respeitar as regras, e a API continua respondendo exatamente como antes.

## 2. Problem and Opportunity

### The Problem

As evidências abaixo foram lidas no código. O que só se confirma executando está marcado como não verificado.

**O Balcão acha que é a única cópia no mundo**
- O Postgres publica sempre a porta 5432 (`docker-compose.yml:9`), e o front usa sempre a 5173, sem trocar se ela estiver ocupada (`web/vite.config.ts:7-8`).
- A API só aceita o front de `http://localhost:5173` (`api/src/http/app.ts:12`).
- O front cai em `http://localhost:4000` em três lugares (`web/src/api/client.ts:1`, `web/src/api/tickets.ts:79`, `web/src/pages/TicketDetailPage.tsx:89`).
- O exemplo de configuração e o código gravam anexos em `/tmp/balcao/uploads` (`api/.env.example:6`, `api/src/services/attachment-service.ts:10`). Duas cópias com essa configuração usam a mesma pasta.

**Subir é manual e não se repete**
- O README pede seis passos em três terminais (`README.md:16-52`).
- A seed só cria registros, sem conferir se já existem (`api/prisma/seed.ts:7`, `:16`, `:25`), e o e-mail é único (`api/prisma/schema.prisma:19`). O próprio README avisa que a segunda execução falha (`README.md:96`). A falha não foi verificada por execução.
- O README manda matar processos com `kill -9` quando a porta está ocupada (`README.md:93`), o que derrubaria a cópia de outro agente.

**O código ensina o desvio**
- Variável de ambiente é lida fora de `config/` em `main.ts`, middleware, rota, serviço, cliente de IA e worker (`api/src/main.ts:3`, `api/src/http/middlewares/auth.ts:4`, `api/src/http/routes/tickets.ts:118`, `api/src/services/attachment-service.ts:10`, `api/src/integrations/ai-client.ts:51`, `api/src/jobs/triage-worker.ts:5`).
- Rotas falam direto com o banco e com os repositórios (`api/src/http/routes/stats.ts:2`, `api/src/http/routes/health.ts:2`, `api/src/http/routes/auth.ts:5`).
- Serviços conhecem o Express e os erros HTTP (`api/src/services/attachment-service.ts:4-5`, `api/src/services/ticket-service.ts:2`).
- Nenhum `package.json` de `api/` ou `web/` declara ferramenta de lint, e não há um comando que reúna as verificações.

**A documentação mente**
- O `CLAUDE.md` manda rodar `npm run migrate` (`CLAUDE.md:39`), e esse script não existe (`api/package.json:8-15`).
- Ele põe as rotas em `api/src/controllers/` (`CLAUDE.md:51`) e os testes em `api/tests/` (`CLAUDE.md:83`). Nenhuma das duas pastas existe.
- Ele se contradiz sobre testes: proíbe colocá-los em `src/` (`CLAUDE.md:83`) e depois os exige ao lado do serviço (`CLAUDE.md:87`).

**O erro do agente não deixa lição**
- O repositório não tem registro de incidentes nem `AGENTS.md`.
- Um erro corrigido no código pode voltar na próxima sessão, porque nada no ambiente muda para impedir.

### The Opportunity

- **Cópia única** → cada cópia tem suas portas, seu banco, sua pasta de anexos e seu worker, e cada front fala com a API da própria cópia (F02).
- **Subida manual** → um comando sobe tudo a partir de um clone limpo, pode ser repetido sem derrubar antes, e outro comando derruba só aquela cópia (F01).
- **Código que ensina o desvio** → os gates nomeiam a regra e o arquivo de cada violação (F03), o código é corrigido sem esconder nada (F04), as regras próprias cobrem lacunas das dez invariantes (F05) e o hook barra o desvio antes do commit (F06).
- **Documentação que mente** → um índice curto em que todo comando e todo caminho existem e funcionam (F07), e um README escrito para humanos (F09).
- **Erro sem lição** → cada incidente registrado aponta o commit que mudou o harness para impedir a repetição (F08).

O diferencial é a verificação mecânica. O harness não pede que o agente lembre das regras: ele acusa a violação, mesmo quando ela aparece com outro nome ou escrita de outra forma.

## 3. Target Audience

### Primary Users

**Agente de código**
- Claude Code, Codex, Gemini CLI ou Cursor, trabalhando na própria worktree ao mesmo tempo que outros agentes.
- Lê o arquivo de instruções quando a sessão abre e aprende com o código que encontra.
- Precisa subir o ambiente, alterar o código e saber pela saída dos gates o que corrigir e onde, sem ninguém do lado.

**Pessoa do time que conduz os agentes**
- Quer vários agentes trabalhando no Balcão ao mesmo tempo, sem conflito de porta, banco ou configuração.
- Precisa saber quais endereços, banco e pasta de anexos pertencem a cada cópia.
- Decide as regras próprias e registra os erros dos agentes com a mudança que impede a repetição.

**Avaliador**
- Usa uma máquina que tem só Linux ou macOS, Docker, Git e Node.js LTS.
- Parte de um clone do fork e segue o fluxo público do enunciado.
- Planta violações diferentes das do `kit-gates/`, com outros nomes e outras formas de escrever o mesmo erro.

Clientes, atendentes e admins do Balcão não são público deste produto. Eles aparecem só como contexto: as três contas da seed servem para conferir que o Balcão continua funcionando.

### Behavioral Profile

Os três perfis partem do que está versionado no repositório, e não de conhecimento prévio. Todos rodam os mesmos comandos muitas vezes e dependem da saída deles para decidir o próximo passo.

## 4. Objectives

### Product Objectives

- **Subir** o Balcão inteiro com um comando, a partir de um clone limpo, e derrubar com outro.
- **Isolar** as cópias, para que duas rodem ao mesmo tempo sem dividir porta, banco, anexos nem worker.
- **Barrar** mecanicamente as dez invariantes do enunciado e as quatro regras próprias, com o código passando em todas.
- **Orientar** os agentes com uma porta de entrada enxuta e verdadeira e com um registro do que o harness aprendeu.
- **Preservar** a API, que funciona exatamente como antes.

### Success Metrics

| Objetivo | Métrica | Condição de medição |
|---|---|---|
| Subir | 1 comando de subida e 1 de derrubada; 2 subidas seguidas terminam sem erro | Clone limpo, na máquina do avaliador |
| Isolar | 2 cópias no ar; porta, banco e pasta de anexos diferentes; 0 chamado de uma visível na outra | Uma worktree criada a partir da primeira cópia, com a primeira no ar |
| Barrar | 0 violação na `main`; pelo menos 1 violação plantada por invariante (G1 a G10) e 1 por regra própria (G11 a G14), todas acusadas com ID e arquivo | Comando de gates, com as violações plantadas uma de cada vez |
| Orientar | `AGENTS.md` com no máximo 60 linhas; 0 comando ou caminho citado que não exista ou não funcione; pelo menos 3 incidentes com hash válido | Conferência de cada comando, caminho e hash |
| Preservar | 0 falha na suíte caixa-preta do repositório base | Suíte rodada contra as 2 cópias, sem chave de IA |

Todos os critérios de aceite são obrigatórios. Se qualquer verificação dos passos 1 a 9 do fluxo do avaliador falhar, a entrega está incompleta.

## 5. User Stories

### F01. Subida e derrubada de uma cópia
- Como agente de código, quero subir API, worker e front com um único comando num clone limpo para começar a trabalhar sem seguir um roteiro.
- Como agente de código, quero repetir a subida sem derrubar antes para voltar a um ambiente no ar sem quebrar nem duplicar a seed.
- Como pessoa do time, quero que a subida informe os endereços, o banco e a pasta de anexos para saber com que cópia estou falando.
- Como pessoa do time, quero derrubar com um comando tudo que a subida daquela cópia iniciou para não deixar nada para trás.

### F02. Cópias isoladas ao mesmo tempo
- Como pessoa do time, quero subir uma segunda worktree com a primeira no ar para que dois agentes trabalhem ao mesmo tempo.
- Como agente de código, quero que o front da minha cópia fale com a API da minha cópia para testar a minha alteração, e não a de outro agente.
- Como pessoa do time, quero derrubar uma cópia sem afetar a outra para encerrar o trabalho de um agente sem interromper os demais.

### F03. Comando de gates e invariantes G1 a G10
- Como agente de código, quero rodar todas as verificações com um único comando para saber se a minha alteração respeita as regras.
- Como agente de código, quero uma linha por violação, com o ID da regra e o arquivo, para ir direto ao que preciso corrigir.
- Como avaliador, quero plantar violações diferentes das do kit e vê-las acusadas para confirmar que o gate reconhece a regra, e não um exemplo dela.

### F04. Código em conformidade com comportamento preservado
- Como agente de código, quero encontrar um código que já respeita as invariantes para aprender o padrão certo com o que vejo.
- Como pessoa do time, quero que a correção não mude nenhuma resposta da API para adotar o harness sem risco para quem usa o Balcão.
- Como avaliador, quero confirmar que nenhuma violação foi escondida para confiar no resultado dos gates.

### F05. Regras próprias G11 a G14
- Como pessoa do time, quero proteger com regras o que descobrimos no Balcão para cobrir desvios que as dez invariantes deixam passar.
- Como agente de código, quero ler a motivação de cada regra para entender o que ela protege.
- Como avaliador, quero aplicar um exemplo de violação versionado de cada regra para ver os gates falharem.

### F06. Hook de commit
- Como pessoa do time, quero que o commit seja bloqueado quando os gates falham para que o desvio não entre no histórico.
- Como agente de código, quero que o hook já esteja ativo depois da subida para não depender de um passo extra.

### F07. Documentação para agentes
- Como agente de código, quero um `AGENTS.md` curto que diga como subir, derrubar, rodar os gates e onde está o detalhe para carregar só o que preciso.
- Como agente de código, quero que todo comando e todo caminho citados funcionem para não perder tempo com instrução falsa.
- Como agente que abre a sessão pelo `CLAUDE.md`, quero ser levado ao `AGENTS.md` para seguir a mesma fonte que os demais.

### F08. Registro de incidentes
- Como pessoa do time, quero registrar cada erro real de agente com a mudança que impede a repetição para que o harness aprenda.
- Como avaliador, quero o hash do commit de cada mudança para conferir que ela existe e mexe no harness.

### F09. README e entrega
- Como pessoa do time, quero um README escrito para humanos para subir, derrubar e verificar o Balcão sem ler o código.
- Como avaliador, quero encontrar no README as regras, as ferramentas, as decisões e o modo de aplicar cada exemplo de violação para seguir o fluxo de avaliação.

## 6. Functionalities

### F01. Subida e derrubada de uma cópia

**Provides:**
- Comando de subida e comando de derrubada da cópia (used by F02, F06, F07, F09)
- Saída da subida: endereço da API, endereço do front, banco e pasta de anexos (used by F02, F04, F09)
- Ambiente da cópia preparado pela subida: dependências instaladas, API e worker no ar (used by F03, F04)
- Contas da seed: papel, e-mail e senha (used by F07, F09)

**Capabilities:**
- Um comando, a partir de um clone limpo, deixa API, worker e front no ar, com o banco migrado e a seed carregada, sem nenhum outro passo.
- A subida informa os endereços da API e do front, o banco e a pasta de anexos daquela cópia.
- A subida pode ser repetida sem derrubar antes, sem quebrar nem duplicar a seed.
- Outro comando derruba tudo que a subida daquela cópia iniciou.
- As contas da seed não mudam:

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

- A IA roda em modo fake por padrão, sem chave.
- O worker continua um processo separado da API.
- Os scripts rodam numa máquina que tem só Linux ou macOS, Docker, Git e Node.js LTS. Qualquer outra coisa roda em container.
- Decisão em aberto para a spec: quais são os nomes e a forma dos comandos de subida e de derrubada? Limites: um comando para cada ação, só com o que a máquina do avaliador tem (DA-01).
- Decisão em aberto para a spec: onde rodam API, worker e front, e como a derrubada sabe o que a subida iniciou? Limites: worker separado da API, nada fica para trás, nenhuma outra cópia é afetada (DA-02).
- Decisão em aberto para a spec: como a seed se torna repetível? Limites: contas inalteradas e nenhum registro da seed duplicado (DA-03).
- Decisão em aberto para a spec: a derrubada preserva ou apaga os dados da cópia? Limites: a subida seguinte termina sem erro e as contas da seed entram (DA-04).
- Decisão em aberto para a spec: como instalar as dependências? Limites: funciona em clone limpo e respeita o lockfile como ele está (DA-05).

**Experience:**
1. A pessoa ou o agente clona o repositório e roda o comando de subida.
2. O comando termina com tudo no ar e informa endereço da API, endereço do front, banco e pasta de anexos.
3. Quem abre o front no endereço informado entra com uma das contas da seed.
4. Rodar o comando de novo, com a cópia no ar, termina sem erro, e as mesmas contas continuam entrando.
5. O comando de derrubada encerra tudo que a subida daquela cópia iniciou.

**Error Handling:**
- Cópia já no ar: a nova subida termina sem erro, sem exigir derrubada.
- Seed já carregada: a subida termina sem erro e sem duplicar registros.
- Nenhuma chave de IA configurada: a subida termina sem erro e a triagem funciona em modo fake.

### F02. Cópias isoladas ao mesmo tempo

**Consumes:**
- F01: comando de subida e comando de derrubada da cópia
- F01: endereço da API, endereço do front, banco e pasta de anexos informados pela subida

**Provides:**
- Decisão de isolamento: como portas, banco, pasta de anexos e worker foram separados por cópia (used by F09)

**Capabilities:**
- Duas cópias do repositório, por exemplo duas worktrees, rodam ao mesmo tempo.
- Cada cópia tem as suas portas, o seu banco, a sua pasta de anexos e o seu worker.
- Cada front conversa com a API da sua cópia.
- O banco de cada cópia pode ser outra base no mesmo Postgres ou outro Postgres.
- A derrubada de uma cópia não afeta as outras.
- Decisão em aberto para a spec: outra base no mesmo Postgres ou outro Postgres? Limites: bancos diferentes por cópia, e derrubar uma não afeta a outra (DA-06).
- Decisão em aberto para a spec: como cada cópia escolhe as suas portas e se reconhece entre uma subida e outra? Limites: portas diferentes entre cópias simultâneas, e a nova subida funciona com a cópia no ar (DA-07).
- Decisão em aberto para a spec: como o front descobre a API da sua cópia e como a API aceita o front da sua cópia? Limites: G5 e G11 valem dos dois lados (DA-08).

**Experience:**
1. Com a `copia-a` no ar, o avaliador cria a `copia-b` com `git worktree add ../copia-b` e roda nela o comando de subida.
2. A saída da `copia-b` mostra portas, banco e pasta de anexos diferentes dos da `copia-a`.
3. No front da `copia-a`, o cliente da seed abre um chamado com o título `Fatura em dobro, urgente` e a descrição `Paguei duas vezes a mesma fatura.`. Em até 15 segundos, a tela troca "Em triagem" por "Financeiro / prioridade Urgente".
4. Um arquivo `.txt` pequeno anexado a esse chamado aparece na pasta de anexos da `copia-a`, e não na da `copia-b`.
5. No front da `copia-b`, o mesmo cliente não vê esse chamado, abre outro e vê a triagem dele acontecer.
6. A `copia-b` é derrubada, a `copia-a` continua respondendo, e a `copia-b` sobe de novo sem erro.

**Error Handling:**
- Endereços de uma cópia já ocupados por outra: a segunda cópia sobe com portas diferentes, sem encerrar a primeira.
- Derrubada com outra cópia no ar: só o que a cópia derrubada iniciou é encerrado.

### F03. Comando de gates e invariantes G1 a G10

**Consumes:**
- F01: dependências instaladas pela subida

**Provides:**
- Comando de gates, com código de saída e lista final de violações (ID da regra, arquivo e, para dependência sem uso, o nome dela) (used by F04, F05, F06, F07, F09)
- Verificações de tipo (G1) e de lint (G2) (used by F06)
- Tabela de regras G1 a G10 e a ferramenta de cada uma (used by F07, F09)

**Capabilities:**
- Um único comando roda todas as verificações, sem parar na primeira falha.
- O comando termina com a lista das violações encontradas: uma linha por violação, com o ID da regra e o arquivo, como `G4 api/src/http/routes/stats.ts`. Para dependência sem uso, a linha traz também o nome da dependência.
- O comando sai com código diferente de zero se qualquer regra falhar.
- As invariantes são:

| ID | Invariante |
|---|---|
| G1 | Zero erro de tipo em `api/` e em `web/`. |
| G2 | Lint sem erro e sem warning em `api/` e em `web/`, acusando pelo menos variável ou import sem uso e `any` explícito. |
| G3 | Os testes unitários da API (`api/src/**/*.test.ts`) rodam e passam. |
| G4 | Nada em `api/src/http/` importa `@prisma/client` nem qualquer módulo de `api/src/repositories/`. |
| G5 | Em `api/src/`, `process.env` só aparece em `api/src/config/`. Em `web/src/`, `import.meta.env` só aparece em `web/src/config/`. |
| G6 | Nada em `api/src/services/` importa `express`, `multer` ou qualquer módulo de `api/src/http/`, inclusive imports só de tipo. |
| G7 | O pacote `openai` só é importado em `api/src/integrations/`. |
| G8 | Nada em `web/` importa arquivos de `api/`, inclusive imports só de tipo. |
| G9 | Nenhum import circular em `api/src/` nem em `web/src/`. |
| G10 | Nenhum arquivo sem uso, export sem uso (inclusive de tipo) ou dependência declarada sem uso em `api/` e em `web/`. |

- Os gates reconhecem a regra, e não só as violações do `kit-gates/`: outros nomes e outras formas de escrever o mesmo erro também são acusados.
- Nenhum arquivo de `api/src/` ou `web/src/` fica fora das verificações. A única exceção aceita é a que define a própria regra, como `api/src/config/` na G5.
- Decisão em aberto para a spec: qual ferramenta verifica cada regra? Limites: G6 e G8 contam imports só de tipo, G10 conta export de tipo, e só entram ferramentas de desenvolvimento (DA-09).
- Decisão em aberto para a spec: qual é o nome do comando de gates e como a saída das ferramentas vira a lista final? Limites: uma linha por violação com ID e arquivo, e toda verificação roda mesmo quando outra falha (DA-10).

**Experience:**
1. O agente roda o comando de gates depois de alterar o código.
2. Todas as verificações rodam, mesmo que a primeira falhe.
3. Sem violação, o comando sai com código zero.
4. Com violação, a saída termina com a lista de linhas `ID arquivo`, e o comando sai com código diferente de zero.
5. O agente corrige o que a lista aponta e roda de novo.
6. Quem mexe na configuração de uma ferramenta roda `bash kit-gates/verificar.sh . "<seu comando de gates>"` para conferir que nenhuma regra foi desligada.

### F04. Código em conformidade com comportamento preservado

**Consumes:**
- F01: endereço da API informado pela subida, com API e worker no ar
- F03: comando de gates e lista final de violações

**Provides:**
- Código que passa em G1 a G10 na `main` (used by F05, F06)
- Decisão de correção: como as violações que já existiam foram corrigidas (used by F09)

**Capabilities:**
- As violações de G1 a G10 são corrigidas, não escondidas. Comentário de supressão ou arquivo excluído da verificação não vale.
- A leitura do código encontrou violações de oito invariantes. Ela não substitui os gates, que são a fonte completa:

| ID | Evidência no código de hoje |
|---|---|
| G1 | Não verificado: exige executar a checagem de tipos. |
| G2 | `any` explícito em `api/src/http/errors.ts:13`, `api/src/http/routes/stats.ts:15`, `api/src/services/auth-service.ts:19` e `web/src/pages/LoginPage.tsx:17`, entre outros. |
| G3 | Não verificado: exige executar os testes. |
| G4 | `api/src/http/routes/attachments.ts:6-8`, `auth.ts:5`, `health.ts:2`, `stats.ts:2` e `tickets.ts:7-9` e `:11`. |
| G5 | `api/src/main.ts:3`, `api/src/http/middlewares/auth.ts:4`, `api/src/http/routes/tickets.ts:118-119`, `api/src/integrations/ai-client.ts:51`, `:76` e `:83`, `api/src/jobs/triage-worker.ts:5` e `:8`, `api/src/services/attachment-service.ts:10`, `web/src/api/client.ts:1`, `web/src/api/tickets.ts:79`, `web/src/pages/TicketDetailPage.tsx:89`. |
| G6 | `api/src/services/attachment-service.ts:4-5`, `api/src/services/ticket-service.ts:2` e os testes `attachment-service.test.ts:9` e `ticket-service.test.ts:3`. |
| G7 | `api/src/http/routes/tickets.ts:3`. |
| G8 | `web/src/api/tickets.ts:2` e `web/src/pages/TicketDetailPage.tsx:17`. |
| G9 | `api/src/services/ticket-service.ts:6` e `api/src/services/notification-service.ts:1` importam um ao outro. |
| G10 | `api/src/utils/legacy-sla.ts` não é importado; `lodash` (`api/package.json:22`) e `axios` (`web/package.json:15`) não são usados; `formatCurrency` (`web/src/utils/format.ts:5`) não é usado. |

- A API HTTP não muda: rotas, corpos, status e códigos de erro. A suíte caixa-preta do repositório base é o contrato.
- O Balcão responde como responde hoje, mesmo onde algo parece bug.
- As pastas e entradas fixas não são renomeadas nem movidas: `api/src/main.ts`, `api/src/config/`, `api/src/domain/`, `api/src/http/`, `api/src/services/`, `api/src/repositories/`, `api/src/integrations/`, `api/src/jobs/triage-worker.ts`, `web/src/`, `web/src/main.tsx` e o padrão `api/src/**/*.test.ts`. Criar outras pastas e arquivos é permitido.
- A stack continua Express, Prisma, Postgres, React e Vite. Ferramentas de desenvolvimento podem ser adicionadas.
- O modo `openai` continua compilando, e os testes de integração continuam existindo.
- Decisão em aberto para a spec: como rotas, serviços, repositórios e tipos do front se ligam sem violar G4, G6 e G8? Limites: pastas fixas no lugar e nenhuma resposta diferente (DA-11).
- Decisão em aberto para a spec: qual texto de prompt do modo `openai` fica, se for preciso unificar? Limites: o enunciado deixa a escolha livre, e o modo fake não muda (DA-12).

**Experience:**
1. O agente roda os gates e recebe a lista de violações.
2. Ele corrige guiado por ela, sem comentário de supressão e sem tirar arquivo da verificação.
3. Ele roda a suíte caixa-preta contra a cópia no ar para confirmar que nenhuma resposta mudou.
4. O ciclo termina quando os gates passam e a suíte passa.

**Error Handling:**
- Gates passam e a suíte caixa-preta falha: o comportamento mudou, e a correção não é aceita.
- Suíte passa e os gates falham: ainda há violação, e a lista final aponta a regra e o arquivo.
- Violação escondida por supressão ou exclusão: a correção não é aceita, mesmo com os gates passando.

### F05. Regras próprias G11 a G14

**Consumes:**
- F03: comando de gates e lista final de violações com ID da regra e arquivo
- F04: código que passa em G1 a G10

**Provides:**
- Regras próprias G11 a G14: texto, motivação, ferramenta e como aplicar o exemplo de violação (used by F07, F09)

**Capabilities:**
- O comando de gates verifica também quatro regras próprias, com a mesma lista final e o mesmo código de saída:

| ID | Regra | Motivação |
|---|---|---|
| G11 | Em `api/src/`, `localhost`, `127.0.0.1` e caminhos em `/tmp/` só aparecem em `api/src/config/`. Em `web/src/`, só aparecem em `web/src/config/`. | Endereço escrito à mão faz uma cópia falar com a outra ou gravar na pasta dela. A G5 barra a leitura da variável de ambiente, não o endereço escrito no código. |
| G12 | Em `api/src/`, `@prisma/client` só é importado em `api/src/repositories/`, inclusive imports só de tipo. | Acesso ao banco espalhado cria conexões com configurações diferentes. A G4 só olha `api/src/http/`. |
| G13 | Em `web/src/`, `fetch`, `XMLHttpRequest` e `axios` só são usados em `web/src/api/`. | Página que chama a rede sozinha repete endereço, token e tratamento de erro. Nenhuma das dez invariantes trata de rede no front. |
| G14 | Nada em `api/src/domain/` importa algo de fora de `api/src/domain/`, inclusive imports só de tipo. | Domínio ligado a banco, HTTP ou biblioteca arrasta esse vínculo para todas as camadas. G4 e G6 não olham `domain/`. |

- O código de hoje viola três delas, e a correção faz parte do trabalho:

| ID | Evidência no código de hoje |
|---|---|
| G11 | `api/src/http/app.ts:12`, `api/src/main.ts:6`, `api/src/services/attachment-service.ts:10`, `web/src/api/client.ts:1`, `web/src/api/tickets.ts:79`, `web/src/pages/TicketDetailPage.tsx:89`. |
| G12 | `api/src/jobs/triage-worker.ts:1`, que cria a própria conexão na linha 4. |
| G13 | `web/src/pages/TicketDetailPage.tsx:90`. |
| G14 | Nenhuma violação encontrada: `api/src/domain/ticket.ts` não tem imports. A regra é preventiva. |

- Cada regra tem a motivação documentada e um exemplo de violação versionado que, aplicado, faz os gates falharem.
- O exemplo versionado não faz os gates falharem enquanto não é aplicado.
- Decisão em aberto para a spec: em que formato os exemplos de violação ficam? Limites: versionados e aplicados só na hora do teste. O enunciado cita três formas: o formato do `kit-gates/`, um patch ou um arquivo fora de `api/src` e `web/src` (DA-13).

**Experience:**
1. Quem lê o README encontra cada regra própria, a motivação, a ferramenta e o modo de aplicar o exemplo.
2. O avaliador aplica o exemplo de uma regra e roda o comando de gates.
3. O comando falha, e a lista final traz uma linha com o ID da regra e o arquivo da violação.
4. O avaliador desfaz o exemplo, e os gates voltam a passar.

### F06. Hook de commit

**Consumes:**
- F01: comando de subida, que deixa o hook ativo num clone novo
- F03: verificações de tipo (G1) e de lint (G2) do comando de gates
- F04: código que passa em G1 a G10, sem o qual todo commit seria bloqueado

**Provides:**
- Commits que criam ou mudam o hook (used by F08)

**Capabilities:**
- Um hook do Git roda gates antes de cada commit e bloqueia o commit quando eles falham.
- O hook roda no mínimo os gates de tipo e de lint, e a configuração dele mostra isso.
- Num clone novo, o hook fica ativo depois do comando de subida, sem nenhum passo extra.
- Decisão em aberto para a spec: qual mecanismo ativa o hook? Limites: nenhum passo além da subida, e funciona em clone e em worktree (DA-14).
- Decisão em aberto para a spec: o hook roda só tipo e lint ou também outros gates? Limites: tipo e lint são o mínimo (DA-15).

**Experience:**
1. O agente prepara a alteração e roda `git commit`.
2. O hook roda os gates antes de o commit existir.
3. Se algum gate falha, o commit é bloqueado e não entra no histórico.
4. Se os gates passam, o commit segue.

### F07. Documentação para agentes

**Consumes:**
- F01: comando de subida, comando de derrubada e contas da seed
- F03: comando de gates e tabela de regras G1 a G10
- F05: regras próprias G11 a G14

**Provides:**
- Commits que mudam a documentação para agentes (used by F08)
- Decisão de documentação: o que mudou na documentação para agentes (used by F09)

**Capabilities:**
- Um `AGENTS.md` na raiz, com no máximo 60 linhas, funciona como índice. Ele traz como subir, como derrubar, como rodar os gates, as contas da seed, as regras de camada e onde está o detalhe.
- O `CLAUDE.md` atual sai de cena e passa a apontar para o `AGENTS.md`.
- Todo comando e todo caminho citados no `AGENTS.md` existem e funcionam. Comando com placeholder vale se o próprio `AGENTS.md` explica como preenchê-lo.
- Decisão em aberto para a spec: onde fica o detalhe e o que acontece com `docs/agent-guides/`? Limites: 60 linhas no índice, e nenhum caminho citado pode faltar (DA-16).

**Experience:**
1. O agente abre a sessão e chega ao `AGENTS.md`, direto ou pelo `CLAUDE.md`.
2. Em até 60 linhas, ele encontra os comandos, as contas e as regras de camada.
3. Para aprofundar, ele segue o caminho indicado, que existe.
4. Depois da troca do arquivo de instruções, só uma sessão nova lê a versão nova: a sessão aberta e os subagentes dela continuam com a antiga.

### F08. Registro de incidentes

**Consumes:**
- F06: commits que criam ou mudam o hook
- F07: commits que mudam a documentação para agentes

**Provides:**
- Registro de incidentes e o caminho dele no repositório (used by F09)

**Capabilities:**
- Um arquivo registra pelo menos três erros reais, de qualquer agente usado no trabalho.
- Cada entrada diz o que aconteceu, qual mudança no harness impede a repetição e o hash do commit dessa mudança.
- A mudança pode ser em gate, hook, script ou documento. Os commits de scripts (F01, F02) e de gates (F03, F05) já estão no histórico quando esta feature começa, porque F06 e F07 dependem deles.
- As entradas descrevem erros que ocorreram durante o trabalho. Por isso, quem trabalha nas features anteriores anota cada erro quando ele acontece.
- Decisão em aberto para a spec: onde fica o arquivo e como é cada entrada? Limites: três informações por entrada. O enunciado cita `docs/incidentes.md` como exemplo (DA-17).

**Experience:**
1. Um agente erra durante o trabalho.
2. A pessoa ou o agente muda o harness para que o erro não se repita e faz o commit dessa mudança.
3. A entrada é escrita com o que aconteceu, a mudança e o hash.
4. O avaliador roda `git show --stat <hash>` e vê um commit que mexe no harness.

### F09. README e entrega

**Consumes:**
- F01: comando de subida, comando de derrubada, contas da seed e o que a saída da subida informa (endereço da API, endereço do front, banco e pasta de anexos)
- F02: decisão de isolamento
- F03: comando de gates, tabela de regras G1 a G10 e ferramenta de cada uma
- F04: decisão de correção
- F05: regras próprias G11 a G14, ferramenta e como aplicar o exemplo de violação
- F07: decisão de documentação
- F08: caminho do registro de incidentes

**Capabilities:**
- O README é reescrito para humanos, com cinco partes:
  1. **Como rodar:** pré-requisitos, os comandos de subir, derrubar e gates, e o que a subida informa.
  2. **Contas da seed.**
  3. **Gates:** as regras (G1 a G10 e G11 a G14), a ferramenta de cada uma e como aplicar o exemplo de violação de cada regra própria.
  4. **Decisões:** como as cópias foram isoladas, como as violações que já existiam foram corrigidas e o que mudou na documentação para agentes.
  5. **O link para o registro de incidentes.**
- A entrega é um fork público do repositório base no GitHub, com tudo na branch `main`.

**Experience:**
1. O avaliador abre o fork e lê o README.
2. Ele clona o fork numa pasta vazia e copia do README o comando de subida.
3. Ele segue o fluxo de avaliação usando só o que o README e a saída dos comandos informam.

## 7. Out of Scope

### Produto Balcão
- Features novas e mudanças de comportamento na API ou no front, mesmo que algo pareça bug.
- Mudança em rotas, corpos, status ou códigos de erro da API HTTP.
- Mudança nas contas da seed.
- Qualidade visual do front.

### Arquitetura e stack
- Troca de framework, ORM ou banco: a stack continua Express, Prisma, Postgres, React e Vite.
- Renomear ou mover as pastas e entradas fixas.
- Juntar o worker e a API num só processo.
- Concorrência entre dois workers no mesmo banco.

### Ambiente
- CI, deploy e qualquer ambiente além do local.

### IA
- IA real: o modo `openai` continua compilando, mas nenhum critério usa chave.
- Mudança do padrão da IA, que continua em modo fake e sem chave.

### Testes
- Os testes de integração: continuam existindo, mas nenhum critério os cobra.

## 8. Dependency Graph

| # | Feature | Priority | Dependencies |
|---|---------|----------|--------------|
| F01 | Subida e derrubada de uma cópia | 1 | None |
| F02 | Cópias isoladas ao mesmo tempo | 1 | F01 |
| F03 | Comando de gates e invariantes G1 a G10 | 1 | F01 |
| F04 | Código em conformidade com comportamento preservado | 1 | F01, F03 |
| F05 | Regras próprias G11 a G14 | 1 | F03, F04 |
| F06 | Hook de commit | 1 | F01, F03, F04 |
| F07 | Documentação para agentes | 1 | F01, F03, F05 |
| F08 | Registro de incidentes | 1 | F06, F07 |
| F09 | README e entrega | 1 | F01, F02, F03, F04, F05, F07, F08 |

### Foundation Features
These features set up shared project infrastructure. In a greenfield project they must be implemented sequentially before or alongside any feature that depends on them:
- **F01 Subida e derrubada de uma cópia** — scripts de ambiente, configuração da cópia, migração e seed repetível
- **F03 Comando de gates e invariantes G1 a G10** — ferramentas de verificação, a configuração delas e o comando único que as reúne

### Execution Waves
Features within the same wave can be built in parallel. A wave starts only after every feature in earlier waves is complete.

**Note:** When the "Foundation Features" part is present, foundation features cannot run in parallel in a greenfield project even if they appear together in a wave — they share scaffolding files and must be implemented sequentially until the base is in place.

- **Wave 1**: F01
- **Wave 2**: F02, F03
- **Wave 3**: F04
- **Wave 4**: F05, F06
- **Wave 5**: F07
- **Wave 6**: F08
- **Wave 7**: F09

### Priority levels
- **1** = Essential — product does not work without it
- **2** = Important — significant value addition
- **3** = Desirable — incremental improvement

```mermaid
graph TD
  F01[Subida] --> F02[Isolamento]
  F01 --> F03[Gates]
  F01 --> F04[Conformidade]
  F03 --> F04
  F03 --> F05[Regras próprias]
  F04 --> F05
  F01 --> F06[Hook]
  F03 --> F06
  F04 --> F06
  F01 --> F07[AGENTS.md]
  F03 --> F07
  F05 --> F07
  F06 --> F08[Incidentes]
  F07 --> F08
  F01 --> F09[README]
  F02 --> F09
  F03 --> F09
  F04 --> F09
  F05 --> F09
  F07 --> F09
  F08 --> F09
```

## 9. Acceptance Criteria

### F01. Subida e derrubada de uma cópia
- [ ] **F01-AC01** Em um clone limpo, numa máquina só com Linux ou macOS, Docker, Git e Node.js LTS, o comando de subida deixa API, worker e front no ar, com banco migrado e seed carregada, sem nenhum outro passo.
- [ ] **F01-AC02** A saída da subida informa o endereço da API, o endereço do front, o banco e a pasta de anexos da cópia.
- [ ] **F01-AC03** Rodar a subida de novo, sem derrubar antes, termina sem erro, e as três contas da seed continuam entrando.
- [ ] **F01-AC04** Depois da segunda subida, nenhum registro criado pela seed aparece duplicado.
- [ ] **F01-AC05** O comando de derrubada encerra tudo que a subida daquela cópia iniciou.
- [ ] **F01-AC06** As contas de admin, atendente e cliente mantêm o papel, o e-mail e a senha da tabela de F01.
- [ ] **F01-AC07** Sem nenhuma chave de IA configurada, a IA roda em modo fake e os chamados são triados.
- [ ] **F01-AC08** O worker roda num processo separado do processo da API.
- [ ] **F01-AC09** Depois da subida, o cliente da seed entra pelo front no endereço informado.

### F02. Cópias isoladas ao mesmo tempo
- [ ] **F02-AC01** Com a `copia-a` no ar, a `copia-b`, criada com `git worktree add ../copia-b`, sobe com o comando de subida, e as duas ficam no ar ao mesmo tempo.
- [ ] **F02-AC02** As portas, o banco e a pasta de anexos informados pela `copia-b` são diferentes dos da `copia-a`.
- [ ] **F02-AC03** O login pelo front funciona nas duas cópias, e cada front conversa com a API da sua cópia.
- [ ] **F02-AC04** Um chamado criado numa cópia não aparece na outra.
- [ ] **F02-AC05** No front da `copia-a`, um chamado com o título `Fatura em dobro, urgente` e a descrição `Paguei duas vezes a mesma fatura.` troca "Em triagem" por "Financeiro / prioridade Urgente" em até 15 segundos.
- [ ] **F02-AC06** Um chamado aberto na `copia-b` é triado pelo worker da `copia-b`.
- [ ] **F02-AC07** Um arquivo `.txt` pequeno anexado a um chamado da `copia-a` aparece na pasta de anexos informada pela `copia-a` e não na da `copia-b`.
- [ ] **F02-AC08** Com a `copia-b` derrubada, a `copia-a` continua respondendo em `<API da copia-a>/api/health`.
- [ ] **F02-AC09** Depois de derrubada, a `copia-b` sobe de novo sem erro, e em seguida as duas podem ser derrubadas.
- [ ] **F02-AC10** A suíte caixa-preta do repositório base passa contra as duas cópias, sem nenhuma chave de IA.

### F03. Comando de gates e invariantes G1 a G10
- [ ] **F03-AC01** Um único comando verifica G1 a G10.
- [ ] **F03-AC02** O comando roda todas as verificações antes de sair, mesmo quando uma delas falha.
- [ ] **F03-AC03** A saída termina com uma linha por violação, com o ID da regra e o arquivo.
- [ ] **F03-AC04** Para dependência sem uso, a linha traz também o nome da dependência.
- [ ] **F03-AC05** O comando sai com código diferente de zero se qualquer regra falhar.
- [ ] **F03-AC06** Cada violação plantada pelo avaliador, pelo menos uma por invariante de G1 a G10, com nomes e formas diferentes dos do kit, faz o comando falhar, e a lista final tem uma linha com o ID da invariante e o arquivo da violação (no caso de dependência sem uso, o nome da dependência).
- [ ] **F03-AC07** `bash kit-gates/verificar.sh . "<seu comando de gates>"` termina com todas as violações `barrada`.
- [ ] **F03-AC08** Imports só de tipo são acusados em G6 e G8, e exports de tipo sem uso são acusados em G10.
- [ ] **F03-AC09** O lint falha com erro ou com warning e acusa variável sem uso, import sem uso e `any` explícito, em `api/` e em `web/`.
- [ ] **F03-AC10** Nenhum arquivo de `api/src/` ou `web/src/` fica fora das verificações, salvo as exceções que definem a própria regra, como `api/src/config/` na G5.

### F04. Código em conformidade com comportamento preservado
- [ ] **F04-AC01** O comando de gates passa na `main`.
- [ ] **F04-AC02** `git grep -n -E "eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck" -- api/src web/src` não encontra nada.
- [ ] **F04-AC03** A suíte caixa-preta do repositório base, e não a do fork, passa contra o código corrigido, e nenhuma rota, corpo, status ou código de erro da API mudou.
- [ ] **F04-AC04** `ls -d api/src/config api/src/domain api/src/http api/src/services api/src/repositories api/src/integrations api/src/main.ts api/src/jobs/triage-worker.ts web/src web/src/main.tsx` encontra todos os caminhos.
- [ ] **F04-AC05** Os testes unitários da API continuam no padrão `api/src/**/*.test.ts`.
- [ ] **F04-AC06** A stack continua Express, Prisma, Postgres, React e Vite.
- [ ] **F04-AC07** O modo `openai` continua compilando, e os testes de integração continuam existindo.

### F05. Regras próprias G11 a G14
- [ ] **F05-AC01** O exemplo de violação de G11, aplicado, faz os gates falharem com uma linha `G11` e o arquivo.
- [ ] **F05-AC02** O exemplo de violação de G12, aplicado, faz os gates falharem com uma linha `G12` e o arquivo.
- [ ] **F05-AC03** O exemplo de violação de G13, aplicado, faz os gates falharem com uma linha `G13` e o arquivo.
- [ ] **F05-AC04** O exemplo de violação de G14, aplicado, faz os gates falharem com uma linha `G14` e o arquivo.
- [ ] **F05-AC05** Cada uma das quatro regras tem a motivação documentada.
- [ ] **F05-AC06** Cada uma das quatro regras tem um exemplo de violação versionado, e os gates passam enquanto ele não é aplicado.

### F06. Hook de commit
- [ ] **F06-AC01** Num clone novo, depois da subida e sem passo extra, o hook está ativo.
- [ ] **F06-AC02** O hook bloqueia o commit de um arquivo em `api/src/services/` com erro de tipo, como `export const total: number = 'muitos'`.
- [ ] **F06-AC03** O hook bloqueia o commit de um arquivo em `api/src/services/` com uma variável sem uso.
- [ ] **F06-AC04** A configuração do hook mostra que ele roda tipo e lint.

### F07. Documentação para agentes
- [ ] **F07-AC01** `wc -l AGENTS.md`, na raiz, dá no máximo 60.
- [ ] **F07-AC02** O `AGENTS.md` traz como subir, como derrubar, como rodar os gates, as contas da seed, as regras de camada e onde está o detalhe.
- [ ] **F07-AC03** O conteúdo atual do `CLAUDE.md` saiu, e o arquivo aponta para o `AGENTS.md`.
- [ ] **F07-AC04** Todo comando citado no `AGENTS.md` existe e funciona, e todo placeholder tem explicação no próprio arquivo.
- [ ] **F07-AC05** Todo caminho citado no `AGENTS.md` existe.

### F08. Registro de incidentes
- [ ] **F08-AC01** O registro tem pelo menos três entradas, cada uma sobre um erro real de um agente usado no trabalho.
- [ ] **F08-AC02** Cada entrada diz o que aconteceu, qual mudança no harness impede a repetição e o hash do commit dessa mudança.
- [ ] **F08-AC03** Para cada entrada, `git show --stat <hash>` mostra um commit que existe no histórico e mexe no harness (scripts, configuração de gates, hooks ou documentação para agentes).

### F09. README e entrega
- [ ] **F09-AC01** O README traz "Como rodar", com pré-requisitos, os comandos de subir, derrubar e gates, e o que a subida informa.
- [ ] **F09-AC02** O README traz as contas da seed.
- [ ] **F09-AC03** O README traz as regras G1 a G14, a ferramenta de cada uma e como aplicar o exemplo de violação de cada regra própria.
- [ ] **F09-AC04** O README traz as decisões: como as cópias foram isoladas, como as violações que já existiam foram corrigidas e o que mudou na documentação para agentes.
- [ ] **F09-AC05** O README traz o link para o registro de incidentes.
- [ ] **F09-AC06** A entrega é um fork público do repositório base, com tudo na branch `main`.

### Cross-Feature Integration
- [ ] **INT-01** Com a subida e a derrubada de F01, a `copia-b` de F02 sobe, é derrubada e sobe de novo, e a `copia-a` continua no ar. A comparação de portas, banco e pasta de anexos usa a saída das duas subidas.
- [ ] **INT-02** Na `copia-a`, depois da subida (F01) e sem instalar mais nada, o comando de gates (F03) roda todas as verificações e passa.
- [ ] **INT-03** A suíte caixa-preta roda com `API_URL` igual ao endereço da API informado pela subida (F01) e passa contra o código corrigido (F04).
- [ ] **INT-04** A lista final do comando de gates (F03), que hoje acusaria as violações do legado, não tem nenhuma linha no código corrigido (F04).
- [ ] **INT-05** No código que passa em G1 a G10 (F04), aplicar o exemplo de cada regra própria (F05) faz o comando de gates (F03) falhar.
- [ ] **INT-06** Num clone novo, a subida (F01) deixa o hook (F06) ativo, e ele bloqueia um commit com erro de tipo e outro com variável sem uso.
- [ ] **INT-07** O hook (F06) roda as verificações de tipo e lint de F03 e não bloqueia um commit quando os gates passam, como no código corrigido (F04).
- [ ] **INT-08** Os comandos de subir e derrubar e as contas da seed (F01), o comando de gates e as regras de camada (F03) e as regras próprias (F05) citados no `AGENTS.md` (F07) são os que existem no repositório.
- [ ] **INT-09** Os hashes do registro de incidentes (F08) que apontam para o hook (F06) ou para a documentação para agentes (F07) são de commits que mexem neles.
- [ ] **INT-10** Seguindo só o comando de subida do README (F09), num clone do fork em pasta vazia, a subida (F01) termina com tudo no ar e informa os endereços, o banco e a pasta de anexos que o README descreve.
- [ ] **INT-11** O README (F09) descreve as regras e as ferramentas que o comando de gates (F03) e as regras próprias (F05) usam, e a instrução de aplicar cada exemplo funciona como está escrita.
- [ ] **INT-12** As decisões do README (F09) correspondem ao isolamento (F02), às correções (F04) e à documentação para agentes (F07) entregues, e o link abre o registro de incidentes (F08).
