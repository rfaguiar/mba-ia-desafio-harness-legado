/** O caminho do módulo resolvido ou, quando ele não existe no disco, o nome escrito no import. */
const packages = (names) => `(^|node_modules/)(${names})(/|$)`

const forbidden = (name, from, to) => ({ name, severity: 'error', from, to })

module.exports = {
  forbidden: [
    forbidden(
      'G4',
      { path: '^api/src/http/' },
      { path: ['^api/src/repositories/', packages('@prisma/client|[.]prisma/client')] },
    ),
    forbidden(
      'G6',
      { path: '^api/src/services/' },
      { path: ['^api/src/http/', packages('(@types/)?(express|express-serve-static-core|multer)')] },
    ),
    forbidden('G7', { path: '^(api|web)/', pathNot: '^api/src/integrations/' }, { path: packages('openai') }),
    forbidden('G8', { path: '^web/' }, { path: '^api/' }),
    forbidden('G9', { path: '^(api|web)/src/' }, { path: '^(api|web)/src/', circular: true }),
  ],
  options: {
    // Sem as duas opções, os imports só de tipo, inclusive os de JSDoc, somem do grafo.
    tsPreCompilationDeps: true,
    detectJSDocImports: true,
    // Os apelidos de caminho da API também levam ao módulo.
    tsConfig: { fileName: 'api/tsconfig.json' },
    // Só as dependências instaladas: uma pasta `node_modules` dentro de src/ é código do projeto.
    doNotFollow: { path: '^((api|web|gates)/)?node_modules/' },
    exclude: { path: '^(api|web)/dist/' },
  },
}
