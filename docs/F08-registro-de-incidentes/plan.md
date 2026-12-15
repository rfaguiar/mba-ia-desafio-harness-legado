# Implementation Plan: Registro de incidentes

**Prerequisites:**
- F06 e F07 na `main`: `.githooks/pre-commit` existe, o `CLAUDE.md` indica o `AGENTS.md`, e `npm test` passa
- Clone com o histórico completo do Git, não raso
- Linux ou macOS (no Windows, WSL), Docker, Git e Node.js LTS a partir da 22.13
- `npm run up` rodado na cópia, para o hook de commit ter os gates instalados

Cada fase vira um commit, feito com o hook ativo e sem `--no-verify`. Ao fim de cada uma, o Balcão funciona, `npm run gates` passa e `npm test` passa. Nenhuma fase muda `api/`, `web/`, `gates/`, `blackbox/`, `kit-gates/`, `.githooks/` nem os diários das features anteriores. Nenhum commit existente é reescrito.

### Stage 1: Conferência do registro

**1. Leitura e conferência** - Criar em `scripts/lib/` o módulo que separa as entradas do registro, aponta os problemas de formato e confere cada hash contra o histórico do Git, com a tabela de caminhos de cada parte do harness descrita na spec. Criar o teste com textos e repositórios temporários de exemplo, sem ainda ler o arquivo real.

**Estado ao fim:** `npm test` passa, e cada caso de erro da spec é acusado num exemplo. O registro ainda não existe.

### Stage 2: Registro

**2. Registro de incidentes** - Criar `docs/incidentes.md` com a explicação do formato, o modo de acrescentar uma entrada e as quatro entradas da spec, na ordem dos erros. O texto de cada entrada parte do diário citado e do que o commit mudou, conferido com `git show --stat`.

**3. Conferência do arquivo real** - Acrescentar ao teste os casos que leem `docs/incidentes.md` e o histórico real do repositório.

**Estado ao fim:** `npm test` passa com o registro real. Para cada entrada, `git show --stat <hash>` mostra um commit que mexe na parte declarada.

### Stage 3: Índice

**4. Caminho no AGENTS.md** - Acrescentar à tabela "Onde está o detalhe" do `AGENTS.md` a linha que leva ao registro.

**Estado ao fim:** `wc -l AGENTS.md` dá no máximo 60, `npm test` passa com a conferência do índice da F07, e todos os itens do `contract.md` podem ser exercitados.
