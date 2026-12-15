# AGENTS.md

Índice para agentes de código do Balcão. Rode os comandos na raiz do repositório.

## Comandos

| Tarefa | Comando |
|---|---|
| Subir a cópia (instala, migra, semeia; pode repetir) | `npm run up` |
| Derrubar, preservando banco e anexos | `npm run down` |
| Derrubar e apagar banco e anexos | `npm run down -- --wipe` |
| Gates G1 a G14, ou só os IDs pedidos | `npm run gates`, `npm run gates -- G1 G2` |
| Exemplos de violação de G11 a G14 | `npm run gates:exemplos` |
| Testes unitários da API | `npm test --prefix api` |
| Testes dos scripts e desta documentação | `npm test` |
| Testes dos gates | `npm test --prefix gates` |
| Suíte caixa-preta, com a cópia no ar | `API_URL=<API> npm test --prefix blackbox` |

- A subida termina com as linhas `API`, `Front`, `Banco` e `Anexos`. \<API\> é o endereço da linha `API`, como `http://localhost:4000`.
- A subida ativa o hook `.githooks/pre-commit`, que roda `npm run gates` antes de cada commit. Deixe o hook rodar: commit sem `--no-verify`.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente (`agent`) | `agente@balcao.dev` | `Agente@123` |
| cliente (`customer`) | `cliente@balcao.dev` | `Cliente@123` |

## Regras de camada

As pastas fixas ficam onde estão. Cada linha traz o ID da regra que `npm run gates` confere.

- `api/src/http/` não importa `@prisma/client` nem `api/src/repositories/` (G4).
- `api/src/services/` não importa `express`, `multer` nem `api/src/http/`, nem só por tipo (G6).
- `api/src/domain/` só importa de `api/src/domain/`, inclusive imports só de tipo (G14).
- `@prisma/client` só em `api/src/repositories/`, inclusive imports só de tipo (G12).
- `openai` só em `api/src/integrations/` (G7).
- `process.env` e `import.meta.env` (G5), `localhost`, `127.0.0.1` e caminhos em `/tmp/` (G11) só em `api/src/config/` e `web/src/config/`.
- `fetch`, `XMLHttpRequest` e `axios` só em `web/src/api/` (G13).
- `web/` não importa arquivos de `api/` (G8).
- Nenhum import circular (G9) nem arquivo, export ou dependência sem uso (G10).
- Zero erro de tipo e lint sem erro nem aviso em `api/` e `web/`, sem comentário de supressão (G1, G2); testes unitários em `api/src/**/*.test.ts` passando (G3).

## Onde está o detalhe

| Assunto | Caminho |
|---|---|
| Requisitos e critérios de aceite | `docs/PRD.md` |
| Spec, plano, contrato e diário de uma feature | `docs/F<ID>-<nome>/` |
| Estado de cada feature | `docs/prd_progress.json` |
| G1 a G14, texto e ferramenta de cada regra | `gates/README.md` |
| Exemplos de violação de G11 a G14 | `gates/exemplos/README.md` |
| Fontes de verdade, precedência, commits, PR e skills | `docs/agent-guides/processo.md` |
| Implementar, testar e Definition of Done | `docs/agent-guides/implementation.md` |
| Branch, commit, PR, revisão e avaliação | `docs/agent-guides/git-review-evaluation.md` |
| Features em paralelo e waves | `docs/agent-guides/parallelism.md` |
| Erros de agente e a mudança que impede a repetição | `docs/incidentes.md` |

Em `docs/F<ID>-<nome>/`, \<ID\> e \<nome\> são o número e o nome da pasta da feature, como `docs/F07-documentacao-para-agentes/`.
