# Prompt: criar a spec de uma feature do harness do Balcão

Crie `spec.md`, `plan.md` e `contract.md` de **uma** feature do `docs/PRD.md` com a skill `spec-writer`. Pense a fundo antes de escrever: leia a feature, investigue o código, resolva as decisões em aberto comigo e só então gere os três arquivos.

## Parâmetro

- `FEATURE`: o ID que eu informar junto com este prompt, por exemplo `F03`.

Se eu não informar, escolha a primeira feature, na ordem da tabela da seção 8 do PRD, que ainda não tem os três arquivos e cujas dependências estão todas como `done` em `docs/prd_progress.json`. Diga qual escolheu e siga. Se nenhuma servir, pare e diga o que falta.

Se eu informar uma feature com dependência que não está `done`, avise qual é e pergunte uma vez se deve continuar. A spec fica melhor depois que as dependências existem no código.

Se a pasta da feature já tem os três arquivos, pergunte antes de gerar de novo.

## Fonte de verdade

O `docs/PRD.md` é a única fonte de requisitos. Leia o arquivo inteiro, não só a feature.

1. Todo requisito, limite, número e critério vem do PRD ou de uma resposta minha na entrevista. O que não vem de nenhum dos dois não entra.
2. Código, `README.md` e `kit-gates/` são **evidência do estado atual**. Servem para decidir *como* fazer, com arquivo e linha conferidos por você. Nunca criam requisito.
3. Os três arquivos das features de que esta depende são **decisões já tomadas**. Reaproveite nomes de comando, caminhos e formatos. Se contrariarem o PRD, vale o PRD, e você me avisa.
4. `ENUNCIADO.md`, `CLAUDE.md` e `docs/agent-guides/` não são fonte. O `CLAUDE.md` atual tem instruções falsas, como o próprio PRD mostra.
5. A parte 3 de `docs/prd-rastreabilidade.md` traz opções e recomendações não normativas para as decisões em aberto. Use-a só para montar as perguntas, nunca para justificar requisito.
6. Se o PRD tiver lacuna ou contradição que mude um requisito, pare, cite os trechos e pergunte. Não edite o PRD.

## Skills

A `spec-writer` conduz o trabalho. As demais são consulta técnica: carregue só as da feature, depois de ler o PRD, e use apenas o que couber nele.

| Feature | Skill de consulta | Para quê |
|---|---|---|
| F01 | `docker-containerization`, `prisma-orm-setup` | Postgres em container, migração e seed. O projeto fica na versão do Prisma que já usa. |
| F02 | `docker-containerization`, `e2e-testing-patterns` | Isolamento por cópia e verificação pelo front. |
| F03 | `clean-arch` (pasta `linters/`), `configure-knip` | Exemplos de configuração de regras de dependência e lint; arquivo, export e dependência sem uso (G10). |
| F05 | `clean-arch` (pasta `linters/`) | Exemplos de configuração de regras de dependência e lint. |
| F04 | `clean-arch` (pasta `references/`), `working-with-legacy-code` | Separar rotas, serviços e acesso a dados, com o comportamento atual preservado por testes. |
| F06, F08 | `git-workflow-and-versioning` | Hook, histórico e commits. |
| F07 | `agents-md`, `writing-for-agents` | `AGENTS.md` enxuto, como índice, com o detalhe em outros arquivos. |
| F09 | nenhuma | O PRD e o repositório bastam. |

Limites dessas skills:
- As pastas fixas do PRD prevalecem sobre a estrutura da `clean-arch`. Nada é movido nem renomeado.
- Nenhuma troca a stack nem traz requisito novo.
- `configure-knip`: use o Knip pela linha de comando, como dependência com versão fixada, sem o servidor MCP que ela pede. Não use `ignoreExportsUsedInFile` nem `ignore` para calar achados: a G10 cobre também export de tipo.
- `working-with-legacy-code`: use para fixar o comportamento atual antes de refatorar. O que parecer bug também fica como está.
- `agents-md`: o limite é 60 linhas, não 100. O `CLAUDE.md` aponta para o `AGENTS.md`; o symlink que ela sugere é só uma das formas, e quem decide é a spec.
- `implement-feature`, `evaluator`, `fix-runner`, `implement-and-evaluate` e `implement-and-evaluate-tmux` são das etapas seguintes.

## Onde este prompt muda a spec-writer

Siga a `spec-writer` em tudo, exceto nestes pontos:

| A skill faz | Faça |
|---|---|
| Aceita várias features ou uma wave, e aceita sozinha as recomendações (modo em lote) | Uma feature por vez, no modo interativo. As decisões em aberto são minhas. |
| Escreve em inglês | Escreva em português. Mantenha em inglês os títulos e rótulos dos modelos, porque as outras skills os leem: os títulos das seções de `spec.md`, `Prerequisites` e as cinco subseções, `Quality gates`, `Coverage Manifest`, os nomes das superfícies, `Verification mode`, `Common given`, `given`, `when`, `then`, `notes`, `Used by`, `Covered by` e a linha em itálico abaixo do título do contrato. |
| Deriva o nome da pasta removendo caracteres fora de `a-z0-9-` | Use o nome da tabela abaixo. Remover as letras acentuadas deixaria nomes quebrados. |
| Descarta em silêncio critérios que julga fora da feature | Todo critério `Fxx-ACnn` da feature entra no `Coverage Manifest`. Se achar que um não cabe, pergunte. |
| Deixa os critérios de `Cross-Feature Integration` fora do manifesto | Inclua os `INT` da tabela abaixo. Sem isso, nenhum contrato os verificaria. |
| Inclui todo gate detectado em `Quality gates` | Siga a seção "Quality gates por feature". |
| Pergunta se deve criar issue no GitHub | Não crie issue e não pergunte. |

## Mapa das features

| Feature | Pasta em `docs/` | Decisões em aberto | Critérios `INT` |
|---|---|---|---|
| F01 | `F01-subida-e-derrubada-de-uma-copia` | DA-01 a DA-05 | nenhum |
| F02 | `F02-copias-isoladas-ao-mesmo-tempo` | DA-06 a DA-08 | INT-01 |
| F03 | `F03-comando-de-gates-e-invariantes-g1-a-g10` | DA-09, DA-10 | nenhum |
| F04 | `F04-codigo-em-conformidade-com-comportamento-preservado` | DA-11, DA-12 | INT-02, INT-03, INT-04 |
| F05 | `F05-regras-proprias-g11-a-g14` | DA-13 | INT-05 |
| F06 | `F06-hook-de-commit` | DA-14, DA-15 | INT-06, INT-07 |
| F07 | `F07-documentacao-para-agentes` | DA-16 | INT-08 |
| F08 | `F08-registro-de-incidentes` | DA-17 | INT-09 |
| F09 | `F09-readme-e-entrega` | nenhuma | INT-10, INT-11, INT-12 |

Cada `INT` está na feature que só fica pronta quando todas as outras citadas nele já existem.

## Passos

### 1. Investigar

1. Leia o PRD e carregue a feature: `Consumes`, `Provides`, `Capabilities`, `Experience`, `Error Handling`, critérios `AC` e os `INT` do mapa.
2. Leia os três arquivos das features de que ela depende, se existirem.
3. Leia o código que a feature toca. As linhas citadas no PRD são ponto de partida: confira se ainda valem, porque as features anteriores mudam o código.
4. Separe o que observou do que supõe. O que exige executar algo e não foi executado fica como **não verificado**.

### 2. Perguntar

Uma pergunta por vez, com opções, consequências e a sua recomendação.

1. Pergunte todas as decisões em aberto da feature. Comece pelas que condicionam as outras.
2. Pergunte também o que o PRD e o código não respondem e que mude a estrutura da solução ou o contrato.
3. Escolhas locais com convenção clara no código não precisam de pergunta: decida e registre como premissa.
4. Nunca preencha um detalhe que falta no PRD com um padrão de mercado apresentado como requisito. Pergunte ou registre como premissa técnica.

### 3. Escrever

**`spec.md`**
- Registre cada decisão em aberto com o ID, a escolha, o motivo e as opções descartadas. Nenhum `DA` da feature pode continuar aberto.
- Liste todo arquivo a criar, alterar ou remover, com o caminho completo. A `implement-feature` confere essa lista.
- Omita `API Contracts` e `Data Model` quando a feature não mexe neles. Não documente as rotas do Balcão como se fossem trabalho a fazer.
- Liste o que fica para outra feature e qual ela é.

**`plan.md`**
- Cada fase termina num estado que se pode verificar. A `implement-feature` faz um commit por fase.
- Ordene para que o Balcão continue funcionando entre uma fase e outra.

**`contract.md`**
- Copie o texto de cada critério como está no PRD, com o ID no início.
- Para comandos, use a superfície `CLI`; para o front, `UI`; para o worker, `Worker`; para o que cruza tudo, `E2E`. Para arquivos, como `AGENTS.md`, README e registro de incidentes, crie a superfície `Repository`, com o próprio `Verification mode`.
- Verifique o resultado observável, nunca a ferramenta escolhida. Trocar de ferramenta sem mudar o comportamento não pode quebrar o contrato.
- Cubra também os casos de `Error Handling` do PRD.
- O que a feature entrega não é pré-requisito dela. Em F01, por exemplo, API e worker no ar são o resultado da subida, não uma condição.

### 4. Validar

Rode o checklist do passo 5 da `spec-writer`, com as mudanças deste prompt, e confira nos dois sentidos:

- **PRD para spec:** toda `Capability`, todo passo de `Experience`, todo caso de `Error Handling`, todo `AC`, todo `INT` e todo `DA` da feature têm destino. Compare o texto dos critérios com o PRD por busca literal, não de memória.
- **Spec para PRD:** todo requisito, número e item do contrato tem origem no PRD ou numa resposta minha. O que não tiver, remova ou marque como premissa técnica.

Confira também se os três arquivos concordam entre si e com os `Consumes` e `Provides` das features vizinhas.

Corrija e repita até não sobrar pendência. Se algo não fechar depois de três rodadas, pare e me diga o quê.

## Quality gates por feature

O `evaluator` roda cada comando de `Quality gates` antes dos itens e, se um falhar, aborta a rodada inteira. Até a F04 terminar, o código do legado ainda viola as regras, e o comando de gates falha.

- **F01, F02 e F03:** não inclua o comando de gates. Inclua só um comando que já passa no código atual, como os testes unitários da API, e só se você confirmou que passa. Sem nenhum confirmado, omita a seção.
- **F04 em diante:** inclua o comando de gates, com o nome decidido na F03. Ele já reúne as verificações, então não liste cada ferramenta.

## Cuidados por feature

- **F01:** F02 muda portas, banco e pasta de anexos, e F06 ativa o hook pela subida. Deixe claro onde cada uma entra, sem decidir por elas.
- **F02:** a verificação exige duas cópias no ar ao mesmo tempo e interação real com os dois fronts. Procure todo endereço fixo nos dois lados, não só portas.
- **F03:** entrega o comando e as regras, não a correção do legado. Como o comando já sai com erro por causa do legado, o contrato verifica a **linha** da violação plantada, e não só o código de saída. Liste as formas de escrever cada violação que a regra deve acusar, como import só de tipo, import dinâmico, `require` e reexportação.
- **F04:** liste as violações a partir da saída do comando de gates da F03, não só da tabela do PRD. Toda fase mantém a suíte caixa-preta do repositório base passando.
- **F05:** inclui corrigir o que o código ainda viola em G11, G12 e G13. Os exemplos de violação não podem fazer os gates falharem antes de serem aplicados.
- **F06:** verifique em clone novo e em worktree.
- **F07:** todo comando citado é executado e todo caminho é aberto na verificação. Confira a troca do `CLAUDE.md` numa sessão nova.
- **F08:** não invente incidentes. A spec define o formato e a conferência dos hashes; as entradas vêm dos erros anotados durante o trabalho. Se houver menos de três, o contrato não fecha, e você me avisa.
- **F09:** publicar o fork é ação minha. O contrato verifica o resultado, e o plano não executa a publicação.

## Limites

- Crie apenas os três arquivos na pasta da feature. Não altere PRD, `prd_progress.json`, código nem outros documentos.
- Não implemente nada e não faça commit.
- Não abra PR nem issue. Quando isso acontecer em outra etapa, o destino é sempre o repositório do `origin`, nunca o original de um fork (upstream).
- Não suba o ambiente nem instale dependências sem me perguntar.

## Entrega

Termine com:

1. os caminhos dos três arquivos;
2. as decisões em aberto resolvidas, cada uma em uma linha;
3. a cobertura: quantos `AC` e `INT` a feature tem e quantos estão no contrato;
4. as premissas técnicas e o que ficou como não verificado;
5. a próxima feature que pode ser especificada, segundo a regra de "Parâmetro".
