# Spec: Subida e derrubada de uma cópia

Complexidade: `medium`. A feature cria dois comandos e muda a seed. Ela não mexe na API HTTP nem no schema do banco, por isso as seções `API Contracts` e `Data Model` foram omitidas.

## Technical Overview

**What:** dois comandos na raiz do repositório. `npm run up` prepara a cópia (dependências, `.env`, banco, migrações e seed) e deixa API, worker e front no ar em segundo plano. `npm run down` encerra o que essa subida iniciou. Os dois são scripts Node sem dependências, então funcionam antes de qualquer instalação.

**Why:** hoje a subida são seis passos em três terminais (`README.md:16-52`), os scripts da API exigem um `api/.env` que não vem no clone (`api/package.json:9-12`), e a seed só usa `create` sobre um e-mail único (`api/prisma/seed.ts:7`, `api/prisma/schema.prisma:19`), o que impede repeti-la.

**Scope**

**Included:**
- Comando de subida, comando de derrubada e a saída com endereço da API, endereço do front, banco e pasta de anexos.
- Instalação das dependências de `api/` e `web/`, criação do `api/.env`, banco em container, migrações e seed.
- Seed repetível, com as três contas inalteradas.
- Registro dos processos da cópia, para repetir a subida e derrubar só o que ela iniciou.
- Recarga automática do worker, como já acontece na API e no front.

**Fica para outra feature:**

| O quê | Feature |
|---|---|
| Portas, banco e pasta de anexos por cópia; front e API da mesma cópia se encontrando (inclui a origem fixa do CORS em `api/src/http/app.ts:12` e a porta fixa em `web/vite.config.ts:7`) | F02 |
| Comando de gates e suas ferramentas | F03 |
| Corrigir o código do legado, inclusive as leituras de variável de ambiente fora de `config/` | F04 |
| Ativar o hook do Git durante a subida | F06 |
| Trocar o `CLAUDE.md`, que ensina a subida manual e proíbe repetir a seed | F07 |
| Reescrever o README, que hoje descreve a subida manual e a seed que falha na segunda vez | F09 |

Enquanto a F02 não existe, a cópia usa os valores atuais: portas 4000, 5173 e 5432, base `balcao` e pasta `/tmp/balcao/uploads`. Só uma cópia pode ficar no ar por vez.

**Pontos de encaixe, sem decidir pelas outras features:**
- **F02** altera um módulo só, `scripts/lib/copy-config.mjs`. Todos os endereços, o banco, a pasta de anexos e o ambiente dos processos saem dele. O `docker-compose.yml`, o CORS e a configuração do Vite também continuam com valores fixos até lá.
- **F06** acrescenta uma etapa à sequência de `scripts/up.mjs`.

## Architecture Impact

Componentes afetados: raiz do repositório (comandos novos), `docker-compose.yml`, seed e script do worker em `api/`. O código em `api/src/` e `web/src/` não muda.

```mermaid
graph TD
    U["npm run up"] --> C["copy-config.mjs"]
    U --> D["dependencies.mjs: npm ci e prisma generate"]
    D --> B["docker compose: Postgres com healthcheck"]
    B --> M["prisma migrate deploy e seed"]
    M --> P["processes.mjs"]
    P --> A["API (tsx watch)"]
    P --> W["Worker (tsx watch)"]
    P --> F["Front (Vite)"]
    P --> R[".balcao/processes.json e logs"]
    A --> S["Saída: API, Front, Banco, Anexos"]
    W --> S
    F --> S
    X["npm run down"] --> R
    X --> B
```

**Sequência da subida.** Cada etapa só começa quando a anterior termina bem:

1. Conferir sistema operacional, versão do Node e Docker.
2. Criar `api/.env` a partir de `api/.env.example`, se faltar, e montar a configuração da cópia.
3. Instalar dependências e gerar o cliente do Prisma, se preciso.
4. Subir o Postgres e esperar o healthcheck.
5. Aplicar as migrações e rodar a seed.
6. Iniciar API, worker e front que ainda não estejam no ar.
7. Esperar os três ficarem prontos e imprimir os dados da cópia.

## Technical Decisions

### Decisões em aberto do PRD

| ID | Chosen Approach | Motivo | Alternative Considered | Trade-off |
|---|---|---|---|---|
| DA-01 | `npm run up` e `npm run down`, em um `package.json` novo na raiz, sem dependências, que chama scripts Node | Escolha do responsável pelo projeto. Rodam antes de instalar qualquer coisa, iguais em Linux e macOS, e combinam com os nomes de script que já existem | `npm run subir` e `npm run derrubar`; scripts de shell | Nomes em inglês numa documentação em português. `npm up`, sem o `run`, é outro comando do npm (`npm update`), e a documentação deve sempre citar a forma completa |
| DA-02 | Só o Postgres em container. API, worker e front são processos da máquina, em segundo plano, registrados em `.balcao/` | Os gates (F03) precisam das mesmas dependências na máquina, então nada é instalado duas vezes. A derrubada encerra o que está no registro | Tudo em containers | O controle de processos é código nosso. Ele depende de grupos de processos, que existem em Linux e macOS |
| DA-03 | A seed cria só o que falta. Contas são reconhecidas pelo e-mail; chamados e respostas têm identificadores fixos | Repetir não duplica nem desfaz trabalho em andamento, e uma seed interrompida se completa | Detectar as contas e pular tudo; recriar o banco a cada subida | Um registro da seed apagado de propósito volta na subida seguinte |
| DA-04 | `npm run down` preserva banco e anexos. `npm run down -- --wipe` também apaga os dois | Derrubar nunca perde trabalho por engano, e há um caminho para começar do zero | Sempre preservar; sempre apagar | Volumes de cópias abandonadas ficam no disco até alguém usar a opção |
| DA-05 | `npm ci` em `api/` e `web/`, só quando `node_modules` falta ou o lockfile mudou desde a última instalação | Nunca reescreve o lockfile, e repetir a subida não apaga `node_modules` de uma cópia no ar | `npm ci` sempre; `npm install` | É preciso guardar uma marca da última instalação |

### Decisão da entrevista

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Como os processos pegam uma alteração no código | Os três recarregam sozinhos. O worker passa a rodar em modo watch, como a API já roda (`api/package.json:9`, `:11`) | Manter o worker sem recarga; nenhum recarregar | Cada processo do `tsx` tem um pai que observa e um filho que executa, e a derrubada precisa encerrar os dois |

## Component Overview

**Raiz e ambiente:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `package.json` | New | Porta de entrada dos comandos | Scripts `up`, `down` e `test` (testes dos scripts com `node --test`). Privado, sem dependências |
| `scripts/up.mjs` | New | Subida | Executa a sequência de sete etapas, imprime o progresso e os dados da cópia, sai com código diferente de zero quando uma etapa falha |
| `scripts/down.mjs` | New | Derrubada | Encerra front, worker e API registrados, depois o container. Trata `--wipe` |
| `scripts/lib/copy-config.mjs` | New | Descrição da cópia | Raiz da cópia, endereços, banco, pasta de anexos, pasta de estado e ambiente de cada processo. Cria e lê `api/.env` |
| `scripts/lib/dependencies.mjs` | New | Dependências | Decide se `npm ci` e `prisma generate` são necessários, executa e grava a marca |
| `scripts/lib/processes.mjs` | New | Processos da cópia | Inicia em segundo plano, registra, reconhece e encerra processos |
| `scripts/lib/readiness.mjs` | New | Prontidão | Espera endereço responder ou linha aparecer no log, com limite de tempo, e confere se uma porta está livre |
| `scripts/lib/copy-config.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `scripts/lib/dependencies.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `scripts/lib/processes.test.mjs` | New | Testes | Ver `Testing Strategy` |
| `docker-compose.yml` | Modified | Banco | Healthcheck do Postgres. Porta, usuário, base e volume não mudam |
| `.gitignore` | Modified | Estado local | Ignorar `.balcao` |

**Backend:**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `api/prisma/seed.ts` | Modified | Seed repetível | Criar só as contas, os chamados e as respostas que faltam |
| `api/package.json` | Modified | Script `worker` | Passar a usar `tsx watch`. Dependências e lockfile não mudam |

Nenhum arquivo é removido. Em tempo de execução surgem, sem entrar no Git: `api/.env`, `.balcao/processes.json`, `.balcao/logs/` e uma marca dentro de cada `node_modules`.

### Detalhe dos componentes

**`copy-config.mjs`**
- `api/.env` é criado só quando falta. Um arquivo existente nunca é alterado. Chave ausente nele usa o valor de `api/.env.example`.
- Os scripts da API usam `--env-file`, que não substitui variáveis já definidas no terminal. Por isso a subida passa a cada processo, de forma explícita, os valores da cópia. Um `PORT` ou `AI_MODE` solto no terminal não muda a cópia, e a saída descreve o que está no ar.
- O front recebe `VITE_API_URL` com o endereço da API da cópia, variável que ele já lê (`web/src/api/client.ts:1`).

**`dependencies.mjs`**
- A marca fica em `node_modules` de cada pasta e guarda o hash do lockfile e a plataforma. Em `api/`, guarda também o hash do `schema.prisma`. Apagar `node_modules` apaga a marca, e ela só é gravada depois de a instalação terminar bem.
- `npm ci` inclui dependências de desenvolvimento mesmo com `NODE_ENV=production` no terminal, porque `tsx`, `prisma` e `vite` são de desenvolvimento.
- `prisma generate` roda de forma explícita depois da instalação ou quando o schema muda, sem depender de scripts de instalação dos pacotes.
- Se for preciso reinstalar com a cópia no ar, os processos dela são encerrados antes e voltam na etapa 6.

**`processes.mjs`**
- Cada processo é iniciado pelo executável local da própria cópia, em um grupo próprio, com a saída em `.balcao/logs/`. Ele entra no registro assim que nasce, antes da espera, para que uma subida interrompida possa ser derrubada.
- O registro guarda nome, identificador do grupo e uma impressão digital da configuração usada.
- Um processo só é reconhecido como da cópia se pertence ao grupo registrado **e** a linha de comando contém o caminho da cópia. Isso evita encerrar outro programa que herdou o número e encontra filhos cujo pai já morreu.
- Encerrar é pedir o término ao grupo, esperar e, se ele não sair, forçar. Vale só para grupos reconhecidos.

**`seed.ts`**
- Contas: procurar pelo e-mail e criar quando faltar, com os mesmos nome, papel e senha de hoje.
- Chamados: procurar pelo identificador fixo. Quando não achar, procurar pelo cliente da seed e pelo título, para reconhecer um banco semeado pela versão antiga. Só criar se os dois falharem.
- Chamado e respostas são criados juntos, numa só operação. Um chamado encontrado não é alterado.

**`docker-compose.yml`**
- O healthcheck consulta o Postgres por TCP dentro do container. Na primeira inicialização, a imagem sobe um servidor temporário que só atende por socket, e uma consulta por socket daria o banco como pronto cedo demais.

## Business Rules

- Uma linha por dado na saída, sempre com estes rótulos: `API`, `Front`, `Banco` e `Anexos`. `Banco` traz máquina, porta e nome da base, sem usuário e senha.
- A saída só traz os quatro dados quando tudo está pronto: a API responde em `/api/health`, o front responde no endereço informado e o worker registrou no log que iniciou.
- Repetir a subida mantém o processo que está vivo, pronto e com a mesma configuração. O que faltar ou tiver configuração diferente é iniciado de novo.
- A subida nunca encerra um processo que não esteja no registro da cópia.
- `npm run down` remove container e rede do banco e mantém o volume. `--wipe` remove também o volume, os anexos e a pasta `.balcao`.
- `--wipe` apaga da pasta de anexos só arquivos com o formato de nome que a API grava (`api/src/services/attachment-service.ts:37`) e remove a pasta se ela ficar vazia. Um `UPLOAD_DIR` apontado para o lugar errado não causa perda de outros arquivos.

## UX Flows

1. Num clone limpo, `npm run up` mostra cada etapa e termina com os quatro dados da cópia. O terminal fica livre.
2. A pessoa abre o front no endereço informado e entra com uma conta da seed.
3. Rodar `npm run up` de novo termina sem erro, com os mesmos dados.
4. `npm run down` encerra tudo. `npm run down -- --wipe` encerra tudo e apaga os dados.

## Error Handling

**Casos do PRD:**

| Caso | Comportamento |
|---|---|
| Cópia já no ar | Os processos prontos são mantidos, e a subida termina sem erro |
| Seed já carregada | Nada é criado, e a subida termina sem erro |
| Nenhuma chave de IA configurada | `AI_MODE=fake` vem de `api/.env.example`; a subida termina sem erro, e a triagem funciona |

**Premissas técnicas, sem origem no PRD:**

| Caso | Comportamento |
|---|---|
| Windows fora do WSL, Node abaixo de 22.12 ou Docker indisponível | Parar na primeira etapa e dizer o que falta |
| Porta da API ou do front ocupada por processo de fora da cópia | Parar, dizer a porta e não encerrar ninguém. A conferência é feita antes de iniciar, porque outra API no mesmo endereço também responderia ao teste de prontidão. A F02 substitui este caso por portas próprias |
| Processo não fica pronto no tempo limite | Sair com erro e mostrar o caminho e o fim do log. O que já subiu continua registrado, e `npm run down` encerra |
| Derrubada sem nada no ar | Terminar sem erro |
| Derrubada com um processo que já morreu | Seguir com os demais e limpar o registro |

## Assumptions

Escolhas locais, que podem mudar sem afetar o contrato:

- **PT-01** Node 22.12 é o mínimo, porque é o que `vite` e `vitest` exigem nos lockfiles. Toda versão LTS atual atende.
- **PT-02** A subida não instala as dependências de `blackbox/`. A suíte que vale é a do repositório base.
- **PT-03** O tempo limite de prontidão é de 60 segundos por processo. Antes de forçar o término, a derrubada espera 10 segundos.
- **PT-04** A prontidão do worker usa a linha que ele já imprime ao iniciar (`api/src/jobs/triage-worker.ts:41`). Quem mudar esse texto na F04 ajusta `scripts/lib/readiness.mjs` ou quem o chama.
- **PT-05** A saída do `tsx watch` não limpa a tela, para preservar o log.
- **PT-06** O comando `ps` está disponível, como é padrão em Linux e macOS.
- **PT-07** O nome da opção que apaga os dados é `--wipe`, em inglês, como `up` e `down`.
- **PT-08** Duas subidas simultâneas da mesma cópia não são tratadas.
- **PT-09** Até a F02, `/tmp/balcao/uploads` é a mesma pasta para qualquer cópia, então `--wipe` apaga os anexos de todas. O sistema também pode limpar `/tmp` ao reiniciar (`README.md:99`), e a preservação da DA-04 vale até esse ponto.
- **PT-10** Estado da seed: continua em `api/prisma/seed.ts`, que é a convenção do projeto para dados iniciais.

**Verificado:** em um container Node 22.24 com npm 10.9, `npm ci` em `api/` não mudou o lockfile, e `npm test` passou com 33 testes. Os três lockfiles correspondem aos `package.json`.

**Não verificado:** `npm ci` em `web/`, migrações, seed, a falha da seed na segunda execução, a subida de API, worker e front e o comportamento em macOS.

## Testing Strategy

Os testes dos scripts usam o executor do próprio Node (`node --test`), porque a raiz não tem dependências. Rodam com `npm test` na raiz.

| Test File | Test Type | Target | Coverage Goal |
|---|---|---|---|
| `scripts/lib/copy-config.test.mjs` | Unit | Configuração da cópia | Todas as regras de precedência |
| `scripts/lib/dependencies.test.mjs` | Unit | Decisão de instalar | Todos os motivos para instalar ou pular |
| `scripts/lib/processes.test.mjs` | Integration | Processos reais de curta duração | Reconhecer, encerrar e não tocar no que é de fora |

**`copy-config.test.mjs`**

| Test Function | Description | Assertions |
|---|---|---|
| `cria o .env quando falta` | Pasta temporária só com o exemplo | Arquivo criado com o mesmo conteúdo |
| `não altera um .env existente` | Arquivo com valor próprio | Conteúdo intacto |
| `usa o exemplo para chave ausente` | `.env` incompleto | Valor do exemplo |
| `ignora variável solta no terminal` | `PORT` e `AI_MODE` definidos no ambiente | Valem os da cópia |
| `informa o banco sem credenciais` | URL com usuário e senha | Saída só com máquina, porta e base |

**`dependencies.test.mjs`**

| Test Function | Description | Assertions |
|---|---|---|
| `instala quando node_modules falta` | Pasta sem instalação | Instalação necessária |
| `pula quando a marca confere` | Marca com o hash atual | Nada a fazer |
| `instala quando o lockfile muda` | Lockfile alterado depois da marca | Instalação necessária |
| `gera o cliente quando o schema muda` | Só o schema alterado | Geração necessária, sem reinstalar |
| `não grava marca quando a instalação falha` | Comando que sai com erro | Marca ausente |

**`processes.test.mjs`**

| Test Function | Description | Assertions |
|---|---|---|
| `reconhece o processo que iniciou` | Processo vivo no registro | Reconhecido |
| `encerra o grupo inteiro` | Pai com filho | Os dois terminam |
| `encerra filho cujo pai já morreu` | Pai encerrado por fora | O filho termina |
| `não encerra processo de fora da cópia` | Registro aponta para grupo alheio | O processo alheio continua vivo |
| `ignora registro de processo morto` | Identificador sem processo | Termina sem erro |

**Cenários no ambiente real** (banco, seed, comandos e front): subir de um clone limpo, repetir, derrubar, apagar e entrar pelo navegador com cada conta. Rodar também a suíte `blackbox/` contra a cópia no ar, para confirmar que a seed nova e o worker em modo watch não mudaram nenhuma resposta.

## PRD Traceability

| PRD block | Destino |
|---|---|
| Provides | `Scope`, `Business Rules` e `Component Overview` |
| Capabilities | `Technical Decisions`, `Component Overview` e `Business Rules` |
| Experience | `UX Flows` |
| Error Handling | `Error Handling` |
| DA-01 a DA-05 | `Technical Decisions` |
