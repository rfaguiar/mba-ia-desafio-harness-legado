// Carregado por lib/knip.mjs antes do Knip. Quando um módulo é passado adiante inteiro, ele dá todos os exports como
// usados, ou nenhum, conforme a forma. Aqui quem diz os nomes lidos é o compilador, e o Knip os recebe como imports.
import { LOADER_DEFAULT, OPAQUE } from '../node_modules/knip/dist/constants.js'
import { ProjectPrincipal } from '../node_modules/knip/dist/ProjectPrincipal.js'
import { addValue, createImports } from '../node_modules/knip/dist/util/module-graph.js'
import { moduleReads } from '../lib/module-reads.mjs'
import { readSources } from './knip-compilers.mjs'

const { analyzeSourceFile } = ProjectPrincipal.prototype
if (typeof analyzeSourceFile !== 'function' || !OPAQUE || !LOADER_DEFAULT) {
  throw new Error('O Knip mudou por dentro: o módulo passado adiante inteiro não tem os exports conferidos.')
}

const NOTHING = { names: [], understood: [], withDefault: new Set() }
let reads

ProjectPrincipal.prototype.analyzeSourceFile = function (filePath, ...rest) {
  const file = analyzeSourceFile.call(this, filePath, ...rest)
  if (!this.isReportExports) return file
  reads ??= moduleReads(process.env.BALCAO_KNIP_DIR, readSources())
  const { internal } = file.imports
  const { names, understood, withDefault } = reads.get(filePath) ?? NOTHING
  for (const target of understood) {
    const imported = internal.get(target)
    if (!imported) continue
    for (const credit of [OPAQUE, LOADER_DEFAULT]) imported.import.delete(credit)
    // Em `const m = await import()`, ele anota também um import do `default`, que o arquivo pode não ler.
    if (!withDefault.has(target)) for (const noted of [imported.import, imported.importAs]) noted.delete('default')
  }
  for (const [target, read] of names) {
    if (!internal.has(target)) internal.set(target, createImports())
    for (const name of read) addValue(internal.get(target).import, name, filePath)
  }
  return file
}
