# Spec: Cópias isoladas ao mesmo tempo

Complexidade: `medium`. A feature muda os scripts de subida e derrubada e a origem de dois endereços no código. Rotas, corpos, status e schema do banco não mudam, por isso as seções `API Contracts` e `Data Model` foram omitidas.

## Technical Overview

**What:** cada cópia do repositório passa a ter as suas portas, o seu Postgres, a sua pasta de anexos e o seu worker. Os comandos continuam `npm run up` e `npm run down`, com a mesma saída. A subida escolhe portas livres e as guarda na própria cópia.

**Why:** hoje toda cópia usa as portas 4000, 5173 e 5432 e a pasta `/tmp/balcao/uploads`. A porta do banco é fixa em `docker-compose.yml:9`, a do front em `web/vite.config.ts:7` e em `scripts/lib/copy-config.mjs:9`, e a API só aceita o front de `http://localhost:5173` (`api/src/http/app.ts:12`). O Compose usa o nome da pasta como projeto, então dois clones em pastas de mesmo nome dividem o volume do banco.

**Scope**

**Entrada (F01):** comandos de subida e derrubada, e a saída com `API`, `Front`, `Banco` e `Anexos`.

**Included:**
- Escolha, registro e reúso das portas de API, front e banco de cada cópia.
- Um container, um volume e uma rede do Postgres por cópia, identificados pelo caminho dela.
- Pasta de anexos dentro da cópia.
- Endereço da API no front e origem aceita pela API vindos da configuração, lidos em `config/` nos dois lados.
- Nova tentativa quando outra subida toma a porta escolhida.

**Saída:** a decisão de isolamento, descrita em `Technical Decisions`, que a F09 leva para o README.

**Fica para outra feature:**

| O quê | Feature |
|---|---|
| Comando de gates que verifica G5 e G11 | F03 e F05 |
| Demais leituras de variável de ambiente fora de `api/src/config/` | F04 |
| Endereços e caminhos fixos restantes na API: `api/src/main.ts:6` e `api/src/services/attachment-service.ts:10` | F05 |
| Chamada de rede dentro de `web/src/pages/TicketDetailPage.tsx:90` | F05 |
| Trocar o `CLAUDE.md`, que proíbe mudar as portas | F07 |
| Reescrever o README, que descreve portas fixas | F09 |

## Architecture Impact

Componentes afetados: scripts da raiz, `docker-compose.yml`, configuração e CORS da API, e leitura do endereço da API no front.

```mermaid
graph TD
    subgraph A["copia-a"]
        FA["Front"] --> AA["API"]
        AA --> PA["Postgres"]
        WA["Worker"] --> PA
        AA --> UA[".balcao/uploads"]
    end
    subgraph B["copia-b"]
        FB["Front"] --> AB["API"]
        AB --> PB["Postgres"]
        WB["Worker"] --> PB
        AB --> UB[".balcao/uploads"]
    end
```

As duas cópias não dividem nada. Cada uma guarda o próprio estado em `.balcao/`, que o Git já ignora:

| Caminho | Conteúdo | Vida |
|---|---|---|
| `.balcao/ports.json` | Portas de `db`, `api` e `web` | Criado na subida, apagado por `--wipe` |
| `.balcao/uploads/` | Anexos | Preservado na derrubada, apagado por `--wipe` |
| `.balcao/processes.json` e `.balcao/logs/` | Registro e logs da F01 | Sem mudança |

**Sequência da subida.** As etapas são as da F01. Mudam só estes pontos:

1. Na etapa do banco, escolher a porta do `db`, subir o container e conferir que é ele quem atende.
2. Antes dos processos, escolher as portas de `api` e `web` juntas, porque cada um precisa do endereço do outro.
3. Se uma porta for tomada entre a escolha e o início, escolher outra e repetir a etapa.

## Technical Decisions

### Decisões em aberto do PRD

| ID | Chosen Approach | Motivo | Alternative Considered | Trade-off |
|---|---|---|---|---|
| DA-06 | Um Postgres por cópia, com container, volume, rede e porta próprios | Nada é compartilhado, então derrubar ou apagar uma cópia não alcança a outra. A F01 já sobe um container por projeto | Uma base por cópia num Postgres compartilhado: a derrubada teria de saber se há outra cópia usando o servidor | Um container a mais por cópia no ar |
| DA-07 | Buscar porta livre a partir de 4000, 5173 e 5432 e guardar em `.balcao/ports.json`. A cópia se reconhece por esse arquivo, pelo registro de processos da F01 e pelo projeto do Compose derivado do caminho | A primeira cópia mantém os endereços de hoje, e a subida repetida reencontra os dela | Guardar em `api/.env`, que a F01 prometeu não alterar; calcular pelo caminho, que pode colidir | Comandos manuais que leem `api/.env` continuam apontando para a porta 5432 |
| DA-08 | Variáveis definidas pela subida e lidas só em `config/`: `VITE_API_URL` em `web/src/config/` e `WEB_ORIGIN` em `api/src/config/` | Cumpre G5 e G11 nos pontos que a F02 toca, e o front já usa `VITE_API_URL` | Mudar só a API e deixar três leituras fora de `config/` no front; proxy do Vite, que prende o front ao servidor de desenvolvimento | Três arquivos do front mudam nesta feature |

### Decisões da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Pasta de anexos | `.balcao/uploads`, dentro da cópia | `/tmp/balcao/<cópia>/uploads`, que o sistema pode limpar enquanto o banco sobrevive | Remover a worktree apaga os anexos dela |
| `PORT`, `DATABASE_URL` e `UPLOAD_DIR` em `api/.env` | Os valores da cópia sempre valem. A subida avisa quando o arquivo traz valor diferente do exemplo | Respeitar o valor alterado, o que faria um `.env` copiado juntar duas cópias | Não há como fixar uma porta pela subida |
| Duas subidas que escolhem a mesma porta | Quem perde escolhe outra e tenta de novo, com limite | Trava na máquina, que pode ficar esquecida; parar com erro | Mais um caminho de código para testar |

## Component Overview

**Raiz e ambiente:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `scripts/lib/ports.mjs` | New | Portas da cópia | Ler e gravar `.balcao/ports.json`, manter a porta em uso pela cópia e escolher a próxima livre |
| `scripts/lib/ports.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `scripts/lib/copy-config.mjs` | Modified | Descrição da cópia | Montar endereços a partir das portas, derivar o projeto do Compose, definir a pasta de anexos e o ambiente dos processos, e listar as chaves ignoradas de `api/.env` |
| `scripts/lib/copy-config.test.mjs` | Modified | Testes | Ver `Testing Strategy` |
| `scripts/lib/commands.mjs` | Modified | Compose da cópia | Passar projeto e porta do banco em todo comando do Compose |
| `scripts/lib/database-server.mjs` | Modified | Identidade do Postgres | Tratar servidor diferente como porta tomada. A mensagem deixa de pedir a correção de `DATABASE_URL` |
| `scripts/lib/database-server.test.mjs` | Modified | Testes | Ver `Testing Strategy` |
| `scripts/lib/services.mjs` | Modified | Processos da cópia | Iniciar o front na porta dela e distinguir porta tomada das outras falhas |
| `scripts/lib/services.test.mjs` | Modified | Testes | Ver `Testing Strategy` |
| `scripts/lib/readiness.mjs` | Modified | Porta livre | Considerar ocupada também a porta que aceita conexão |
| `scripts/lib/readiness.test.mjs` | Modified | Testes | Ver `Testing Strategy` |
| `scripts/lib/attachments.mjs` | Removed | Limpeza seletiva de anexos | Perde a função: a pasta é só da cópia e sai junto com `.balcao/` |
| `scripts/lib/attachments.test.mjs` | Removed | Testes | Sai com o módulo |
| `scripts/up.mjs` | Modified | Subida | Encaixar a escolha das portas, o aviso sobre `api/.env` e as novas tentativas |
| `scripts/down.mjs` | Modified | Derrubada | Usar o projeto da cópia. `--wipe` apaga `.balcao/` inteira |
| `scripts/down.test.mjs` | Modified | Testes | Ver `Testing Strategy` |
| `docker-compose.yml` | Modified | Banco | Porta publicada vinda de `BALCAO_DB_PORT`, com 5432 como padrão |

**Backend:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `api/src/config/env.ts` | Modified | Configuração da API | Ler `WEB_ORIGIN`, com `http://localhost:5173` como padrão |
| `api/src/http/app.ts` | Modified | CORS | Usar a origem da configuração |

**Frontend:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `web/src/config/api-url.ts` | New | Endereço da API | Única leitura de `VITE_API_URL`, com `http://localhost:4000` como padrão |
| `web/src/api/client.ts` | Modified | Cliente da API | Usar o endereço de `config/` |
| `web/src/api/tickets.ts` | Modified | Envio de anexo | Usar o endereço de `config/` |
| `web/src/pages/TicketDetailPage.tsx` | Modified | Download de anexo | Usar o endereço de `config/` |

`web/vite.config.ts`, `api/.env.example`, dependências e lockfiles não mudam. Os padrões mantêm a subida manual do README funcionando.

### Detalhe dos componentes

**`ports.mjs`**
- Cada porta tem um ponto de partida: 4000 para `api`, 5173 para `web` e 5432 para `db`. A busca tenta as seguintes, uma a uma, dentro de um limite.
- A porta guardada é mantida quando o serviço dela está no ar por esta cópia ou quando ela está livre. Só nos outros casos a cópia troca de porta.
- Para o banco no ar, vale a porta que o Docker informa para o container, e não a do arquivo.
- As três portas de uma cópia são sempre diferentes entre si.
- Arquivo ausente ou ilegível equivale a uma primeira subida.

**`copy-config.mjs`**
- O projeto do Compose é `balcao-` mais um trecho do hash do caminho real da raiz. O mesmo caminho dá sempre o mesmo projeto, e pastas de mesmo nome em lugares diferentes dão projetos diferentes.
- `DATABASE_URL` é montada com usuário, senha e base de `api/.env.example` e a porta da cópia.
- A subida define `PORT`, `DATABASE_URL`, `UPLOAD_DIR` e `WEB_ORIGIN` para a API e o worker, e `VITE_API_URL` para o front. As demais chaves de `api/.env` seguem a regra da F01.
- A derrubada precisa funcionar sem `.balcao/ports.json` e com `api/.env` inválido.

**`commands.mjs`**
- O projeto vai como opção do comando. Assim, `COMPOSE_PROJECT_NAME` e `BALCAO_DB_PORT` soltas no terminal não mudam a cópia.

**`services.mjs`**
- O Vite recebe a porta como argumento, que prevalece sobre a de `web/vite.config.ts`. `strictPort` continua valendo, então ele falha em vez de mudar de porta em silêncio.
- A porta tomada é reconhecida pelo log do processo, sem esperar o tempo limite: sob o `tsx watch`, a API morre e o processo que observa continua vivo.
- Trocar a porta de um serviço muda a configuração do outro, e a impressão digital da F01 já faz os dois reiniciarem.

**`readiness.mjs`**
- Escutar na porta não basta como teste: no Docker Desktop com WSL, o Docker não acusou conflito quando outro Postgres já atendia na 5432. Uma porta que aceita conexão conta como ocupada.

**`database-server.mjs`**
- A conferência de identidade da F01 continua antes de qualquer migração. Se quem atende não é o container da cópia, a porta foi tomada, e nenhum banco é alterado.

## Business Rules

- Duas cópias no ar nunca informam a mesma porta, o mesmo banco ou a mesma pasta de anexos.
- A saída da subida mantém os rótulos da F01: `API`, `Front`, `Banco` e `Anexos`.
- Repetir a subida com a cópia no ar mantém os endereços.
- Uma cópia que estava fora do ar pode voltar com portas diferentes, se as dela foram ocupadas. Banco e anexos continuam os mesmos.
- Nenhuma subida ou derrubada encerra processo, container ou volume de outra cópia.
- `npm run down` preserva banco, anexos e portas guardadas. `npm run down -- --wipe` apaga os três, só da cópia em que roda.
- O aviso sobre `api/.env` cita as chaves, nunca os valores, porque `DATABASE_URL` tem senha.

## UX Flows

1. Com a `copia-a` no ar, a pessoa roda `git worktree add ../copia-b` e, dentro dela, `npm run up`.
2. A saída da `copia-b` mostra endereços, banco e pasta próprios.
3. Cada front abre no endereço informado e mostra só os chamados da própria cópia.
4. `npm run down` na `copia-b` a encerra. A `copia-a` continua no ar.
5. `npm run up` na `copia-b` a traz de volta, com os dados dela.

## Error Handling

**Casos do PRD:**

| Caso | Comportamento |
|---|---|
| Endereços de uma cópia já ocupados por outra | A segunda cópia sobe com portas diferentes, e a primeira não é encerrada |
| Derrubada com outra cópia no ar | Só o que a cópia derrubada iniciou é encerrado |

**Casos da entrevista e premissas técnicas:**

| Caso | Comportamento |
|---|---|
| Porta ocupada por programa de fora | A cópia usa outra porta. Substitui a parada com erro da F01 |
| Porta tomada entre a escolha e o início | Nova escolha, até três tentativas por subida. Esgotadas, sair com erro que diz o serviço e a porta |
| Nenhuma porta livre no limite da busca | Sair com erro que diz o serviço e a faixa tentada |
| `PORT`, `DATABASE_URL`, `UPLOAD_DIR` ou `WEB_ORIGIN` próprios em `api/.env` | Avisar que foram ignorados e seguir |
| Falha do Compose sem relação com a porta | Parar com o erro, sem novas tentativas |

## Assumptions

- **PT-01** A busca cobre 100 portas a partir de cada ponto de partida, e a subida tenta no máximo três vezes.
- **PT-02** Os nomes `WEB_ORIGIN` e `BALCAO_DB_PORT` e o arquivo `ports.json` são escolhas locais. Trocá-los não afeta o contrato.
- **PT-03** Mover a pasta da cópia muda o projeto do Compose: ela sobe com um banco novo, e o volume antigo fica no Docker.
- **PT-04** Remover a worktree sem `npm run down -- --wipe` deixa container ou volume para trás.
- **PT-05** Uma cópia que subiu com os scripts da F01 precisa ser derrubada antes de receber esta mudança. O banco e os anexos antigos, de desenvolvimento, não são migrados.
- **PT-06** Os testes de integração leem `DATABASE_URL_TEST` em `api/.env`, que aponta para a porta 5432. Numa cópia que usa outra porta, é preciso informar a variável no terminal. Nenhum critério do PRD os cobra.
- **PT-07** O navegador separa a sessão por endereço, porta incluída. Por isso, entrar em uma cópia não abre sessão na outra.
- **PT-08** Apagar `.balcao/` à mão com a cópia no ar faz a subida perder o registro dos processos, como já acontecia na F01.
- **PT-09** Duas subidas simultâneas da **mesma** cópia continuam sem tratamento, como na F01.

**Verificado nesta investigação:** os endereços citados, por leitura e busca no código. Os 50 testes dos scripts e os 33 testes unitários da API passam na `main` atual.

**Não verificado:** duas cópias no ar ao mesmo tempo; se a porta publicada por outro container aparece como ocupada no Docker Desktop, no Docker Engine nativo e no macOS; o texto exato que o log traz quando a porta está tomada.

## Testing Strategy

Os testes dos scripts continuam em `node --test` e rodam com `npm test` na raiz. Nenhum deles sobe container: o Docker é trocado por um executável de teste, como já faz `scripts/down.test.mjs`.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `scripts/lib/ports.test.mjs` | Integration | Escolha e registro com portas reais | Manter, trocar, esgotar |
| `scripts/lib/copy-config.test.mjs` | Unit | Configuração da cópia | Identidade, endereços e chaves ignoradas |
| `scripts/lib/readiness.test.mjs` | Integration | Porta livre | Escuta e conexão |
| `scripts/lib/services.test.mjs` | Integration | Porta tomada | Distinguir das outras falhas |
| `scripts/lib/database-server.test.mjs` | Unit | Servidor diferente | Reconhecer como porta tomada |
| `scripts/down.test.mjs` | Integration | Derrubada | Projeto da cópia e `--wipe` |

**`ports.test.mjs`**

| Test Function | Description | Assertions |
|---|---|---|
| `usa o ponto de partida quando está livre` | Nenhum arquivo, porta livre | A primeira porta da faixa |
| `pula a porta ocupada sem encerrar quem está nela` | Servidor de teste na porta | A porta seguinte; o servidor continua atendendo |
| `mantém a porta guardada quando está livre` | Arquivo com outra porta da faixa | A porta guardada |
| `mantém a porta em uso pela própria cópia` | Porta ocupada pelo serviço da cópia | A porta guardada |
| `troca a porta guardada que outro programa ocupou` | Arquivo com porta ocupada | Porta nova, gravada no arquivo |
| `trata arquivo ilegível como primeira subida` | Conteúdo inválido | Portas escolhidas sem erro |
| `informa a faixa quando nenhuma porta está livre` | Faixa curta e ocupada | Erro com serviço e faixa |

**`copy-config.test.mjs`**

| Test Function | Description | Assertions |
|---|---|---|
| `deriva o mesmo projeto para o mesmo caminho` | Duas leituras da mesma raiz | Projetos iguais |
| `separa pastas de mesmo nome` | Duas raízes com o mesmo nome final | Projetos diferentes |
| `monta os endereços com as portas da cópia` | Portas diferentes das iniciais | `API`, `Front` e `Banco` com as portas dadas |
| `liga front e API da mesma cópia` | Portas diferentes das iniciais | `VITE_API_URL` e `WEB_ORIGIN` coerentes |
| `guarda os anexos dentro da cópia` | Raiz qualquer | Pasta dentro da raiz |
| `ignora os valores de isolamento do .env` | `.env` com valores próprios | Valem os da cópia |
| `lista as chaves ignoradas sem os valores` | `.env` com senha | Só nomes de chaves |

Os testes da F01 que fixam `PORT`, `DATABASE_URL` ou `UPLOAD_DIR` a partir de `api/.env` descrevem a regra que esta feature substitui, e são trocados pelos acima. Os das demais chaves ficam.

**Demais arquivos**

| Test Function | File | Assertions |
|---|---|---|
| `considera ocupada a porta que aceita conexão` | `readiness.test.mjs` | Porta não está livre |
| `reconhece a porta tomada pelo log, sem esperar o tempo limite` | `services.test.mjs` | Falha identificada como porta tomada |
| `não confunde outra falha com porta tomada` | `services.test.mjs` | Falha comum, com o fim do log |
| `trata outro servidor como porta tomada` | `database-server.test.mjs` | Falha identificada, sem credencial na mensagem |
| `usa o projeto da cópia mesmo com outro no terminal` | `down.test.mjs` | Comando do Docker com o projeto da cópia |
| `apaga tudo da cópia com --wipe` | `down.test.mjs` | `.balcao/` ausente |
| `encerra sem ports.json e com .env inválido` | `down.test.mjs` | Código 0 |

**Cenários no ambiente real:** duas worktrees no ar, navegador nos dois fronts, derrubada e volta de uma delas, duas subidas ao mesmo tempo, e a suíte caixa-preta do repositório base contra cada API. A subida manual do README também precisa continuar funcionando.

## PRD Traceability

| PRD block | Destino |
|---|---|
| Consumes | `Scope` (Entrada) |
| Provides | `Scope` (Saída) e `Technical Decisions` |
| Capabilities | `Technical Decisions`, `Component Overview` e `Business Rules` |
| Experience | `UX Flows` |
| Error Handling | `Error Handling` |
| DA-06 a DA-08 | `Technical Decisions` |
