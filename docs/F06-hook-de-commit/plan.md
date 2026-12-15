# Implementation Plan: Hook de commit

**Prerequisites:**
- F01, F03 e F04 na `main`: `npm run up` sobe a cópia e `npm run gates` passa
- Linux ou macOS (no Windows, WSL), Docker, Git a partir da 2.9 e Node.js LTS a partir da 22.13

Cada fase vira um commit e termina com o Balcão funcionando e `npm run gates` passando. Nenhuma fase muda `api/`, `web/` ou `gates/`.

### Stage 1: Hook

**1. Hook versionado** - Criar o hook de pré-commit em `.githooks/`, executável, que avisa sobre mudança fora do stage, roda todos os gates e bloqueia o commit quando eles falham. O comentário do hook diz que tipo e lint estão entre as verificações.

**Estado ao fim:** com o hook ativado à mão, um commit com erro de tipo é bloqueado e um commit sem violação segue.

### Stage 2: Ativação pela subida

**2. Ativação** - Criar o módulo que liga o hook na configuração local do repositório, sem regravar quando ele já está ativo e avisando quando substitui outro valor ou quando a cópia não é um repositório Git.

**3. Etapa da subida** - Chamar a ativação na subida, logo depois da preparação da configuração, e mostrar o aviso que ela devolver.

**Estado ao fim:** num clone novo, depois de `npm run up` e de nada mais, o hook bloqueia um commit com erro de tipo e outro com variável sem uso. O mesmo vale numa worktree depois da subida nela. Todos os itens do `contract.md` podem ser exercitados.
