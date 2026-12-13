# Implementation Plan: Cópias isoladas ao mesmo tempo

**Prerequisites:**
- F01 na `main`
- Linux ou macOS (no Windows, WSL), Node.js LTS a partir da 22.12 e Docker com `docker compose`
- Nenhuma cópia no ar que tenha subido com os scripts da F01: rodar `npm run down` nela antes de começar
- Nenhuma chave de IA

Cada fase termina num estado que se pode verificar e vira um commit. A subida manual do `README.md` e o `npm run up` de uma cópia continuam funcionando entre uma fase e outra.

### Stage 1: Endereços vindos da configuração

**1. Origem aceita pela API** - Ler em `config/` o endereço do front que a API aceita e usá-lo no CORS. O padrão é o endereço de hoje.

**2. Endereço da API no front** - Reunir em `config/` a leitura do endereço da API e usá-la nos três arquivos que hoje a repetem.

**3. Porta do banco** - Deixar o Compose receber a porta publicada, com a atual como padrão.

**Estado ao fim:** nada muda para quem usa. `npm run up` e a subida manual funcionam com os endereços de hoje, e os testes da API passam.

### Stage 2: Identidade da cópia

**4. Projeto do Compose** - Derivar do caminho da cópia o projeto que os dois comandos usam, para separar container, volume e rede.

**5. Anexos e valores de isolamento** - Levar os anexos para dentro da cópia, fazer os valores da cópia prevalecerem sobre os de `api/.env` e avisar quando isso acontecer. A limpeza seletiva de anexos deixa de existir.

**Estado ao fim:** uma cópia sobe, grava anexos na própria pasta e é derrubada. Dois clones em pastas de mesmo nome, no ar um de cada vez, têm bancos separados.

### Stage 3: Portas próprias

**6. Escolha e registro das portas** - Criar o módulo que escolhe as portas livres, guarda o resultado e o reaproveita, com a conferência mais rigorosa de porta ocupada.

**7. Subida com as portas da cópia** - Ligar as portas escolhidas ao banco, à API, ao worker e ao front, no lugar das fixas. A saída passa a informar as da cópia.

**Estado ao fim:** com uma cópia no ar, uma segunda worktree sobe, é derrubada e sobe de novo, e cada front fala com a própria API.

### Stage 4: Disputa de porta

**8. Nova tentativa** - Reconhecer a porta tomada entre a escolha e o início, no banco e nos processos, escolher outra e repetir a etapa dentro do limite. As demais falhas continuam parando a subida com a mensagem da F01.

**Estado ao fim:** todos os itens do `contract.md` podem ser exercitados.
