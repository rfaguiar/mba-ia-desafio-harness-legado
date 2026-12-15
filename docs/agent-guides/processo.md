# Guia de processo

Carregue este guia antes de implementar uma feature, abrir um commit ou PR, ou coordenar outros agentes. Os comandos, as contas da seed e as regras de camada estão no `AGENTS.md`.

## Fontes de verdade

Antes de implementar, leia:

1. `docs/PRD.md`;
2. `docs/F<ID>-<nome>/spec.md`;
3. `docs/F<ID>-<nome>/plan.md`;
4. `docs/F<ID>-<nome>/contract.md`.

`<ID>` e `<nome>` são o número e o nome da pasta da feature, como em `docs/F07-documentacao-para-agentes/`.

Precedência funcional: prompt explícito do usuário → contrato → spec → plan → `AGENTS.md` → guias de `docs/agent-guides/`. `docs/prd_progress.json` é o estado de ciclo de vida de cada feature; o `implementation-progress.md` da pasta da feature é o diário auditável.

## Regras sempre ativas

- Use DDD tático e Clean Architecture via `clean-arch`, sem renomear nem mover as pastas fixas da API e do front. As regras de camada de cada pasta estão no `AGENTS.md`. TDD é obrigatório.
- Não implemente sem `spec.md`, `plan.md` e `contract.md`.
- Todo commit deve estar verde, auditável e revisável.
- Limite cada commit a 500 linhas de código produtivo, excluindo testes, docs, migrations geradas e artefatos gerados.
- O boundary de commit é cada step executável do `plan.md`.
- Execute `code-simplifier` no escopo recém-modificado antes do commit.
- O `evaluator` final deve ser outro contexto, jamais o implementador.
- Não avance um slice com revisão pendente.
- Use Conventional Commits: `<type>(F<ID>): <ação e motivo curtos>`.
- Não faça commit direto em `main`; use `feature/*`, `fix/*` ou `merge/*` e integre por PR.
- Ao concluir cada etapa pronta para integração, crie PR descritivo e acione um agente revisor autônomo e separado para revisar, aprovar e fazer merge na `main`; nunca autoaprove no contexto do implementador.
- Abra todo PR no repositório do `origin`, com base na branch padrão dele. Se ele for um fork, **nunca** abra PR ou issue, nem dê push, no repositório original (upstream). Passe `--repo` com o repositório do `origin` em todo `gh pr` e `gh issue`: num fork, o padrão do `gh` pode ser o original. O comando que o descobre está em `docs/agent-guides/git-review-evaluation.md`.
- Não use `--no-verify`, amend para ocultar correção, squash da wave, mock em produção ou segredo. O modo fake da IA, ligado sempre que `AI_MODE` não é `openai`, é comportamento do produto e fica: não conta como mock.
- Paralelize quando o grafo permitir e as features forem independentes; Foundation e dependências são sempre seriadas.
- Atualize `docs/prd_progress.json` e o `implementation-progress.md` da feature em cada slice.

## Troca do arquivo de instruções

O Claude Code lê o `CLAUDE.md`, e por ele o `AGENTS.md`, só ao abrir a sessão. Depois de uma troca no `AGENTS.md` ou no `CLAUDE.md`, só uma sessão nova lê a versão nova: a sessão aberta e os subagentes dela continuam com a versão antiga. Para seguir a versão nova, abra uma sessão nova.

## Skills

Acione skills conforme o papel, sem carregá-las antecipadamente: `tdd`, `clean-arch`, `code-simplifier`, `code-review`, `git-workflow-and-versioning`, `implement-feature`, `implement-and-evaluate`, `implement-and-evaluate-tmux`, `evaluator` e a skill específica da tecnologia.

Se um guia não cobrir uma situação, pare e reporte a lacuna em vez de inventar uma regra conflitante.
