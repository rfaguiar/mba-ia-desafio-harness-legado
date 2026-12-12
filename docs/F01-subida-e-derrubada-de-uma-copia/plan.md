# Implementation Plan: Subida e derrubada de uma cópia

**Prerequisites:**
- Linux ou macOS (no Windows, WSL, com o repositório no sistema de arquivos do Linux)
- Node.js LTS, a partir da 22.12
- Docker com `docker compose`
- Portas 4000, 5173 e 5432 livres
- Nenhuma chave de IA

Cada fase termina num estado que se pode verificar e vira um commit. A subida manual do `README.md` continua funcionando durante todo o plano.

### Stage 1: Seed repetível

**1. Seed** - Fazer a seed criar só as contas, os chamados e as respostas que faltam, inclusive num banco semeado pela versão antiga. Contas e conteúdo continuam os mesmos; a spec define como cada registro é reconhecido.

**Estado ao fim:** pela subida manual, rodar a seed duas vezes termina sem erro e sem registro duplicado.

### Stage 2: Preparação da cópia com um comando

**2. Configuração da cópia** - Criar o módulo que descreve a cópia e garante o `api/.env`. Ele é a única origem de endereços, banco e pasta de anexos para os dois comandos.

**3. Dependências** - Criar a instalação que respeita o lockfile e só roda quando algo mudou, junto com a geração do cliente do Prisma.

**4. Banco pronto** - Dar ao Postgres uma verificação de saúde e criar o `package.json` da raiz com o comando de subida. Nesta fase ele confere a máquina, instala, sobe o banco, aplica as migrações e roda a seed.

**Estado ao fim:** num clone limpo, `npm run up` deixa a cópia instalada, migrada e com a seed, e o `git status` continua limpo. API, worker e front ainda sobem à mão.

### Stage 3: Processos no ar e derrubada

**5. Controle de processos** - Criar o início em segundo plano, o registro, o reconhecimento e o encerramento dos processos da cópia, e a espera pela prontidão de cada um. O worker passa a recarregar sozinho.

**6. Subida completa** - Ligar API, worker e front à subida e encerrar a saída com os dados da cópia.

**7. Derrubada** - Criar o comando que encerra os processos registrados e o container, preservando os dados.

**Estado ao fim:** de um clone limpo, `npm run up` deixa tudo no ar e `npm run down` não deixa nada rodando. Uma nova subida encontra os dados anteriores.

### Stage 4: Repetição e limpeza

**8. Subida repetida** - Manter o que já está pronto, reiniciar só o que faltar ou tiver mudado de configuração e parar os processos da cópia antes de reinstalar.

**9. Apagar dados** - Acrescentar à derrubada a opção explícita que apaga banco e anexos da cópia, com a proteção descrita na spec.

**10. Falhas previstas** - Cobrir porta ocupada, máquina sem o necessário e processo que não fica pronto, sempre com mensagem clara e sem encerrar nada de fora da cópia.

**Estado ao fim:** todos os itens do `contract.md` podem ser exercitados.
