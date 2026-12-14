/** Única lista de IDs válidos. `tool` é o módulo que verifica a regra. */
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
]
