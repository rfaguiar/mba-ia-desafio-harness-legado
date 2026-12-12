# Prompt: criar o PRD do harness do Balcão

Crie o PRD deste projeto com a skill `prd-writer`, a partir do `ENUNCIADO.md`. Pense a fundo antes de escrever: leia tudo, levante os requisitos, resolva as dúvidas comigo e só então gere o documento.

## Parâmetros da skill

- `PROJECT_NAME`: Balcão: domando um legado para agentes
- `OUTPUT_FOLDER`: `docs`
- `PRD_PATH`: `docs/PRD.md`
- `PROGRESS_PATH`: `docs/prd_progress.json`
- `PRODUCT_DESCRIPTION`: conteúdo integral do `ENUNCIADO.md`

O produto do PRD é o **harness** (ambiente, gates, hook, documentação para agentes e registro de incidentes). O sistema de chamados é o legado em que ele será instalado: não descreva as features do Balcão como se fossem trabalho a fazer.

## Fonte de verdade

O `ENUNCIADO.md` é a única fonte de requisitos. Leia o arquivo inteiro, sem resumir de memória.

1. Todo requisito, limite, número e critério do PRD vem do `ENUNCIADO.md` ou de uma resposta minha na entrevista. Se não vem de nenhum dos dois, não entra.
2. O código, o `README.md` e o `kit-gates/` são **evidência do estado atual**. Use-os para descrever o problema de hoje, com arquivo e linha conferidos por você. Eles nunca criam requisito.
3. O `CLAUDE.md` atual é parte do problema: o próprio enunciado diz que a documentação mente. Não tire dele nenhuma regra de produto nem afirmação sobre o código.
4. Regras de processo do `CLAUDE.md` e de `docs/agent-guides/` (branches, PRs, limite de linhas por commit, revisão) não são requisitos do produto e não entram no PRD.
5. Em qualquer conflito, vale o `ENUNCIADO.md`. Se o conflito afetar as próximas etapas, registre-o no arquivo de rastreabilidade. Dois que já se conhecem: a orientação de arquitetura dos guias não autoriza mover nem renomear as pastas fixas, e a proibição de mock não atinge a IA em modo fake, que é obrigatória por padrão.

## Onde este prompt muda a skill

Siga a `prd-writer` em tudo, exceto nestes pontos:

| A skill diz | Faça |
|---|---|
| Escrever o PRD em inglês | Escreva em português. Mantenha em inglês apenas os títulos das 9 seções e os rótulos que as outras skills leem: `Consumes`, `Provides`, `Core Scope`, `Full Scope additions`, `Capabilities`, `Experience`, `Error Handling`, `Foundation Features`, `Execution Waves`, `Priority levels` e `Cross-Feature Integration`. |
| Se não foi respondido, inferir detalhes razoáveis | Nunca infira requisito. Pergunte ou registre como decisão em aberto. |
| Sempre incluir números específicos | Use só os números do enunciado ou das minhas respostas. Sem número, escreva uma condição verificável (passa ou não passa). Não invente tempo, porcentagem, SLA nem impacto quantificado. |
| Entrevistar sobre todos os aspectos do produto | Pergunte só o que o enunciado não responde. Uma pergunta por vez, com opções e a sua recomendação. |
| Pedir confirmação do resumo antes de gerar | Mostre o resumo e siga. Depois da minha última resposta, vá até o fim sem pedir nova aprovação. |
| Prioridades de 1 a 3 e `Core Scope` / `Full Scope additions` | O enunciado diz que todos os critérios são obrigatórios. Use prioridade 1 em tudo e omita os dois blocos de escopo. |

## Decisões já tomadas

Não pergunte de novo:

- o PRD é em português;
- as **regras próprias** (pelo menos duas, além de G1 a G10) são requisito e se decidem agora, na entrevista;
- as **escolhas técnicas** que o enunciado deixa livres ficam para a spec. Exemplos: ferramenta de cada gate, outra base no mesmo Postgres ou outro Postgres, como escolher as portas, mecanismo do hook, nomes dos comandos.

## Passos

### 1. Levantar

Percorra o `ENUNCIADO.md` seção por seção e liste cada afirmação normativa com um ID estável (`REQ-001`, `REQ-002`...), a seção de origem e o trecho literal. Inclua as restrições: "O que não pode mudar", "Tecnologias e restrições", "Fora de escopo", o "Fluxo do avaliador" e o "Entregável".

Depois leia o repositório e colete a evidência do estado atual: endereços fixos na API e no front, comportamento da seed e violações de G1 a G10. Só leitura. Separe o que você observou do que supõe, e o que exigiria executar algo fica marcado como não verificado.

### 2. Perguntar

Para as regras próprias, proponha de três a cinco candidatas. Cada uma traz a evidência no código (arquivo e linha), o risco que ela evita, o que conta como violação e por que G1 a G10 ainda não a cobrem. Eu escolho.

Pergunte também se encontrar ambiguidade ou contradição no enunciado que mude um requisito. Cite os trechos. Se a dúvida for de implementação, não pergunte: registre como decisão em aberto.

### 3. Escrever o PRD

- Agrupe os requisitos em features por capacidade entregue, com dependências reais entre elas. Não é preciso espelhar os quatro títulos de "Requisitos".
- Descreva **o quê** e **como verificar**, não **como implementar**. Só fixe tecnologia quando o enunciado fixa (Express, Prisma, Postgres, React, Vite, Docker, Git).
- Onde couber uma escolha técnica livre, escreva em `Capabilities`: `Decisão em aberto para a spec: <pergunta>`, com as restrições do enunciado que limitam a resposta.
- Reproduza G1 a G10 com o texto exato do enunciado, inclusive "inclusive imports só de tipo".
- Na seção 3, o público é quem usa o harness segundo o enunciado. Clientes e atendentes do Balcão só aparecem como contexto.
- Na seção 7, use apenas os itens de "Fora de escopo" e "O que não pode mudar".
- Na seção 9, cada critério de aceite do enunciado aparece na feature a que pertence, com todas as condições que traz. Os passos do "Fluxo do avaliador" que cruzam features vão em `Cross-Feature Integration`.

Aplique as boas práticas de engenharia de requisitos: cada requisito é atômico, sem ambiguidade, testável e rastreável. Uma boa prática de mercado ajuda a escrever melhor e a recomendar opções, mas não vira requisito por conta própria.

### 4. Escrever a rastreabilidade

O PRD tem exatamente 9 seções, então a rastreabilidade fica em `docs/prd-rastreabilidade.md`, com:

1. **Matriz**: cada `REQ`, o trecho do enunciado e onde ele está no PRD (feature e critério).
2. **Respostas da entrevista**: pergunta, resposta e onde foi usada.
3. **Decisões em aberto para a spec**: a pergunta, as opções, as restrições e a sua recomendação com o motivo, marcada como não normativa.
4. **Conflitos**: entre o enunciado e os documentos ou guias do repositório, e qual prevalece.

### 5. Validar

Rode o checklist da Fase 4 da skill, com as mudanças deste prompt, e releia o `ENUNCIADO.md` comparando nos dois sentidos:

- **Enunciado para PRD:** nenhum `REQ` sem destino. Confira um a um os 17 critérios de aceite, os 11 passos do fluxo do avaliador, as 10 invariantes e as 5 partes do README em "Entregável".
- **PRD para enunciado:** toda regra, número e critério tem um `REQ` ou uma resposta minha como origem. O que não tiver, remova.

Corrija e repita até não sobrar pendência. Se algo não fechar depois de três rodadas, pare e me diga o quê.

## Limites

- Crie apenas `docs/PRD.md`, `docs/prd_progress.json` e `docs/prd-rastreabilidade.md`. Não altere outro arquivo e não faça commit.
- Use só a `prd-writer` nesta tarefa. `spec-writer`, `implement-feature`, `evaluator` e as skills técnicas são das etapas seguintes.
- As skills de Fastify e Next.js não se aplicam: a stack é fixa.

## Entrega

Termine com os caminhos dos três arquivos, a lista de features com dependências e waves, o resultado da validação nos dois sentidos e as decisões que ficaram para a spec.
