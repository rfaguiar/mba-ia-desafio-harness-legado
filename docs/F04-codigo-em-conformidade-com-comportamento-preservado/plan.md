# Implementation Plan: Código em conformidade com comportamento preservado

**Prerequisites:**
- Linux ou macOS, com Docker, Git e Node.js LTS a partir da 22.13
- Cópia no ar com `npm run up`, que também instala as dependências dos gates
- `blackbox/` do repositório base, com as dependências do lockfile dela, numa pasta fora deste repositório
- Nenhuma chave de IA

Cada fase vira um commit e termina com o Balcão funcionando. Ao fim de **toda** fase valem três condições, além do estado descrito nela:

- `npm run gates -- G1 G3` sai com código 0;
- a suíte `blackbox/` do repositório base passa, com `API_URL` igual ao endereço da API informado pela subida;
- nenhuma linha nova aparece em `npm run gates` em relação à fase anterior.

### Stage 1: Comportamento atual fixado

**1. Respostas sem banco** - Escrever os testes das respostas que a suíte do repositório base não confere e que não dependem de banco. Nenhum código de produção muda nesta fase; a spec lista os casos.

**Estado ao fim:** os testes novos passam contra o código de hoje. A lista dos gates continua com 52 linhas.

### Stage 2: Sobras e front

**2. Código e dependências sem uso** - Remover o que ninguém usa nas duas partes e deixar de exportar o que só o próprio arquivo usa. Os lockfiles perdem só as dependências retiradas.

**3. Front independente da API** - Dar ao front os próprios tipos de chamado e tratar os erros das páginas com tipo.

**4. Configuração dos testes de integração** - Explicar o bloco vazio que o lint acusa, sem mudar o que ele faz.

**Estado ao fim:** a lista não tem nenhuma linha de `web/`, `npm run gates -- G8` sai com 0, e a única linha G10 é a do cliente de IA, resolvida na última fase. O front abre, entra e mostra um chamado.

### Stage 3: Ambiente lido num só lugar

**5. Configuração da API** - Reunir em `config/` todas as variáveis da API, com os padrões e o tratamento de valor vazio de hoje.

**6. Quem usa a configuração** - Fazer a entrada, a autenticação, o worker, os anexos, a sugestão de resposta e o cliente de IA receberem os valores de lá. Serviços e cliente de IA recebem por parâmetro, para os testes continuarem sem variáveis.

**Estado ao fim:** `npm run gates -- G5` sai com 0. Chamados continuam sendo triados, e os anexos continuam na pasta informada pela subida.

### Stage 4: Serviços sem HTTP

**7. Erro de negócio** - Criar o erro em `domain/` e a tradução para status na camada HTTP, e trocar por ele todos os erros lançados por serviços e rotas.

**8. Serviço de anexos** - Fazer o serviço receber o usuário e o arquivo, e não a requisição.

**9. Ciclo entre chamados e notificação** - Levar para `domain/` o que os dois serviços compartilham.

**Estado ao fim:** `npm run gates -- G6 G9` sai com 0, e os testes fixados na primeira fase continuam passando sem mudança no que esperam.

### Stage 5: Rotas que recebem os serviços

**10. Regras que estavam nas rotas** - Criar os serviços de estatísticas e de sugestão de resposta, a consulta do usuário atual e a verificação do banco, com as consultas em `repositories/` e a IA em `integrations/`. O prompt é o da DA-12.

**11. Montagem** - Criar a pasta de composição e transformar o app e cada arquivo de rota em funções que recebem o que usam.

**12. Tipos restantes** - Trocar os últimos `any` da API por tipos reais, inclusive nos repositórios e nos testes.

**13. Formato das respostas** - Fixar, com serviços falsos, os campos de cada resposta e a tradução de cada erro, conforme a spec.

**Estado ao fim:** `npm run gates` sai com 0 e sem nenhuma linha. A busca do critério F04-AC02 não encontra nada, `git diff` contra o início da feature não mostra mudança em `gates/`, `kit-gates/` nem `blackbox/`, e `bash kit-gates/verificar.sh . "npm run gates"` sai com 0. Todos os itens do `contract.md` podem ser exercitados.
