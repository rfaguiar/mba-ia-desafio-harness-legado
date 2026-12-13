/** Única lista de IDs válidos. `tool` é o módulo que verifica a regra. */
export const RULES = [
  { id: 'G1', tool: 'types', text: 'Zero erro de tipo em api/ e em web/.' },
  { id: 'G2', tool: 'lint', text: 'Lint sem erro e sem aviso em api/ e em web/.' },
  { id: 'G3', tool: 'unit-tests', text: 'Os testes unitários da API rodam e passam.' },
  { id: 'G5', tool: 'lint', text: 'Variáveis de ambiente só são lidas em config/.' },
]
