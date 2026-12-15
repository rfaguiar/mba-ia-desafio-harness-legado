# Implementation Plan: Regras próprias G11 a G14

**Prerequisites:**
- F03 e F04 na `main`: `npm run gates` passa em G1 a G10
- Linux ou macOS (no Windows, WSL), Docker, Git e Node.js LTS a partir da 22.13
- Cópia no ar com `npm run up`, que também instala as dependências dos gates
- Nenhuma chave de IA

Cada fase vira um commit e termina com o Balcão funcionando. O código é corrigido antes de as regras entrarem, então `npm run gates` passa ao fim de **toda** fase, com as regras que existem até ali.

### Stage 1: Banco e rede no lugar certo

**1. Worker sem conexão própria** - Fazer o worker buscar e atualizar os chamados pelo repositório de chamados, com a mesma consulta e as mesmas mensagens de hoje.

**2. Download pelo acesso à API do front** - Levar o download do anexo para o módulo de chamados de `web/src/api/` e fazer a página de detalhe usá-lo, com a mesma mensagem de erro e o mesmo nome de arquivo.

**Estado ao fim:** `npm run gates` passa em G1 a G10. Um chamado aberto é triado, e o anexo de um chamado é baixado pelo front.

### Stage 2: Endereços só em config

**3. Endereços dos testes** - Reunir em `api/src/config/` os endereços que os testes da API e o servidor de teste usam, e fazer cada um ler de lá.

**4. Mensagem de subida da API** - Tirar o endereço da mensagem que a API escreve ao subir, mantendo o texto que a subida espera.

**Estado ao fim:** `npm run gates` passa em G1 a G10, e `npm run up` sobe a cópia e informa os endereços. Fora de `config/`, nenhum arquivo de `api/src/` ou `web/src/` cita `localhost`, `127.0.0.1` ou `/tmp`.

### Stage 3: Regras de import próprias

**5. Tabela de regras** - Acrescentar G12, G13 e G14 à tabela, com texto e motivação, e fazer o comando aceitar uma regra verificada por mais de uma ferramenta.

**6. G12 e G14** - Acrescentar às regras de dependência o Prisma fora de `repositories/` e o domínio que importa algo de fora dele, nas formas listadas na spec.

**7. G13** - Criar a regra de lint que reconhece `fetch` e `XMLHttpRequest` globais fora de `web/src/api/`, e acrescentar `axios` às regras de dependência.

**Estado ao fim:** `npm run gates` passa em G1 a G10, G12, G13 e G14. Uma violação plantada de cada uma aparece na lista.

### Stage 4: Endereço escrito à mão

**8. G11** - Acrescentar a G11 à tabela, com texto e motivação, e criar a verificação que lê cada arquivo das duas partes fora de `config/` e acusa `localhost`, `127.0.0.1` e caminho em `/tmp`, inclusive no texto montado no próprio arquivo.

**Estado ao fim:** `npm run gates` verifica G1 a G14 e passa. O `kit-gates/` continua com todas as violações `barrada`.

### Stage 5: Exemplos e motivação

**9. Exemplos de violação** - Criar em `gates/exemplos/` um exemplo por regra própria, no formato do `kit-gates/`, cada um com o arquivo que dispara só a regra dele e a G10 do arquivo novo.

**10. Comando dos exemplos** - Criar `npm run gates:exemplos`, que aplica cada exemplo, roda os gates, confere a linha, desfaz e resume.

**11. Documentação das regras** - Escrever em `gates/exemplos/README.md` a regra, a motivação, a ferramenta e o modo de aplicar e desfazer cada exemplo.

**Estado ao fim:** `npm run gates` passa sem nenhum exemplo aplicado, e `npm run gates:exemplos` mostra os quatro como `barrada`. Todos os itens do `contract.md` podem ser exercitados.
