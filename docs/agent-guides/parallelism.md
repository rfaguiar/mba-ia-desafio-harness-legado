# Guia de execução paralela

Carregue este guia ao planejar waves, subagentes, worktrees ou slices paralelos.

## Princípio

Paralelize sempre que houver independência real, conforme o grafo de `docs/PRD.md` e o estado de `docs/prd_progress.json`. Não paralelize dependências, Foundation, arquivos compartilhados ou decisões arquiteturais ainda abertas.

## Skills

- `implement-and-evaluate-tmux`: dispatcher preferencial quando tmux/WSL e worktrees estiverem disponíveis.
- `implement-and-evaluate`: ciclo completo de uma feature isolada.
- `implement-feature`: implementação orientada pelo triple.
- `code-review`: revisão pós-commit em subagente novo, que recebe somente revisão global ao final.
- `evaluator`: veredito do contrato em contexto separado.

## Pré-condições da wave

1. Todos os status das waves anteriores estão em `done`.
2. Toda dependência externa da feature está concluída e mergeada.
3. Features selecionadas não dependem direta ou transitivamente umas das outras.
4. Cada feature possui `spec.md`, `plan.md` e `contract.md`.
5. Worktrees, branches, databases, portas e artefatos temporários podem ser isolados.
6. O limite padrão é três equipes simultâneas; reduza conforme recursos.

feature classificada como Foundation executam serialmente.

## Isolamento

- Uma feature por subagente, branch e Git worktree.
- Nunca dois agentes escrevem no mesmo worktree.
- O dispatcher não escreve código nem altera a feature de outra equipe.
- Nenhuma equipe derruba container, banco, processo ou porta de outra.
- Falha ou timeout de uma equipe não cancela as demais.
- Cada branch atualiza sua própria cópia de `docs/prd_progress.json`; o dispatcher não reconcilia o checkout principal.
- Nomes de branch seguem `feature/F<ID>-<slug>`. Se o dispatcher não puder adaptar outro padrão, use dispatcher manual.

## Ciclo da equipe

1. `implement-feature` ou `implement-and-evaluate` executa um slice.
2. `tdd` conduz o red → green.
3. `clean-arch`, skills técnicas e `code-simplifier` orientam a mudança.
4. O implementador cria commit verde.
5. Para as demais features, novo subagente `code-review` revisa `HEAD^...HEAD`.
6. O implementador corrige achados aplicáveis em commit adicional.
7. A revisão se repete até zero pendências.
8. Ao fim da feature, novo `evaluator` executa o contrato.
9. Achados voltam ao implementador como novos commits.
10. Reavalie até aprovação ou bloqueio explícito.

## Paralelismo dentro de uma feature

Permita somente quando:

- slices não editam os mesmos arquivos de schema, migration, composition, domínio ou configuração;
- dependências internas estão satisfeitas;
- cada slice compila e se valida isoladamente pelos gates aplicáveis;
- decisões arquiteturais já estão fechadas;
- cada slice mantém seu próprio par teste/implementação, commit e revisão.

Nunca entregue “um agente escreve teste e outro código”. Se houver sobreposição, execute em série.

Após a wave, integre PRs, resolva conflitos por commits novos e execute avaliação integrada na `master` a partir de clone limpo.
