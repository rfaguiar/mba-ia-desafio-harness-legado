# Spec: Código em conformidade com comportamento preservado

Complexidade: `complex`. A correção passa por quase todos os arquivos de `api/src/` e por parte de `web/src/`. Rotas, corpos, status, códigos de erro e schema do banco não mudam, por isso as seções `API Contracts` e `Data Model` foram omitidas.

## Technical Overview

**What:** o código do Balcão passa a respeitar G1 a G10. `npm run gates`, que hoje termina com 52 linhas de violação, passa a terminar sem nenhuma e com código 0. Nenhuma resposta da API muda.

**Why:** o código atual ensina o desvio. As rotas criam os próprios serviços e falam com o banco, os serviços conhecem o Express e o status HTTP, e variáveis de ambiente são lidas em seis arquivos fora de `config/`. Enquanto isso existir, os gates falham em todo commit, e um agente aprende o padrão errado com o que lê.

**Scope**

**Entrada:**
- F01: `npm run up`, que deixa API e worker no ar e informa o endereço da API.
- F03: `npm run gates` e a lista final de violações, com `npm run gates -- G4` para conferir uma regra só.

**Included:**
- Correção das 52 violações, sem comentário de supressão e sem tirar arquivo da verificação.
- Pasta nova que monta repositórios e serviços e os entrega ao app.
- Erro de negócio sem HTTP, traduzido em status na camada HTTP.
- Leitura das variáveis de ambiente da API reunida em `api/src/config/`.
- Tipos de chamado próprios no front.
- Testes unitários que fixam as respostas atuais.

**Saída:** código que passa em G1 a G10 (F05 e F06) e a decisão de correção, descrita em `Technical Decisions`, que a F09 leva para o README.

**Fica para outra feature:**

| O quê | Feature |
|---|---|
| Conexão própria do worker com o banco, em `api/src/jobs/triage-worker.ts:1` e `:4` (G12). Aqui só a leitura do ambiente muda | F05 |
| Chamada de rede em `web/src/pages/TicketDetailPage.tsx:90` (G13) | F05 |
| `localhost` escrito em `api/src/main.ts:7` (G11) | F05 |
| Rodar os gates antes de cada commit | F06 |
| Descrever as camadas novas para os agentes | F07 |
| Levar a decisão de correção ao README | F09 |

O caminho `/tmp/balcao/uploads`, que a G11 também aponta em `api/src/services/attachment-service.ts:10`, sai dali nesta feature: ele é o valor padrão da leitura de ambiente que a G5 manda mover para `config/`.

## Architecture Impact

Componentes afetados: todas as pastas de `api/src/`, as páginas e o acesso à API em `web/src/`, e os `package.json` das duas partes. A única pasta nova é `api/src/composition/`.

```mermaid
graph TD
    M["main.ts"] --> C["composition/container.ts"]
    M --> A["http/app.ts"]
    C --> R["repositories/"]
    C --> S["services/"]
    C --> I["integrations/ai-client.ts"]
    C --> E["config/env.ts"]
    A --> T["http/routes/"]
    T --> S
    S --> D["domain/"]
    S --> R
    S --> I
    T --> X["http/errors.ts"]
    X --> D
    W["jobs/triage-worker.ts"] --> I
    W --> E
```

**Ligações que deixam de existir:** `http/` com `repositories/` e com `openai`; `services/` com `http/` e `express`; `notification-service.ts` com `ticket-service.ts`; `web/` com `api/`.

**Ligações que ficam:** um serviço continua importando a interface do repositório dele, que está em `api/src/repositories/`. Nenhuma regra de G1 a G10 proíbe isso.

## Technical Decisions

### Decisões em aberto do PRD

| ID | Chosen Approach | Motivo | Alternative Considered | Trade-off |
|---|---|---|---|---|
| DA-11, ligação | Pasta nova `api/src/composition/`, que monta repositórios e serviços uma vez. O app é criado por uma função que recebe os serviços, e cada arquivo de rota também | Rotas e serviços ficam testáveis sem banco, e há um só lugar que conhece todas as partes | Montar em `main.ts`, que obrigaria os testes do app a repetir a montagem; serviços que exportam a própria instância, que fariam os testes deles carregar o Prisma e exigir `DATABASE_URL` | Todo arquivo de rota muda de forma |
| DA-11, erros | Uma classe de erro de negócio em `api/src/domain/`, com o código que a API já devolve e a mensagem. `api/src/http/errors.ts` traduz o código em status numa tabela única | Cada código de erro de negócio tem hoje um só status, então a tradução não perde nada. O serviço deixa de conhecer HTTP | Uma classe por erro, com cerca de oito classes; mover o `HttpError` para uma pasta neutra, que passaria na G6 mas manteria o status dentro da regra de negócio | Os testes dos serviços passam a conferir o código, e não o status. A tradução ganha teste próprio |
| DA-11, tipos do front | O front declara os próprios tipos em `web/src/api/tickets.ts` | É onde os demais tipos da resposta já estão. Nenhum pacote novo | Pasta compartilhada, que ficaria fora do alcance dos gates; tipos gerados da API, com ferramenta e passo novos | Um valor novo na API precisa ser repetido no front, e nenhum gate acusa o esquecimento |
| DA-12 | Fica o texto de prompt da rota (`api/src/http/routes/tickets.ts:125`), levado para `api/src/integrations/ai-client.ts` | É o texto que roda hoje no modo `openai`. A função do cliente de IA nunca foi chamada | O texto de `api/src/integrations/ai-client.ts:87`, que mudaria o que é enviado à IA | Nenhum: o outro texto não tinha uso |

### Decisão da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Testes que fixam o comportamento atual | Testes unitários em `api/src/http/`, que rodam na G3 | Arquivo novo em `blackbox/`; os dois; só a suíte do repositório base | O que depende do banco só pode ser testado depois que as rotas recebem os serviços. Até lá, só a suíte do repositório base cobre essa parte |

A suíte do repositório base não confere o texto das mensagens, JSON inválido, rota inexistente, campo de upload com outro nome, banco fora do ar, os campos exatos de anexo e de resposta nem nome de arquivo acentuado. Os testes novos cobrem esses casos.

### Como cada regra é corrigida

A lista abaixo é a saída de `npm run gates` na revisão `5192577`, com 52 linhas. Ela traz mais arquivos do que a tabela do PRD. G1 e G3 já passam.

| Regra | Arquivos acusados hoje | Correção |
|---|---|---|
| G2 | Em `api/src/`: `http/errors.ts`, `http/middlewares/auth.ts`, `http/routes/stats.ts`, `http/routes/tickets.ts`, `jobs/triage-worker.ts`, `repositories/reply-repository.ts`, `repositories/ticket-repository.ts`, `services/attachment-service.ts`, `services/auth-service.ts` e os testes `attachment-service.test.ts`, `auth-service.test.ts` e `ticket-service.test.ts`. Também `api/vitest.integration.config.mts` e, em `web/src/pages/`, `LoginPage.tsx`, `NewTicketPage.tsx`, `RegisterPage.tsx` e `TicketDetailPage.tsx` | Tipos reais no lugar de `any`; `catch` sem variável onde ela não é usada; comentário que explica o bloco vazio da configuração de integração |
| G4 | `api/src/http/routes/`: `attachments.ts`, `auth.ts`, `health.ts`, `stats.ts` e `tickets.ts` | Cada arquivo de rota recebe pronto o que usa |
| G5 | Em `api/src/`: `http/middlewares/auth.ts`, `http/routes/tickets.ts`, `integrations/ai-client.ts`, `jobs/triage-worker.ts`, `main.ts` e `services/attachment-service.ts` | Todas as variáveis em `api/src/config/env.ts` |
| G6 | `api/src/services/`: `attachment-service.ts`, `ticket-service.ts` e os testes dos dois | Erro de negócio em `domain/`; o serviço de anexos recebe o usuário e o arquivo, e não a requisição |
| G7 | `api/src/http/routes/tickets.ts` | A chamada vai para o cliente de IA |
| G8 | `web/src/api/tickets.ts` e `web/src/pages/TicketDetailPage.tsx` | Tipos próprios no front |
| G9 | `api/src/services/notification-service.ts` e `api/src/services/ticket-service.ts` | A referência do chamado vai para `api/src/domain/ticket.ts`, que os dois podem usar |
| G10 | `lodash` em `api/package.json` e `axios` em `web/package.json`. Em `api/src/`: `domain/ticket.ts`, `http/routes/tickets.ts`, `integrations/ai-client.ts`, os quatro arquivos `repositories/*-repository.ts`, `services/ticket-service.ts` e `utils/legacy-sla.ts`. Em `web/src/`: `api/auth.ts`, `api/client.ts`, `api/tickets.ts` e `utils/format.ts` | Código e dependência sem uso são removidos; o que só o próprio arquivo usa deixa de ser exportado |

## Component Overview

**API, arquivos novos:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `api/src/composition/container.ts` | New | Montagem | Criar repositórios, cliente de IA e serviços uma vez, com a configuração, e entregá-los ao app |
| `api/src/domain/errors.ts` | New | Erro de negócio | Classe com código e mensagem, e a lista fechada de códigos. Nenhum import |
| `api/src/repositories/stats-repository.ts` | New | Consulta | As três contagens de chamados que hoje estão na rota |
| `api/src/services/stats-service.ts` | New | Estatísticas | Juntar as contagens no formato da resposta, com zeros e `untriaged` |
| `api/src/services/suggestion-service.ts` | New | Sugestão de resposta | Permissão, chamado, nome do cliente e chamada ao cliente de IA, na ordem atual |
| `api/src/http/responses.test.ts` | New | Testes | Ver `Testing Strategy` |
| `api/src/http/routes.test.ts` | New | Testes | Ver `Testing Strategy` |
| `api/src/http/errors.test.ts` | New | Testes | Ver `Testing Strategy` |
| `api/src/config/env.test.ts` | New | Testes | Ver `Testing Strategy` |
| `api/src/services/stats-service.test.ts` | New | Testes | Ver `Testing Strategy` |
| `api/src/services/suggestion-service.test.ts` | New | Testes | Ver `Testing Strategy` |

**API, arquivos alterados ou removidos:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `api/src/config/env.ts` | Modified | Configuração | Acrescentar `PORT`, `JWT_SECRET`, `AI_MODE`, `OPENAI_API_KEY`, `UPLOAD_DIR` e `TRIAGE_INTERVAL_MS`, com os padrões atuais |
| `api/src/domain/ticket.ts` | Modified | Domínio | Receber a referência do chamado e os tipos de resposta, anexo e detalhe. Deixar de exportar o que só ele usa. Continua sem imports |
| `api/src/http/app.ts` | Modified | App | Virar uma função que recebe os serviços. Mesma ordem de middlewares e rotas |
| `api/src/http/errors.ts` | Modified | Erros HTTP | Tabela de código para status. `HttpError` sai. O invólucro das rotas assíncronas perde o `any` |
| `api/src/http/middlewares/auth.ts` | Modified | Autenticação | Segredo vindo de `config/` e usuário da requisição com tipo |
| `api/src/http/routes/attachments.ts` | Modified | Rota | Receber o serviço de anexos |
| `api/src/http/routes/auth.ts` | Modified | Rota | Receber o serviço de autenticação, que passa a responder também a consulta do usuário atual |
| `api/src/http/routes/health.ts` | Modified | Rota | Receber a verificação do banco |
| `api/src/http/routes/stats.ts` | Modified | Rota | Receber o serviço de estatísticas |
| `api/src/http/routes/tickets.ts` | Modified | Rota | Receber os serviços de chamado, anexo e sugestão. Passar ao serviço o usuário e o arquivo |
| `api/src/http/app.test.ts` | Modified | Testes | Criar o app pela função nova. Os dois casos continuam |
| `api/src/integrations/ai-client.ts` | Modified | IA | Receber o modo e a chave na criação, em vez de ler o ambiente. Ficar com o prompt da DA-12 |
| `api/src/integrations/ai-client.test.ts` | Modified | Testes | Criar o cliente sem modo definido para conferir o padrão fake |
| `api/src/jobs/triage-worker.ts` | Modified | Worker | Configuração vinda de `config/` e erro sem `any`. A conexão própria fica para a F05 |
| `api/src/main.ts` | Modified | Entrada | Montar, criar o app e escutar. O texto `API rodando` continua, porque a subida espera por ele |
| `api/src/repositories/attachment-repository.ts` | Modified | Repositório | Tipos do domínio; exportar só o que outro arquivo usa |
| `api/src/repositories/prisma.ts` | Modified | Conexão | Acrescentar a verificação do banco usada por `/api/health` |
| `api/src/repositories/reply-repository.ts` | Modified | Repositório | Idem ao de anexos, com o retorno tipado |
| `api/src/repositories/ticket-repository.ts` | Modified | Repositório | Idem, com o detalhe e o filtro tipados |
| `api/src/repositories/user-repository.ts` | Modified | Repositório | Exportar só o que outro arquivo usa |
| `api/src/services/attachment-service.ts` | Modified | Anexos | Receber usuário, chamado e arquivo. Pasta de anexos recebida na criação |
| `api/src/services/auth-service.ts` | Modified | Autenticação | Erro de negócio no lugar das duas classes atuais, e consulta do usuário atual |
| `api/src/services/notification-service.ts` | Modified | Notificação | Importar a referência do chamado de `domain/` |
| `api/src/services/ticket-service.ts` | Modified | Chamados | Erro de negócio; sem cálculo de prazo, que ninguém usa |
| `api/src/services/attachment-service.test.ts` | Modified | Testes | Ver `Testing Strategy` |
| `api/src/services/auth-service.test.ts` | Modified | Testes | Ver `Testing Strategy` |
| `api/src/services/ticket-service.test.ts` | Modified | Testes | Ver `Testing Strategy` |
| `api/src/utils/legacy-sla.ts` | Removed | Nunca importado | A pasta `utils/` some junto. Ela não está entre as pastas fixas |
| `api/vitest.integration.config.mts` | Modified | Configuração | Comentário no bloco vazio. O comportamento é o mesmo |
| `api/package.json` | Modified | Dependências | Sai `lodash` |
| `api/package-lock.json` | Modified | Lockfile | Sai `lodash`, e nada mais |

**Front:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `web/src/api/tickets.ts` | Modified | Tipos e chamadas | Declarar status, categoria, prioridade e situação da triagem. Exportar só o que outro arquivo usa |
| `web/src/api/auth.ts` | Modified | Tipos | Deixar de exportar `User` |
| `web/src/api/client.ts` | Modified | Chamadas | Deixar de exportar `ApiError` |
| `web/src/utils/error-message.ts` | New | Mensagem de erro | Tirar a mensagem de um erro sem tipo conhecido, para as quatro páginas |
| `web/src/utils/format.ts` | Modified | Formatação | Remover `formatCurrency` |
| `web/src/pages/LoginPage.tsx` | Modified | Página | Erro sem `any` |
| `web/src/pages/NewTicketPage.tsx` | Modified | Página | Idem |
| `web/src/pages/RegisterPage.tsx` | Modified | Página | Idem |
| `web/src/pages/TicketDetailPage.tsx` | Modified | Página | Idem, e tipos vindos de `web/src/api/tickets.ts` |
| `web/package.json` | Modified | Dependências | Sai `axios` |
| `web/package-lock.json` | Modified | Lockfile | Saem `axios` e o que só ele trazia, e nada mais |

`gates/`, `kit-gates/`, `blackbox/`, `scripts/`, o schema, as migrações, a seed e os testes de integração não mudam. Nenhuma pasta ou entrada fixa é renomeada ou movida.

## Business Rules

**Tradução de código em status:**

| Código | Status |
|---|---|
| `unauthorized`, `invalid_credentials` | 401 |
| `forbidden` | 403 |
| `not_found` | 404 |
| `email_taken`, `invalid_transition` | 409 |
| `file_too_large` | 413 |
| `unsupported_type` | 415 |
| `validation_error` | 422 |

`bad_request` (400), `db_unavailable` (503) e `internal_error` (500) não são erros de negócio. Eles continuam escritos na camada HTTP, com as mensagens atuais.

**Comportamento a preservar.** São os pontos em que uma correção natural mudaria a resposta:

| Ponto | O que fica como está |
|---|---|
| Valor vazio no ambiente | Em `JWT_SECRET`, `PORT`, `UPLOAD_DIR` e `TRIAGE_INTERVAL_MS`, texto vazio vale como ausente e cai no padrão. `WEB_ORIGIN` só cai no padrão quando ausente |
| `AI_MODE` | Só o texto `openai` liga a IA real. Qualquer outro valor é fake, sem erro na subida |
| Chave da IA | Sem chave, a API sobe. O cliente da OpenAI só é criado quando há uma chamada |
| Sugestão de resposta | Cliente recebe 403 antes de o chamado ser procurado. No modo `openai`, conteúdo vazio continua saindo como `null` |
| Campos de anexo | O envio e o detalhe do chamado devolvem o registro inteiro, inclusive `storedName` e `uploaderId` |
| Nome de arquivo acentuado | Hoje `fatura ação.txt`, enviado em UTF-8, é gravado e devolvido como `fatura aÃ§Ã£o.txt`. Parece bug e fica como está |
| Download | Qualquer falha ao conferir o acesso ao chamado vira 404 de anexo, com a mesma mensagem |
| Filtro e página | `status` vazio não filtra; repetido ou desconhecido dá 422. `page` inválida vale 1 |
| Upload | Campo com outro nome dá 422 antes de o chamado ser procurado. Chamado inexistente dá 404 antes de o arquivo ser conferido |
| Resolver chamado | Quem não assumiu recebe 403 antes do 409 |
| Mensagens | Todos os textos atuais, inclusive os em inglês que vêm do Zod e do Multer |
| Detalhe que some entre duas consultas | Continua dando 500 |

**Regras da correção:**
- Nenhum comentário de supressão em `api/src/` e `web/src/`, e nenhuma mudança em `gates/` para aceitar o código.
- Export sem uso é removido ou deixa de ser exportado. Não se cria um uso falso para ele.
- O worker continua um processo separado e não passa pela montagem do app.

## UX Flows

1. O agente roda `npm run gates` e recebe a lista de violações.
2. Corrige uma regra por vez e confere com `npm run gates -- <regra>`.
3. Roda a suíte caixa-preta do repositório base contra a cópia no ar, com `API_URL` igual ao endereço da API informado pela subida.
4. Termina quando os gates e a suíte passam na mesma revisão.

## Error Handling

| Caso do PRD | Como é tratado |
|---|---|
| Gates passam e a suíte caixa-preta falha | A fase não termina. A resposta volta a ser a anterior, e nunca a suíte é ajustada |
| Suíte passa e os gates falham | A fase seguinte continua pela lista final, que traz a regra e o arquivo |
| Violação escondida por supressão ou exclusão | Não é aceita. A busca do critério F04-AC02 não pode encontrar nada, `gates/` não muda, e uma violação plantada num arquivo corrigido precisa ser acusada |

## Assumptions

- **PT-01** Código sem uso é apagado, e não guardado: `api/src/utils/legacy-sla.ts`, o cálculo de prazo em `api/src/services/ticket-service.ts:27-32` e `formatCurrency`. O histórico do Git o preserva.
- **PT-02** O worker passa a carregar `api/src/config/env.ts`, então falha ao iniciar sem `DATABASE_URL`, em vez de falhar na primeira consulta. A subida sempre define o valor.
- **PT-03** Os serviços e o cliente de IA recebem a configuração na criação e não importam `config/`. Esse módulo falha sem `DATABASE_URL`, e os testes deles rodam hoje sem nenhuma variável.
- **PT-04** Uma versão do npm diferente da que gerou o lockfile pode remarcar campos `peer`. Só a retirada da dependência entra no commit, e `npm ci` precisa passar.
- **PT-05** A mudança no lockfile faz a próxima `npm run up` reinstalar as dependências de `api/` e `web/`. É o comportamento da F01.
- **PT-06** Os nomes dos arquivos novos não coincidem com os que o `kit-gates/` planta, porque ele pula a violação quando o arquivo já existe.
- **PT-07** O repositório base é o do commit `e515681`, a origem do fork. O `blackbox/` e o `kit-gates/` do fork são idênticos aos dele.

**Verificado antes da implementação**, num protótipo deste desenho em cópia temporária, com Node 24:
- `npm run gates` terminou com código 0, sem nenhuma violação, e o `kit-gates/` com 19 de 19 `barrada`.
- 30 requisições que não dependem de banco tiveram status e corpo idênticos no código de hoje e no protótipo, entre elas as validações, os 401 e 403, o JSON inválido e o 503.
- O nome de anexo acentuado foi conferido com a versão do Multer do projeto.
- Os testes unitários existentes rodam sem banco, e o build do front termina sem erro.

**Não verificado:** a suíte caixa-preta contra o código corrigido e tudo o que depende de banco, worker ou navegador, porque o ambiente não foi iniciado; os testes de integração; e o modo `openai` contra a IA real, que está fora do escopo.

## Testing Strategy

Todos são testes unitários do Vitest, em `api/src/**/*.test.ts`, e rodam sem banco com `npm test --prefix api` e na G3.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `api/src/http/responses.test.ts` | Unit, pelo HTTP | Respostas que não dependem de banco | Todas as mensagens alcançáveis sem banco |
| `api/src/http/routes.test.ts` | Unit, pelo HTTP, com serviços falsos | Formato das respostas | Uma por rota |
| `api/src/http/errors.test.ts` | Unit, pelo HTTP, com serviços falsos | Tradução de erros | Todos os códigos |
| `api/src/config/env.test.ts` | Unit | Padrões do ambiente | Todas as variáveis novas |
| `api/src/services/stats-service.test.ts` | Unit | Estatísticas | Zeros e `untriaged` |
| `api/src/services/suggestion-service.test.ts` | Unit | Sugestão | Permissão e ordem |
| Testes atuais de `api/src/` | Unit | Serviços, IA e app | Nenhum caso atual se perde |

**`responses.test.ts`.** É escrito antes de qualquer correção e precisa passar contra o código atual. Depois, só muda a forma de criar o app:

| Test Function | Description | Assertions |
|---|---|---|
| `rota inexistente` | Método ou caminho sem rota | 404, `not_found`, "Rota não encontrada" |
| `JSON inválido` | Corpo malformado no login | 400, `bad_request`, "JSON inválido" |
| `banco fora do ar` | `/api/health` com endereço de banco que não responde | 503, `db_unavailable`, "Banco de dados não responde" |
| `token ausente e inválido` | Rotas protegidas | 401, com a mensagem de cada caso |
| `valida o cadastro e o login` | Cada campo inválido | 422 e a mensagem exata |
| `valida a abertura de chamado` | Papel, título e descrição | 403 ou 422 e a mensagem exata |
| `recusa filtro desconhecido ou repetido` | `status` inválido | 422, "Status inválido" |
| `recusa ação de cliente` | Assumir, resolver e pedir sugestão | 403 e a mensagem de cada ação, sem consultar o chamado |
| `recusa campo de upload com outro nome` | Formulário com outro campo | 422, "Unexpected file field" |
| `recusa estatísticas para quem não é admin` | Cliente e atendente | 403, "Sem permissão" |

**`routes.test.ts`:**

| Test Function | Description | Assertions |
|---|---|---|
| `lista e detalhe do chamado` | Campos e datas | Conjunto exato de campos, datas em ISO, respostas com autor, anexos inteiros |
| `resposta criada` | Envio de resposta | 201 e o conjunto exato de campos |
| `anexo enviado` | Upload | 201 e o registro inteiro; o serviço recebe usuário, chamado e arquivo |
| `download com nome acentuado` | Cabeçalhos | `filename` sem caracteres fora do ASCII e `filename*` em UTF-8, para o nome que o registro traz |
| `usuário atual` | `/api/auth/me` | Usuário sem hash; 401 "Usuário não encontrado" quando ele não existe |
| `sugestão sem conteúdo` | O serviço devolve `null` | 200 com `suggestion` igual a `null` |

**`errors.test.ts`:** cada código da tabela vira o status dela, com `error` e `message`; erro do Multer vira 422; erro desconhecido vira 500, "Erro interno", sem vazar a mensagem original.

**`env.test.ts`:** ausente e vazio caem no mesmo padrão; `AI_MODE` aceita qualquer texto; falta de `DATABASE_URL` continua sendo erro.

**`stats-service.test.ts` e `suggestion-service.test.ts`:** contagem vazia devolve zeros; categoria nula soma em `untriaged`; cliente recebe `forbidden` sem busca do chamado; sem o cliente no banco, o nome usado é "cliente".

**Testes atuais:** os casos de `ticket-service`, `auth-service` e `attachment-service` continuam todos, com o código do erro no lugar do status ou da classe. O caso da referência do chamado passa a importá-la de `domain/`.

**Cenários no ambiente real:** a suíte `blackbox/` do repositório base ao fim de cada fase e, no front, entrar, abrir chamado, ver a triagem, anexar, baixar e ver as estatísticas.
