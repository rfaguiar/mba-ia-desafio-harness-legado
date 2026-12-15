/** O caminho do módulo resolvido ou, quando ele não existe no disco, o nome escrito no import. */
const packages = (names) => `(^|node_modules/)(${names})(/|$)`

const forbidden = (name, from, to) => ({ name, severity: 'error', from, to })

const PRISMA = packages('@prisma/client|[.]prisma/client')

module.exports = {
  forbidden: [
    forbidden(
      'G4',
      { path: '^api/src/http/' },
      { path: ['^api/src/repositories/', PRISMA] },
    ),
    forbidden(
      'G6',
      { path: '^api/src/services/' },
      { path: ['^api/src/http/', packages('(@types/)?(express|express-serve-static-core|multer)')] },
    ),
    forbidden('G7', { path: '^(api|web)/', pathNot: '^api/src/integrations/' }, { path: packages('openai') }),
    forbidden('G8', { path: '^web/' }, { path: '^api/' }),
    forbidden('G9', { path: '^(api|web)/src/' }, { path: '^(api|web)/src/', circular: true }),
    forbidden('G12', { path: '^api/src/', pathNot: '^api/src/repositories/' }, { path: PRISMA }),
    forbidden('G13', { path: '^web/src/', pathNot: '^web/src/api/' }, { path: packages('axios') }),
    // Tudo fora de domain/: arquivo do projeto, pacote, instalado ou não, e módulo do Node.
    forbidden('G14', { path: '^api/src/domain/' }, { pathNot: '^api/src/domain/' }),
  ],
  options: {
    // Sem as duas opções, os imports só de tipo, inclusive os de JSDoc, somem do grafo.
    tsPreCompilationDeps: true,
    detectJSDocImports: true,
    // Só as dependências instaladas: uma pasta `node_modules` dentro de src/ é código do projeto.
    doNotFollow: { path: '^((api|web|gates)/)?node_modules/' },
    exclude: { path: '^(api|web)/dist/' },
  },
}
