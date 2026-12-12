# Implementation Plan: Comando de gates e invariantes G1 a G10

**Prerequisites:**
- F01 na `main`
- Linux ou macOS (no Windows, WSL), Node.js LTS a partir da 22.13 e npm
- Dependências de `api/` e `web/` instaladas pela subida
- Acesso ao registro do npm, para gerar o lockfile das ferramentas

Cada fase termina num estado que se pode verificar e vira um commit. Nada em `api/` nem em `web/` muda, então o Balcão continua funcionando durante todo o plano. O comando completo termina com erro até a F04, por causa do legado.

### Stage 1: Comando e tipos

**1. Pasta dos gates** - Criar o pacote das ferramentas, com versões exatas e lockfile, e fazer a subida instalá-lo com as demais partes. O mínimo do Node acompanha as ferramentas.

**2. Lista final** - Criar a tabela de regras, a execução de ferramentas e o relatório único, com a escolha de regras por argumento e o tratamento de ferramenta que quebra.

**3. G1** - Ligar a checagem de tipos de `api/` e de `web/`, inclusive dos arquivos de configuração, e expor o comando na raiz.

**Estado ao fim:** depois da subida, `npm run gates` verifica a G1 e sai com 0. Um erro de tipo plantado aparece na lista.

### Stage 2: Lint e ambiente

**4. G2** - Configurar o lint das duas partes, sem efeito para comentários de supressão.

**5. G5** - Criar a regra que reconhece a leitura de ambiente fora de `config/` pelo tipo do objeto.

**Estado ao fim:** a lista traz as violações de G2 e G5 do legado, e as regras pedidas por argumento rodam sozinhas.

### Stage 3: Testes unitários

**6. G3** - Rodar os testes da API pelo comando e conferir que todos os arquivos do padrão rodaram, sem deixar nada no repositório.

**Estado ao fim:** a G3 passa no código atual, e um teste que falha, não carrega ou é pulado aparece na lista.

### Stage 4: Imports

**7. G4, G6, G7 e G8** - Configurar as regras de dependência entre pastas e pacotes, em todas as formas listadas na spec.

**8. G9** - Acrescentar a verificação de ciclos, com todos os arquivos do ciclo na lista.

**Estado ao fim:** a lista traz as violações do legado apontadas no PRD para essas regras.

### Stage 5: Código sem uso

**9. G10** - Configurar a busca de arquivo, export e dependência sem uso nas duas partes e fechar as exceções embutidas da ferramenta.

**Estado ao fim:** o comando verifica as dez regras, e o `kit-gates/` mostra todas as violações como `barrada`. Todos os itens do `contract.md` podem ser exercitados.
