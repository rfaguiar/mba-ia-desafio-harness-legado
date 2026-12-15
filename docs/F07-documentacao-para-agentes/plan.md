# Implementation Plan: Documentação para agentes

**Prerequisites:**
- F01, F03 e F05 na `main`: `npm run up` sobe a cópia, `npm run gates` passa e `gates/exemplos/README.md` existe
- Linux ou macOS (no Windows, WSL), Docker, Git e Node.js LTS a partir da 22.13
- Claude Code instalado, para abrir a sessão nova da última fase

Cada fase vira um commit. Ao fim de cada uma, o Balcão funciona, `npm run gates` passa e `npm test` passa. Nenhuma fase muda `api/`, `web/`, `blackbox/`, `kit-gates/` nem o código de `gates/`. O `CLAUDE.md` só muda na última fase, quando tudo o que ele vai indicar já existe.

### Stage 1: Guias corrigidos

**1. Guia de processo** - Criar `docs/agent-guides/processo.md` com as fontes de verdade, a precedência, as regras sempre ativas e as skills, que hoje estão no fim do `CLAUDE.md`. Aplicar as correções da tabela de conflitos da spec e registrar que só uma sessão nova lê a versão nova do arquivo de instruções.

**2. Correção dos guias** - Corrigir em `implementation.md`, `git-review-evaluation.md` e `parallelism.md` os conflitos listados na spec. A seção de comandos do guia de implementação passa a apontar para o índice.

**Estado ao fim:** nenhum guia cita `infra`, Next.js nem `master`, e o modo fake da IA está ressalvado na proibição de mock. O `CLAUDE.md` ainda é o antigo.

### Stage 2: Documento de regras

**3. Regras e ferramentas** - Criar `gates/README.md` com G1 a G14, o texto de cada regra igual ao da tabela do comando, a ferramenta de cada uma e o caminho dos exemplos de G11 a G14, junto com o comando, a escolha de regras por argumento e o formato da lista.

**Estado ao fim:** cada ID de `gates/lib/rules.mjs` aparece em `gates/README.md` com o mesmo texto.

### Stage 3: Índice e conferência

**4. Conferência do índice** - Criar o módulo e o teste em `scripts/lib/` que contam as linhas e conferem caminhos, comandos e placeholders do índice, e a concordância de `gates/README.md` com a tabela de regras. A conferência do `CLAUDE.md` entra na fase 6, junto com a troca.

**5. AGENTS.md** - Escrever o índice na raiz, com os comandos, as contas da seed, as regras de camada por pasta e a tabela de detalhe descritos na spec, em até 60 linhas.

**Estado ao fim:** `npm test` passa com o índice real, e `wc -l AGENTS.md` dá no máximo 60. Cada comando da tabela foi executado com a cópia no ar e terminou bem.

### Stage 4: Troca do CLAUDE.md

**6. CLAUDE.md** - Trocar todo o conteúdo do `CLAUDE.md` pela frase que indica o `AGENTS.md` e pela importação dele, e acrescentar à conferência o caso do `CLAUDE.md`.

**Estado ao fim:** `npm test` passa com a conferência do `CLAUDE.md`. Uma sessão nova do Claude Code, aberta na raiz, responde com os comandos do `AGENTS.md`. Todos os itens do `contract.md` podem ser exercitados.
