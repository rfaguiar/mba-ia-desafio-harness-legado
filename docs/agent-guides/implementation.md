# Guia de implementação

Carregue este guia quando a tarefa criar ou alterar código, schema, migrations, testes, configuração executável ou runtime.

## Skills

| Skill | Papel |
|---|---|
| `tdd` | Loop red → green nos seams públicos. |
| `clean-arch` | DDD tático e Clean Architecture. |
| `code-simplifier` | Refinamento pós-green sem alterar comportamento. |
| Skill da tecnologia | Prisma, Docker, E2E ou tipos conforme a superfície. |
| `implement-feature` | Execução a partir do triple quando solicitado. |

Não existe skill DDD separada neste repositório; `clean-arch` é a autoridade de DDD tático disponível.

## Ordem de um slice

Preserve DDD/Clean Architecture e valide o slice pelos gates estáticos e pelo exercício real da fronteira afetada.

1. Identificar comportamento, seam público e IDs do contrato afetados.
2. Confirmar dependências internas já satisfeitas.
3. Para features escrever teste comportamental que falhe pela razão esperada.
4. Implementar o mínimo necessário em DDD tático e Clean Architecture.
5. Para features completar o ciclo red → green.
6. Exercitar integração e browser quando a fronteira exigir observação real.
7. Aplicar `code-simplifier` somente ao escopo alterado.
8. Executar gates e registrar evidências.
9. Atualizar progresso e criar commit.

Nas features com TDD, não separe teste e implementação do mesmo comportamento entre agentes ou commits quando isso produzir um commit red. Esta regra não se aplica à F01.

## Arquitetura backend

- As pastas fixas da API e do front ficam onde estão: não as renomeie nem as mova. As regras de camada de cada pasta estão no `AGENTS.md`.
- Entidades, VOs, portas, erros de negócio e invariantes ficam em `api/src/domain/`, que só importa de `api/src/domain/`.
- Os erros de negócio viram resposta HTTP em `api/src/http/errors.ts`, no formato `{"error": "...", "message": "..."}`.
- Casos de uso ficam em `api/src/services/` e orquestram sem importar adaptadores.
- O acesso ao banco fica em `api/src/repositories/`, e a IA em `api/src/integrations/`.
- A montagem liga interfaces e concretos em `api/src/composition/`.
- Dependências apontam para camadas internas.
- Entidades não são serializadas diretamente.
- Autenticação ocorre na fronteira; autorização dependente do estado fica no caso de uso.
- Validação de shape ocorre no handler; invariantes ficam no domínio.

## Limite e estabilidade do commit

Cada step executável do `plan.md` é um commit boundary. Um commit pode ter no máximo 500 linhas tocadas de código produtivo:

- contam adições e modificações em TypeScript/JavaScript, SQL de domínio e scripts de runtime;
- não contam testes, documentação, migrations geradas, lockfiles ou artefatos gerados;
- dividida por comportamento, endpoint, agregado ou adapter quando ultrapassar;
- não divida uma mudança de modo a deixar compilação ou testes quebrados.

## Definition of Done

O commit só é permitido quando aplicável:

- nenhum teste red conhecido, quando testes existirem;
- testes focados passam quando existirem;
- integração é obrigatória quando atravessa banco, HTTP, worker ou outro processo;
- lint, typecheck e build relevantes passam;
- gates de arquitetura/dependência passam;
- execução foi observada, não apenas escrita;
- migration, seed, CLI, container, HTTP ou UI foi exercitado quando alterado;
- contrato externo e efeitos persistidos foram conferidos;
- `git diff --check` passa;
- não há segredo, token, credencial ou cartão completo;
- `docs/prd_progress.json` e `implementation-progress.md` estão atualizados;
- apenas arquivos explícitos do slice foram preparados para commit.

Falha preexistente não autoriza regressão. Falha atribuível ao slice impede commit. Bloqueio real é registrado como bloqueio, nunca apresentado como sucesso.

## Comandos

Os comandos de subir, derrubar, rodar os gates e testar estão na tabela de comandos do `AGENTS.md`. Não invente gate paralelo quando já existe comando oficial. Não altere expectativa de teste para acomodar implementação sem mudança válida de contrato.
