# Implementation Plan: README e entrega

**Prerequisites:**
- F01 a F08 integradas na `main`. `npm run up`, `npm run gates`, `npm run gates:exemplos`, `docs/incidentes.md` e os quatro exemplos de `gates/exemplos/` estão no lugar.
- Uma cópia no ar, subida com `npm run up`, para executar os comandos que o README cita.
- Node.js 22.13 ou mais novo, Docker e Git. Nenhuma dependência nova.

### Stage 1: README para humanos

O README novo substitui o atual por inteiro. O Balcão não muda, e os gates continuam passando, porque o README fica fora de `api/` e `web/`. Ao fim da fase, cada comando de "Como rodar" e de "Gates" roda como está escrito.

**1. Introdução e Como rodar** - Trocar todo o conteúdo do `README.md` pela introdução e pela parte "Como rodar", com pré-requisitos, subida, o que a subida informa, derrubada, gates, hook, IA e testes, como descreve a spec. Nenhuma instrução da subida manual permanece.

**2. Contas da seed** - Escrever a tabela das três contas, com papel, e-mail e senha iguais aos da seed.

**3. Gates e exemplos** - Escrever as tabelas G1 a G10 e G11 a G14, com o texto e a motivação de `gates/lib/rules.mjs` e a ferramenta de cada regra. Escrever também o bloco que aplica e desfaz o exemplo de cada regra própria e o comando que confere os quatro, tirados dos `manifesto` e de `gates/exemplos/README.md`.

### Stage 2: Decisões e registro

Ao fim da fase, o README tem as cinco partes, e cada caminho que ele cita abre.

**4. Decisões exigidas** - Escrever as três decisões que o PRD pede, cada uma com o motivo e os caminhos em que vive: isolamento das cópias (F02), correção das violações do legado (F04) e documentação para agentes (F07). As specs dessas features são a fonte.

**5. Outras decisões** - Acrescentar a lista curta das decisões de F01, F03, F05, F06 e F08, uma linha por feature, cada uma com o caminho em que a decisão vive.

**6. Registro de incidentes** - Escrever a parte final, com o link para `docs/incidentes.md` e o jeito de conferir uma entrada.

### Stage 3: Conferência automática

Ao fim da fase, `npm test` confere o README contra o repositório e passa.

**7. Leitura do README** - Criar o módulo de `scripts/lib/` que acha as partes, os comandos dos blocos de código, os exemplos, as contas e o link, reaproveitando as funções do índice de agentes. Os casos que ele acusa estão na spec.

**8. Testes do README** - Criar os testes com textos de exemplo e com o `README.md` real, rodados por `npm test`. Corrigir no README o que eles acusarem.
