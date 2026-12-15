/**
 * Única lista de IDs válidos. `tool` é o módulo que verifica a regra, ou a lista deles quando mais de um a verifica. As
 * regras próprias trazem também a motivação: o desvio que barram e a lacuna das dez invariantes que cobrem.
 */
export const RULES = [
  { id: 'G1', tool: 'types', text: 'Zero erro de tipo em api/ e em web/.' },
  { id: 'G2', tool: 'lint', text: 'Lint sem erro e sem aviso em api/ e em web/.' },
  { id: 'G3', tool: 'unit-tests', text: 'Os testes unitários da API rodam e passam.' },
  { id: 'G4', tool: 'imports', text: 'A camada HTTP não importa o Prisma nem os repositórios.' },
  { id: 'G5', tool: 'lint', text: 'Variáveis de ambiente só são lidas em config/.' },
  { id: 'G6', tool: 'imports', text: 'Os serviços não importam express, multer nem a camada HTTP.' },
  { id: 'G7', tool: 'imports', text: 'O pacote openai só é importado em api/src/integrations/.' },
  { id: 'G8', tool: 'imports', text: 'O front não importa arquivos da API.' },
  { id: 'G9', tool: 'imports', text: 'Não há import circular.' },
  { id: 'G10', tool: 'unused', text: 'Não há arquivo, export nem dependência sem uso.' },
  {
    id: 'G11',
    tool: 'addresses',
    text: 'Em api/src/, localhost, 127.0.0.1 e caminhos em /tmp/ só aparecem em api/src/config/. Em web/src/, só aparecem em web/src/config/.',
    motivation:
      'Endereço escrito à mão faz uma cópia falar com a outra ou gravar na pasta dela. A G5 barra a leitura da variável de ambiente, não o endereço escrito no código.',
  },
  {
    id: 'G12',
    tool: 'imports',
    text: 'Em api/src/, @prisma/client só é importado em api/src/repositories/, inclusive imports só de tipo.',
    motivation: 'Acesso ao banco espalhado cria conexões com configurações diferentes. A G4 só olha api/src/http/.',
  },
  {
    id: 'G13',
    tool: ['lint', 'imports'],
    text: 'Em web/src/, fetch, XMLHttpRequest e axios só são usados em web/src/api/.',
    motivation:
      'Página que chama a rede sozinha repete endereço, token e tratamento de erro. Nenhuma das dez invariantes trata de rede no front.',
  },
  {
    id: 'G14',
    tool: 'imports',
    text: 'Nada em api/src/domain/ importa algo de fora de api/src/domain/, inclusive imports só de tipo.',
    motivation:
      'Domínio ligado a banco, HTTP ou biblioteca arrasta esse vínculo para todas as camadas. G4 e G6 não olham domain/.',
  },
]

/** As ferramentas que verificam a regra. */
export const toolsOf = (rule) => [rule.tool].flat()
