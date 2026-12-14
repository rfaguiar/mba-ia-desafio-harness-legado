// Carregado por lib/knip.mjs antes do Knip. Ele nunca acusa `export * from`, só cada nome na origem, e o barril em uso
// pode ter um que não leva nada a ninguém. Aqui o `export *` só vale quando um nome passa por ele.
import { createGraphExplorer } from '../node_modules/knip/dist/graph-explorer/explorer.js'
import { getExportedIdentifiers } from '../node_modules/knip/dist/graph-explorer/utils.js'
import { IMPORT_FLAGS, IMPORT_STAR } from '../node_modules/knip/dist/constants.js'
import { IssueCollector } from '../node_modules/knip/dist/IssueCollector.js'
import { ProjectPrincipal } from '../node_modules/knip/dist/ProjectPrincipal.js'
import { createFileNode, updateImportMap } from '../node_modules/knip/dist/util/module-graph.js'
import { moduleExports } from '../lib/module-exports.mjs'
import { SOURCE } from '../lib/sources.mjs'

const { analyzeSourceFile } = ProjectPrincipal.prototype
const { addFileCounts } = IssueCollector.prototype
if (typeof analyzeSourceFile !== 'function' || typeof addFileCounts !== 'function') {
  throw new Error('O Knip mudou por dentro: o `export *` sem uso passa.')
}

// O mesmo grafo que a ferramenta monta, e que ela não deixa ver de fora.
const graph = new Map()
const starsByFile = new Map()
let entryPaths

const isReexport = ({ modifiers }) => Boolean(modifiers & IMPORT_FLAGS.RE_EXPORT)

/**
 * Os `export *` escritos no arquivo. Chegam iguais a eles o `module.exports = require()`, que se distingue pelo
 * parêntese antes do nome, e o `<script src>` de um HTML.
 */
function starsOf(filePath, { imports }, source) {
  if (!SOURCE.test(filePath)) return []
  const fromPackage = [...imports.external, ...imports.unresolved].map((item) => ({ ...item, filePath: undefined }))
  const found = [...fromPackage, ...imports.imports]
    .filter((item) => isReexport(item) && item.identifier === IMPORT_STAR && !item.alias)
    .filter(({ pos }) => !/\(\s*$/.test(source.slice(0, pos)))
    // A ferramenta troca o nome de alguns pacotes, como o dos que só têm tipos em `@types`. Vale o que está escrito.
    .map((star) => ({ ...star, specifier: source.slice(star.pos).match(/^(['"])(.*?)\1/)[2] }))
  return [...new Map(found.map((star) => [star.pos, star])).values()]
}

ProjectPrincipal.prototype.analyzeSourceFile = function (filePath, source, ...rest) {
  const file = analyzeSourceFile.call(this, filePath, source, ...rest)
  if (this.isReportExports) {
    entryPaths = this.entryPaths
    graph.set(filePath, { ...createFileNode(), imports: file.imports, exports: file.exports, skipExports: file.skipExports })
    starsByFile.set(filePath, starsOf(filePath, file, source))
  }
  return file
}

/** Os nomes que o `export *` leva, ou undefined quando não dá para saber. */
function carriedNames(star, from, seen = new Set()) {
  if (!star.filePath) return moduleExports(star.specifier, from)
  if (seen.has(star.filePath)) return []
  seen.add(star.filePath)
  if (!starsByFile.has(star.filePath)) return undefined
  // A lista da ferramenta já segue os `export *` internos. Faltam os nomes que vêm de pacotes.
  const nested = starsByFile.get(star.filePath).map((inner) => carriedNames(inner, star.filePath, seen))
  return nested.includes(undefined) ? undefined : [...getExportedIdentifiers(graph, star.filePath).keys(), ...nested.flat()]
}

/** Os nomes que o arquivo exporta por conta própria, que valem no lugar dos que vêm pelo `export *`. */
function ownNames(file) {
  const named = file.imports.imports.values().filter((item) => isReexport(item) && (item.alias || item.identifier !== IMPORT_STAR))
  return new Set([...file.exports.keys(), ...named.map(({ alias, identifier }) => alias ?? identifier)])
}

/**
 * Diz à ferramenta por quais arquivos cada nome segue: ela o leva por um `export *` a um arquivo que tem outro com o
 * mesmo nome, e não segue nenhum `export *` quando algum arquivo repassa o nome por escrito.
 */
function routeNames({ importedBy }) {
  const barrels = importedBy?.reExport.get(IMPORT_STAR)
  if (!barrels) return
  const stars = [...barrels].map((filePath) => ({ filePath, own: ownNames(graph.get(filePath)) }))
  const written = [...importedBy.reExport.keys()].filter((name) => name !== IMPORT_STAR)
  for (const name of new Set([...written, ...stars.flatMap(({ own }) => [...own])])) {
    const reached = stars.filter(({ own }) => !own.has(name)).map(({ filePath }) => filePath)
    importedBy.reExport.set(name, new Set([...(importedBy.reExport.get(name) ?? []), ...reached]))
  }
}

IssueCollector.prototype.addFileCounts = function (...args) {
  for (const file of [...graph.values()]) updateImportMap(file, file.imports.internal, graph)
  graph.values().forEach(routeNames)
  const explorer = createGraphExplorer(graph, entryPaths, false)
  for (const [filePath, stars] of starsByFile) {
    const own = ownNames(graph.get(filePath))
    const passes = (name) => !own.has(name) && explorer.isReferenced(filePath, name, { traverseEntries: true })[0]
    for (const star of stars) {
      const names = carriedNames(star, filePath)
      if (!names || names.some(passes)) continue
      const { specifier, pos, line, col } = star
      this.addIssue({ type: 'exports', filePath, workspace: '.', symbol: `* from '${specifier}'`, pos, line, col, fixes: [] })
    }
  }
  return addFileCounts.apply(this, args)
}
