// Os nomes que um pacote, ou um módulo do Node, exporta, lidos dos tipos dele.
import path from 'node:path'
import ts from 'typescript'
import { compilerOptions } from './tsconfig.mjs'

const known = new Map()

/** Os nomes que um arquivo da parte recebe de `specifier`, ou undefined quando ele não tem tipos. */
export function moduleExports(specifier, from) {
  const key = `${path.dirname(from)}\n${specifier}`
  if (!known.has(key)) known.set(key, readExports(specifier, path.join(path.dirname(from), '__estrela.ts')))
  return known.get(key)
}

/** Compila, só na memória, um arquivo que importa o módulo. */
function readExports(specifier, probe) {
  const options = {
    ...compilerOptions(process.env.BALCAO_KNIP_DIR),
    ...{ module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true },
  }
  const host = ts.createCompilerHost(options)
  const { getSourceFile } = host
  host.getSourceFile = (file, ...rest) =>
    file === probe
      ? ts.createSourceFile(probe, `import * as m from ${JSON.stringify(specifier)}`, ts.ScriptTarget.Latest, true)
      : getSourceFile(file, ...rest)
  const program = ts.createProgram([probe], options, host)
  const checker = program.getTypeChecker()
  const symbol = checker.getSymbolAtLocation(program.getSourceFile(probe).statements[0].moduleSpecifier)
  return symbol && checker.getExportsAndPropertiesOfModule(symbol).map(({ name }) => name)
}
