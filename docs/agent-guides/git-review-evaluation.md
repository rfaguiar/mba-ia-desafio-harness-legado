# Guia de Git, revisão e avaliação

Carregue este guia ao criar branches, commits, PRs, revisões, correções, avaliações ou merges.

## Branches

`main` é a branch padrão.

- feature: `feature/F<ID>-<descricao-curta>`;
- correção: `fix/F<ID>-<descricao-curta>`;
- integração: `merge/wave-N-<descricao-curta>`.

Não faça commit ou push direto em `main`. Integre somente por PR. Antes do PR, atualize a branch com `main` sem reescrever commits compartilhados. Não force-push branch compartilhada.

## Commits

Use Conventional Commits:

```text
<type>(F<ID>): <ação e motivo curtos>
```

Tipos: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `build`, `ci`.

- Um commit representa um comportamento verificável.
- Stage somente paths explícitos; não use `git add .` ou `git add -A`.
- Inspecione `git diff --staged` e procure segredos.
- Execute hooks; `--no-verify` é proibido.
- Não use amend para esconder correção.
- Correções de revisão recebem commit novo e são revisadas novamente.
- Não faça squash da wave; preserve merge commits e a prova de paralelismo.

## Revisão obrigatória após cada commit

Faça somente uma revisão global ao final de toda a implementação(commit), cobrindo os critérios do PRD e o Coverage Manifest do contrato. Correções de critérios retornam para a revisão global.

1. Salve hash e pai.
2. Abra subagente `code-review` novo e isolado.
3. Fixe o diff `HEAD^...HEAD`.
4. Forneça `spec.md`, `contract.md`, `AGENTS.md`, o guia ativo e o log do slice.
5. Exija dois eixos independentes:
   - Standards: arquitetura, DDD/Clean Architecture, simplicidade, testes e segurança;
   - Spec: requisito ausente/parcial, comportamento incorreto e escopo indevido.
6. Aguarde a resposta.
7. Não inicie outro slice enquanto houver pendência.
8. Corrija cada achado em commit adicional.
9. Repita até Standards = 0 e Spec = 0 achados acionáveis.

O revisor não altera o worktree e não avalia o contrato completo. O implementador decide e aplica correções; o revisor devolve achados.

Achado subjetivo recusado exige justificativa em `implementation-progress.md`, commit próprio e nova revisão.

## Avaliação

`evaluator` é executado por contexto novo depois da implementação integral. Ele:

- verifica `contract.md`;
- persiste relatório imutável;
- registra data, commit, ferramenta, modelo, veredito e evidência;
- atualiza somente o estado da feature correspondente.

Não edite relatório de avaliação; uma nova execução gera outro arquivo. Falha volta ao implementador, que cria correção testada, commitada e revisada antes de nova avaliação.


## Progresso

Atualize em cada slice:

- `docs/prd_progress.json`, somente a entrada da feature;
- `docs/F<ID>-<nome>/implementation-progress.md`, com commit, gates, critérios/itens, revisão e desvios;
- mensagens de commit, comportamento entregue e motivo.

Use “parcial” para prontidão preliminar. Somente o avaliador concede a evidência canônica do contrato.

## PR

Ao concluir uma etapa executável definida no `plan.md`, abrir PR para `main`; para as demais features exige-se o agrupamento de commits já revisados. Não acumular várias etapas independentes no mesmo PR. O PR deve permanecer pequeno o suficiente para revisão e integração segura, com estado verde em todos os commits.

### Repositório de destino

Todo PR vai para o repositório do `origin`, com base na branch padrão dele. Se ele for um fork, nunca abra PR ou issue, nem dê push, no repositório original (upstream), mesmo que o GitHub ou o `gh` o sugiram como base.

1. Descubra o repositório a partir do `origin`, e não do padrão do `gh`. Defina `REPO` de novo em cada shell:

   ```bash
   REPO=$(gh repo view "$(git remote get-url origin)" --json nameWithOwner -q .nameWithOwner)
   git remote get-url --push origin
   ```

   Se `REPO` ficar vazio ou a URL de push for de outro repositório, pare e reporte.
2. Passe o repositório em todo comando `gh pr` e `gh issue`. No `gh repo view`, ele é o argumento, e no `gh api`, faz parte do caminho.

   ```bash
   gh pr create --repo "$REPO" --base main --head "$BRANCH" --title "$TITULO" --body-file "$CORPO"
   ```

3. Confira que a URL devolvida começa com `https://github.com/$REPO/pull/`. Se não começar, o PR foi aberto no lugar errado: avise o humano na hora, com o link.

Como proteção extra, rode uma vez por clone `gh repo set-default "$REPO"`. Essa configuração é local e não vai para o Git, então não dispensa o `--repo`.

### Título

```text
<type>(F<ID>): <resultado entregue>
```

O título segue Conventional Commits e deve descrever o efeito observável, não os arquivos alterados.

### Descrição obrigatória

```markdown
## Contexto

Feature, etapa, spec/plan/contract e dependências atendidas.

## O que mudou

- comportamento entregue;
- decisões relevantes;
- riscos/limitações conhecidos.

## Critérios e contrato

- critérios do PRD e IDs do contrato cobertos;
- critérios ainda parciais devem ser explicitados, sem parecer conclusão.

## Validação

- comandos de lint, typecheck, build, E2E e runtime; 
- evidência do evaluator quando aplicável;
- resultado da revisão global de critérios da revisão pós-commit para as features;
- `git diff --check` e scan de segredos.

## Plano de integração

- branch/base;
- migrações ou mudanças persistentes;
- rollback;
- impactos em worktrees/features paralelas.

## Fora do escopo

Alterações relacionadas, mas intencionalmente não incluídas.
```

Além do template, o PR contém:

- feature e dependências;
- resumo e commits auditáveis;
- gates e evidências;
- estado de contrato e progresso;
- riscos, desvios, pendências e rollback quando necessário.

Antes do merge:

- branch atualizada com `main`;
- suíte relevante verde;
- nenhum commit ignora gates;
- diff sem segredos;
- conflitos resolvidos por commits adicionais submetidos à revisão aplicável.

## Agente autônomo de revisão e merge

Quando o PR está pronto, o implementador entrega o número/URL a um agente revisor novo, sem contexto da implementação. O reviewer atua de forma autônoma, mas não pode aprovar seu próprio PR nem reutilizar a sessão/identidade que o criou quando a plataforma permitir essa distinção.

O reviewer deve:

1. ler o PR completo, o diff contra a base, commits, checks, spec, plan e contrato;
2. confirmar que a descrição cobre todas as seções obrigatórias;
3. executar `code-review` no diff completo da branch contra `main`, nos eixos Standards e Spec;
4. executar ou repetir os gates relevantes indicados no PR;
5. conferir secrets, migrations, rollback, conflitos, contratos e `prd_progress.json`;
6. confirmar que recebeu a revisão global final de critérios, ou que cada commit das demais features recebeu revisão pós-commit;
7. registrar `REQUEST_CHANGES` para qualquer achado bloqueante;
8. aguardar correção do implementador em commit novo, repetição da revisão aplicável e atualização do PR;
9. quando não houver pendências, checks obrigatórios estiverem verdes e o diff final for autorizável, submeter `APPROVE`;
10. verificar que o PR está no repositório do `origin`, com base `main`, que está mergeable, não está draft, não contém conflito e respeita as proteções de branch;
11. fazer merge por merge commit, atualizar referências locais e registrar a URL/hash resultante;
12. depois do merge, confirmar que `main` continua verde no CI integrado.

O reviewer pode fazer merge automaticamente somente quando:

- zero achados bloqueantes Standards e Spec;
- zero checks obrigatórios falhando ou pendentes sem justificativa;
- nenhuma mudança posterior à aprovação;
- o PR está no repositório do `origin` e a base é `main`;
- método é merge commit;
- evaluator final está aprovado quando o PR fecha uma feature ou altera comportamento do contrato;
- branch protections e identidade do reviewer permitem a operação.

Se GitHub bloquear aprovação ou merge por self-review, identidade, branch protection, checks pendentes ou permissão, não contorne a proteção. Registre `blocked`, preserve o PR e entregue a causa objetiva ao humano responsável. Uma aprovação de PR não substitui `evaluator`; os papéis permanecem separados.

Após correções, a aprovação anterior é considerada inválida se houver commits novos: reexecute o review final antes de aprovar e fazer merge novamente.

Wave:

1. uma feature por branch/worktree;
2. PRs distintos e visíveis;
3. primeiro commit de cada PR anterior ao último dos demais;
4. conflitos integrados em branch própria;
5. PR mergeado sem squash;
6. fluxo integrado executado em `main` a partir de clone limpo.

## Proibições

Não use mock produtivo, commit red, runtime não exercitado, commit direto em `main`, rewrite da wave, autoavaliação como prova final ou expectativa alterada sem mudança válida do contrato. O modo fake da IA, ligado sempre que `AI_MODE` não é `openai`, é comportamento do produto e fica: não conta como mock produtivo.
