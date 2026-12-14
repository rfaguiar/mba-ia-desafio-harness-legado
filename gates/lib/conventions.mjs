// Exports que ninguém importa e que mesmo assim têm uso: uma ferramenta os lê pelo nome ou pelo lugar do arquivo.
import fs from 'node:fs'
import { isBuiltin } from 'node:module'
import path from 'node:path'
import { aliasTargets, findFile } from './aliases.mjs'
import { globToRegExp, readLiterals, walk } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { listSources } from './sources.mjs'

// Só na raiz da parte, onde a ferramenta procura a própria configuração.
const TOOL_CONFIG = /^([^/]+\.(config|workspace|projects)|\.[\w-]+rc)\.[cm]?[jt]s$/
// O que a ferramenta chama num arquivo que a configuração cita pelo caminho, como o `globalSetup`.
const CALLED_BY_PATH = ['default', 'setup', 'teardown']
const MOCKS = /(^|\/)__mocks__\//

const parse = (root, file) => parseSource(fs.readFileSync(path.join(root, file), 'utf8'), file)

// Com `export * from`, os nomes estão em outro módulo, e qualquer um vale.
const ANY_NAME = '*'

/** Os nomes que o módulo exporta, incluídos os de tipo. */
function exportedNames(root, file) {
  const statements = parse(root, file)?.ast.body ?? []
  return statements.flatMap((node) => {
    if (node.type === 'ExportAllDeclaration') return [node.exported?.name ?? ANY_NAME]
    if (node.type === 'ExportDefaultDeclaration') return ['default']
    if (node.type !== 'ExportNamedDeclaration') return []
    const { declaration, specifiers } = node
    if (!declaration) return specifiers.map(({ exported }) => exported.name ?? exported.value)
    return (declaration.declarations ?? [declaration]).map(({ id }) => id?.name)
  })
}

/** O padrão de cada `import.meta.glob` da parte: os exports dos arquivos que ele carrega são lidos em execução. */
function globPatterns(root, aliases, part) {
  return listSources(root, part)
    .filter((file) => !file.startsWith(`${part}/dist/`))
    .flatMap((from) => {
      const parsed = parse(root, from)
      const written = []
      if (parsed) {
        walk(parsed, ({ type, callee, arguments: args }) => {
          if (type !== 'CallExpression' || callee.object?.type !== 'MetaProperty' || callee.property.name !== 'glob') return
          for (const argument of [args[0]?.elements ?? args[0]].flat()) {
            if (typeof argument?.value === 'string') written.push(argument.value)
          }
        })
      }
      return written.flatMap((pattern) => {
        const base = pattern.startsWith('/') ? part : path.posix.dirname(from)
        const direct = /^[./]/.test(pattern) ? [path.posix.join(base, pattern)] : []
        return [...direct, ...aliasTargets(aliases, from, pattern)].map(globToRegExp)
      })
    })
}

/** Os arquivos que a configuração de uma ferramenta, na raiz da parte, cita pelo caminho. */
function citedByConfig(root, part) {
  const configs = listSources(root, part).filter((file) => TOOL_CONFIG.test(path.posix.relative(part, file)))
  return new Set(
    configs.flatMap((config) =>
      readLiterals(root, config)
        .filter((literal) => literal.startsWith('.') || literal.includes('/'))
        .map((literal) => findFile(root, path.posix.join(part, literal))),
    ),
  )
}

/** O módulo que o `__mocks__/x` troca: o arquivo `x` ao lado, o pacote `x` ou nada, quando não existe nenhum. */
export function mockedModule(root, part, file) {
  const [folder, rest] = file.split(/__mocks__\/(.*)/)
  const name = rest.replace(/\.[cm]?[jt]sx?$/, '')
  const installed = isBuiltin(name) || fs.existsSync(path.join(root, part, 'node_modules', name, 'package.json'))
  return findFile(root, `${folder}${name}`) ?? (installed ? name : undefined)
}

/** Vale num `__mocks__/x` o que o original exporta. De um pacote, vale qualquer nome. */
function mocked(root, part, file) {
  const original = mockedModule(root, part, file)
  if (!original?.startsWith(`${part}/`)) return () => Boolean(original)
  const names = exportedNames(root, original)
  return (exported) => names.includes(exported) || names.includes(ANY_NAME) || exported === ANY_NAME
}

/** Os nomes do export acusado: o próprio ou, num `export * from`, os do módulo de onde ele vem. */
function namesOf(root, file, name) {
  const from = name.match(/^\* from '(.+)'$/)?.[1]
  if (!from) return [name]
  const source = from.startsWith('.') && findFile(root, path.posix.join(path.posix.dirname(file), from))
  return source ? exportedNames(root, source).filter((exported) => exported !== 'default') : [ANY_NAME]
}

/** Diz, para os exports sem import de uma parte, quais têm uso por convenção. */
export function conventions(root, aliases, part) {
  const globs = globPatterns(root, aliases, part)
  const cited = citedByConfig(root, part)
  return (file) => {
    if (globs.some((pattern) => pattern.test(file))) return () => true
    const replaced = MOCKS.test(file) ? mocked(root, part, file) : () => false
    const config = TOOL_CONFIG.test(path.posix.relative(part, file))
    const called = cited.has(file) ? [...CALLED_BY_PATH, ANY_NAME] : []
    const used = (name) => (config && name === 'default') || called.includes(name) || replaced(name)
    return (name) => namesOf(root, file, name).some(used)
  }
}
